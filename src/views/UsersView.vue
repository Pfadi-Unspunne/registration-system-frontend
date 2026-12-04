<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { isAdmin } from '../auth'
import { ApiError } from '../api/client'
import { levelApi, type Level } from '../api/admin'
import {
  filterApi,
  parentApi,
  participantApi,
  type Filter,
  type Parent,
  type Participant,
} from '../api/people'
import ParticipantFilterModal, {
  type ParticipantFilter,
} from '../components/ParticipantFilterModal.vue'

type Tab = 'participants' | 'parents'

interface Resource<T> {
  items: T[]
  loading: boolean
  error: string
}

type Modal =
  | { kind: 'participant'; participant?: Participant }
  | { kind: 'parent'; parent?: Parent }

const tabs: { id: Tab; label: string }[] = [
  { id: 'participants', label: 'Teilnehmende' },
  { id: 'parents', label: 'Eltern' },
]

const route = useRoute()
const router = useRouter()
const canEdit = isAdmin()

const activeTab = computed<Tab>(() => {
  const tab = route.query.tab
  return tabs.some((item) => item.id === tab) ? (tab as Tab) : 'participants'
})

function selectTab(tab: Tab) {
  router.replace({ query: { ...route.query, tab } })
}

// ---- data -------------------------------------------------------------------

function resource<T>(): Resource<T> {
  return reactive({ items: [], loading: true, error: '' }) as Resource<T>
}

const participants = resource<Participant>()
const parents = resource<Parent>()
const levels = resource<Level>()
const filters = resource<Filter>()

async function load<T>(target: Resource<T>, fetcher: () => Promise<T[]>) {
  target.loading = true
  target.error = ''
  try {
    target.items = await fetcher()
  } catch (error) {
    target.items = []
    target.error = messageOf(error)
  } finally {
    target.loading = false
  }
}

const loadParticipants = () => load(participants, participantApi.list)
const loadParents = () => load(parents, parentApi.list)
const loadLevels = () => load(levels, levelApi.list)
const loadFilters = () => load(filters, filterApi.list)

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : 'Die Anfrage ist fehlgeschlagen.'
}

// ---- search -------------------------------------------------------------------

const levelName = (id: string) => levels.items.find((level) => level.id === id)?.name ?? '–'
const byName = <T extends { name: string; lastName: string }>(a: T, b: T) =>
  a.lastName.localeCompare(b.lastName) || a.name.localeCompare(b.name)

/** Every search word has to appear somewhere in the person's text. */
function matches(text: string, search: string) {
  const haystack = text.toLocaleLowerCase()
  return search
    .toLocaleLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word))
}

const participantSearch = ref('')
const participantFilter = ref<ParticipantFilter | null>(null)
const isFilterModalOpen = ref(false)

function matchesFilter(participant: Participant) {
  const filter = participantFilter.value
  if (!filter) return true
  return filter.type === 'level'
    ? participant.LevelId === filter.id
    : filter.participantIds.has(participant.id)
}

function applyParticipantFilter(filter: ParticipantFilter) {
  participantFilter.value = filter
  isFilterModalOpen.value = false
}

function clearParticipantFilter() {
  participantFilter.value = null
  isFilterModalOpen.value = false
}

const filteredParticipants = computed(() =>
  participants.items
    .filter(matchesFilter)
    .filter((participant) =>
      matches(
        `${participant.name} ${participant.lastName} ${participant.scoutsName} ${participant.email} ${levelName(participant.LevelId)}`,
        participantSearch.value,
      ),
    )
    .sort(byName),
)

const parentSearch = ref('')
const filteredParents = computed(() =>
  parents.items
    .filter((parent) => matches(`${parent.name} ${parent.lastName} ${parent.email}`, parentSearch.value))
    .sort(byName),
)

// ---- row actions ------------------------------------------------------------

const busyId = ref('')
const actionError = ref('')
const actionSuccess = ref('')

async function runAction(id: string, action: () => Promise<unknown>, success: string) {
  busyId.value = id
  actionError.value = ''
  actionSuccess.value = ''
  try {
    await action()
    actionSuccess.value = success
  } catch (error) {
    actionError.value = messageOf(error)
  } finally {
    busyId.value = ''
  }
}

function deleteParticipant(participant: Participant) {
  if (!canEdit) return
  const name = `${participant.name} ${participant.lastName}`
  const question =
    `${name} wirklich löschen?\n\n` +
    'Dabei werden auch die Verknüpfungen zu Eltern, alle Anmeldungen zu Aktivitäten ' +
    'und die Filter-Zuordnungen entfernt. Das kann nicht rückgängig gemacht werden.'
  if (!confirm(question)) return
  runAction(participant.id, async () => {
    await participantApi.remove(participant.id)
    await loadParticipants()
  }, `${name} wurde gelöscht.`)
}

