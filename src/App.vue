<script setup lang="ts">
import DashboardView from './views/DashboardView.vue'
import RegisterView from './views/RegisterView.vue'

const path = window.location.pathname
const isRegisterRoute = path === '/register' ||
  path.startsWith('/register/') ||
  path === '/registration' ||
  path.startsWith('/registration/')
</script>

<template>
  <RegisterView v-if="isRegisterRoute" />
  <DashboardView v-else />
</template>
