<template>
  <main class="auth-shell">
    <section class="auth-card">
      <p class="eyebrow">Fehler 404</p>
      <h1>Seite nicht gefunden</h1>
      <p class="auth-intro">Die angeforderte Seite existiert nicht oder wurde verschoben.</p>
      <RouterLink class="primary-button not-found-link" :to="{ name: 'dashboard' }">Zur Startseite</RouterLink>
    </section>
  </main>
</template>

<style scoped>
.not-found-link {
  display: inline-block;
  margin-top: 1.5rem;
  text-decoration: none;
}
</style>
