<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getAuthData, type Role } from '../auth'
import {
  ApiError,
  leaderApi,
  levelApi,
  MIN_PASSWORD_LENGTH,
  type Leader,
  type Level,
} from '../api/admin'
import { filterApi, participantApi, type Filter, type Participant } from '../api/people'
import FilterEditModal from '../components/FilterEditModal.vue'

type Tab = 'leaders' | 'levels' | 'filters'

interface Resource<T> {
  items: T[]
  loading: boolean
  error: string
  notImplemented: boolean
}

type Modal =
  | { kind: 'level'; level?: Level }
  | { kind: 'leader'; leader?: Leader }

const tabs: { id: Tab; label: string }[] = [
  { id: 'leaders', label: 'Leitende' },
  { id: 'levels', label: 'Stufen' },
  { id: 'filters', label: 'Filter' },
]

const route = useRoute()
const router = useRouter()
const currentLeaderId = getAuthData()?.leaderId

const roleOptions: { value: Role; label: string }[] = [
  { value: 'USER', label: 'Benutzer' },
  { value: 'ADMIN', label: 'Admin' },
]

const activeTab = computed<Tab>(() => {
  const tab = route.query.tab
  return tabs.some((item) => item.id === tab) ? (tab as Tab) : 'leaders'
})

function selectTab(tab: Tab) {
  router.replace({ query: { ...route.query, tab } })
}

function resource<T>(): Resource<T> {
  return reactive({ items: [], loading: true, error: '', notImplemented: false }) as Resource<T>
}

const levels = resource<Level>()
const leaders = resource<Leader>()
/** Used to count participants per level and to assign them to filters. */
const participants = resource<Participant>()
const filters = resource<Filter>()

async function load<T>(target: Resource<T>, fetcher: () => Promise<T[]>) {
  target.loading = true
  target.error = ''
  target.notImplemented = false
  try {
    target.items = await fetcher()
  } catch (error) {
    target.items = []
    target.notImplemented = error instanceof ApiError && error.notImplemented
    target.error = messageOf(error)
  } finally {
    target.loading = false
  }
}

const loadLevels = () => load(levels, levelApi.list)
const loadLeaders = () => load(leaders, leaderApi.list)
const loadParticipants = () => load(participants, participantApi.list)
const loadFilters = () => load(filters, filterApi.list)

function loadAll() {
  return Promise.all([loadLevels(), loadLeaders(), loadParticipants(), loadFilters()])
}

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : 'Die Anfrage ist fehlgeschlagen.'
}

// ---- lookups --------------------------------------------------------------

const levelName = (id: string) => levels.items.find((level) => level.id === id)?.name ?? '–'
function countByLevel(items: { LevelId: string }[]) {
  const counts = new Map<string, number>()
  items.forEach((item) => counts.set(item.LevelId, (counts.get(item.LevelId) ?? 0) + 1))
  return counts
}
const leaderCountByLevel = computed(() => countByLevel(leaders.items))
const participantCountByLevel = computed(() => countByLevel(participants.items))

/** Why a level can't be deleted, or '' if nothing we know of uses it (activities are checked by the backend). */
function levelInUseReason(level: Level) {
  const parts: string[] = []
  const participantCount = participantCountByLevel.value.get(level.id) ?? 0
  const leaderCount = leaderCountByLevel.value.get(level.id) ?? 0
  if (participantCount) parts.push(`${participantCount} Teilnehmende`)
  if (leaderCount) parts.push(`${leaderCount} Leitende`)
  return parts.length ? `Wird noch von ${parts.join(' und ')} verwendet.` : ''
}

const leaderSearch = ref('')
const filteredLeaders = computed(() => {
  const search = leaderSearch.value.trim().toLocaleLowerCase()
  if (!search) return leaders.items
  return leaders.items.filter((leader) =>
    `${leader.name} ${leader.lastName} ${leader.scoutsName} ${leader.email}`
      .toLocaleLowerCase()
      .includes(search),
  )
})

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

function deleteLevel(level: Level) {
  if (!confirm(`Stufe „${level.name}“ wirklich löschen?`)) return
  runAction(level.id, async () => {
    try {
      await levelApi.remove(level.id)
    } catch (error) {
      // Backend answers 409 while participants, leaders or activities still use the level.
      if (error instanceof ApiError && error.status === 409) {
        throw new Error(
          `Stufe „${level.name}“ wird noch verwendet (von Teilnehmenden, Leitenden oder Aktivitäten) ` +
            'und kann nicht gelöscht werden. Weisen Sie diese zuerst einer anderen Stufe zu.',
        )
      }
      throw error
    }
    await loadLevels()
  }, `Stufe „${level.name}“ wurde gelöscht.`)
}

