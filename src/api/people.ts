import { byId, json, request } from './client'

export interface Parent {
  id: string
  name: string
  lastName: string
  email: string
}

export interface Participant {
  id: string
  name: string
  lastName: string
  scoutsName: string
  email: string
  LevelId: string
}

export interface Filter {
  id: string
  name: string
}

export type ParentPayload = Omit<Parent, 'id'>

export interface CreateParticipantPayload extends Omit<Participant, 'id'> {
  parentIds: string[]
}

/** All fields optional; only the ones sent are changed. */
export type UpdateParticipantPayload = Partial<CreateParticipantPayload>

export const participantApi = {
  list: () => request<Participant[]>('/participant'),
  listByFilter: (filterId: string) =>
    request<Participant[]>(`/participant?filter=${byId(filterId)}`),
  create: (payload: CreateParticipantPayload) =>
    request<Participant>('/participant', { method: 'POST', body: json(payload) }),
  update: (id: string, payload: UpdateParticipantPayload) =>
    request<Participant>(`/participant/${byId(id)}`, { method: 'PATCH', body: json(payload) }),
  remove: (id: string) => request<void>(`/participant/${byId(id)}`, { method: 'DELETE' }),
}

export interface FilterPayload {
  name: string
  /** The complete member list: on update the backend replaces all assignments with these. */
  participantIds: string[]
}

export const filterApi = {
  list: () => request<Filter[]>('/filter'),
  create: (payload: FilterPayload) =>
    request<Filter>('/filter', { method: 'POST', body: json(payload) }),
  update: (id: string, payload: FilterPayload) =>
    request<Filter>(`/filter/${byId(id)}`, { method: 'PATCH', body: json(payload) }),
  remove: (id: string) => request<void>(`/filter/${byId(id)}`, { method: 'DELETE' }),
}

export const parentApi = {
  list: () => request<Parent[]>('/parent'),
  create: (payload: ParentPayload) =>
    request<Parent>('/parent', { method: 'POST', body: json(payload) }),
  update: (id: string, payload: ParentPayload) =>
    request<Parent>(`/parent/${byId(id)}`, { method: 'PATCH', body: json(payload) }),
  remove: (id: string) => request<void>(`/parent/${byId(id)}`, { method: 'DELETE' }),
}
