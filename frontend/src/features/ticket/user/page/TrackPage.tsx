import { useNavigate, useParams } from 'react-router-dom'
import { TICKET_ROUTES } from '@/app/ticketRoutes'
import { trackApi } from '@/features/ticket/user/services/track.service'
import { MyRequests } from '@/features/ticket/user/components/MyRequests'
import { rememberRequest } from '@/features/ticket/user/services/myRequests'
import { BusyOverlay } from '@/features/ticket/shared/components/LogoLoader'
import { CopyRefButton } from '@/components/ui/CopyRefButton'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { StatusBadge } from '@/features/ticket/shared/components/StatusBadge'
import { Timeline } from '@/features/ticket/shared/components/Timeline'
import { PENDING_REF_KEY } from '@/features/ticket/shared/constants/defaults'
import { useAction } from '@/features/ticket/shared/hooks/useAction'
import { formatDate } from '@/features/ticket/shared/lib/format'
import { announcementFor, canSpeak, speak, stopSpeaking } from '@/features/ticket/shared/lib/speech'
import { setJson } from '@/features/ticket/shared/lib/storage'
import { BR_STATUS_LABELS, SR_STATUS_LABELS } from '@/features/ticket/shared/types/Tickets'
import type { TrackResult } from '@/features/ticket/shared/types/Tickets'

const SR_ORDER = ['pending', 'accepted', 'assigned', 'in_progress', 'completed', 'received']
const SR_STEPS: [string, string][] = [
  ['Request submitted', 'submitted'],
  ['Accepted by the General Administrator', 'accepted'],
  ['Assigned to a technician', 'assigned'],
  ['In progress', 'inProgress'],
  ['Completed', 'completed'],
  ['Client received', 'received'],
]

const BR_ORDER = ['pending', 'accepted', 'slip_submitted', 'released', 'returned', 'client_signed', 'completed']
const BR_STEPS: [string, string][] = [
  ['Request letter submitted', 'submitted'],
  ['Accepted by the admin', 'accepted'],
  ['Borrow slip filled out', ''],
  ['Item released', 'released'],
  ['Item returned', 'returned'],
  ['Client signed the receiving section', 'clientSigned'],
  ['Admin signed as receiver', 'completed'],
]


/** "2 h 15 min" style text for a number of minutes. */
function formatMinutes(m: number | null | undefined): string {
  if (m == null) return '—'
  if (m < 1) return 'less than 1 min'
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), r = m % 60
  return [d ? d + ' d' : '', h ? h + ' h' : '', r ? r + ' min' : ''].filter(Boolean).join(' ')
}

const HINTS: Record<string, string> = {
  'service-request:pending': 'Waiting for the General Administrator to review your request.',
  'service-request:accepted': 'Accepted. A Section Supervisor will assign a technician.',
  'service-request:assigned': 'A technician has been assigned and will start soon.',
  'service-request:in_progress': 'A technician is working on your request.',
  'borrow-slip:pending': 'Waiting for the admin to review your request letter.',
  'borrow-slip:slip_submitted': 'Your borrow slip was received. The admin will release the item.',
  'borrow-slip:released': 'The item was released to you. Return it to ITSD when you are done.',
  'borrow-slip:client_signed': 'Waiting for the admin to sign the Borrow Slip as the receiver.',
}

