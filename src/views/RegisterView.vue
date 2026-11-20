<script setup lang="ts">
import { onMounted, ref } from 'vue'

interface Participant {
  id: string
  name: string
  lastName: string
  scoutsName: string
  email: string
  LevelId: string
  registered?: boolean | null
}

interface Activity {
  id: string
  createdAt: string
  updatedAt: string
  name: string
  description: string
  startDate: string
  endDate: string
  LevelId: string
  leaderId: string
}

interface Parent {
  id: string
  createdAt: string
  updatedAt: string
  name: string
  lastName: string
  email: string
}

interface RegistrationLink {
  id: string
  createdAt: string
  updatedAt: string
  activity: Activity
  parent: Parent
  participands: Participant[]
}

const registrationLink = ref<RegistrationLink | null>(null)
const loading = ref(true)
const errorMessage = ref('')
const registeringParticipantId = ref('')
const participantRegistrationStates = ref<Record<string, boolean | null>>({})
const participantErrors = ref<Record<string, string>>({})
const statusMessage = ref('')
const statusType = ref<'success' | 'error'>('success')
const statusAnimated = ref(false)
let statusTimer: ReturnType<typeof setTimeout> | undefined

const registrationId = window.location.pathname
  .split('/')
  .filter(Boolean)
  .at(-1)

const apiBaseUrl = (import.meta.env.VITE_BACKEND_URL || '').replace(/\/$/, '')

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

function showStatus(
  message: string,
  type: 'success' | 'error' = 'success',
  animated = false,
) {
  statusMessage.value = message
  statusType.value = type
  statusAnimated.value = animated
  if (statusTimer) clearTimeout(statusTimer)
  statusTimer = setTimeout(() => {
    statusMessage.value = ''
  }, 4000)
}

async function loadRegistrationLink() {
  if (!registrationId) {
    errorMessage.value = 'Der Registrierungslink ist unvollständig.'
    loading.value = false
    return
  }

  try {
    const response = await fetch(
      `${apiBaseUrl}/registration-link/${encodeURIComponent(registrationId)}`,
    )

    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('Dieser Registrierungslink wurde nicht gefunden oder ist abgelaufen.')
      }
      throw new Error('Die Registrierungsdaten konnten nicht geladen werden.')
    }

    registrationLink.value = (await response.json()) as RegistrationLink
    registrationLink.value.participands.forEach((participant) => {
      participantRegistrationStates.value[participant.id] = participant.registered ?? null
    })

    let automaticallyRegistered = 0
    for (const participant of registrationLink.value.participands) {
      if (participantRegistrationStates.value[participant.id] === null) {
        const registered = await setParticipantRegistration(participant.id, true)
        if (registered) automaticallyRegistered += 1
      }
    }
    if (automaticallyRegistered > 0) {
      await new Promise((resolve) => setTimeout(resolve, 250))
      showStatus(
        automaticallyRegistered === 1
          ? 'Sie wurden automatisch angemeldet.'
          : `${automaticallyRegistered} Teilnehmende wurden automatisch angemeldet.`,
        'success',
        true,
      )
    }
  } catch (error) {
    errorMessage.value =
      error instanceof TypeError
        ? 'Der Server ist momentan nicht erreichbar. Bitte versuchen Sie es später erneut.'
        : error instanceof Error
          ? error.message
          : 'Die Registrierungsdaten konnten nicht geladen werden.'
  } finally {
    loading.value = false
  }
}

