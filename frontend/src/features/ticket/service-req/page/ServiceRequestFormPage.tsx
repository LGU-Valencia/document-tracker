import { Link } from 'react-router-dom'
import { trackPath } from '@/app/ticketRoutes'
import { BusyOverlay } from '@/features/ticket/shared/components/LogoLoader'
import { useState } from 'react'
import { Cell, SelectCell, TextArea } from '@/features/ticket/shared/components/FormFields'
import { PrintPreview } from '@/features/ticket/service-req/components/PrintPreview'
import { TicketPrintControls } from '@/features/ticket/shared/components/TicketPrintControls'
import { useServiceRequestForm } from '@/features/ticket/service-req/hooks/useServiceRequestForm'
import valenciaLogo from '@/features/ticket/shared/assets/valencia-logo.jpg'

export function ServiceRequestFormPage() {
  const {
    form, set, offices, categories, sealMissing, onSealError,
    submitting, submitted, ticketNo, lastInfo, error, handleSubmit, clearForm,
  } = useServiceRequestForm()
  const [previewing, setPreviewing] = useState(false)

  return (
    <>
      <BusyOverlay show={submitting} label="Submitting your request" />
      <div className="toolbar no-print">
        <span>Your entries are saved in this browser.</span>
        <div>
          <button type="button" className="btn secondary" onClick={clearForm}>Clear form</button>
          <button type="button" className="btn" onClick={() => setPreviewing(true)}>Print preview</button>
        </div>
      </div>

      <main className={`sheet ${previewing ? 'no-print' : ''}`}>
        <p className="form-ref">ICT Form A (Revised February 1, 2024). This form is not for sale. Reproduction is allowed.</p>

        <header className="box head">
          <div className="head-seal">
            {sealMissing ? (
              <div className="seal-fallback" aria-hidden="true" />
            ) : (
              <img src={valenciaLogo} alt="City of Valencia seal" onError={onSealError} />
            )}
            <p>City Government of Valencia<br /><em>(City of Golden Harvest)</em></p>
          </div>
          <div className="head-main">
            <div className="head-title">
              <Cell label="ISRF No." className="isrf" value={form.isrfNo} onChange={(v) => set('isrfNo', v)} />
              <h1>ICT/ITSD Service Request Form</h1>
            </div>
            <div className="row two">
              <SelectCell label="Office" value={form.office} options={offices} onChange={(v) => set('office', v)} />
              <Cell label="Contact number" type="tel" value={form.contactNumber} onChange={(v) => set('contactNumber', v)} />
            </div>
            <div className="row two">
              <Cell label="Name" value={form.name} onChange={(v) => set('name', v)} />
              <Cell label="Date" type="date" value={form.date} onChange={(v) => set('date', v)} />
            </div>
          </div>
        </header>

        <section className="box split">
          <div className="stack">
            <Cell label="Tag number" value={form.tagNumber} onChange={(v) => set('tagNumber', v)} />
          </div>
          <div className="stack">
            <TextArea label="Request details" className="grow" value={form.requestDetails} onChange={(v) => set('requestDetails', v)} />
            <div className="power">
              <fieldset>
                <legend>With power cord</legend>
                <label><input type="radio" name="power" checked={form.withPowerCord === 'yes'} onChange={() => set('withPowerCord', 'yes')} /> Yes</label>
                <label><input type="radio" name="power" checked={form.withPowerCord === 'no'} onChange={() => set('withPowerCord', 'no')} /> No</label>
              </fieldset>
              <fieldset>
                <legend>Level</legend>
                {(['1', '2', '3'] as const).map((n) => (
                  <label key={n}><input type="radio" name="level" checked={form.level === n} onChange={() => set('level', n)} /> {n}</label>
                ))}
              </fieldset>
            </div>
          </div>
        </section>

        <section className="box split">
          <div className="stack">
            <Cell label="Service type" value={form.serviceType} onChange={(v) => set('serviceType', v)} />
            <SelectCell label="Category" value={form.category} options={categories} onChange={(v) => set('category', v)} />
            <Cell label="Equipment" value={form.equipment} onChange={(v) => set('equipment', v)} />
          </div>
          <div className="stack">
            <TextArea label="Diagnosis" className="grow" value={form.diagnosis} onChange={(v) => set('diagnosis', v)} />
            <TextArea label="Action/recommendation" className="grow" value={form.action} onChange={(v) => set('action', v)} />
          </div>
        </section>

        <div className="submit-row no-print">
          {error && <span className="submit-err" role="alert">{error}</span>}
          {submitted && (
            <span className="submit-ok" role="status">
              Request submitted. Your ticket number is <strong>{ticketNo}</strong>. Save it to track your request. Salamat!
            </span>
          )}
          <button type="button" className="btn submit-btn" disabled={submitting} onClick={handleSubmit}>
            {submitting ? 'Submitting…' : 'Submit Request Form'}
          </button>
        </div>
        {submitted && ticketNo && (
          <div className="submit-extra no-print">
            <Link className="btn secondary" to={trackPath(ticketNo)}>Track this request</Link>
            <TicketPrintControls info={{ ref: ticketNo, kind: 'service-request', name: lastInfo?.name, office: lastInfo?.office }} />
          </div>
        )}
      </main>

      {previewing && <PrintPreview form={form} onClose={() => setPreviewing(false)} />}
    </>
  )
}
