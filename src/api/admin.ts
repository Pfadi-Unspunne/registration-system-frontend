import type { Role } from '../auth'
import { byId, json, request } from './client'

export { ApiError } from './client'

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
 *     POST   /leader                    ✅ exists   CreateLeaderPayload (also creates the account without a password,
 *                                                 username = email, role defaults to USER, and emails an invite link
 *                                                 to /signup/:token; the password is then set via POST /user)
 *     PATCH  /leader/:id                ✅ exists   UpdateLeaderPayload (`role` updates the linked account)
 *     DELETE /leader/:id                ❌ todo     (should also delete the linked account)
 *
 * All endpoints are expected to be guarded with `@UseGuards(AuthGuard, AdminGuard)`.
 */

/** Backend enforces `@MinLength(13)` on passwords (set on the /signup page). */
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
  role?: Role
}

/** All fields optional; only the ones sent are changed. */
export type UpdateLeaderPayload = Partial<CreateLeaderPayload>

export const levelApi = {
  list: () => request<Level[]>('/level'),
  create: (name: string) => request<Level>('/level', { method: 'POST', body: json({ name }) }),
  update: (id: string, name: string) =>
    request<Level>(`/level/${byId(id)}`, { method: 'PATCH', body: json({ name }) }),
  remove: (id: string) => request<void>(`/level/${byId(id)}`, { method: 'DELETE' }),
}

export const leaderApi = {
  list: () => request<Leader[]>('/leader'),
  create: (payload: CreateLeaderPayload) =>
    request<Leader>('/leader', { method: 'POST', body: json(payload) }),
  update: (id: string, payload: UpdateLeaderPayload) =>
    request<Leader>(`/leader/${byId(id)}`, { method: 'PATCH', body: json(payload) }),
  remove: (id: string) => request<void>(`/leader/${byId(id)}`, { method: 'DELETE' }),
}
