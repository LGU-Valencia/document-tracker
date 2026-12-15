import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { emailAuthApi } from '@/features/ticket/shared/services/emailAuth.service'
import { clearEmailSession, getEmailSession, saveEmailSession } from '@/features/ticket/shared/lib/emailSession'
import type { EmailSession } from '@/features/ticket/shared/lib/emailSession'
import '@/features/ticket/service-req/styles/serviceRequestForm.css'

/**
 * "Login with Email": the client enters an email, receives a six-digit code and
 * can then fill in the form. The confirmation (reference number and all details)
 * is emailed to the same address after the request is submitted.
 */
export function EmailVerifyGate({ title, children }: { title: string; children: ReactNode }) {
  const [session, setSession] = useState<EmailSession | null>(() => getEmailSession())
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [codeSent, setCodeSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (cooldown <= 0) return
    const t = window.setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => window.clearTimeout(t)
  }, [cooldown])

  // Log out of the form when the verification runs out while the page is open.
  useEffect(() => {
    if (!session) return
    const ms = new Date(session.expiresAt).getTime() - Date.now()
    const t = window.setTimeout(() => setSession(null), Math.max(0, ms))
    return () => window.clearTimeout(t)
  }, [session])

  const sendCode = async () => {
    setError('')
    const value = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError('Enter a valid email address.')
      return
    }
    setBusy(true)
    try {
      const r = await emailAuthApi.sendCode(value)
      setCodeSent(true)
      setCode('')
      setCooldown(r.resendAfterSeconds)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send the code. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const verify = async () => {
    setError('')
    setBusy(true)
    try {
      const s = await emailAuthApi.verify(email.trim(), code.trim())
      saveEmailSession(s)
      setSession(s)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not verify the code. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const changeEmail = () => {
    clearEmailSession()
    setSession(null)
    setCodeSent(false)
    setCode('')
    setError('')
  }

  if (session) {
    return (
      <>
        <div className="srf-page no-print" style={{ paddingBottom: 0, paddingTop: 16 }}>
          <div className="srf-alert srf-alert-success" role="status" style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <span>Signed in as <strong>{session.email}</strong>. A copy of your request will be sent to this email.</span>
            <button type="button" className="srf-btn srf-btn-secondary" onClick={changeEmail}>Use another email</button>
          </div>
        </div>
        {children}
      </>
    )
  }

  return (
    <main className="srf-page no-print">
      <div className="srf-card" style={{ maxWidth: 460, margin: '32px auto', padding: 24 }}>
        <h1 style={{ fontSize: 20, fontWeight: 700, margin: '0 0 4px' }}>Login with Email</h1>
        <p style={{ margin: '0 0 16px', color: '#475569', fontSize: 14 }}>
          {title} Enter your email and we will send a 6-digit code to verify it. Your reference number and the details of your request will be sent to this email.
        </p>

        <label htmlFor="ticket-email" className="srf-label">Email address</label>
        <input
          id="ticket-email"
          type="email"
          className="srf-input"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          disabled={busy || codeSent}
          onChange={(e) => setEmail(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !codeSent) void sendCode() }}
        />

        {!codeSent ? (
          <button type="button" className="srf-btn srf-btn-primary" style={{ marginTop: 12, width: '100%' }} disabled={busy || !email.trim()} onClick={() => void sendCode()}>
            {busy ? 'Sending…' : 'Send verification code'}
          </button>
        ) : (
          <>
            <label htmlFor="ticket-code" className="srf-label" style={{ marginTop: 12, display: 'block' }}>6-digit code</label>
            <input
              id="ticket-code"
              className="srf-input"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="123456"
              value={code}
              disabled={busy}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              onKeyDown={(e) => { if (e.key === 'Enter' && code.length === 6) void verify() }}
            />
            <button type="button" className="srf-btn srf-btn-primary" style={{ marginTop: 12, width: '100%' }} disabled={busy || code.length !== 6} onClick={() => void verify()}>
              {busy ? 'Verifying…' : 'Verify and continue'}
            </button>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10, fontSize: 13 }}>
              <button type="button" className="srf-btn srf-btn-secondary" disabled={busy || cooldown > 0} onClick={() => void sendCode()}>
                {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
              </button>
              <button type="button" className="srf-btn srf-btn-secondary" disabled={busy} onClick={() => { setCodeSent(false); setCode(''); setError('') }}>
                Change email
              </button>
            </div>
          </>
        )}

        {error && <div className="srf-alert srf-alert-error" role="alert" style={{ marginTop: 12 }}>{error}</div>}
      </div>
    </main>
  )
}
