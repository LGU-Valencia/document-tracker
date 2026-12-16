import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  CheckCircle2,
  ChevronLeft,
  KeyRound,
  Loader2,
  Mail,
  RefreshCw,
  Send,
  ShieldCheck,
} from 'lucide-react'
import { emailAuthApi } from '@/features/ticket/shared/services/emailAuth.service'
import { clearEmailSession, getEmailSession, saveEmailSession } from '@/features/ticket/shared/lib/emailSession'
import type { EmailSession } from '@/features/ticket/shared/lib/emailSession'
import { OtpInput } from '@/components/ui/OtpInput'
import '@/features/ticket/shared/styles/emailVerify.css'
import '@/features/ticket/service-req/styles/serviceRequestForm.css'

const CODE_LENGTH = 6
const EMPTY_CODE = Array.from({ length: CODE_LENGTH }, () => '')
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function formatCooldown(seconds: number): string {
  const safe = Math.max(0, seconds)
  const minutes = Math.floor(safe / 60)
  const rest = safe % 60
  return minutes > 0 ? `${minutes}:${rest.toString().padStart(2, '0')}` : `${rest}s`
}

function maskEmail(email: string): string {
  const [local = '', domain = ''] = email.split('@')
  if (local.length <= 2) return `${local}@${domain}`
  return `${local.slice(0, 2)}${'•'.repeat(Math.min(4, Math.max(2, local.length - 2)))}@${domain}`
}

/**
 * "Login with Email": the client enters an email, receives a six-digit code and
 * can then fill in the form. The confirmation (reference number and all details)
 * is emailed to the same address after the request is submitted.
 *
 * This is a visual-only redesign. Every state is connected to the same backend
 * calls (send-code / verify) and the same persisted session as before.
 */
