<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { fetchWithAuth, isAdmin } from '../auth'

const router = useRouter()

interface Parent {
  id: string
  name: string
  lastName: string
  email: string
}

interface Participant extends Parent {
  scoutsName: string
  LevelId: string
}

interface Level {
  id: string
  name: string
}

const apiBaseUrl = (import.meta.env.VITE_BACKEND_URL || '').replace(/\/$/, '')
const canEdit = isAdmin()
const participants = ref<Participant[]>([])
const parents = ref<Parent[]>([])
const levels = ref<Level[]>([])
const loading = ref(true)
const errorMessage = ref('')
const modal = ref<'participant' | 'parent' | 'edit-participant' | 'edit-parent' | null>(null)
const creating = ref(false)
const createError = ref('')
const parentSearch = ref('')
const editingParticipantId = ref('')
const editingParentId = ref('')
const participantForm = ref({
  name: '',
  lastName: '',
  scoutsName: '',
  email: '',
  LevelId: '',
  parentIds: [] as string[],
})
const parentForm = ref({ name: '', lastName: '', email: '' })
const filteredParents = computed(() => {
  const search = parentSearch.value.trim().toLocaleLowerCase()
  if (!search) return parents.value

  return parents.value.filter((parent) =>
    `${parent.name} ${parent.lastName} ${parent.email}`.toLocaleLowerCase().includes(search),
  )
})

async function loadUsers() {
  try {
    const [participantsResponse, parentsResponse, levelsResponse] = await Promise.all([
      fetchWithAuth(`${apiBaseUrl}/participant`),
      fetchWithAuth(`${apiBaseUrl}/parent`),
      fetchWithAuth(`${apiBaseUrl}/level`),
    ])

    if (!participantsResponse.ok || !parentsResponse.ok || !levelsResponse.ok) {
      throw new Error('Die Benutzer konnten nicht geladen werden.')
    }

    participants.value = (await participantsResponse.json()) as Participant[]
    parents.value = (await parentsResponse.json()) as Parent[]
    levels.value = (await levelsResponse.json()) as Level[]
  } catch (error) {
    errorMessage.value = error instanceof Error
      ? error.message
      : 'Die Benutzer konnten nicht geladen werden.'
  } finally {
    loading.value = false
  }
}

function openModal(type: 'participant' | 'parent') {
  if (!canEdit) return
  createError.value = ''
  modal.value = type
}

function openEditParticipant(participant: Participant) {
  if (!canEdit) return
  participantForm.value = {
    name: participant.name,
    lastName: participant.lastName,
    scoutsName: participant.scoutsName,
    email: participant.email,
    LevelId: participant.LevelId,
    parentIds: [],
  }
  createError.value = ''
  editingParticipantId.value = participant.id
  modal.value = 'edit-participant'
}

function openEditParent(parent: Parent) {
  if (!canEdit) return
  parentForm.value = {
    name: parent.name,
    lastName: parent.lastName,
    email: parent.email,
  }
  createError.value = ''
  editingParentId.value = parent.id
  modal.value = 'edit-parent'
}

function closeModal() {
  if (!creating.value) modal.value = null
}

function toggleParent(parentId: string) {
  const parentIds = participantForm.value.parentIds
  participantForm.value.parentIds = parentIds.includes(parentId)
    ? parentIds.filter((id) => id !== parentId)
    : [...parentIds, parentId]
  parentSearch.value = ''
}

function parentName(parentId: string) {
  const parent = parents.value.find((item) => item.id === parentId)
  return parent ? `${parent.name} ${parent.lastName}` : parentId
}

function goBack() {
  router.push({ name: 'dashboard' })
}

async function createUser() {
  if (!modal.value || !canEdit) return

  creating.value = true
  createError.value = ''
  const isParticipant = modal.value === 'participant' || modal.value === 'edit-participant'
  const isEditingParticipant = modal.value === 'edit-participant'
  const isEditingParent = modal.value === 'edit-parent'
  const endpoint = isParticipant ? 'participant' : 'parent'
  const body = isParticipant
    ? isEditingParticipant
      ? {
          name: participantForm.value.name,
          lastName: participantForm.value.lastName,
          scoutsName: participantForm.value.scoutsName,
          email: participantForm.value.email,
          LevelId: participantForm.value.LevelId,
        }
      : participantForm.value
    : parentForm.value

  try {
    const response = await fetchWithAuth(
      `${apiBaseUrl}/${endpoint}${
        isEditingParticipant
          ? `/${editingParticipantId.value}`
          : isEditingParent
            ? `/${editingParentId.value}`
            : ''
      }`,
      {
      method: isEditingParticipant || isEditingParent ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      },
    )

    if (response.status === 403) {
      throw new Error('Sie haben keine Berechtigung, Benutzer zu bearbeiten.')
    }

    if (!response.ok) {
      throw new Error(
        `Der ${isParticipant ? 'Teilnehmende' : 'Elternteil'} konnte nicht ${
          isEditingParticipant || isEditingParent ? 'aktualisiert' : 'erstellt'
        } werden.`,
      )
    }

    modal.value = null
    participantForm.value = { name: '', lastName: '', scoutsName: '', email: '', LevelId: '', parentIds: [] }
    parentForm.value = { name: '', lastName: '', email: '' }
    parentSearch.value = ''
    editingParticipantId.value = ''
    editingParentId.value = ''
    await loadUsers()
  } catch (error) {
    createError.value = error instanceof Error
      ? error.message
      : 'Der Benutzer konnte nicht erstellt werden.'
  } finally {
    creating.value = false
  }
}

