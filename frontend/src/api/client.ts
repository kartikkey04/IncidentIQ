import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

export interface Incident {
  id: number; title: string; description: string
  severity: string; status: string
  created_at: string; resolved_at: string | null
}
export interface LogEntry {
  id: number; incident_id: number; source: string; log_content: string
}
export interface SearchResult {
  incident_id: number; chunk_text: string; distance: number
}
export interface RCA {
  root_cause: string; impact: string; resolution: string; preventive_actions: string[]
}
export interface Postmortem extends RCA {
  incident_id: number; title: string; severity: string
  created_at: string; resolved_at: string | null
  summary: string; timeline: string[]; lessons_learned: string
  log_count: number; similar_incidents_found: number
}
export interface ChatResp { question: string; answer: string; sources: string[] }
export interface BulkResp { ingested: number; embedded: number; skipped: number }

export const incidentsApi = {
  list: () => api.get<Incident[]>('/incidents').then(r => r.data),
  get: (id: number) => api.get<Incident>(`/incidents/${id}`).then(r => r.data),
  create: (data: { title: string; description: string; severity: string }) =>
    api.post<Incident>('/incidents', data).then(r => r.data),
  updateStatus: (id: number, status: string) =>
    api.patch<Incident>(`/incidents/${id}/status`, { status }).then(r => r.data),
  getLogs: (id: number) => api.get<LogEntry[]>(`/incidents/${id}/logs`).then(r => r.data),
  addLog: (id: number, source: string, log_content: string) =>
    api.post<LogEntry>(`/incidents/${id}/logs`, { source, log_content }).then(r => r.data),
  bulkLogs: (id: number, source: string, raw_logs: string) =>
    api.post<BulkResp>(`/incidents/${id}/logs/bulk`, { source, raw_logs }).then(r => r.data),
  search: (id: number, query: string) =>
    api.post<SearchResult[]>(`/incidents/${id}/search`, { query }).then(r => r.data),
  analyze: (id: number) => api.post<RCA>(`/incidents/${id}/analyze`).then(r => r.data),
  postmortem: (id: number) => api.post<Postmortem>(`/incidents/${id}/postmortem`).then(r => r.data),
  chat: (id: number, question: string) =>
    api.post<ChatResp>(`/incidents/${id}/chat`, { question }).then(r => r.data),
}
