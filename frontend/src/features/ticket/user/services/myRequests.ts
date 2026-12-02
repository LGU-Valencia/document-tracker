import { getJson, setJson } from '@/features/ticket/shared/lib/storage'

export interface SavedRequest {
  ref: string
  kind: 'service-request' | 'borrow-slip'
  at: number
}

const KEY = 'itsd-my-requests'

/** Requests this browser submitted or tracked (the client's "session"). Newest first. */
export function getMyRequests(): SavedRequest[] {
  const saved = getJson<SavedRequest[]>(KEY)
  return Array.isArray(saved) ? saved.filter((x) => x && typeof x.ref === 'string') : []
}

export function rememberRequest(ref: string, kind: SavedRequest['kind']): void {
  const clean = ref.trim().toUpperCase()
  if (!clean) return
  const rest = getMyRequests().filter((x) => x.ref !== clean)
  setJson(KEY, [{ ref: clean, kind, at: Date.now() }, ...rest].slice(0, 30))
}

export function forgetRequest(ref: string): void {
  setJson(KEY, getMyRequests().filter((x) => x.ref !== ref))
}
