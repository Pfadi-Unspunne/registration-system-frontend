<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { fetchWithAuth, getAuthData, isAdmin } from "../auth";

const router = useRouter();

interface Activity {
  id: string;
  name: string;
  description: string;
  startDate: string;
  endDate: string;
  LevelId: string;
  leaderId: string;
}

interface Participant {
  id: string;
  name: string;
  lastName: string;
  scoutsName: string;
  email: string;
  registered?: boolean | null;
  comment?: string | null;
}

interface ParticipantComment {
  text: string;
  participants: Participant[];
}

interface Level {
  id: string;
  name: string;
}

interface Filter {
  id: string;
  name: string;
}

interface ActivityParticipant {
  id: string;
  name: string;
  lastName: string;
  scoutsName: string;
  email: string;
}

const apiBaseUrl = (import.meta.env.VITE_BACKEND_URL || "").replace(/\/$/, "");
const activities = ref<Activity[]>([]);
const levels = ref<Level[]>([]);
const availableParticipants = ref<ActivityParticipant[]>([]);
const filters = ref<Filter[]>([]);
const selectedActivity = ref<Activity | null>(null);
const participants = ref<Participant[]>([]);
const loading = ref(true);
const participantsLoading = ref(false);
const errorMessage = ref("");
const participantsError = ref("");
const isCreateModalOpen = ref(false);
const creatingActivity = ref(false);
const createActivityError = ref("");
const levelsLoading = ref(false);
const levelsError = ref("");
const filtersError = ref("");
const participantSearch = ref("");
const filterSearch = ref("");
const addingFilter = ref(false);
const newActivity = ref({
  name: "",
  description: "",
  startDate: "",
  startTime: "",
  endDate: "",
  endTime: "",
  LevelId: "",
  participantIds: [] as string[],
});

const filteredParticipants = computed(() => {
  const search = participantSearch.value.trim().toLocaleLowerCase();
  if (!search) return [];

  return availableParticipants.value.filter((participant) =>
    `${participant.name} ${participant.lastName} ${participant.scoutsName} ${participant.email}`
      .toLocaleLowerCase()
      .includes(search),
  );
});

const filteredFilters = computed(() => {
  const search = filterSearch.value.trim().toLocaleLowerCase();
  if (!search) return [];

  return filters.value.filter((filter) =>
    filter.name.toLocaleLowerCase().includes(search),
  );
});

const selectedParticipants = computed(() =>
  newActivity.value.participantIds
    .map((id) =>
      availableParticipants.value.find((participant) => participant.id === id),
    )
    .filter(
      (participant): participant is ActivityParticipant =>
        participant !== undefined,
    ),
);

watch(
  () => newActivity.value.startDate,
  (startDate, previousStartDate) => {
    if (
      !newActivity.value.endDate ||
      newActivity.value.endDate === previousStartDate
    ) {
      newActivity.value.endDate = startDate;
    }
  },
);

type ParticipantGroup = "registered" | "unregistered" | "comments";

const expandedGroups = ref<Record<ParticipantGroup, boolean>>({
  registered: false,
  unregistered: false,
  comments: false,
});

function toggleGroup(group: ParticipantGroup) {
  expandedGroups.value[group] = !expandedGroups.value[group];
}

const registeredParticipants = () =>
  participants.value.filter((participant) => participant.registered === true);

const unregisteredParticipants = () =>
  participants.value.filter((participant) => participant.registered !== true);

/** Siblings share one comment; identical texts (ignoring case and spacing) are shown once. */
const participantComments = computed<ParticipantComment[]>(() => {
  const byText = new Map<string, ParticipantComment>();
  for (const participant of participants.value) {
    const text = participant.comment?.trim();
    if (!text) continue;
    const key = text.replace(/\s+/g, " ").toLocaleLowerCase();
    const entry = byText.get(key);
    if (entry) entry.participants.push(participant);
    else byText.set(key, { text, participants: [participant] });
  }
  return [...byText.values()];
});

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("de-DE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
}

async function loadActivities() {
  try {
    const response = await fetchWithAuth(`${apiBaseUrl}/activity`);
    if (!response.ok) {
      throw new Error("Die Aktivitäten konnten nicht geladen werden.");
    }
    activities.value = (await response.json()) as Activity[];
  } catch (error) {
    errorMessage.value =
      error instanceof Error
        ? error.message
        : "Die Aktivitäten konnten nicht geladen werden.";
  } finally {
    loading.value = false;
  }
}

