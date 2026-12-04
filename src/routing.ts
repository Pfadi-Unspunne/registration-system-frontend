import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { getAuthData } from './auth'

declare module 'vue-router' {
  interface RouteMeta {
    /** Page title shown in the browser tab. */
    title?: string
    /** Route is only reachable when logged in. */
    requiresAuth?: boolean
    /** Route is only reachable for users with the ADMIN role. Implies requiresAuth. */
    requiresAdmin?: boolean
    /** Route is only reachable when logged out (e.g. login page). */
    guestOnly?: boolean
  }
}

const APP_TITLE = 'Anmeldesystem'

export const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'dashboard',
    component: () => import('./views/DashboardView.vue'),
    meta: { title: 'Übersicht', requiresAuth: true },
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('./views/LoginView.vue'),
    meta: { title: 'Anmelden', guestOnly: true },
  },
  {
    path: '/users',
    name: 'users',
    component: () => import('./views/UsersView.vue'),
    meta: { title: 'Benutzer', requiresAuth: true },
  },
  {
    path: '/admin',
    name: 'admin',
    component: () => import('./views/AdminView.vue'),
    meta: { title: 'Admin', requiresAuth: true, requiresAdmin: true },
  },
  {
    path: '/register/:registrationId?',
    alias: '/registration/:registrationId?',
    name: 'register',
    component: () => import('./views/RegisterView.vue'),
    props: true,
    meta: { title: 'Registrierung' },
  },
  {
    // Invite link from the email. Public, and deliberately not guestOnly so it also works while logged in.
    path: '/signup/:token',
    name: 'signup',
    component: () => import('./views/SignupView.vue'),
    props: true,
    meta: { title: 'Passwort festlegen' },
  },
  {
    path: '/index.html',
    redirect: '/',
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('./views/NotFoundView.vue'),
    meta: { title: 'Seite nicht gefunden' },
  },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior: (_to, _from, savedPosition) => savedPosition ?? { top: 0 },
})

router.beforeEach((to) => {
  const authData = getAuthData()
  const isAuthenticated = authData !== null

  if ((to.meta.requiresAuth || to.meta.requiresAdmin) && !isAuthenticated) {
    return {
      name: 'login',
      query: to.fullPath !== '/' ? { redirect: to.fullPath } : undefined,
    }
  }

  if (to.meta.requiresAdmin && authData?.role !== 'ADMIN') {
    return { name: 'dashboard' }
  }

  if (to.meta.guestOnly && isAuthenticated) {
    return { name: 'dashboard' }
  }
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · ${APP_TITLE}` : APP_TITLE
})

/** Returns a safe in-app redirect target from the `?redirect=` query param. */
export function redirectTarget(value: unknown): string {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//')
    ? value
    : '/'
}

export default router