async function setParticipantRegistration(participantId: string, register: boolean) {
  if (!registrationLink.value || registeringParticipantId.value) {
    return false
  }

  registeringParticipantId.value = participantId
  participantErrors.value[participantId] = ''

  try {
    const response = await fetch(`${apiBaseUrl}/registration-link/`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        activityId: registrationLink.value.activity.id,
        participandId: participantId,
        registrationLink: registrationLink.value.id,
        register,
      }),
    })

    if (!response.ok) {
      throw new Error('Die Anmeldung konnte nicht gespeichert werden.')
    }

    participantRegistrationStates.value[participantId] = register
    showStatus(register ? 'Anmeldung gespeichert.' : 'Abmeldung gespeichert.')
    return true
  } catch (error) {
    participantErrors.value[participantId] =
      error instanceof TypeError
        ? 'Der Server ist momentan nicht erreichbar.'
        : error instanceof Error
          ? error.message
          : 'Die Anmeldung konnte nicht gespeichert werden.'
    showStatus(participantErrors.value[participantId], 'error')
    return false
  } finally {
    registeringParticipantId.value = ''
  }
}

onMounted(loadRegistrationLink)
</script>

<template>
  <main class="page-shell">
    <div
      v-if="statusMessage"
      class="registration-banner"
      :class="[
        `registration-banner-${statusType}`,
        { 'registration-banner-pop': statusAnimated },
      ]"
      role="status"
    >
      {{ statusMessage }}
    </div>
    <section class="registration-card" aria-labelledby="page-title">
      <header class="card-header">
        <h1 id="page-title">Teilnehmende registrieren</h1>
      </header>

      <div v-if="loading" class="status-message" role="status">
        <span class="spinner" aria-hidden="true"></span>
        Registrierungsdaten werden geladen …
      </div>

      <div v-else-if="errorMessage" class="status-message error" role="alert">
        <strong>Etwas ist schiefgelaufen.</strong>
        <span>{{ errorMessage }}</span>
      </div>

      <template v-else-if="registrationLink">
        <div class="summary">
          <div>
            <span class="summary-label">Aktivität</span>
            <strong>{{ registrationLink.activity.name }}</strong>
          </div>
          <div>
            <span class="summary-label">Datum</span>
            <strong>{{ formatDate(registrationLink.activity.startDate) }}</strong>
          </div>
        </div>

        <div class="participants-section">
          <h2>Teilnehmende</h2>
          <div v-if="registrationLink.participands.length" class="participant-list">
            <article
              v-for="participant in registrationLink.participands"
              :key="participant.id"
              class="participant"
            >
              <div class="avatar" aria-hidden="true">
                {{ participant.name.charAt(0) }}{{ participant.lastName.charAt(0) }}
              </div>
              <div>
                <h3>{{ participant.name }} {{ participant.lastName }}</h3>
                <p>{{ participant.scoutsName }}</p>
              </div>
              <div class="participant-action">
                <button
                  type="button"
                  class="registration-choice check-choice"
                  :class="{ selected: participantRegistrationStates[participant.id] === true }"
                  :disabled="registeringParticipantId === participant.id"
                  aria-label="Teilnehmende anmelden"
                  @click="setParticipantRegistration(participant.id, true)"
                >
                  ✓
                </button>
                <button
                  type="button"
                  class="registration-choice decline-choice"
                  :class="{ selected: participantRegistrationStates[participant.id] === false }"
                  :disabled="registeringParticipantId === participant.id"
                  aria-label="Teilnehmende abmelden"
                  @click="setParticipantRegistration(participant.id, false)"
                >
                  ×
                </button>
                <span v-if="participantErrors[participant.id]" class="participant-error">
                  {{ participantErrors[participant.id] }}
                </span>
              </div>
            </article>
          </div>
          <p v-else class="empty-message">Für diesen Link sind keine Teilnehmenden hinterlegt.</p>
        </div>

        <details class="technical-details">
          <summary>Details zum Registrierungslink</summary>
          <dl>
            <div><dt>Elternteil</dt><dd>{{ registrationLink.parent.name }} {{ registrationLink.parent.lastName }}</dd></div>
            <div><dt>Link-Nummer</dt><dd>{{ registrationLink.id }}</dd></div>
            <div><dt>Erstellt</dt><dd>{{ formatDate(registrationLink.createdAt) }}</dd></div>
            <div><dt>Aktualisiert</dt><dd>{{ formatDate(registrationLink.updatedAt) }}</dd></div>
          </dl>
        </details>
      </template>
    </section>
  </main>
</template>