async function loadLevels() {
  levelsLoading.value = true;
  levelsError.value = "";

  try {
    const response = await fetchWithAuth(`${apiBaseUrl}/level`);
    if (!response.ok) {
      throw new Error("Die Stufen konnten nicht geladen werden.");
    }
    levels.value = (await response.json()) as Level[];
  } catch (error) {
    levelsError.value =
      error instanceof Error
        ? error.message
        : "Die Stufen konnten nicht geladen werden.";
  } finally {
    levelsLoading.value = false;
  }
}

async function loadActivityParticipants() {
  try {
    const response = await fetchWithAuth(`${apiBaseUrl}/participant`);
    if (!response.ok)
      throw new Error("Die Teilnehmenden konnten nicht geladen werden.");
    availableParticipants.value =
      (await response.json()) as ActivityParticipant[];
  } catch (error) {
    participantsError.value =
      error instanceof Error
        ? error.message
        : "Die Teilnehmenden konnten nicht geladen werden.";
  }
}

async function loadFilters() {
  try {
    const response = await fetchWithAuth(`${apiBaseUrl}/filter`);
    if (!response.ok)
      throw new Error("Die Filter konnten nicht geladen werden.");
    filters.value = (await response.json()) as Filter[];
  } catch (error) {
    filtersError.value =
      error instanceof Error
        ? error.message
        : "Die Filter konnten nicht geladen werden.";
  }
}

function openCreateModal() {
  createActivityError.value = "";
  participantSearch.value = "";
  filterSearch.value = "";
  isCreateModalOpen.value = true;
}

function goToUsers() {
  router.push({ name: "users" });
}

function goToAdmin() {
  router.push({ name: "admin" });
}
function closeCreateModal() {
  if (!creatingActivity.value) {
    isCreateModalOpen.value = false;
  }
}

function toggleParticipant(participantId: string) {
  const participantIds = newActivity.value.participantIds;
  newActivity.value.participantIds = participantIds.includes(participantId)
    ? participantIds.filter((id) => id !== participantId)
    : [...participantIds, participantId];
  participantSearch.value = "";
}

function removeParticipant(participantId: string) {
  newActivity.value.participantIds = newActivity.value.participantIds.filter(
    (id) => id !== participantId,
  );
}

async function addFilterParticipants(filter: Filter) {
  if (addingFilter.value) return;

  addingFilter.value = true;
  createActivityError.value = "";

  try {
    const response = await fetchWithAuth(
      `${apiBaseUrl}/participant?filter=${encodeURIComponent(filter.id)}`,
    );
    if (!response.ok)
      throw new Error("Die Filter-Teilnehmenden konnten nicht geladen werden.");

    const filterParticipants = (await response.json()) as ActivityParticipant[];
    const participantIds = new Set(newActivity.value.participantIds);
    filterParticipants.forEach((participant) =>
      participantIds.add(participant.id),
    );
    newActivity.value.participantIds = [...participantIds];
    filterSearch.value = "";
  } catch (error) {
    createActivityError.value =
      error instanceof Error
        ? error.message
        : "Die Filter-Teilnehmenden konnten nicht geladen werden.";
  } finally {
    addingFilter.value = false;
  }
}

function toIsoDate(dateValue: string, timeValue: string, label: string) {
  const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(dateValue);
  const timeMatch = /^([01]\d|2[0-3]):[0-5]\d$/.exec(timeValue);
  if (!match || !timeMatch) {
    throw new Error(
      `Bitte geben Sie ${label} im Format TT.MM.JJJJ und die Uhrzeit an.`,
    );
  }

  const [, day, month, year] = match;
  const date = new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(timeValue.slice(0, 2)),
    Number(timeValue.slice(3, 5)),
  );

  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== Number(year) ||
    date.getMonth() !== Number(month) - 1 ||
    date.getDate() !== Number(day)
  ) {
    throw new Error(`Bitte geben Sie für ${label} ein gültiges Datum an.`);
  }

  return date.toISOString();
}

