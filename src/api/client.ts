import { fetchWithAuth } from '../auth'

const apiBaseUrl = (import.meta.env.VITE_BACKEND_URL || '').replace(/\/$/, '')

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

/** Authenticated JSON request against the backend. Throws `ApiError` with a user-facing message. */
export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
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
  if (response.status === 403) return 'Dafür fehlen Ihnen die Berechtigungen.'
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

export const json = (body: unknown): RequestInit['body'] => JSON.stringify(body)

export const byId = (id: string) => encodeURIComponent(id)