export function TrackPage() {
  const navigate = useNavigate()
  const [ref, setRef] = useState('')
  const [result, setResult] = useState<TrackResult | null>(null)
  const [name, setName] = useState('')
  const lookup = useAction()
  const confirm = useAction()

  const [mineKey, setMineKey] = useState(0)

  const search = async (value: string, withVoice: boolean) => {
    setResult(null)
    stopSpeaking()
    const r = await lookup.run(() => trackApi.track(value))
    if (r) {
      setResult(r)
      setName(r.name)
      rememberRequest(r.refNo, r.kind)
      setMineKey((k) => k + 1)
      // Only a click on "Track" counts as permission for the browser to play the voice.
      if (withVoice) {
        const line = announcementFor(r)
        if (line) void speak(line)
      }
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    void search(ref, true)
  }

  const openRef = (value: string) => {
    setRef(value)
    void search(value, false)
  }

  // The QR code on a printed ticket opens this page as /ticketing/track/<reference>.
  const { ref: refParam } = useParams<{ ref: string }>()
  useEffect(() => {
    if (refParam) openRef(refParam.toUpperCase())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refParam])

  useEffect(() => stopSpeaking, [])

  const act = async (fn: () => Promise<TrackResult>) => {
    const r = await confirm.run(fn)
    if (r) setResult(r)
  }

  const fillSlip = (refNo: string) => {
    setJson(PENDING_REF_KEY, refNo)
    navigate(TICKET_ROUTES.borrowSlipForm)
  }

  const isBorrow = result?.kind === 'borrow-slip'
  const announcement = result ? announcementFor(result) : null
  const order = isBorrow ? BR_ORDER : SR_ORDER
  const index = result ? order.indexOf(result.status) : -1
  const steps = (isBorrow ? BR_STEPS : SR_STEPS).map(([label, key], i) => ({
    label,
    time: key && result ? result.times[key] : null,
    done: index >= i,
  }))

  return (
    <main className="admin-wrap narrow">
      <BusyOverlay show={lookup.busy || confirm.busy} label={lookup.busy ? 'Searching' : 'Saving'} />
      <MyRequests refreshKey={mineKey} onOpen={openRef} />
      <form className="admin-card login" onSubmit={submit}>
        <h1>Track your request</h1>
        <p className="hint">Enter the reference number you received when you submitted. Service requests start with SR-, borrow requests with BR-.</p>
        <label>Reference number<input type="text" value={ref} placeholder="SR-2026-0001-XXXXX" onChange={(e) => setRef(e.target.value.toUpperCase())} /></label>
        {lookup.error && <p className="submit-err" role="alert">{lookup.error}</p>}
        <button type="submit" className="btn" disabled={lookup.busy || !ref.trim()}>{lookup.busy ? 'Searching…' : 'Track'}</button>
      </form>

      {result && (
        <article className="admin-card">
          <header>
            <strong>{result.refNo}</strong>
            <CopyRefButton value={result.refNo} />
            <StatusBadge status={result.status} labels={isBorrow ? BR_STATUS_LABELS : SR_STATUS_LABELS} />
          </header>
          <div className="admin-grid">
            <div className="field"><span>Office</span><p>{result.office}</p></div>
            <div className="field"><span>Name</span><p>{result.name}</p></div>
            <div className="field"><span>{isBorrow ? 'Equipment requested' : 'Request details'}</span><p>{result.summary}</p></div>
            {isBorrow && result.activity && <div className="field"><span>Activity</span><p>{result.activity}{result.activityDate ? ` (${formatDate(result.activityDate)})` : ''}</p></div>}
          </div>

          {result.status === 'rejected' ? (
            <p className="banner bad">Rejected{result.rejectReason ? `: ${result.rejectReason}` : '.'}</p>
          ) : (
            <Timeline steps={steps} />
          )}

          {HINTS[`${result.kind}:${result.status}`] && <p className="hint">{HINTS[`${result.kind}:${result.status}`]}</p>}
          {!isBorrow && result.resolution?.totalMinutes != null && <p className="hint">Time to resolve: <strong>{formatMinutes(result.resolution.totalMinutes)}</strong> (waiting {formatMinutes(result.resolution.waitingMinutes)}, work {formatMinutes(result.resolution.workingMinutes)}).</p>}
          {!isBorrow && result.handledBy && <p className="hint">Handled by {result.handledBy}{result.section ? ` (${result.section})` : ''}.</p>}
          {!isBorrow && result.remarks && <p className="hint">Technician remarks: {result.remarks}</p>}

          {announcement && canSpeak() && (
            <div className="admin-actions">
              <button type="button" className="btn secondary" onClick={() => speak(announcement)}>Play voice announcement</button>
              <button type="button" className="btn secondary" onClick={stopSpeaking}>Stop</button>
            </div>
          )}

          {isBorrow && result.status === 'accepted' && (
            <div className="admin-actions">
              <p className="hint">Your request was accepted. Next, secure and fill out the Borrow Slip.</p>
              <button type="button" className="btn" onClick={() => fillSlip(result.refNo)}>Fill out the Borrow Slip</button>
            </div>
          )}

          {((!isBorrow && result.status === 'completed') || (isBorrow && result.status === 'returned')) && (
            <div className="admin-actions">
              <p className="hint">
                {isBorrow ? 'The item was marked as returned. Type your name to sign the receiving section.' : 'Your request is done. Type your name to confirm that you received it.'}
              </p>
              <div className="inline-form">
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} aria-label="Your name" />
                <button
                  type="button"
                  className="btn"
                  disabled={confirm.busy || !name.trim()}
                  onClick={() => act(() => (isBorrow ? trackApi.signReceiving(result.refNo, name) : trackApi.confirmReceived(result.refNo, name)))}
                >
                  {isBorrow ? 'Sign receiving section' : 'Client received'}
                </button>
              </div>
              {confirm.error && <p className="submit-err" role="alert">{confirm.error}</p>}
            </div>
          )}
        </article>
      )}
    </main>
  )
}
