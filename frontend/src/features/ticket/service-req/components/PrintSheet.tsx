import { formatDate, formatDateTime } from '@/features/ticket/shared/lib/format'
import type { RequestForm } from '@/features/ticket/service-req/types/RequestForm'
import valenciaLogo from '@/features/ticket/shared/assets/valencia-logo.jpg'

function Val({ label, value }: { label: string; value: string }) {
  return (
    <div className="cell">
      <label>{label}</label>
      <div className="val">{value}</div>
    </div>
  )
}

function CheckBox({ on, label }: { on: boolean; label: string }) {
  return (
    <div className="check">
      <span className={`cb ${on ? 'on' : ''}`} />
      <span>{label}</span>
    </div>
  )
}

/** The printable ICT Form A (includes the "For ICT personnel use only" section). */
export function PrintSheet({ d }: { d: RequestForm }) {
  return (
    <div className="paper">
      <p className="form-ref">ICT Form A (Revised February 1, 2024). This form is not for sale. Reproduction is allowed.</p>

      <header className="box head">
        <div className="head-seal">
          <img src={valenciaLogo} alt="" />
          <p>
            City Government of Valencia
            <br />
            <em>(City of Golden Harvest)</em>
          </p>
        </div>
        <div className="head-main">
          <div className="head-title">
            <div className="isrf">
              <Val label="ISRF No." value={d.isrfNo} />
            </div>
            <h1>ICT/ITSD Service Request Form</h1>
          </div>
          <div className="row two">
            <Val label="Office" value={d.office} />
            <Val label="Contact number" value={d.contactNumber} />
          </div>
          <div className="row two">
            <Val label="Name" value={d.name} />
            <Val label="Date" value={formatDate(d.date)} />
          </div>
        </div>
      </header>

      <section className="box split">
        <div className="stack">
          <Val label="Tag number" value={d.tagNumber} />
        </div>
        <div className="stack">
          <Val label="Request details" value={d.requestDetails} />
          <div className="power">
            <span className="level">With power cord:</span>
            <CheckBox on={d.withPowerCord === 'yes'} label="Yes" />
            <CheckBox on={d.withPowerCord === 'no'} label="No" />
            <span className="level">Level:</span>
            {(['1', '2', '3'] as const).map((n) => (
              <CheckBox key={n} on={d.level === n} label={n} />
            ))}
          </div>
        </div>
      </section>

      <section className="box split">
        <div className="stack">
          <Val label="Service type" value={d.serviceType} />
          <Val label="Category" value={d.category} />
          <Val label="Equipment" value={d.equipment} />
        </div>
        <div className="stack">
          <Val label="Diagnosis" value={d.diagnosis} />
          <Val label="Action/recommendation" value={d.action} />
        </div>
      </section>

      <section className="box personnel">
        <h2 className="bar">For ICT personnel use only</h2>
        <div className="personnel-grid">
          <div className="remarks">
            <h3>Remarks</h3>
            <Val label="Date/time of accomplishment" value={formatDateTime(d.accomplishedAt)} />
            <CheckBox on={d.resolved} label="Resolved" />
            <CheckBox on={d.partsReplacement} label="Parts replacement" />
            <Val label="Specify parts" value={d.partsSpecify} />
            <CheckBox on={d.underWarranty} label="Under warranty" />
            <CheckBox on={d.disposal} label="Disposal" />
            <CheckBox on={d.others} label="Others" />
          </div>
          <div className="signoff">
            <div className="signoff-part">
              <h3>Technical personnel</h3>
              <Val label="Name" value={d.techName} />
              <Val label="Signature" value={d.techSignature} />
            </div>
            <div className="signoff-part">
              <h3>Released details</h3>
              <Val label="Date" value={formatDate(d.releasedDate)} />
              <Val label="Name & signature" value={d.releasedBy} />
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
