<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Level } from '../api/admin'
import { filterApi, participantApi, type Filter, type Participant } from '../api/people'

const props = defineProps<{
  /** The filter to edit; omitted when creating a new one. */
  filter?: Filter
  participants: Participant[]
  levels: Level[]
}>()

const emit = defineEmits<{
  saved: [message: string]
  close: []
}>()

const name = ref(props.filter?.name ?? '')
const memberIds = ref<string[]>([])
const search = ref('')
const loadingMembers = ref(!!props.filter)
/** Saving without the current members would wipe the filter's assignments. */
const membersLoadFailed = ref(false)
const saving = ref(false)
const error = ref('')

const busy = computed(() => loadingMembers.value || saving.value)
const canSave = computed(() => !busy.value && !membersLoadFailed.value)

const levelName = (id: string) => props.levels.find((level) => level.id === id)?.name ?? '–'
const byName = (a: Participant, b: Participant) =>
  a.lastName.localeCompare(b.lastName) || a.name.localeCompare(b.name)

/** Every search word has to appear somewhere in the participant's text. */
function matches(participant: Participant, text: string) {
  const haystack =
    `${participant.name} ${participant.lastName} ${participant.scoutsName} ${participant.email}`
      .toLocaleLowerCase()
  return text
    .toLocaleLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word))
}

const searchResults = computed(() =>
  search.value
    ? props.participants.filter((participant) => matches(participant, search.value)).sort(byName)
    : [],
)

const members = computed(() =>
  memberIds.value
    .map((id) => props.participants.find((participant) => participant.id === id))
    .filter((participant): participant is Participant => participant !== undefined)
    .sort(byName),
)

function addMember(id: string) {
  if (!memberIds.value.includes(id)) memberIds.value = [...memberIds.value, id]
  search.value = ''
}

function removeMember(id: string) {
  memberIds.value = memberIds.value.filter((memberId) => memberId !== id)
}

async function loadMembers() {
  if (!props.filter) return
  loadingMembers.value = true
  membersLoadFailed.value = false
  error.value = ''
  try {
    const assigned = await participantApi.listByFilter(props.filter.id)
    memberIds.value = assigned.map((participant) => participant.id)
  } catch (err) {
    membersLoadFailed.value = true
    error.value = err instanceof Error ? err.message : 'Die Zuordnungen konnten nicht geladen werden.'
  } finally {
    loadingMembers.value = false
  }
}

function close() {
  if (!saving.value) emit('close')
}

async function save() {
  if (!canSave.value) return

  saving.value = true
  error.value = ''
  const payload = { name: name.value, participantIds: memberIds.value }
  try {
    if (props.filter) {
      await filterApi.update(props.filter.id, payload)
      emit('saved', `Filter „${payload.name}“ wurde gespeichert.`)
    } else {
      await filterApi.create(payload)
      emit('saved', `Filter „${payload.name}“ wurde erstellt.`)
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Der Filter konnte nicht gespeichert werden.'
  } finally {
    saving.value = false
  }
}

loadMembers()
</script>

<template>
  <div class="modal-backdrop" @click.self="close">
    <section class="modal" role="dialog" aria-modal="true" aria-labelledby="filter-edit-title">
      <div class="modal-header">
        <h2 id="filter-edit-title">{{ filter ? 'Filter bearbeiten' : 'Filter erstellen' }}</h2>
        <button type="button" class="modal-close" aria-label="Dialog schließen" :disabled="saving" @click="close">
          ×
        </button>
      </div>

      <form class="activity-form" @submit.prevent="save">
        <label>Name <input v-model.trim="name" required type="text" :disabled="saving" /></label>

        <p v-if="loadingMembers" class="group-empty" role="status">Zuordnungen werden geladen …</p>
        <div v-else-if="membersLoadFailed" class="resource-error">
          <p>{{ error }}</p>
          <button type="button" class="secondary-button" @click="loadMembers">Erneut laden</button>
        </div>
        <template v-else>
          <label class="parent-search-field">Teilnehmende hinzufügen
            <input
              v-model.trim="search"
              type="search"
              placeholder="Teilnehmende suchen …"
              :disabled="saving"
            />
            <div v-if="search" class="parent-search-results">
              <button
                v-for="participant in searchResults"
                :key="participant.id"
                type="button"
                class="parent-search-option"
                :disabled="memberIds.includes(participant.id)"
                @click="addMember(participant.id)"
              >
                <strong>{{ participant.name }} {{ participant.lastName }}</strong>
                <span>{{ participant.scoutsName }} · {{ levelName(participant.LevelId) }}</span>
              </button>
              <span v-if="!searchResults.length" class="selected-parents-empty">
                Keine passenden Teilnehmenden gefunden.
              </span>
            </div>
          </label>

          <div class="member-section">
            <p class="member-heading">
              Zugewiesene Teilnehmende
              <span class="badge">{{ members.length }}</span>
            </p>
            <div v-if="members.length" class="member-list">
              <div v-for="participant in members" :key="participant.id" class="member-row">
                <span class="member-row-content">
                  <strong>{{ participant.name }} {{ participant.lastName }}</strong>
                  <small>{{ participant.scoutsName }} · {{ levelName(participant.LevelId) }}</small>
                </span>
                <button
                  type="button"
                  class="secondary-button user-edit-button danger"
                  :aria-label="`${participant.name} ${participant.lastName} entfernen`"
                  :disabled="saving"
                  @click="removeMember(participant.id)"
                >
                  Entfernen
                </button>
              </div>
            </div>
            <p v-else class="group-empty">Noch keine Teilnehmenden zugewiesen.</p>
          </div>
        </template>

        <p v-if="error && !membersLoadFailed" class="form-error" role="alert">{{ error }}</p>
        <div class="modal-actions">
          <button type="button" class="secondary-button" :disabled="saving" @click="close">Abbrechen</button>
          <button type="submit" class="primary-button" :disabled="!canSave">
            {{ saving ? 'Wird gespeichert …' : filter ? 'Speichern' : 'Erstellen' }}
          </button>
        </div>
      </form>
    </section>
  </div>
</template>
