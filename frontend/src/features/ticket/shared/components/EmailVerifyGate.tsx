import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { emailAuthApi } from '@/features/ticket/shared/services/emailAuth.service'
import { clearEmailSession, getEmailSession, saveEmailSession } from '@/features/ticket/shared/lib/emailSession'
import type { EmailSession } from '@/features/ticket/shared/lib/emailSession'
import { DPO_CONTACT, PRIVACY_NOTICE } from '@/features/ticket/shared/constants/privacyNotice'
import '@/features/ticket/service-req/styles/serviceRequestForm.css'

const GATE_CSS = `
.eg-wrap{min-height:calc(100vh - 80px);display:flex;align-items:flex-start;justify-content:center;padding:64px 16px 40px;position:relative}
.eg-wrap:before{content:"";position:absolute;top:0;left:50%;transform:translateX(-50%);width:min(740px,100%);height:260px;background:radial-gradient(ellipse at 30% 0%,#e3edfb 0%,rgba(227,237,251,0) 70%);pointer-events:none}
.eg-card{position:relative;width:100%;max-width:575px;background:#fff;border:1px solid #e2e8f0;border-radius:24px;padding:40px 38px 22px;box-shadow:0 12px 40px rgba(15,23,42,.07);text-align:center}
.eg-icon{width:76px;height:76px;margin:0 auto 20px;border-radius:20px;background:linear-gradient(145deg,#e8f0fc,#dbe8fa);border:1px solid #cfe0f7;display:flex;align-items:center;justify-content:center;color:#0b5ed7}
.eg-eyebrow{font-size:12px;font-weight:700;letter-spacing:.14em;color:#0b5ed7;text-transform:uppercase}
.eg-title{font-size:28px;font-weight:800;color:#0f172a;margin:4px 0 10px;letter-spacing:-.01em}
.eg-desc{font-size:15.5px;line-height:1.65;color:#64748b;margin:0 auto 26px;max-width:380px}
.eg-label{display:block;text-align:left;font-size:14px;font-weight:600;color:#1e293b;margin-bottom:8px}
.eg-field{position:relative}
.eg-field>svg{position:absolute;left:16px;top:50%;transform:translateY(-50%);color:#64748b}
.eg-input{width:100%;box-sizing:border-box;height:60px;border:1px solid #cbd5e1;border-radius:14px;padding:0 16px 0 48px;font-size:16px;color:#0f172a;background:#fff;outline:none;font-family:inherit}
.eg-input.plain{padding-left:16px;text-align:center;letter-spacing:.4em;font-size:22px;font-weight:600}
.eg-input:focus{border-color:#0b5ed7;box-shadow:0 0 0 3px rgba(11,94,215,.15)}
.eg-input:disabled{background:#f8fafc}
.eg-hint{display:flex;align-items:center;gap:8px;font-size:13.5px;color:#94a3b8;margin:12px 0 0;text-align:left}
.eg-consent{display:flex;gap:10px;align-items:flex-start;margin:14px 0 0;text-align:left;font-size:13.5px;color:#475569;cursor:pointer;line-height:1.5}
.eg-consent input{margin-top:3px;width:16px;height:16px;flex:none}
.eg-link{background:none;border:0;padding:0;color:#0b5ed7;text-decoration:underline;cursor:pointer;font:inherit}
.eg-btn{width:100%;height:60px;margin-top:22px;border:0;border-radius:14px;background:linear-gradient(180deg,#1767d8,#0b5ed7);color:#fff;font-size:16.5px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:10px;cursor:pointer;font-family:inherit}
.eg-btn:disabled{opacity:.55;cursor:not-allowed}
.eg-row{display:flex;justify-content:space-between;gap:8px;margin-top:14px}
.eg-btn2{background:#fff;border:1px solid #cbd5e1;border-radius:10px;padding:8px 14px;font-size:13.5px;color:#334155;cursor:pointer;font-family:inherit}
.eg-btn2:disabled{opacity:.5;cursor:not-allowed}
.eg-err{margin-top:14px;padding:10px 12px;border-radius:10px;background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;font-size:14px;text-align:left}
.eg-foot{margin-top:26px;padding-top:18px;border-top:1px solid #eef2f6;display:flex;align-items:center;justify-content:center;gap:8px;font-size:13.5px;color:#94a3b8}
@media(max-width:520px){.eg-card{padding:28px 20px 18px;border-radius:20px}.eg-title{font-size:24px}.eg-wrap{padding-top:28px}}
`

