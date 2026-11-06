<script setup lang="ts">
import { ref, watch } from 'vue'
import { fetchWithAuth, getAuthData } from '../auth'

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

interface Level {
  id: string
  name: string
}

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
const activities = ref<Activity[]>([])
const levels = ref<Level[]>([])
const selectedActivity = ref<Activity | null>(null)
const participants = ref<Participant[]>([])
const loading = ref(true)
const participantsLoading = ref(false)
const errorMessage = ref('')
const participantsError = ref('')
const isCreateModalOpen = ref(false)
const creatingActivity = ref(false)
const createActivityError = ref('')
const levelsLoading = ref(false)
const levelsError = ref('')
const newActivity = ref({
  name: '',
  description: '',
  startDate: '',
  startTime: '',
  endDate: '',
  endTime: '',
  LevelId: '',
})

watch(
  () => newActivity.value.startDate,
  (startDate, previousStartDate) => {
    if (!newActivity.value.endDate || newActivity.value.endDate === previousStartDate) {
      newActivity.value.endDate = startDate
    }
  },
)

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
    const response = await fetchWithAuth(`${apiBaseUrl}/activity`)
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

async function loadLevels() {
  levelsLoading.value = true
  levelsError.value = ''

  try {
    const response = await fetchWithAuth(`${apiBaseUrl}/level`)
    if (!response.ok) {
      throw new Error('Die Stufen konnten nicht geladen werden.')
    }
    levels.value = (await response.json()) as Level[]
  } catch (error) {
    levelsError.value = error instanceof Error
      ? error.message
      : 'Die Stufen konnten nicht geladen werden.'
  } finally {
    levelsLoading.value = false
  }
}

function openCreateModal() {
  createActivityError.value = ''
  isCreateModalOpen.value = true
}

function goToUsers() {
  window.location.href = '/users'
}

function closeCreateModal() {
  if (!creatingActivity.value) {
    isCreateModalOpen.value = false
  }
}

function toIsoDate(dateValue: string, timeValue: string, label: string) {
  const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(dateValue)
  const timeMatch = /^([01]\d|2[0-3]):[0-5]\d$/.exec(timeValue)
  if (!match || !timeMatch) {
    throw new Error(`Bitte geben Sie ${label} im Format TT.MM.JJJJ und die Uhrzeit an.`)
  }

  const [, day, month, year] = match
  const date = new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(timeValue.slice(0, 2)),
    Number(timeValue.slice(3, 5)),
  )

  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== Number(year) ||
    date.getMonth() !== Number(month) - 1 ||
    date.getDate() !== Number(day)
  ) {
    throw new Error(`Bitte geben Sie für ${label} ein gültiges Datum an.`)
  }

  return date.toISOString()
}

async function createActivity() {
  createActivityError.value = ''
  creatingActivity.value = true

  try {
    const startDate = toIsoDate(newActivity.value.startDate, newActivity.value.startTime, 'den Beginn')
    const endDate = toIsoDate(newActivity.value.endDate, newActivity.value.endTime, 'das Ende')
    const response = await fetchWithAuth(`${apiBaseUrl}/activity`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: newActivity.value.name,
        description: newActivity.value.description,
        LevelId: newActivity.value.LevelId,
        leaderId: getAuthData()?.leaderId,
        startDate,
        endDate,
      }),
    })

    if (!response.ok) {
      throw new Error('Die Aktivität konnte nicht erstellt werden.')
    }

    newActivity.value = {
      name: '',
      description: '',
      startDate: '',
      startTime: '',
      endDate: '',
      endTime: '',
      LevelId: '',
    }
    isCreateModalOpen.value = false
    await loadActivities()
  } catch (error) {
    createActivityError.value = error instanceof TypeError
      ? 'Der Server ist momentan nicht erreichbar.'
      : error instanceof Error
        ? error.message
        : 'Die Aktivität konnte nicht erstellt werden.'
  } finally {
    creatingActivity.value = false
  }
}