function deleteParent(parent: Parent) {
  if (!canEdit) return
  const name = `${parent.name} ${parent.lastName}`
  const question =
    `${name} wirklich löschen?\n\n` +
    'Dabei werden auch alle Anmeldelinks dieses Elternteils entfernt. ' +
    'Das kann nicht rückgängig gemacht werden.'
  if (!confirm(question)) return
  runAction(parent.id, async () => {
    try {
      await parentApi.remove(parent.id)
    } catch (error) {
      // Backend answers 409 while the parent is still linked to participants.
      if (error instanceof ApiError && error.status === 409) {
        throw new Error(
          `${name} ist noch mit Teilnehmenden verknüpft und kann nicht gelöscht werden. ` +
            'Entfernen Sie zuerst die Verknüpfungen oder löschen Sie die Kinder.',
        )
      }
      throw error
    }
    await loadParents()
  }, `${name} wurde gelöscht.`)
}

// ---- modal ------------------------------------------------------------------

const modal = ref<Modal | null>(null)
const saving = ref(false)
const formError = ref('')

const participantForm = reactive({
  name: '',
  lastName: '',
  scoutsName: '',
  email: '',
  LevelId: '',
  parentIds: [] as string[],
})
const parentForm = reactive({ name: '', lastName: '', email: '' })

/** Search inside the participant modal for linking parents. */
const parentPickerSearch = ref('')
const parentPickerResults = computed(() =>
  parentPickerSearch.value
    ? parents.items.filter((parent) =>
        matches(`${parent.name} ${parent.lastName} ${parent.email}`, parentPickerSearch.value),
      )
    : [],
)

const isEditing = computed(() =>
  (modal.value?.kind === 'participant' && !!modal.value.participant) ||
  (modal.value?.kind === 'parent' && !!modal.value.parent),
)

const modalTitle = computed(() => {
  switch (modal.value?.kind) {
    case 'participant': return modal.value.participant ? 'Teilnehmende Person bearbeiten' : 'Teilnehmende Person erstellen'
    case 'parent': return modal.value.parent ? 'Elternteil bearbeiten' : 'Elternteil erstellen'
    default: return ''
  }
})

function openModal(next: Modal) {
  if (!canEdit) return
  formError.value = ''
  actionError.value = ''
  actionSuccess.value = ''

  if (next.kind === 'participant') {
    Object.assign(participantForm, {
      name: next.participant?.name ?? '',
      lastName: next.participant?.lastName ?? '',
      scoutsName: next.participant?.scoutsName ?? '',
      email: next.participant?.email ?? '',
      LevelId: next.participant?.LevelId ??
        (participantFilter.value?.type === 'level' ? participantFilter.value.id : ''),
      parentIds: [],
    })
    parentPickerSearch.value = ''
  } else {
    Object.assign(parentForm, {
      name: next.parent?.name ?? '',
      lastName: next.parent?.lastName ?? '',
      email: next.parent?.email ?? '',
    })
  }

  modal.value = next
}

function closeModal() {
  if (!saving.value) modal.value = null
}

function toggleParent(parentId: string) {
  const ids = participantForm.parentIds
  participantForm.parentIds = ids.includes(parentId)
    ? ids.filter((id) => id !== parentId)
    : [...ids, parentId]
  parentPickerSearch.value = ''
}

function parentName(parentId: string) {
  const parent = parents.items.find((item) => item.id === parentId)
  return parent ? `${parent.name} ${parent.lastName}` : parentId
}

async function submitModal() {
  const current = modal.value
  if (!current || !canEdit) return

  saving.value = true
  formError.value = ''
  try {
    if (current.kind === 'participant') {
      const { parentIds, ...payload } = participantForm
      const name = `${payload.name} ${payload.lastName}`
      if (current.participant) {
        // Parents aren't part of the participant response, so they're only set on create.
        await participantApi.update(current.participant.id, payload)
        actionSuccess.value = `${name} wurde gespeichert.`
      } else {
        await participantApi.create({ ...payload, parentIds })
        actionSuccess.value = `${name} wurde erstellt.`
      }
      await loadParticipants()
    } else {
      const name = `${parentForm.name} ${parentForm.lastName}`
      if (current.parent) {
        await parentApi.update(current.parent.id, { ...parentForm })
        actionSuccess.value = `${name} wurde gespeichert.`
      } else {
        await parentApi.create({ ...parentForm })
        actionSuccess.value = `${name} wurde erstellt.`
      }
      await loadParents()
    }
    modal.value = null
  } catch (error) {
    formError.value = messageOf(error)
  } finally {
    saving.value = false
  }
}

