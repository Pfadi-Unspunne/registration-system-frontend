<script setup lang="ts">
import { ref } from 'vue'
import { getAuthData } from './auth'
import DashboardView from './views/DashboardView.vue'
import LoginView from './views/LoginView.vue'
import RegisterView from './views/RegisterView.vue'

const path = window.location.pathname
const isRegisterRoute = path === '/register' ||
  path.startsWith('/register/') ||
  path === '/registration' ||
  path.startsWith('/registration/')
const isAuthenticated = ref(getAuthData() !== null)
</script>

<template>
  <RegisterView v-if="isRegisterRoute" />
  <LoginView v-else-if="!isAuthenticated" @authenticated="isAuthenticated = true" />
  <DashboardView v-else />
</template>
