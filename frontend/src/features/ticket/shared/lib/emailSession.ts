import { getJson, removeKey, setJson } from '@/features/ticket/shared/lib/storage'

/** The client's verified email (kept in this browser until the token expires). */
const KEY = 'ticket.emailSession'

export interface EmailSession {
  email: string
  token: string
  expiresAt: string
}

export function getEmailSession(): EmailSession | null {
  const s = getJson<EmailSession>(KEY)
  if (!s?.email || !s.token || !s.expiresAt) return null
  return new Date(s.expiresAt).getTime() > Date.now() ? s : null
}

export function saveEmailSession(s: EmailSession): void {
  setJson(KEY, s)
}

export function clearEmailSession(): void {
  removeKey(KEY)
}

/** Fields the public forms send so the server knows the email was verified. */
export function emailAuthPayload(): { email: string; emailToken: string } {
  const s = getEmailSession()
  if (!s) throw new Error('Please verify your email first.')
  return { email: s.email, emailToken: s.token }
}
