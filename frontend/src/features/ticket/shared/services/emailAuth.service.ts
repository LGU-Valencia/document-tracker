import { request } from '@/features/ticket/shared/lib/http'
import type { EmailSession } from '@/features/ticket/shared/lib/emailSession'

export const emailAuthApi = {
  /** Mails a six-digit code to the address. */
  async sendCode(email: string, consent: boolean): Promise<{ resendAfterSeconds: number; expiresInMinutes: number }> {
    const res = await request<{ data: { resendAfterSeconds: number; expiresInMinutes: number } }>('/email/send-code', {
      method: 'POST',
      body: JSON.stringify({ email, consent }),
    })
    return res.data
  },
  /** Checks the code and returns the token the forms send along. */
  async verify(email: string, code: string): Promise<EmailSession> {
    const res = await request<{ data: EmailSession }>('/email/verify', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    })
    return res.data
  },
}
