import { API_BASE_URL } from '@/lib/apiConfig'

/** The requester pages talk to the public part of the DMS API (no login). */
export const TICKET_API_BASE = `${API_BASE_URL}/ticketing/public`

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${TICKET_API_BASE}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    })
  } catch {
    throw new ApiError('Network error. Please check your connection and try again.', 0)
  }
  const body = await res.json().catch(() => null)
  if (!res.ok) {
    const m = body?.message
    throw new ApiError(Array.isArray(m) ? m.join(', ') : (m ?? `Request failed (${res.status})`), res.status)
  }
  return body as T
}

/** Form -> API payload: empty strings are left out so the server stores NULL. */
export function toPayload(form: object): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(form)) {
    if (typeof value === 'string') {
      const v = value.trim()
      if (v !== '') out[key] = v
    } else {
      out[key] = value
    }
  }
  return out
}