export function EmailVerifyGate({ title, children }: { title: string; children: ReactNode }) {
  const [session, setSession] = useState<EmailSession | null>(() => getEmailSession())
  const [email, setEmail] = useState('')
  const [digits, setDigits] = useState<string[]>(EMPTY_CODE)
  const [otpResetKey, setOtpResetKey] = useState(0)

  const [step, setStep] = useState<'email' | 'otp'>('email')
  const [sentWith, setSentWith] = useState('')
  const [showMailAnimation, setShowMailAnimation] = useState(false)

  const [sending, setSending] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [resending, setResending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [cooldown, setCooldown] = useState(0)
  const [expiresAt, setExpiresAt] = useState(() => Date.now())
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (cooldown <= 0) return
    const t = window.setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => window.clearTimeout(t)
  }, [cooldown])

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(t)
  }, [])

  // Log out of the form when the verification runs out while the page is open.
  useEffect(() => {
    if (!session) return
    const ms = new Date(session.expiresAt).getTime() - Date.now()
    const t = window.setTimeout(() => setSession(null), Math.max(0, ms))
    return () => window.clearTimeout(t)
  }, [session])

  const expiryRemaining = Math.max(0, Math.ceil((expiresAt - now) / 1000))
  const code = digits.join('')
  const codeComplete = code.length === CODE_LENGTH
  const canResend = cooldown <= 0 && !resending && !verifying

  const maskedSentWith = useMemo(() => maskEmail(sentWith), [sentWith])

  const validateEmail = (value: string): string => {
    if (!value.trim()) return 'Enter your email address to continue.'
    if (!EMAIL_RE.test(value.trim())) return 'Enter a valid email address, e.g. you@city.gov.ph.'
    return ''
  }

  const sendCode = async () => {
    setError('')
    setNotice('')
    const value = email.trim()
    const validationError = validateEmail(value)
    if (validationError) {
      setError(validationError)
      return
    }
    setSending(true)
    try {
      const r = await emailAuthApi.sendCode(value)
      setSentWith(value)
      setStep('otp')
      setDigits(EMPTY_CODE)
      setOtpResetKey((k) => k + 1)
      setCooldown(r.resendAfterSeconds)
      setExpiresAt(Date.now() + r.expiresInMinutes * 60 * 1000)
      // Trigger the mail-plane entrance animation.
      setShowMailAnimation(false)
      requestAnimationFrame(() => setShowMailAnimation(true))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send the code. Please try again.')
    } finally {
      setSending(false)
    }
  }

  const verify = async (submittedCode?: string) => {
    setError('')
    setNotice('')
    const value = email.trim()
    if (!value) {
      setStep('email')
      setError('Enter the email address you registered with.')
      return
    }
    const candidate = submittedCode ?? code
    if (!/^\d{6}$/.test(candidate)) {
      setError('Enter the full six-digit code from your email.')
      return
    }
    setVerifying(true)
    try {
      const s = await emailAuthApi.verify(value, candidate.trim())
      saveEmailSession(s)
      setSession(s)
    } catch (e) {
      setDigits(EMPTY_CODE)
      setOtpResetKey((k) => k + 1)
      setError(e instanceof Error ? e.message : 'Could not verify the code. Please try again.')
    } finally {
      setVerifying(false)
    }
  }

  const resend = async () => {
    setError('')
    setNotice('')
    setResending(true)
    try {
      const r = await emailAuthApi.sendCode(email.trim())
      setDigits(EMPTY_CODE)
      setOtpResetKey((k) => k + 1)
      setCooldown(r.resendAfterSeconds)
      setExpiresAt(Date.now() + r.expiresInMinutes * 60 * 1000)
      setShowMailAnimation(false)
      requestAnimationFrame(() => setShowMailAnimation(true))
      setNotice('A new six-digit code is on its way to your inbox.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not resend the code. Please try again.')
    } finally {
      setResending(false)
    }
  }

  const changeEmail = () => {
    clearEmailSession()
    setSession(null)
    setSentWith('')
    setStep('email')
    setDigits(EMPTY_CODE)
    setError('')
    setNotice('')
    setOtpResetKey((k) => k + 1)
  }

  const backToEmail = () => {
    setStep('email')
    setError('')
    setNotice('')
  }

  if (session) {
    return (
      <>
        <div className="srf-page no-print" style={{ paddingBottom: 0, paddingTop: 16 }}>
          <div className="evg-signed-in" role="status">
            <span className="evg-signed-in__badge">
              <ShieldCheck size={16} aria-hidden="true" />
            </span>
            <span>
              Signed in as <strong>{session.email}</strong>. A copy of your request will be sent to
              this email.
            </span>
            <button type="button" className="srf-btn srf-btn-secondary" onClick={changeEmail}>
              Use another email
            </button>
          </div>
        </div>
        {children}
      </>
    )
  }

  return (
    <main className="srf-page no-print">
      <div className="evg">
        <div className="evg__glow" aria-hidden="true" />
        <div className="evg__card" role="region" aria-label="Email verification">
          <header className="evg__head">
            <div className={`evg__mail${showMailAnimation ? ' is-flying' : ''}`} aria-hidden="true">
              <span
                className="evg__mail-icon"
                onAnimationEnd={() => {
                  if (showMailAnimation) setShowMailAnimation(false)
                }}
              >
                <Mail size={24} strokeWidth={1.8} />
              </span>
            </div>
            <p className="evg__eyebrow">ITSD Ticketing</p>
            <h1 className="evg__title">Welcome to ITSD Services</h1>
            <p className="evg__desc">
              {step === 'email' ? (
                <>
                  {title} Enter your email and we&apos;ll send a six-digit code to verify it. Your
                  reference number and request details will be delivered to the same address.
                </>
              ) : (
                <>
                  We sent a code to <span className="evg__email-chip">{maskedSentWith}</span>. Enter
                  it below to continue.
                </>
              )}
            </p>
          </header>

          {error && (
            <div role="alert" className="evg__alert evg__alert-error">
              <span className="evg__alert-icon">!</span>
              <p>{error}</p>
            </div>
          )}

          {notice && (
            <div role="status" className="evg__alert evg__alert-success">
              <CheckCircle2 size={16} aria-hidden="true" />
              <p>{notice}</p>
            </div>
          )}

          {step === 'email' && (
            <form
              className="evg__body"
              onSubmit={(e) => {
                e.preventDefault()
                void sendCode()
              }}
            >
              <div className="evg__field">
                <label htmlFor="ticket-email" className="evg__label">
                  Email address
                </label>
                <div className="evg__input-wrap">
                  <Mail size={17} className="evg__input-icon" aria-hidden="true" />
                  <input
                    id="ticket-email"
                    type="email"
                    className="evg__input"
                    autoComplete="email"
                    autoCapitalize="off"
                    spellCheck={false}
                    placeholder="you@city.gov.ph"
                    value={email}
                    disabled={sending}
                    onChange={(e) => {
                      setEmail(e.target.value)
                      if (error) setError('')
                    }}
                  />
                </div>
                <p className="evg__hint">
                  <ShieldCheck size={13} aria-hidden="true" />
                  Your details stay private and are never shown on this page.
                </p>
              </div>

              <button
                type="submit"
                className="evg__btn evg__btn-primary"
                disabled={sending || !email.trim()}
              >
                {sending ? (
                  <>
                    <Loader2 size={17} className="evg__spin" aria-hidden="true" />
                    Sending…
                  </>
                ) : (
                  <>
                    <Send size={16} aria-hidden="true" />
                    Send verification code
                  </>
                )}
              </button>
            </form>
          )}

          {step === 'otp' && (
            <div className="evg__body">
              <div className="evg__otp-row">
                <OtpInput
                  value={digits}
                  onChange={(next) => {
                    setDigits(next)
                    if (error) setError('')
                  }}
                  onComplete={(nextCode) => {
                    setDigits(nextCode.split(''))
                    void verify(nextCode)
                  }}
                  disabled={verifying}
                  error={Boolean(error)}
                  resetKey={otpResetKey}
                />
              </div>

              <button
                type="button"
                className="evg__btn evg__btn-primary"
                disabled={verifying || !codeComplete}
                onClick={() => void verify()}
              >
                {verifying ? (
                  <>
                    <Loader2 size={17} className="evg__spin" aria-hidden="true" />
                    Verifying…
                  </>
                ) : (
                  <>
                    <KeyRound size={16} aria-hidden="true" />
                    Verify and continue
                  </>
                )}
              </button>

              <div className="evg__meta">
                <span className={`evg__expiry${expiryRemaining <= 0 ? ' is-expired' : ''}`}>
                  <span className="evg__dot" aria-hidden="true" />
                  {expiryRemaining > 0
                    ? `Code expires in ${formatCooldown(expiryRemaining)}`
                    : 'Code expired — request a new one'}
                </span>
                <button
                  type="button"
                  className="evg__text-btn"
                  onClick={backToEmail}
                  disabled={verifying}
                >
                  <ChevronLeft size={15} aria-hidden="true" />
                  Change email
                </button>
              </div>

              <div className="evg__resend">
                <button
                  type="button"
                  className="evg__resend-btn"
                  disabled={!canResend}
                  onClick={() => void resend()}
                >
                  {resending ? (
                    <>
                      <Loader2 size={15} className="evg__spin" aria-hidden="true" />
                      Sending a new code…
                    </>
                  ) : (
                    <>
                      <RefreshCw size={15} aria-hidden="true" />
                      {cooldown > 0 ? `Resend code in ${formatCooldown(cooldown)}` : 'Resend code'}
                    </>
                  )}
                </button>
                <p className="evg__resend-hint">
                  Didn&apos;t receive it? Check your spam folder, or wait for the timer to send a
                  new one.
                </p>
              </div>
            </div>
          )}

          <footer className="evg__foot">
            <ShieldCheck size={14} aria-hidden="true" />
            Secure verification · City Government of Valencia
          </footer>
        </div>
      </div>
    </main>
  )
}