function deleteFilter(filter: Filter) {
  if (!confirm(`Filter „${filter.name}“ wirklich löschen? Die Zuordnungen der Teilnehmenden werden ebenfalls entfernt.`)) return
  runAction(filter.id, async () => {
    await filterApi.remove(filter.id)
    await loadFilters()
  }, `Filter „${filter.name}“ wurde gelöscht.`)
}

const sortedFilters = computed(() =>
  [...filters.items].sort((a, b) => a.name.localeCompare(b.name)),
)

// ---- filter modal -----------------------------------------------------------

/** `null` = closed, `{}` = create, `{ filter }` = edit. */
const filterModal = ref<{ filter?: Filter } | null>(null)

function openFilterModal(filter?: Filter) {
  actionError.value = ''
  actionSuccess.value = ''
  filterModal.value = { filter }
}

async function onFilterSaved(message: string) {
  filterModal.value = null
  actionSuccess.value = message
  await loadFilters()
}

function deleteLeader(leader: Leader) {
  const name = `${leader.name} ${leader.lastName}`
  if (!confirm(`${name} wirklich löschen? Das zugehörige Benutzerkonto wird ebenfalls entfernt.`)) return
  runAction(leader.id, async () => {
    await leaderApi.remove(leader.id)
    await loadLeaders()
  }, `${name} wurde gelöscht.`)
}

// ---- modal ------------------------------------------------------------------

const modal = ref<Modal | null>(null)
const saving = ref(false)
const formError = ref('')

const levelForm = reactive({ name: '' })
const leaderForm = reactive({
  name: '',
  lastName: '',
  scoutsName: '',
  email: '',
  LevelId: '',
  password: '',
  role: 'USER' as Role,
})
/** Role when the leader modal was opened, to only send `role` if it changed. */
const initialLeaderRole = ref<Role>('USER')
const editingSelf = computed(() =>
  modal.value?.kind === 'leader' && modal.value.leader?.id === currentLeaderId,
)

const modalTitle = computed(() => {
  switch (modal.value?.kind) {
    case 'level': return modal.value.level ? 'Stufe bearbeiten' : 'Stufe erstellen'
    case 'leader': return modal.value.leader ? 'Leitende Person bearbeiten' : 'Leitende Person erstellen'
    default: return ''
  }
})

const isEditing = computed(() =>
  (modal.value?.kind === 'level' && !!modal.value.level) ||
  (modal.value?.kind === 'leader' && !!modal.value.leader),
)

function openModal(next: Modal) {
  formError.value = ''
  actionSuccess.value = ''

  if (next.kind === 'level') {
    levelForm.name = next.level?.name ?? ''
  } else {
    const role = next.leader?.role ?? 'USER'
    initialLeaderRole.value = role
    Object.assign(leaderForm, {
      name: next.leader?.name ?? '',
      lastName: next.leader?.lastName ?? '',
      scoutsName: next.leader?.scoutsName ?? '',
      email: next.leader?.email ?? '',
      LevelId: next.leader?.LevelId ?? '',
      password: '',
      role,
    })
  }

  modal.value = next
}

function closeModal() {
  if (!saving.value) modal.value = null
}

