<script setup lang="ts">
import { ref } from 'vue'

/** Attributes like `autocomplete`, `required` or `@blur` go to the inner input, not the wrapper. */
defineOptions({ inheritAttrs: false })

const model = defineModel<string>({ required: true })
const visible = ref(false)
</script>

<template>
  <div class="password-input">
    <input v-model="model" v-bind="$attrs" :type="visible ? 'text' : 'password'" />
    <button
      type="button"
      class="password-toggle"
      :aria-label="visible ? 'Passwort verbergen' : 'Passwort anzeigen'"
      :title="visible ? 'Passwort verbergen' : 'Passwort anzeigen'"
      :aria-pressed="visible"
      @click="visible = !visible"
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <template v-if="visible">
          <path d="M3 3l18 18" />
          <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
          <path d="M9.9 5.1A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2" />
          <path d="M6.6 6.6C3.7 8.5 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6" />
        </template>
        <template v-else>
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
          <circle cx="12" cy="12" r="3" />
        </template>
      </svg>
    </button>
  </div>
</template>