function goBack() {
  router.push({ name: 'dashboard' })
}

loadParticipants()
loadParents()
loadLevels()
loadFilters()
</script>

<template>
  <main class="users-shell">
    <header class="users-header">
      <button type="button" class="back-button" @click="goBack">← Zurück</button>
      <p class="eyebrow">Benutzer Management</p>
      <h1>Teilnehmende &amp; Eltern</h1>
      <p class="dashboard-intro">
        {{ canEdit ? 'Teilnehmende und Eltern suchen und verwalten.' : 'Sie haben nur Lesezugriff.' }}
      </p>
    </header>

    <nav class="page-tabs" role="tablist" aria-label="Personen">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        type="button"
        role="tab"
        class="page-tab"
        :class="{ active: activeTab === tab.id }"
        :aria-selected="activeTab === tab.id"
        @click="selectTab(tab.id)"
      >
        {{ tab.label }}
        <span class="tab-count">
          {{ tab.id === 'participants' ? participants.items.length : parents.items.length }}
        </span>
      </button>
    </nav>

    <p v-if="actionError" class="dashboard-status dashboard-error page-message" role="alert">
      {{ actionError }}
    </p>
    <p v-else-if="actionSuccess" class="dashboard-status page-message page-success" role="status">
      {{ actionSuccess }}
    </p>

    <!-- Participants -->
    <section v-if="activeTab === 'participants'" class="user-panel">
      <div class="user-panel-header">
        <h2>Teilnehmende</h2>
        <button v-if="canEdit" type="button" class="primary-button" @click="openModal({ kind: 'participant' })">
          Neu
        </button>
      </div>

      <div v-if="participants.items.length" class="list-toolbar">
        <input
          v-model="participantSearch"
          class="list-search"
          type="search"
          placeholder="Name, Pfadiname, E-Mail oder Stufe suchen …"
          aria-label="Teilnehmende suchen"
        />
        <button type="button" class="secondary-button" @click="isFilterModalOpen = true">
          Filter{{ participantFilter ? ' (1)' : '' }}
        </button>
      </div>

      <div v-if="participantFilter" class="selected-parent-list">
        <span class="selected-parent">
          {{ participantFilter.type === 'level' ? 'Stufe' : 'Filter' }}: {{ participantFilter.name }}
          <button type="button" aria-label="Filter entfernen" @click="clearParticipantFilter">×</button>
        </span>
      </div>

      <div v-if="participants.loading" class="group-empty" role="status">Teilnehmende werden geladen …</div>
      <div v-else-if="participants.error" class="resource-error">
        <p>{{ participants.error }}</p>
        <button type="button" class="secondary-button" @click="loadParticipants">Erneut laden</button>
      </div>
      <div v-else class="user-list">
        <p v-if="participantSearch || participantFilter" class="list-result-count">
          {{ filteredParticipants.length }} von {{ participants.items.length }} Teilnehmenden
        </p>
        <div v-for="participant in filteredParticipants" :key="participant.id" class="user-item">
          <div class="user-item-content">
            <strong>
              {{ participant.scoutsName || `${participant.name} ${participant.lastName}` }}
              <span class="badge">{{ levelName(participant.LevelId) }}</span>
            </strong>
            <span>{{ participant.name }} {{ participant.lastName }} · {{ participant.email }}</span>
          </div>
          <div v-if="canEdit" class="item-actions">
            <button type="button" class="secondary-button user-edit-button" :disabled="busyId === participant.id" @click="openModal({ kind: 'participant', participant })">
              Bearbeiten
            </button>
            <button type="button" class="secondary-button user-edit-button danger" :disabled="busyId === participant.id" @click="deleteParticipant(participant)">
              {{ busyId === participant.id ? 'Wird gelöscht …' : 'Löschen' }}
            </button>
          </div>
        </div>
        <p v-if="!filteredParticipants.length" class="group-empty">
          {{ participantSearch || participantFilter ? 'Keine passenden Teilnehmenden gefunden.' : 'Keine Teilnehmenden vorhanden.' }}
        </p>
      </div>
    </section>

    <!-- Parents -->
    <section v-else class="user-panel">
      <div class="user-panel-header">
        <h2>Eltern</h2>
        <button v-if="canEdit" type="button" class="primary-button" @click="openModal({ kind: 'parent' })">Neu</button>
      </div>

      <input
        v-if="parents.items.length"
        v-model="parentSearch"
        class="list-search"
        type="search"
        placeholder="Name oder E-Mail suchen …"
        aria-label="Eltern suchen"
      />

      <div v-if="parents.loading" class="group-empty" role="status">Eltern werden geladen …</div>
      <div v-else-if="parents.error" class="resource-error">
        <p>{{ parents.error }}</p>
        <button type="button" class="secondary-button" @click="loadParents">Erneut laden</button>
      </div>
      <div v-else class="user-list">
        <p v-if="parentSearch" class="list-result-count">
          {{ filteredParents.length }} von {{ parents.items.length }} Eltern
        </p>
        <div v-for="parent in filteredParents" :key="parent.id" class="user-item">
          <div class="user-item-content">
            <strong>{{ parent.name }} {{ parent.lastName }}</strong>
            <span>{{ parent.email }}</span>
          </div>
          <div v-if="canEdit" class="item-actions">
            <button type="button" class="secondary-button user-edit-button" :disabled="busyId === parent.id" @click="openModal({ kind: 'parent', parent })">
              Bearbeiten
            </button>
            <button type="button" class="secondary-button user-edit-button danger" :disabled="busyId === parent.id" @click="deleteParent(parent)">
              {{ busyId === parent.id ? 'Wird gelöscht …' : 'Löschen' }}
            </button>
          </div>
        </div>
        <p v-if="!filteredParents.length" class="group-empty">
          {{ parentSearch ? 'Keine passenden Eltern gefunden.' : 'Keine Eltern vorhanden.' }}
        </p>
      </div>
    </section>

    <ParticipantFilterModal
      v-if="isFilterModalOpen"
      :levels="levels.items"
      :filters="filters.items"
      :filters-error="filters.error"
      :current="participantFilter"
      @apply="applyParticipantFilter"
      @clear="clearParticipantFilter"
      @close="isFilterModalOpen = false"
    />

    <!-- Modal -->
    <div v-if="modal && canEdit" class="modal-backdrop" @click.self="closeModal">
      <section class="modal" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h2>{{ modalTitle }}</h2>
          <button type="button" class="modal-close" :disabled="saving" @click="closeModal">×</button>
        </div>

        <form class="activity-form" @submit.prevent="submitModal">
          <template v-if="modal.kind === 'participant'">
            <label>Name <input v-model.trim="participantForm.name" required type="text" /></label>
            <label>Nachname <input v-model.trim="participantForm.lastName" required type="text" /></label>
            <label>Pfadiname <input v-model.trim="participantForm.scoutsName" required type="text" /></label>
            <label>E-Mail <input v-model.trim="participantForm.email" required type="email" /></label>
            <label>Stufe
              <select v-model="participantForm.LevelId" required>
                <option disabled value="">Stufe auswählen</option>
                <option v-for="level in levels.items" :key="level.id" :value="level.id">{{ level.name }}</option>
              </select>
            </label>
            <label v-if="!modal.participant" class="parent-search-field">Eltern
              <input v-model.trim="parentPickerSearch" type="search" placeholder="Eltern suchen …" />
              <div v-if="parentPickerSearch" class="parent-search-results">
                <button
                  v-for="parent in parentPickerResults"
                  :key="parent.id"
                  type="button"
                  class="parent-search-option"
                  :disabled="participantForm.parentIds.includes(parent.id)"
                  @click="toggleParent(parent.id)"
                >
                  <strong>{{ parent.name }} {{ parent.lastName }}</strong>
                  <span>{{ parent.email }}</span>
                </button>
                <span v-if="!parentPickerResults.length" class="selected-parents-empty">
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

          <template v-else>
            <label>Name <input v-model.trim="parentForm.name" required type="text" /></label>
            <label>Nachname <input v-model.trim="parentForm.lastName" required type="text" /></label>
            <label>E-Mail <input v-model.trim="parentForm.email" required type="email" /></label>
          </template>

          <p v-if="formError" class="form-error" role="alert">{{ formError }}</p>
          <div class="modal-actions">
            <button type="button" class="secondary-button" :disabled="saving" @click="closeModal">Abbrechen</button>
            <button type="submit" class="primary-button" :disabled="saving">
              {{ saving ? 'Wird gespeichert …' : isEditing ? 'Speichern' : 'Erstellen' }}
            </button>
          </div>
        </form>
      </section>
    </div>
  </main>
</template>