async function createActivity() {
  createActivityError.value = "";
  creatingActivity.value = true;

  try {
    if (
      !newActivity.value.LevelId &&
      !newActivity.value.participantIds.length
    ) {
      throw new Error(
        "Wählen Sie eine Stufe, einzelne Teilnehmende oder einen Filter aus.",
      );
    }

    const startDate = toIsoDate(
      newActivity.value.startDate,
      newActivity.value.startTime,
      "den Beginn",
    );
    const endDate = toIsoDate(
      newActivity.value.endDate,
      newActivity.value.endTime,
      "das Ende",
    );
    const response = await fetchWithAuth(`${apiBaseUrl}/activity`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: newActivity.value.name,
        description: newActivity.value.description,
        ...(newActivity.value.LevelId
          ? { LevelId: newActivity.value.LevelId }
          : {}),
        ...(newActivity.value.participantIds.length
          ? { participantIds: newActivity.value.participantIds }
          : {}),
        leaderId: getAuthData()?.leaderId,
        startDate,
        endDate,
      }),
    });

    if (!response.ok) {
      throw new Error("Die Aktivität konnte nicht erstellt werden.");
    }

    newActivity.value = {
      name: "",
      description: "",
      startDate: "",
      startTime: "",
      endDate: "",
      endTime: "",
      LevelId: "",
      participantIds: [],
    };
    isCreateModalOpen.value = false;
    await loadActivities();
  } catch (error) {
    createActivityError.value =
      error instanceof TypeError
        ? "Der Server ist momentan nicht erreichbar."
        : error instanceof Error
          ? error.message
          : "Die Aktivität konnte nicht erstellt werden.";
  } finally {
    creatingActivity.value = false;
  }
}

const dashboardGrid = ref<HTMLElement | null>(null);

function scrollPanelIntoView() {
  const panel = dashboardGrid.value;
  if (panel && panel.getBoundingClientRect().top < 0) {
    panel.scrollIntoView({ block: "start", behavior: "smooth" });
  }
}

function closeActivity() {
  selectedActivity.value = null;
  participants.value = [];
  participantsError.value = "";
  participantsLoading.value = false;
  nextTick(scrollPanelIntoView);
}

async function selectActivity(activity: Activity) {
  selectedActivity.value = activity;
  nextTick(scrollPanelIntoView);
  expandedGroups.value = { registered: false, unregistered: false, comments: false };
  participants.value = [];
  participantsError.value = "";
  participantsLoading.value = true;

  try {
    const response = await fetchWithAuth(
      `${apiBaseUrl}/activity/${encodeURIComponent(activity.id)}/participands`,
    );
    if (!response.ok) {
      throw new Error("Die Teilnehmenden konnten nicht geladen werden.");
    }
    const loaded = (await response.json()) as Participant[];
    if (selectedActivity.value?.id === activity.id) participants.value = loaded;
  } catch (error) {
    if (selectedActivity.value?.id !== activity.id) return;
    participantsError.value =
      error instanceof Error
        ? error.message
        : "Die Teilnehmenden konnten nicht geladen werden.";
  } finally {
    if (selectedActivity.value?.id === activity.id) participantsLoading.value = false;
  }
}

