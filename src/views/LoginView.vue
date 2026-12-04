<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { saveAuthData } from '../auth'
import { redirectTarget } from '../routing'
import PasswordInput from '../components/PasswordInput.vue'

const route = useRoute()
const router = useRouter()

const apiBaseUrl = (import.meta.env.VITE_BACKEND_URL || '').replace(/\/$/, '')
const username = ref('')
const password = ref('')
const loading = ref(false)
const errorMessage = ref('')

async function login() {
  loading.value = true
  errorMessage.value = ''

  try {
    const response = await fetch(`${apiBaseUrl}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: username.value,
        password: password.value,
      }),
    })

    if (!response.ok) {
      throw new Error(response.status === 401
        ? 'Benutzername oder Passwort ist falsch.'
        : 'Die Anmeldung konnte nicht durchgeführt werden.')
    }

    const authData = await response.json()
    if (!authData.sub || !authData.leaderId || !authData.token || !authData.role) {
      throw new Error('Die Antwort des Servers enthält unvollständige Anmeldedaten.')
    }

    saveAuthData(authData)
    await router.replace(redirectTarget(route.query.redirect))
  } catch (error) {
    errorMessage.value = error instanceof TypeError
      ? 'Der Server ist momentan nicht erreichbar.'
      : error instanceof Error
        ? error.message
        : 'Die Anmeldung konnte nicht durchgeführt werden.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <main class="auth-shell">
    <section class="auth-card">
      <p class="eyebrow">Leiterbereich</p>
      <h1>Anmelden</h1>
      <p class="auth-intro">Melden Sie sich an, um Aktivitäten und Teilnehmende zu verwalten.</p>

      <form class="auth-form" @submit.prevent="login">
        <label>
          Benutzername
          <input v-model.trim="username" required type="text" autocomplete="username" />
        </label>
        <label>
          Passwort
          <PasswordInput v-model="password" required autocomplete="current-password" />
        </label>
        <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>
        <button type="submit" class="primary-button" :disabled="loading">
          {{ loading ? 'Anmeldung läuft …' : 'Anmelden' }}
        </button>
      </form>
    </section>
  </main>
</template>