async function submitModal() {
  const current = modal.value
  if (!current) return

  saving.value = true
  formError.value = ''
  try {
    let success = ''
    if (current.kind === 'level') {
      if (current.level) {
        await levelApi.update(current.level.id, levelForm.name)
        success = `Stufe „${levelForm.name}“ wurde gespeichert.`
      } else {
        await levelApi.create(levelForm.name)
        success = `Stufe „${levelForm.name}“ wurde erstellt.`
      }
      await loadLevels()
    } else {
      const { password, role, ...payload } = leaderForm
      const roleLabel = role === 'ADMIN' ? 'Admin' : 'Benutzer'
      if (current.leader) {
        const roleChanged = !editingSelf.value && role !== initialLeaderRole.value
        await leaderApi.update(current.leader.id, roleChanged ? { ...payload, role } : payload)
        success = roleChanged
          ? `${payload.name} ${payload.lastName} wurde gespeichert und ist jetzt ${roleLabel}. Die Rolle gilt ab der nächsten Anmeldung.`
          : `${payload.name} ${payload.lastName} wurde gespeichert.`
      } else {
        await leaderApi.create({ ...payload, password, role })
        success = `${payload.name} ${payload.lastName} wurde als ${roleLabel} erstellt. Anmeldung mit ${payload.email}.`
      }
      await loadLeaders()
    }

    actionSuccess.value = success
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

loadAll()
</script>

<template>
  <main class="users-shell">
    <header class="users-header">
      <button type="button" class="back-button" @click="goBack">← Zurück</button>
      <p class="eyebrow">Administration</p>
      <h1>Admin-Bereich</h1>
      <p class="dashboard-intro">Leitende, Stufen und Filter verwalten.</p>
    </header>

    <nav class="page-tabs" role="tablist" aria-label="Admin-Bereiche">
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
          {{ { leaders: leaders.items.length, levels: levels.items.length, filters: filters.items.length }[tab.id] }}
        </span>
      </button>
    </nav>

    <p v-if="actionError" class="dashboard-status dashboard-error page-message" role="alert">
      {{ actionError }}
    </p>
    <p v-else-if="actionSuccess" class="dashboard-status page-message page-success" role="status">
      {{ actionSuccess }}
    </p>

    <!-- Leaders -->
    <section v-if="activeTab === 'leaders'" class="user-panel">
      <div class="user-panel-header">
        <h2>Leitende</h2>
        <button type="button" class="primary-button" :disabled="!levels.items.length" @click="openModal({ kind: 'leader' })">
          Neu
        </button>
      </div>
      <input v-if="leaders.items.length" v-model="leaderSearch" class="list-search" type="search" placeholder="Leitende suchen …" />

      <div v-if="leaders.loading" class="group-empty" role="status">Leitende werden geladen …</div>
      <div v-else-if="leaders.error" class="resource-error" :class="{ pending: leaders.notImplemented }">
        <p>{{ leaders.notImplemented ? 'Die Liste der Leitenden ist im Backend noch nicht verfügbar (GET /leader).' : leaders.error }}</p>
        <button type="button" class="secondary-button" @click="loadLeaders">Erneut laden</button>
      </div>
      <div v-else class="user-list">
        <div v-for="leader in filteredLeaders" :key="leader.id" class="user-item">
          <div class="user-item-content">
            <strong>
              {{leader.scoutsName}}
              <span class="badge">{{ levelName(leader.LevelId) }}</span>
              <span v-if="leader.role === 'ADMIN'" class="badge badge-accent">Admin</span>
              <span v-if="leader.id === currentLeaderId" class="badge badge-muted">Du</span>
            </strong>
            <span>{{ leader.name }} {{leader.lastName}} · {{ leader.email }}</span>
          </div>
          <div class="item-actions">
            <button type="button" class="secondary-button user-edit-button" :disabled="busyId === leader.id" @click="openModal({ kind: 'leader', leader })">
              Bearbeiten
            </button>
            <button type="button" class="secondary-button user-edit-button danger" :disabled="busyId === leader.id || leader.id === currentLeaderId" @click="deleteLeader(leader)">
              Löschen
            </button>
          </div>
        </div>
        <p v-if="!filteredLeaders.length" class="group-empty">
          {{ leaderSearch ? 'Keine passenden Leitenden gefunden.' : 'Keine Leitenden vorhanden.' }}
        </p>
      </div>
      <p v-if="!levels.loading && !levels.items.length" class="form-hint">Erstellen Sie zuerst eine Stufe, bevor Sie Leitende hinzufügen.</p>
    </section>

    <!-- Levels -->
    <section v-else-if="activeTab === 'levels'" class="user-panel">
      <div class="user-panel-header">
        <h2>Stufen</h2>
        <button type="button" class="primary-button" @click="openModal({ kind: 'level' })">Neu</button>
      </div>

      <div v-if="levels.loading" class="group-empty" role="status">Stufen werden geladen …</div>
      <div v-else-if="levels.error" class="resource-error">
        <p>{{ levels.error }}</p>
        <button type="button" class="secondary-button" @click="loadLevels">Erneut laden</button>
      </div>
      <div v-else class="user-list">
        <div v-for="level in levels.items" :key="level.id" class="user-item">
          <div class="user-item-content">
            <strong>{{ level.name }}</strong>
            <span>
              <template v-if="!participants.error">{{ participantCountByLevel.get(level.id) ?? 0 }} Teilnehmende</template>
              <template v-if="!participants.error && !leaders.error"> · </template>
              <template v-if="!leaders.error">{{ leaderCountByLevel.get(level.id) ?? 0 }} Leitende</template>
            </span>
          </div>
          <div class="item-actions">
            <button type="button" class="secondary-button user-edit-button" :disabled="busyId === level.id" @click="openModal({ kind: 'level', level })">
              Umbenennen
            </button>
            <button
              type="button"
              class="secondary-button user-edit-button danger"
              :disabled="busyId === level.id || !!levelInUseReason(level)"
              :title="levelInUseReason(level) || undefined"
              @click="deleteLevel(level)"
            >
              Löschen
            </button>
          </div>
        </div>
        <p v-if="!levels.items.length" class="group-empty">Keine Stufen vorhanden.</p>
      </div>
    </section>

    <!-- Filters -->
    <section v-else class="user-panel">
      <div class="user-panel-header">
        <h2>Filter</h2>
        <button
          type="button"
          class="primary-button"
          :disabled="participants.loading || !!participants.error"
          @click="openFilterModal()"
        >
          Neu
        </button>
      </div>
      <div v-if="filters.loading" class="group-empty" role="status">Filter werden geladen …</div>
      <div v-else-if="filters.error" class="resource-error">
        <p>{{ filters.error }}</p>
        <button type="button" class="secondary-button" @click="loadFilters">Erneut laden</button>
      </div>
      <div v-else class="user-list">
        <div v-for="filter in sortedFilters" :key="filter.id" class="user-item">
          <div class="user-item-content">
            <strong>{{ filter.name }}</strong>
          </div>
          <div class="item-actions">
            <button
              type="button"
              class="secondary-button user-edit-button"
              :disabled="busyId === filter.id || participants.loading || !!participants.error"
              @click="openFilterModal(filter)"
            >
              Bearbeiten
            </button>
            <button
              type="button"
              class="secondary-button user-edit-button danger"
              :disabled="busyId === filter.id"
              @click="deleteFilter(filter)"
            >
              {{ busyId === filter.id ? 'Wird gelöscht …' : 'Löschen' }}
            </button>
          </div>
        </div>
        <p v-if="!filters.items.length" class="group-empty">Keine Filter vorhanden.</p>
      </div>
      <div v-if="participants.error" class="resource-error">
        <p>Teilnehmende konnten nicht geladen werden: {{ participants.error }}</p>
        <button type="button" class="secondary-button" @click="loadParticipants">Erneut laden</button>
      </div>
    </section>

    <FilterEditModal
      v-if="filterModal"
      :filter="filterModal.filter"
      :participants="participants.items"
      :levels="levels.items"
      @saved="onFilterSaved"
      @close="filterModal = null"
    />

    <!-- Modal -->
    <div v-if="modal" class="modal-backdrop" @click.self="closeModal">
      <section class="modal" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h2>{{ modalTitle }}</h2>
          <button type="button" class="modal-close" :disabled="saving" @click="closeModal">×</button>
        </div>

        <form class="activity-form" @submit.prevent="submitModal">
          <template v-if="modal.kind === 'level'">
            <label>Name <input v-model.trim="levelForm.name" required type="text" autofocus /></label>
          </template>

          <template v-else>
            <label>Name <input v-model.trim="leaderForm.name" required type="text" /></label>
            <label>Nachname <input v-model.trim="leaderForm.lastName" required type="text" /></label>
            <label>Pfadiname <input v-model.trim="leaderForm.scoutsName" required type="text" /></label>
            <label>E-Mail <input v-model.trim="leaderForm.email" required type="email" /></label>
            <label>Stufe
              <select v-model="leaderForm.LevelId" required>
                <option disabled value="">Stufe auswählen</option>
                <option v-for="level in levels.items" :key="level.id" :value="level.id">{{ level.name }}</option>
              </select>
            </label>
            <label>Rolle
              <select v-model="leaderForm.role" required :disabled="editingSelf">
                <option v-for="option in roleOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
              </select>
              <small v-if="editingSelf" class="form-hint">Sie können Ihre eigene Rolle nicht ändern.</small>
              <small v-else-if="leaderForm.role === 'ADMIN'" class="form-hint">Admins können Leitende und Stufen verwalten.</small>
            </label>
            <label v-if="!modal.leader">Passwort
              <input v-model="leaderForm.password" required type="password" :minlength="MIN_PASSWORD_LENGTH" autocomplete="new-password" />
              <small class="form-hint">Mindestens {{ MIN_PASSWORD_LENGTH }} Zeichen. Die Anmeldung erfolgt mit der E-Mail-Adresse.</small>
            </label>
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