loadActivities();
loadLevels();
loadActivityParticipants();
loadFilters();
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
          <button
            v-if="isAdmin()"
            type="button"
            class="secondary-button"
            title="Admin-Bereich"
            aria-label="Admin-Bereich"
            @click="goToAdmin"
          >
            &#9881;
          </button>
        </div>
        <p class="dashboard-intro">
          Übersicht über laufende Aktivitäten und angemeldete Teilnehmende.
        </p>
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

    <div v-else ref="dashboardGrid" class="dashboard-grid" :class="{ 'has-selection': selectedActivity }">
      <section class="activity-panel" aria-labelledby="activity-list-title">
        <h2 id="activity-list-title">Aktive Aktivitäten</h2>
        <div class="activity-list">
          <button v-for="activity in activities" :key="activity.id" type="button" class="activity-item"
            :class="{ selected: selectedActivity?.id === activity.id }" @click="selectActivity(activity)">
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
          <button type="button" class="panel-back-button" @click="closeActivity">
            <span aria-hidden="true">←</span> Alle Aktivitäten
          </button>
          <div class="panel-heading">
            <div>
              <p class="summary-label">Ausgewählte Aktivität</p>
              <h2 id="participant-list-title">{{ selectedActivity.name }}</h2>
            </div>
            <span class="participant-count">{{ registeredParticipants().length }} angemeldet</span>
          </div>
          <p class="activity-description">{{ selectedActivity.description }}</p>

          <div v-if="participantsLoading" class="panel-status" role="status">
            Teilnehmende werden geladen …
          </div>
          <div v-else-if="participantsError" class="panel-status dashboard-error" role="alert">
            {{ participantsError }}
          </div>
          <div v-else-if="!participants.length" class="panel-status">
            Keine Teilnehmenden angemeldet.
          </div>
          <div v-else class="participant-groups">
            <section class="participant-group">
              <h3 class="group-heading">
                <button type="button" class="group-toggle" :aria-expanded="expandedGroups.registered"
                  aria-controls="group-registered" @click="toggleGroup('registered')">
                  <span class="group-title">
                    <span class="group-chevron" :class="{ open: expandedGroups.registered }" aria-hidden="true">▸</span>
                    Angemeldet
                  </span>
                  <span class="group-count">{{ registeredParticipants().length }}</span>
                </button>
              </h3>
              <template v-if="expandedGroups.registered">
                <div v-if="registeredParticipants().length" id="group-registered" class="participant-table">
                  <div v-for="participant in registeredParticipants()" :key="participant.id"
                    class="dashboard-participant">
                    <div class="avatar" aria-hidden="true">
                      {{ participant.name.charAt(0)
                      }}{{ participant.lastName.charAt(0) }}
                    </div>
                    <div>
                      <strong>{{ participant.name }} {{ participant.lastName }}</strong>
                      <span>{{ participant.scoutsName }}</span>
                    </div>
                  </div>
                </div>
                <p v-else id="group-registered" class="group-empty">Noch niemand angemeldet.</p>
              </template>
            </section>

            <div class="participant-divider" role="separator"></div>

            <section class="participant-group">
              <h3 class="group-heading">
                <button type="button" class="group-toggle" :aria-expanded="expandedGroups.unregistered"
                  aria-controls="group-unregistered" @click="toggleGroup('unregistered')">
                  <span class="group-title">
                    <span class="group-chevron" :class="{ open: expandedGroups.unregistered }" aria-hidden="true">▸</span>
                    Noch nicht angemeldet
                  </span>
                  <span class="group-count">{{ unregisteredParticipants().length }}</span>
                </button>
              </h3>
              <template v-if="expandedGroups.unregistered">
                <div v-if="unregisteredParticipants().length" id="group-unregistered" class="participant-table">
                  <div v-for="participant in unregisteredParticipants()" :key="participant.id"
                    class="dashboard-participant">
                    <div class="avatar muted-avatar" aria-hidden="true">
                      {{ participant.name.charAt(0)
                      }}{{ participant.lastName.charAt(0) }}
                    </div>
                    <div>
                      <strong>{{ participant.name }} {{ participant.lastName }}</strong>
                      <span>{{ participant.scoutsName }}</span>
                    </div>
                  </div>
                </div>
                <p v-else id="group-unregistered" class="group-empty">
                  Alle Teilnehmenden sind angemeldet.
                </p>
              </template>
            </section>

            <template v-if="participantComments.length">
              <div class="participant-divider" role="separator"></div>

              <section class="participant-group">
                <h3 class="group-heading">
                  <button type="button" class="group-toggle" :aria-expanded="expandedGroups.comments"
                    aria-controls="group-comments" @click="toggleGroup('comments')">
                    <span class="group-title">
                      <span class="group-chevron" :class="{ open: expandedGroups.comments }" aria-hidden="true">▸</span>
                      Bemerkungen
                    </span>
                    <span class="group-count">{{ participantComments.length }}</span>
                  </button>
                </h3>
                <ul v-if="expandedGroups.comments" id="group-comments" class="activity-comment-list">
                  <li v-for="entry in participantComments" :key="entry.text" class="activity-comment">
                    <p class="activity-comment-text">{{ entry.text }}</p>
                    <div class="activity-comment-children" aria-label="Betrifft">
                      <span v-for="participant in entry.participants" :key="participant.id" class="badge"
                        :title="participant.scoutsName || undefined">
                        {{ participant.name }} {{ participant.lastName }}
                      </span>
                    </div>
                  </li>
                </ul>
              </section>
            </template>
          </div>
        </template>
        <div v-else class="panel-placeholder">
          <span class="placeholder-icon" aria-hidden="true">☰</span>
          <h2>Aktivität auswählen</h2>
          <p>
            Wählen Sie links eine Aktivität aus, um ihre Teilnehmenden zu sehen.
          </p>
        </div>
      </section>
    </div>

    <div v-if="isCreateModalOpen" class="modal-backdrop" @click.self="closeCreateModal">
      <section class="modal" role="dialog" aria-modal="true" aria-labelledby="create-activity-title">
        <div class="modal-header">
          <div>
            <p class="eyebrow">Leiterbereich</p>
            <h2 id="create-activity-title">Neue Aktivität</h2>
          </div>
          <button type="button" class="modal-close" aria-label="Dialog schließen" :disabled="creatingActivity"
            @click="closeCreateModal">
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
                <input v-model="newActivity.startDate" required type="text" inputmode="numeric"
                  pattern="\d{2}\.\d{2}\.\d{4}" placeholder="TT.MM.JJJJ" aria-label="Beginn Datum" />
                <input v-model="newActivity.startTime" required type="text" inputmode="numeric"
                  pattern="([01]\d|2[0-3]):[0-5]\d" placeholder="HH:mm" aria-label="Beginn Uhrzeit" />
              </div>
            </label>
            <label>
              Ende
              <div class="date-time-inputs">
                <input v-model="newActivity.endDate" required type="text" inputmode="numeric"
                  pattern="\d{2}\.\d{2}\.\d{4}" placeholder="TT.MM.JJJJ" aria-label="Ende Datum" />
                <input v-model="newActivity.endTime" required type="text" inputmode="numeric"
                  pattern="([01]\d|2[0-3]):[0-5]\d" placeholder="HH:mm" aria-label="Ende Uhrzeit" />
              </div>
            </label>
          </div>
          <div class="date-fields">
            <label>
              Stufe (optional)
              <select v-model="newActivity.LevelId" :disabled="levelsLoading || !!levelsError">
                <option disabled value="">
                  {{
                    levelsLoading
                      ? "Stufen werden geladen …"
                      : "Keine Stufe ausgewählt"
                  }}
                </option>
                <option v-for="level in levels" :key="level.id" :value="level.id">
                  {{ level.name }}
                </option>
              </select>
              <span v-if="levelsError" class="field-error">{{
                levelsError
                }}</span>
            </label>
          </div>
          <label class="participant-search-field">
            Einzelne Teilnehmende
            <input v-model.trim="participantSearch" type="search" placeholder="Teilnehmende suchen …" />
            <div v-if="participantSearch" class="participant-search-results">
              <button v-for="participant in filteredParticipants" :key="participant.id" type="button"
                class="participant-search-option" :disabled="newActivity.participantIds.includes(participant.id)"
                @click="toggleParticipant(participant.id)">
                <strong>{{ participant.name }} {{ participant.lastName }}</strong>
                <span>{{ participant.scoutsName }} · {{ participant.email }}</span>
              </button>
              <span v-if="!filteredParticipants.length" class="selected-parents-empty">
                Keine passenden Teilnehmenden gefunden.
              </span>
            </div>
          </label>
          <label class="filter-search-field">
            Filter
            <input v-model.trim="filterSearch" type="search" placeholder="Filter suchen …" />
            <div v-if="filterSearch" class="filter-search-results">
              <button v-for="filter in filteredFilters" :key="filter.id" type="button" class="participant-search-option"
                :disabled="addingFilter" @click="addFilterParticipants(filter)">
                <strong>{{ filter.name }}</strong>
                <span>{{
                  addingFilter
                    ? "Teilnehmende werden hinzugefügt …"
                    : "Teilnehmende hinzufügen"
                }}</span>
              </button>
              <span v-if="!filteredFilters.length" class="selected-parents-empty">
                Keine passenden Filter gefunden.
              </span>
            </div>
            <span v-if="filtersError" class="field-error">{{
              filtersError
              }}</span>
          </label>
          <div v-if="selectedParticipants.length" class="selected-parent-list">
            <span v-for="participant in selectedParticipants" :key="participant.id" class="selected-parent">
              {{ participant.name }} {{ participant.lastName }}
              <button type="button" :aria-label="`${participant.name} ${participant.lastName} entfernen`"
                @click="removeParticipant(participant.id)">
                ×
              </button>
            </span>
          </div>
          <p v-if="createActivityError" class="form-error" role="alert">
            {{ createActivityError }}
          </p>
          <div class="modal-actions">
            <button type="button" class="secondary-button" :disabled="creatingActivity" @click="closeCreateModal">
              Abbrechen
            </button>
            <button type="submit" class="primary-button" :disabled="creatingActivity">
              {{ creatingActivity ? "Wird erstellt …" : "Aktivität erstellen" }}
            </button>
          </div>
        </form>
      </section>
    </div>
  </main>
</template>