loadUsers()
</script>

<template>
  <main class="users-shell">
    <header class="users-header">
      <div>
        <button type="button" class="back-button" @click="goBack">← Zurück</button>
        <p class="eyebrow">Benutzer Management</p>
        <h1>Benutzer</h1>
        <p v-if="!canEdit" class="dashboard-intro">Sie haben nur Lesezugriff.</p>
      </div>
    </header>

    <div v-if="loading" class="dashboard-status" role="status">Benutzer werden geladen …</div>
    <div v-else-if="errorMessage" class="dashboard-status dashboard-error" role="alert">{{ errorMessage }}</div>
    <div v-else class="users-grid">
      <section class="user-panel">
        <div class="user-panel-header">
          <h2>Teilnehmende</h2>
          <button v-if="canEdit" type="button" class="primary-button" @click="openModal('participant')">Neu</button>
        </div>
        <div class="user-list">
          <div v-for="participant in participants" :key="participant.id" class="user-item">
            <div class="user-item-content">
              <strong>{{ participant.name }} {{ participant.lastName }}</strong>
              <span>{{ participant.scoutsName }} · {{ participant.email }}</span>
            </div>
            <button v-if="canEdit" type="button" class="secondary-button user-edit-button" @click="openEditParticipant(participant)">
              Bearbeiten
            </button>
          </div>
          <p v-if="!participants.length" class="group-empty">Keine Teilnehmenden vorhanden.</p>
        </div>
      </section>

      <section class="user-panel">
        <div class="user-panel-header">
          <h2>Eltern</h2>
          <button v-if="canEdit" type="button" class="primary-button" @click="openModal('parent')">Neu</button>
        </div>
        <div class="user-list">
          <div v-for="parent in parents" :key="parent.id" class="user-item">
            <div class="user-item-content">
              <strong>{{ parent.name }} {{ parent.lastName }}</strong>
              <span>{{ parent.email }}</span>
            </div>
            <button v-if="canEdit" type="button" class="secondary-button user-edit-button" @click="openEditParent(parent)">
              Bearbeiten
            </button>
          </div>
          <p v-if="!parents.length" class="group-empty">Keine Eltern vorhanden.</p>
        </div>
      </section>
    </div>

    <div v-if="modal && canEdit" class="modal-backdrop" @click.self="closeModal">
      <section class="modal" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h2>
            {{
              modal === 'edit-participant'
                ? 'Teilnehmenden bearbeiten'
                : modal === 'edit-parent'
                  ? 'Elternteil bearbeiten'
                  : modal === 'participant'
                    ? 'Teilnehmenden erstellen'
                    : 'Elternteil erstellen'
            }}
          </h2>
          <button type="button" class="modal-close" :disabled="creating" @click="closeModal">×</button>
        </div>
        <form class="activity-form" @submit.prevent="createUser">
          <template v-if="modal === 'participant' || modal === 'edit-participant'">
            <label>Name <input v-model.trim="participantForm.name" required type="text" /></label>
            <label>Nachname <input v-model.trim="participantForm.lastName" required type="text" /></label>
            <label>E-Mail <input v-model.trim="participantForm.email" required type="email" /></label>
          </template>
          <template v-else>
            <label>Name <input v-model.trim="parentForm.name" required type="text" /></label>
            <label>Nachname <input v-model.trim="parentForm.lastName" required type="text" /></label>
            <label>E-Mail <input v-model.trim="parentForm.email" required type="email" /></label>
          </template>
          <template v-if="modal === 'participant'">
            <label>Pfadiname <input v-model.trim="participantForm.scoutsName" required type="text" /></label>
            <label>Level
              <select v-model="participantForm.LevelId" required>
                <option disabled value="">Level auswählen</option>
                <option v-for="level in levels" :key="level.id" :value="level.id">{{ level.name }}</option>
              </select>
            </label>
            <label class="parent-search-field">Eltern
              <input v-model.trim="parentSearch" type="search" placeholder="Eltern suchen …" />
              <div v-if="parentSearch" class="parent-search-results">
                <button
                  v-for="parent in filteredParents"
                  :key="parent.id"
                  type="button"
                  class="parent-search-option"
                  :disabled="participantForm.parentIds.includes(parent.id)"
                  @click="toggleParent(parent.id)"
                >
                  <strong>{{ parent.name }} {{ parent.lastName }}</strong>
                  <span>{{ parent.email }}</span>
                </button>
                <span v-if="!filteredParents.length" class="selected-parents-empty">
                  Keine passenden Eltern gefunden.
                </span>
              </div>
              <div v-if="participantForm.parentIds.length" class="selected-parent-list">
                <span v-for="parentId in participantForm.parentIds" :key="parentId" class="selected-parent">
                  {{ parentName(parentId) }}
                  <button type="button" :aria-label="`${parentName(parentId)} entfernen`" @click="toggleParent(parentId)">×</button>
                </span>
              </div>
            </label>
          </template>
          <p v-if="createError" class="form-error" role="alert">{{ createError }}</p>
          <div class="modal-actions">
            <button type="button" class="secondary-button" :disabled="creating" @click="closeModal">Abbrechen</button>
            <button type="submit" class="primary-button" :disabled="creating">
              {{ creating ? 'Wird gespeichert …' : modal === 'edit-participant' ? 'Speichern' : 'Erstellen' }}
            </button>
          </div>
        </form>
      </section>
    </div>
  </main>
</template>
