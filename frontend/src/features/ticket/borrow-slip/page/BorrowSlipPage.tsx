import { BusyOverlay } from '@/features/ticket/shared/components/LogoLoader'
import { useState } from 'react'
import { BorrowRequestLetter } from '@/features/ticket/borrow-slip/components/BorrowRequestLetter'
import { BorrowSlipPreview } from '@/features/ticket/borrow-slip/components/BorrowSlipPreview'
import { Cell, SelectCell, TextArea } from '@/features/ticket/shared/components/FormFields'
import { TicketPrintControls } from '@/features/ticket/shared/components/TicketPrintControls'
import { PENDING_REF_KEY, SLIP_APPROVER } from '@/features/ticket/shared/constants/defaults'
import { useBorrowSlipForm } from '@/features/ticket/borrow-slip/hooks/useBorrowSlipForm'
import { getJson } from '@/features/ticket/shared/lib/storage'
import { EQUIPMENT_TYPES } from '@/features/ticket/borrow-slip/types/BorrowSlip'
import valenciaSeal from '@/features/ticket/shared/assets/valencia-seal.jpg'
import itsdLogo from '@/features/ticket/shared/assets/itsd-logo.jpg'

function BorrowSlipForm() {
  const { slip, set, toggleType, offices, submitting, submitted, lastInfo, error, handleSubmit, clearSlip, loadRequest } = useBorrowSlipForm()
  const [previewing, setPreviewing] = useState(false)
  const otherOn = slip.equipmentTypes.includes('other')

  return (
    <>
      <BusyOverlay show={submitting} label="Submitting your borrow slip" />
      <div className="toolbar no-print">
        <span>Your entries are saved in this browser.</span>
        <div>
          <button type="button" className="btn secondary" onClick={clearSlip}>Clear Slip</button>
          <button type="button" className="btn" onClick={() => setPreviewing(true)}>Save/Print PDF</button>
        </div>
      </div>

      <main className={`sheet slip-sheet ${previewing ? 'no-print' : ''}`}>
        <p className="form-ref">Information Technology Services Division. Borrow Slip for ITSD equipment.</p>

        <section className="box no-print">
          <div className="ref-row">
            <Cell
              label="Request reference no. (from your accepted request letter)"
              value={slip.refNo}
              placeholder="BR-2026-0001-XXXXX"
              onChange={(v) => set('refNo', v.toUpperCase())}
            />
            <button type="button" className="btn secondary" disabled={!slip.refNo.trim()} onClick={loadRequest}>Load my request</button>
          </div>
        </section>

        <header className="box head">
          <div className="head-seal slip-logos">
            <div className="logos">
              <img src={valenciaSeal} alt="City of Valencia seal" />
              <img src={itsdLogo} alt="ITSD logo" />
            </div>
            <p>Information Technology<br />Services Division</p>
          </div>
          <div className="head-main">
            <div className="head-title">
              <h1>BORROW SLIP</h1>
            </div>
            <div className="row">
              <SelectCell label="Office" value={slip.office} options={offices} onChange={(v) => set('office', v)} />
            </div>
            <div className="row two">
              <Cell label="Name" value={slip.name} onChange={(v) => set('name', v)} />
              <Cell label="Date" type="date" value={slip.date} onChange={(v) => set('date', v)} />
            </div>
          </div>
        </header>

        <section className="box">
          <h2 className="bar">Equipment type</h2>
          <div className="power slip-types-form" role="group" aria-label="Equipment type">
            {EQUIPMENT_TYPES.map((t) => (
              <label key={t.key}>
                <input type="checkbox" checked={slip.equipmentTypes.includes(t.key)} onChange={() => toggleType(t.key)} /> {t.label}
              </label>
            ))}
          </div>
          <Cell
            label="Other (specify)"
            value={slip.otherSpecify}
            disabled={!otherOn}
            placeholder={otherOn ? 'e.g. white screen' : 'Tick "Other" to specify'}
            onChange={(v) => set('otherSpecify', v)}
          />
        </section>

        <section className="box">
          <h2 className="bar">Equipment description</h2>
          <div className="slip-grid">
            <Cell label="Tag number" value={slip.tagNumber} onChange={(v) => set('tagNumber', v)} />
            <Cell label="Serial number" value={slip.serialNumber} onChange={(v) => set('serialNumber', v)} />
            <Cell label="Brand" value={slip.brand} onChange={(v) => set('brand', v)} />
            <Cell label="Model" value={slip.model} onChange={(v) => set('model', v)} />
            <Cell label="PAR number" value={slip.parNumber} onChange={(v) => set('parNumber', v)} />
            <Cell label="PAR assigned to" value={slip.parAssignedTo} onChange={(v) => set('parAssignedTo', v)} />
            <Cell label="Amount" className="span2" value={slip.amount} onChange={(v) => set('amount', v)} />
          </div>
        </section>

        <section className="box">
          <h2 className="bar">Activity</h2>
          <div className="slip-grid">
            <Cell label="Activity" value={slip.activity} onChange={(v) => set('activity', v)} />
            <Cell label="Date of activity" type="date" value={slip.activityDate} onChange={(v) => set('activityDate', v)} />
            <TextArea label="Purpose" className="span2" value={slip.purpose} onChange={(v) => set('purpose', v)} />
          </div>
        </section>

        <section className="box">
          <h2 className="bar">Recommending approval</h2>
          <div className="approver">
            <strong>{SLIP_APPROVER.name}</strong>
            <span>{SLIP_APPROVER.title}</span>
            <small>The signature is added on the printed copy.</small>
          </div>
        </section>

        <section className="box split">
          <div className="stack">
            <Cell label="Borrowed by (signature over printed name)" value={slip.borrowedBy} onChange={(v) => set('borrowedBy', v)} />
          </div>
          <div className="stack">
            <Cell label="Returned by (signature over printed name)" value={slip.returnedBy} onChange={(v) => set('returnedBy', v)} />
            <Cell label="Date returned" type="date" value={slip.returnedDate} onChange={(v) => set('returnedDate', v)} />
          </div>
        </section>

        <div className="submit-row no-print">
          {error && <span className="submit-err" role="alert">{error}</span>}
          {submitted && <span className="submit-ok" role="status">Borrow slip submitted. Salamat!</span>}
          <button type="button" className="btn submit-btn" disabled={submitting} onClick={handleSubmit}>
            {submitting ? 'Submitting…' : 'Submit BORROW SLIP'}
          </button>
        </div>
        {submitted && lastInfo && (
          <div className="submit-extra no-print">
            <TicketPrintControls info={{ ref: lastInfo.ref, kind: 'borrow-slip', name: lastInfo.name, office: lastInfo.office }} />
          </div>
        )}
      </main>

      {previewing && <BorrowSlipPreview slip={slip} onClose={() => setPreviewing(false)} />}
    </>
  )
}

/** Borrow Slip process: 1) request letter, 2) the borrow slip once the admin accepted it. */
export function BorrowSlipPage() {
  const [step, setStep] = useState<'letter' | 'slip'>(() => (getJson<string>(PENDING_REF_KEY) ? 'slip' : 'letter'))

  return (
    <>
      <nav className="steps no-print" aria-label="Borrow slip steps">
        <div>
          <button type="button" className={step === 'letter' ? 'active' : ''} onClick={() => setStep('letter')}>1. Request letter</button>
          <button type="button" className={step === 'slip' ? 'active' : ''} onClick={() => setStep('slip')}>2. Borrow slip</button>
        </div>
      </nav>
      {step === 'letter' ? <BorrowRequestLetter onFillSlip={() => setStep('slip')} /> : <BorrowSlipForm />}
    </>
  )
}
