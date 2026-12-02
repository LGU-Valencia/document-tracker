import { useNavigate } from 'react-router-dom'
import { trackPath } from '@/app/ticketRoutes'
import { lookupsApi } from '@/features/ticket/shared/services/lookups.service'
import { borrowSlipApi } from '@/features/ticket/borrow-slip/services/borrowSlip.service'
import { rememberRequest } from '@/features/ticket/user/services/myRequests'
import { BusyOverlay } from '@/features/ticket/shared/components/LogoLoader'
import { useEffect, useState } from 'react'
import { OFFICES } from '@/features/ticket/shared/constants/offices'
import { useAction } from '@/features/ticket/shared/hooks/useAction'
import { Cell, SelectCell, TextArea } from '@/features/ticket/shared/components/FormFields'
import { TicketPrintControls } from '@/features/ticket/shared/components/TicketPrintControls'

const EMPTY = { office: '', name: '', contactNumber: '', equipmentRequested: '', activity: '', activityDate: '', returnDate: '', purpose: '' }

/** Step 1 of the Borrow Slip process: the client submits a request letter and the admin accepts or rejects it. */
export function BorrowRequestLetter({ onFillSlip }: { onFillSlip: () => void }) {
  const navigate = useNavigate()
  const [letter, setLetter] = useState(EMPTY)
  const [offices, setOffices] = useState<string[]>(OFFICES)
  const [refNo, setRefNo] = useState('')
  const [sent, setSent] = useState<{ name: string; office: string } | null>(null)
  const { busy, error, run } = useAction()
  const set = (key: keyof typeof EMPTY) => (value: string) => setLetter((prev) => ({ ...prev, [key]: value }))
  const ready = letter.office && letter.name.trim() && letter.equipmentRequested.trim() && letter.activity.trim()

  useEffect(() => {
    lookupsApi.listOffices().then((os) => os.length && setOffices(os)).catch(() => undefined)
  }, [])

  const submit = async () => {
    const ref = await run(() => borrowSlipApi.submitBorrowRequest(letter))
    if (ref) {
      rememberRequest(ref, 'borrow-slip')
      setRefNo(ref)
      setSent({ name: letter.name, office: letter.office })
      setLetter(EMPTY)
    }
  }

  if (refNo) {
    return (
      <main className="admin-wrap narrow">
        <article className="admin-card">
          <h1>Request letter submitted</h1>
          <p>Your reference number is:</p>
          <p className="ref-big">{refNo}</p>
          <p className="hint">Save this number. The admin will review your request. Use "Track request" at the top to see if it was accepted. If it is accepted, secure and fill out the Borrow Slip.</p>
          <div className="admin-actions print-ticket-row">
            <TicketPrintControls info={{ ref: refNo, kind: 'borrow-slip', name: sent?.name, office: sent?.office }} />
          </div>
          <div className="admin-actions">
            <button type="button" className="btn" onClick={() => navigate(trackPath(refNo))}>Track request</button>
            <button type="button" className="btn secondary" onClick={onFillSlip}>I already have an accepted request</button>
            <button type="button" className="btn secondary" onClick={() => setRefNo('')}>Submit another letter</button>
          </div>
        </article>
      </main>
    )
  }

  return (
    <main className="sheet slip-sheet">
      <BusyOverlay show={busy} label="Submitting your request letter" />
      <p className="form-ref">Request letter for borrowing ITSD equipment. The admin will accept it if the item is available.</p>
      <section className="box">
        <h2 className="bar">Request letter</h2>
        <div className="slip-grid">
          <SelectCell label="Office" value={letter.office} options={offices} onChange={set('office')} />
          <Cell label="Name" value={letter.name} onChange={set('name')} />
          <Cell label="Contact number" type="tel" value={letter.contactNumber} onChange={set('contactNumber')} />
          <Cell label="Equipment requested" value={letter.equipmentRequested} placeholder="e.g. Projector, laptop" onChange={set('equipmentRequested')} />
          <Cell label="Activity" value={letter.activity} onChange={set('activity')} />
          <Cell label="Date of activity" type="date" value={letter.activityDate} onChange={set('activityDate')} />
          <Cell label="Expected return date" type="date" value={letter.returnDate} onChange={set('returnDate')} />
          <TextArea label="Purpose" className="span2" value={letter.purpose} onChange={set('purpose')} />
        </div>
      </section>
      <div className="submit-row no-print">
        {error && <span className="submit-err" role="alert">{error}</span>}
        <button type="button" className="btn submit-btn" disabled={busy || !ready} onClick={submit}>
          {busy ? 'Submitting…' : 'Submit REQUEST LETTER'}
        </button>
      </div>
    </main>
  )
}
