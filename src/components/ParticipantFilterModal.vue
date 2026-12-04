<script lang="ts">
export type ParticipantFilter =
  | { type: 'level'; id: string; name: string }
  | { type: 'filter'; id: string; name: string; participantIds: Set<string> }
</script>

<script setup lang="ts">
import { ref } from 'vue'
import type { Level } from '../api/admin'
import { participantApi, type Filter } from '../api/people'

const props = defineProps<{
  levels: Level[]
  filters: Filter[]
  filtersError?: string
  current: ParticipantFilter | null
}>()

const emit = defineEmits<{
  apply: [filter: ParticipantFilter]
  clear: []
  close: []
}>()

type FilterType = ParticipantFilter['type']

const type = ref<FilterType>(props.current?.type ?? 'level')
const selectedId = ref(props.current?.id ?? '')
const applying = ref(false)
const error = ref('')

function setType(next: FilterType) {
  if (type.value === next) return
  type.value = next
  selectedId.value = ''
  error.value = ''
}

function close() {
  if (!applying.value) emit('close')
}

async function apply() {
  const id = selectedId.value
  if (!id) return

  if (type.value === 'level') {
    const name = props.levels.find((level) => level.id === id)?.name ?? id
    emit('apply', { type: 'level', id, name })
    return
  }

  applying.value = true
  error.value = ''
  try {
    const participants = await participantApi.listByFilter(id)
    emit('apply', {
      type: 'filter',
      id,
      name: props.filters.find((filter) => filter.id === id)?.name ?? id,
      participantIds: new Set(participants.map((participant) => participant.id)),
    })
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Der Filter konnte nicht angewendet werden.'
  } finally {
    applying.value = false
  }
}
</script>

<template>
  <div class="modal-backdrop" @click.self="close">
    <section class="modal" role="dialog" aria-modal="true" aria-labelledby="participant-filter-title">
      <div class="modal-header">
        <h2 id="participant-filter-title">Teilnehmende filtern</h2>
        <button type="button" class="modal-close" aria-label="Dialog schließen" :disabled="applying" @click="close">
          ×
        </button>
      </div>

      <form class="activity-form" @submit.prevent="apply">
        <div class="filter-type-toggle" role="radiogroup" aria-label="Filtern nach">
          <button
            type="button"
            role="radio"
            :aria-checked="type === 'level'"
            :class="type === 'level' ? 'primary-button' : 'secondary-button'"
            :disabled="applying"
            @click="setType('level')"
          >
            Stufe
          </button>
          <button
            type="button"
            role="radio"
            :aria-checked="type === 'filter'"
            :class="type === 'filter' ? 'primary-button' : 'secondary-button'"
            :disabled="applying"
            @click="setType('filter')"
          >
            Filter
          </button>
        </div>

        <label v-if="type === 'level'">
          Stufe
          <select v-model="selectedId" required>
            <option disabled value="">Stufe auswählen</option>
            <option v-for="level in levels" :key="level.id" :value="level.id">{{ level.name }}</option>
          </select>
        </label>
        <label v-else>
          Filter
          <select v-model="selectedId" required :disabled="!!filtersError || applying">
            <option disabled value="">
              {{ filters.length ? 'Filter auswählen' : 'Keine Filter vorhanden' }}
            </option>
            <option v-for="filter in filters" :key="filter.id" :value="filter.id">{{ filter.name }}</option>
          </select>
          <span v-if="filtersError" class="field-error">{{ filtersError }}</span>
        </label>

        <p v-if="error" class="form-error" role="alert">{{ error }}</p>

        <div class="modal-actions">
          <button v-if="current" type="button" class="secondary-button" :disabled="applying" @click="emit('clear')">
            Filter entfernen
          </button>
          <button type="submit" class="primary-button" :disabled="applying || !selectedId">
            {{ applying ? 'Wird angewendet …' : 'Anwenden' }}
          </button>
        </div>
      </form>
    </section>
  </div>
</template>
