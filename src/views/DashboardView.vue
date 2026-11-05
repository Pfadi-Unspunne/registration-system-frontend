<script setup lang="ts">
import { ref } from 'vue'

interface Activity {
  id: string
  name: string
  description: string
  startDate: string
  endDate: string
  LevelId: string
  leaderId: string
}

interface Participant {
  id: string
  name: string
  lastName: string
  scoutsName: string
  email: string
  registered?: boolean | null
}

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
const activities = ref<Activity[]>([])
const selectedActivity = ref<Activity | null>(null)
const participants = ref<Participant[]>([])
const loading = ref(true)
const participantsLoading = ref(false)
const errorMessage = ref('')
const participantsError = ref('')

const registeredParticipants = () =>
  participants.value.filter((participant) => participant.registered === true)

const unregisteredParticipants = () =>
  participants.value.filter((participant) => participant.registered !== true)

function formatDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString('de-DE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })
}

async function loadActivities() {
  try {
    const response = await fetch(`${apiBaseUrl}/activity`)
    if (!response.ok) {
      throw new Error('Die Aktivitäten konnten nicht geladen werden.')
    }
    activities.value = (await response.json()) as Activity[]
  } catch (error) {
    errorMessage.value = error instanceof Error
      ? error.message
      : 'Die Aktivitäten konnten nicht geladen werden.'
  } finally {
    loading.value = false
  }
}

async function selectActivity(activity: Activity) {
  selectedActivity.value = activity
  participants.value = []
  participantsError.value = ''
  participantsLoading.value = true

  try {
    const response = await fetch(`${apiBaseUrl}/activity/${encodeURIComponent(activity.id)}/participands`)
    if (!response.ok) {
      throw new Error('Die Teilnehmenden konnten nicht geladen werden.')
    }
    participants.value = (await response.json()) as Participant[]
  } catch (error) {
    participantsError.value = error instanceof Error
      ? error.message
      : 'Die Teilnehmenden konnten nicht geladen werden.'
  } finally {
    participantsLoading.value = false
  }
}

loadActivities()
</script>

<template>
  <main class="dashboard-shell">
    <header class="dashboard-header">
      <div>
        <p class="eyebrow">Leiterbereich</p>
        <h1>Aktivitäten</h1>
        <p class="dashboard-intro">Übersicht über laufende Aktivitäten und angemeldete Teilnehmende.</p>
      </div>
      <div class="activity-count">{{ activities.length }} aktiv</div>
    </header>

    <div v-if="loading" class="dashboard-status" role="status">
      <span class="spinner" aria-hidden="true"></span>
      Aktivitäten werden geladen …
    </div>
    <div v-else-if="errorMessage" class="dashboard-status dashboard-error" role="alert">
      {{ errorMessage }}
    </div>
    <div v-else-if="!activities.length" class="dashboard-status">
      Keine aktiven Aktivitäten vorhanden.
    </div>

    <div v-else class="dashboard-grid">
      <section class="activity-panel" aria-labelledby="activity-list-title">
        <h2 id="activity-list-title">Aktive Aktivitäten</h2>
        <div class="activity-list">
          <button
            v-for="activity in activities"
            :key="activity.id"
            type="button"
            class="activity-item"
            :class="{ selected: selectedActivity?.id === activity.id }"
            @click="selectActivity(activity)"
          >
            <span class="activity-item-content">
              <strong>{{ activity.name }}</strong>
              <span>{{ formatDate(activity.startDate) }}</span>
            </span>
            <span class="activity-arrow" aria-hidden="true">→</span>
          </button>
        </div>
      </section>

      <section class="participant-panel" aria-labelledby="participant-list-title">
        <template v-if="selectedActivity">
          <div class="panel-heading">
            <div>
              <p class="summary-label">Ausgewählte Aktivität</p>
              <h2 id="participant-list-title">{{ selectedActivity.name }}</h2>
            </div>
            <span class="participant-count">{{ registeredParticipants().length }} registriert</span>
          </div>
          <p class="activity-description">{{ selectedActivity.description }}</p>

          <div v-if="participantsLoading" class="panel-status" role="status">
            Teilnehmende werden geladen …
          </div>
          <div v-else-if="participantsError" class="panel-status dashboard-error" role="alert">
            {{ participantsError }}
          </div>
          <div v-else-if="!participants.length" class="panel-status">
            Keine Teilnehmenden registriert.
          </div>
          <div v-else class="participant-groups">
            <section class="participant-group">
              <div class="group-heading">
                <h3>Registriert</h3>
                <span>{{ registeredParticipants().length }}</span>
              </div>
              <div v-if="registeredParticipants().length" class="participant-table">
                <div v-for="participant in registeredParticipants()" :key="participant.id" class="dashboard-participant">
                  <div class="avatar" aria-hidden="true">
                    {{ participant.name.charAt(0) }}{{ participant.lastName.charAt(0) }}
                  </div>
                  <div>
                    <strong>{{ participant.name }} {{ participant.lastName }}</strong>
                    <span>{{ participant.scoutsName }}</span>
                  </div>
                </div>
              </div>
              <p v-else class="group-empty">Noch niemand registriert.</p>
            </section>

            <div class="participant-divider" role="separator"></div>

            <section class="participant-group">
              <div class="group-heading">
                <h3>Noch nicht registriert</h3>
                <span>{{ unregisteredParticipants().length }}</span>
              </div>
              <div v-if="unregisteredParticipants().length" class="participant-table">
                <div v-for="participant in unregisteredParticipants()" :key="participant.id" class="dashboard-participant">
                  <div class="avatar muted-avatar" aria-hidden="true">
                    {{ participant.name.charAt(0) }}{{ participant.lastName.charAt(0) }}
                  </div>
                  <div>
                    <strong>{{ participant.name }} {{ participant.lastName }}</strong>
                    <span>{{ participant.scoutsName }}</span>
                  </div>
                </div>
              </div>
              <p v-else class="group-empty">Alle Teilnehmenden sind registriert.</p>
            </section>
          </div>
        </template>
        <div v-else class="panel-placeholder">
          <span class="placeholder-icon" aria-hidden="true">☰</span>
          <h2>Aktivität auswählen</h2>
          <p>Wählen Sie links eine Aktivität aus, um ihre Teilnehmenden zu sehen.</p>
        </div>
      </section>
    </div>
  </main>
</template>
