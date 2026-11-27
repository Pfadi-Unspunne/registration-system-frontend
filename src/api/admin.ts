import { fetchWithAuth, type Role } from '../auth'

/*
 * API calls used by the admin panel.
 *
 * Backend status (registration-system-api-poc):
 *
 *   Level
 *     GET    /level                     ✅ exists
 *     POST   /level                     ✅ exists   { name }
 *     PATCH  /level/:id                 ✅ exists   { name }
 *     DELETE /level/:id                 ❌ todo
 *
 *   Leader
 *     GET    /leader                    ✅ exists   -> Leader[] (should include `role` of the linked account)
 *     POST   /leader                    ✅ exists   CreateLeaderPayload (also creates the account, username = email, role defaults to USER)
 *     PATCH  /leader/:id                ✅ exists   UpdateLeaderPayload (`role` updates the linked account)
 *     DELETE /leader/:id                ❌ todo     (should also delete the linked account)
 *
 * All endpoints are expected to be guarded with `@UseGuards(AuthGuard, AdminGuard)`.
 */

const apiBaseUrl = (import.meta.env.VITE_BACKEND_URL || '').replace(/\/$/, '')

/** Backend enforces `@MinLength(13)` on leader passwords. */
export const MIN_PASSWORD_LENGTH = 13

export interface Level {
  id: string
  name: string
}

export interface Leader {
  id: string
  name: string
  lastName: string
  scoutsName: string
  email: string
  LevelId: string
  /** Role of the linked account. */
  role?: Role
}

export interface CreateLeaderPayload {
  name: string
  lastName: string
  scoutsName: string
  email: string
  LevelId: string
  password: string
  role?: Role
}

/** All fields optional; only the ones sent are changed. */
export type UpdateLeaderPayload = Partial<Omit<CreateLeaderPayload, 'password'>>

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }

  /** The endpoint doesn't exist in the backend yet (Nest answers unknown routes with 404). */
  get notImplemented() {
    return this.status === 404
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetchWithAuth(`${apiBaseUrl}${path}`, {
      ...init,
      headers: init.body ? { 'Content-Type': 'application/json', ...init.headers } : init.headers,
    })
  } catch {
    throw new ApiError('Der Server ist momentan nicht erreichbar.', 0)
  }

  if (!response.ok) {
    throw new ApiError(await errorMessage(response), response.status)
  }

  const text = await response.text()
  if (!text) return undefined as T

  try {
    return JSON.parse(text) as T
  } catch {
    // Usually the SPA's index.html: the request never reached the backend (e.g. missing dev proxy entry).
    throw new ApiError(`Ungültige Antwort vom Server für ${path} (kein JSON).`, response.status)
  }
}

async function errorMessage(response: Response): Promise<string> {
  if (response.status === 403) return 'Dafür fehlen Ihnen die Admin-Rechte.'
  if (response.status === 404) return 'Diese Funktion ist im Backend noch nicht verfügbar.'

  try {
    const body = await response.json()
    const message = Array.isArray(body?.message) ? body.message.join(', ') : body?.message
    if (typeof message === 'string' && message) return message
  } catch {
    // no JSON body
  }
  return 'Die Anfrage ist fehlgeschlagen.'
}

const json = (body: unknown): RequestInit['body'] => JSON.stringify(body)

export const levelApi = {
  list: () => request<Level[]>('/level'),
  create: (name: string) => request<Level>('/level', { method: 'POST', body: json({ name }) }),
  update: (id: string, name: string) =>
    request<Level>(`/level/${encodeURIComponent(id)}`, { method: 'PATCH', body: json({ name }) }),
  remove: (id: string) => request<void>(`/level/${encodeURIComponent(id)}`, { method: 'DELETE' }),
}

export const leaderApi = {
  list: () => request<Leader[]>('/leader'),
  create: (payload: CreateLeaderPayload) =>
    request<Leader>('/leader', { method: 'POST', body: json(payload) }),
  update: (id: string, payload: UpdateLeaderPayload) =>
    request<Leader>(`/leader/${encodeURIComponent(id)}`, { method: 'PATCH', body: json(payload) }),
  remove: (id: string) => request<void>(`/leader/${encodeURIComponent(id)}`, { method: 'DELETE' }),
}