const Shield = ({ s = 15 }: { s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 4.5-3.2 8.2-8 9-4.8-.8-8-4.5-8-9V6l8-3z" /><path d="M9 12l2 2 4-4" /></svg>
)
const MailIcon = ({ s = 20 }: { s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M3.5 7l8.5 6 8.5-6" /></svg>
)
const SendIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 2L11 13" /><path d="M22 2l-7 20-4-9-9-4 20-7z" /></svg>
)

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
  const [agreed, setAgreed] = useState(false)
  const [showNotice, setShowNotice] = useState(false)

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
    if (!agreed) {
      setError('Please agree to the Privacy Notice to continue.')
      return
    }
    setBusy(true)
    try {
      const r = await emailAuthApi.sendCode(value, agreed)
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
    <main className="eg-wrap no-print">
      <style>{GATE_CSS}</style>
      <div className="eg-card">
        <div className="eg-icon"><MailIcon s={30} /></div>
        <div className="eg-eyebrow">ITSD Ticketing</div>
        <h1 className="eg-title">Welcome to ITSD Services</h1>
        <p className="eg-desc">
          {title} Enter your email and we&apos;ll send a six-digit code to verify it. Your reference number and request details will be delivered to the same address.
        </p>

        <label htmlFor="ticket-email" className="eg-label">Email address</label>
        <div className="eg-field">
          <MailIcon s={18} />
          <input
            id="ticket-email"
            type="email"
            className="eg-input"
            autoComplete="email"
            placeholder="you@city.gov.ph"
            value={email}
            disabled={busy || codeSent}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !codeSent) void sendCode() }}
          />
        </div>

        {!codeSent ? (
          <>
            <p className="eg-hint"><Shield /> Your details stay private and are never shown on this page.</p>
            <label className="eg-consent">
              <input id="ticket-consent" type="checkbox" checked={agreed} disabled={busy} onChange={(e) => setAgreed(e.target.checked)} />
              <span>
                I have read and agree to the{' '}
                <button type="button" className="eg-link" onClick={(e) => { e.preventDefault(); setShowNotice(true) }}>Data Privacy Notice</button>{' '}
                and consent to the processing of my personal data.
              </span>
            </label>
            <button type="button" className="eg-btn" disabled={busy || !email.trim() || !agreed} onClick={() => void sendCode()}>
              <SendIcon /> {busy ? 'Sending…' : 'Send verification code'}
            </button>
          </>
        ) : (
          <>
            <label htmlFor="ticket-code" className="eg-label" style={{ marginTop: 18 }}>6-digit code</label>
            <input
              id="ticket-code"
              className="eg-input plain"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="······"
              value={code}
              disabled={busy}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              onKeyDown={(e) => { if (e.key === 'Enter' && code.length === 6) void verify() }}
            />
            <button type="button" className="eg-btn" disabled={busy || code.length !== 6} onClick={() => void verify()}>
              {busy ? 'Verifying…' : 'Verify and continue'}
            </button>
            <div className="eg-row">
              <button type="button" className="eg-btn2" disabled={busy || cooldown > 0} onClick={() => void sendCode()}>
                {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
              </button>
              <button type="button" className="eg-btn2" disabled={busy} onClick={() => { setCodeSent(false); setCode(''); setError('') }}>
                Change email
              </button>
            </div>
          </>
        )}

        {error && <div className="eg-err" role="alert">{error}</div>}

        <div className="eg-foot"><Shield s={16} /> Secure verification · City Government of Valencia</div>
      </div>
      {showNotice && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="privacy-title"
          onClick={() => setShowNotice(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, zIndex: 1000 }}
        >
          <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', borderRadius: 12, maxWidth: 520, width: '100%', maxHeight: '85vh', overflowY: 'auto', padding: 24, boxShadow: '0 20px 50px rgba(0,0,0,.25)' }}>
            <h2 id="privacy-title" style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>Data Privacy Notice</h2>
            <p style={{ margin: '4px 0 12px', fontSize: 12.5, color: '#64748b' }}>City Government of Valencia · ICT / ITSD · Republic Act No. 10173 (Data Privacy Act of 2012)</p>
            <ol style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, color: '#1e293b', lineHeight: 1.55, listStyle: 'decimal' }}>
              {PRIVACY_NOTICE.items.map((t) => <li key={t} style={{ marginBottom: 6 }}>{t}</li>)}
            </ol>
            <p style={{ fontSize: 13, color: '#334155', margin: '12px 0 0' }}>Contact: {DPO_CONTACT}</p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 16 }}>
              <button type="button" className="srf-btn srf-btn-secondary" onClick={() => setShowNotice(false)}>Close</button>
              <button type="button" className="srf-btn srf-btn-primary" onClick={() => { setAgreed(true); setShowNotice(false) }}>I agree</button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
