<script setup lang="ts">
import { computed, ref } from 'vue'
import { MIN_PASSWORD_LENGTH } from '../api/admin'
import PasswordInput from '../components/PasswordInput.vue'

const props = defineProps<{ token: string }>()

const apiBaseUrl = (import.meta.env.VITE_BACKEND_URL || '').replace(/\/$/, '')
const password = ref('')
const passwordRepeat = ref('')
/** Only show the mismatch hint once the second field has been left or the form submitted. */
const repeatTouched = ref(false)
const saving = ref(false)
const errorMessage = ref('')
const done = ref(false)

const tooShort = computed(() => password.value.length > 0 && password.value.length < MIN_PASSWORD_LENGTH)
const mismatch = computed(() => passwordRepeat.value.length > 0 && password.value !== passwordRepeat.value)

async function submit() {
  repeatTouched.value = true
  errorMessage.value = ''
  if (password.value.length < MIN_PASSWORD_LENGTH || password.value !== passwordRepeat.value) return

  saving.value = true
  try {
    const response = await fetch(`${apiBaseUrl}/user`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: props.token, password: password.value }),
    })

    if (response.status === 409) {
      throw new Error(
        'Für dieses Konto wurde bereits ein Passwort festgelegt. Melden Sie sich mit Ihrer E-Mail-Adresse an.',
      )
    }

    if (!response.ok) {
      throw new Error(
        response.status >= 400 && response.status < 500
          ? 'Dieser Link ist ungültig oder abgelaufen. Bitten Sie eine Administratorin oder einen Administrator, Ihnen eine neue Einladung zu senden.'
          : 'Das Passwort konnte nicht gespeichert werden. Bitte versuchen Sie es später erneut.',
      )
    }

    password.value = ''
    passwordRepeat.value = ''
    done.value = true
  } catch (error) {
    errorMessage.value = error instanceof TypeError
      ? 'Der Server ist momentan nicht erreichbar.'
      : error instanceof Error
        ? error.message
        : 'Das Passwort konnte nicht gespeichert werden.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <main class="auth-shell">
    <section class="auth-card">
      <p class="eyebrow">Leiterbereich</p>

      <template v-if="done">
        <h1>Passwort gespeichert</h1>
        <p class="auth-intro">
          Ihr Konto ist jetzt aktiv. Melden Sie sich mit Ihrer E-Mail-Adresse und dem neuen Passwort an.
        </p>
        <RouterLink :to="{ name: 'login' }" class="primary-button auth-link-button">Zur Anmeldung</RouterLink>
      </template>

      <template v-else>
        <h1>Passwort festlegen</h1>
        <p class="auth-intro">
          Legen Sie ein Passwort für Ihr Konto fest. Es muss mindestens {{ MIN_PASSWORD_LENGTH }} Zeichen lang sein.
        </p>

        <form class="auth-form" novalidate @submit.prevent="submit">
          <label>
            Passwort
            <PasswordInput
              v-model="password"
              required
              autocomplete="new-password"
              :minlength="MIN_PASSWORD_LENGTH"
              :aria-invalid="tooShort"
            />
            <span v-if="tooShort" class="field-error">
              Noch {{ MIN_PASSWORD_LENGTH - password.length }} Zeichen.
            </span>
          </label>
          <label>
            Passwort wiederholen
            <PasswordInput
              v-model="passwordRepeat"
              required
              autocomplete="new-password"
              :aria-invalid="repeatTouched && mismatch"
              @blur="repeatTouched = true"
            />
            <span v-if="repeatTouched && mismatch" class="field-error">Die Passwörter stimmen nicht überein.</span>
          </label>
          <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>
          <button
            type="submit"
            class="primary-button"
            :disabled="saving || password.length < MIN_PASSWORD_LENGTH || password !== passwordRepeat"
          >
            {{ saving ? 'Wird gespeichert …' : 'Passwort speichern' }}
          </button>
        </form>
      </template>
    </section>
  </main>
</template>