async function selectActivity(activity: Activity) {
  selectedActivity.value = activity
  participants.value = []
  participantsError.value = ''
  participantsLoading.value = true

  try {
    const response = await fetchWithAuth(
      `${apiBaseUrl}/activity/${encodeURIComponent(activity.id)}/participands`,
    )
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
loadLevels()
</script>

<template>
  <main class="dashboard-shell">
    <header class="dashboard-header">
      <div>
        <p class="eyebrow">Leiterbereich</p>
        <div class="dashboard-title">
          <h1>Aktivitäten</h1>
          <button type="button" class="create-activity-button" @click="openCreateModal">
            Neue Aktivität
          </button>
          <button type="button" class="secondary-button" @click="goToUsers">
            Benutzer Management
          </button>
        </div>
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

    <div v-if="isCreateModalOpen" class="modal-backdrop" @click.self="closeCreateModal">
      <section
        class="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-activity-title"
      >
        <div class="modal-header">
          <div>
            <p class="eyebrow">Leiterbereich</p>
            <h2 id="create-activity-title">Neue Aktivität</h2>
          </div>
          <button
            type="button"
            class="modal-close"
            aria-label="Dialog schließen"
            :disabled="creatingActivity"
            @click="closeCreateModal"
          >
            ×
          </button>
        </div>

        <form class="activity-form" @submit.prevent="createActivity">
          <label>
            Name
            <input v-model.trim="newActivity.name" required type="text" />
          </label>
          <label>
            Beschreibung
            <textarea v-model.trim="newActivity.description" required rows="3"></textarea>
          </label>
          <div class="date-fields">
            <label>
              Beginn
              <div class="date-time-inputs">
                <input
                  v-model="newActivity.startDate"
                  required
                  type="text"
                  inputmode="numeric"
                  pattern="\d{2}\.\d{2}\.\d{4}"
                  placeholder="TT.MM.JJJJ"
                  aria-label="Beginn Datum"
                />
                <input
                  v-model="newActivity.startTime"
                  required
                  type="text"
                  inputmode="numeric"
                  pattern="([01]\d|2[0-3]):[0-5]\d"
                  placeholder="HH:mm"
                  aria-label="Beginn Uhrzeit"
                />
              </div>
            </label>
            <label>
              Ende
              <div class="date-time-inputs">
                <input
                  v-model="newActivity.endDate"
                  required
                  type="text"
                  inputmode="numeric"
                  pattern="\d{2}\.\d{2}\.\d{4}"
                  placeholder="TT.MM.JJJJ"
                  aria-label="Ende Datum"
                />
                <input
                  v-model="newActivity.endTime"
                  required
                  type="text"
                  inputmode="numeric"
                  pattern="([01]\d|2[0-3]):[0-5]\d"
                  placeholder="HH:mm"
                  aria-label="Ende Uhrzeit"
                />
              </div>
            </label>
          </div>
          <div class="date-fields">
            <label>
              Stufen
              <select v-model="newActivity.LevelId" required :disabled="levelsLoading || !!levelsError">
                <option disabled value="">
                  {{ levelsLoading ? 'Stufen werden geladen …' : 'Stufe auswählen' }}
                </option>
                <option v-for="level in levels" :key="level.id" :value="level.id">
                  {{ level.name }}
                </option>
              </select>
              <span v-if="levelsError" class="field-error">{{ levelsError }}</span>
            </label>
          </div>
          <p v-if="createActivityError" class="form-error" role="alert">
            {{ createActivityError }}
          </p>
          <div class="modal-actions">
            <button type="button" class="secondary-button" :disabled="creatingActivity" @click="closeCreateModal">
              Abbrechen
            </button>
            <button type="submit" class="primary-button" :disabled="creatingActivity">
              {{ creatingActivity ? 'Wird erstellt …' : 'Aktivität erstellen' }}
            </button>
          </div>
        </form>
      </section>
    </div>
  </main>
</template>
