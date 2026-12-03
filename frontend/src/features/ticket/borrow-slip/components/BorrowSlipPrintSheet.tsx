import { SLIP_APPROVER } from '@/features/ticket/shared/constants/defaults'
import { formatDate } from '@/features/ticket/shared/lib/format'
import { EQUIPMENT_TYPES } from '@/features/ticket/borrow-slip/types/BorrowSlip'
import type { BorrowSlip } from '@/features/ticket/borrow-slip/types/BorrowSlip'
import valenciaSeal from '@/features/ticket/shared/assets/valencia-seal.jpg'
import itsdLogo from '@/features/ticket/shared/assets/itsd-logo.jpg'

function Line({ label, value, ghost = false }: { label: string; value: string; ghost?: boolean }) {
  return (
    <div className={`slip-line ${ghost ? 'ghost' : ''}`}>
      <b>{label}</b>
      <span>{value}</span>
    </div>
  )
}

function Signature({ label, name }: { label: string; name: string }) {
  return (
    <>
      <b>{label}</b>
      <div className="slip-signspace" />
      <div className="slip-printed">{name}</div>
      <div className="slip-caption">Signature over Printed Name</div>
    </>
  )
}

/** The printable ITSD Borrow Slip. */
export function BorrowSlipPrintSheet({ d }: { d: BorrowSlip }) {
  const rows: [string, string][] = [
    ['Tag Number:', d.tagNumber],
    ['Serial Number:', d.serialNumber],
    ['Brand:', d.brand],
    ['Model:', d.model],
    ['PAR Number:', d.parNumber],
    ['PAR Assigned to:', d.parAssignedTo],
    ['Amount:', d.amount],
  ]

  return (
    <div className="paper slip">
      <header className="slip-head">
        <img src={valenciaSeal} alt="City Government of Valencia seal" />
        <div className="slip-title">
          <p>City Government of Valencia</p>
          <p>Information Technology Services Division</p>
          <h1>BORROW SLIP</h1>
        </div>
        <img src={itsdLogo} alt="ITSD logo" />
      </header>

      {d.refNo.trim() && (
        <p className="slip-ref-line">Reference No.: {d.refNo.trim().toUpperCase()}</p>
      )}

      <Line label="Office:" value={d.office} />
      <Line label="Name:" value={d.name} />
      <Line label="Date:" value={formatDate(d.date)} />

      <h2 className="slip-bar">EQUIPMENT TYPE</h2>
      <div className="slip-types">
        {EQUIPMENT_TYPES.map((t) => {
          const on = d.equipmentTypes.includes(t.key)
          return (
            <div className="check" key={t.key}>
              <span className={`cb ${on ? 'on' : ''}`} />
              <span>{t.label}</span>
              {t.key === 'other' && <span className="slip-other">{on ? d.otherSpecify : ''}</span>}
            </div>
          )
        })}
      </div>

      <h2 className="slip-bar">EQUIPMENT DESCRIPTION</h2>
      <table className="slip-table">
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label}>
              <th>{label}</th>
              <td>{value}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="slip-activity">
        <Line label="Activity:" value={d.activity} />
        <Line label="Date:" value={formatDate(d.activityDate)} />
        <Line label="Purpose:" value={d.purpose} />
      </div>

      <div className="slip-ack-print">
        <strong>Acknowledgment:</strong> I acknowledge receipt of the ICT/ITSD equipment listed above in good working
        condition and assume responsibility for its proper care and prompt return upon completion of the stated activity.
      </div>

      <div className="slip-approval">
        <b>Recommending Approval</b>
        <div className="slip-sign">
          <span className="name">{SLIP_APPROVER.name}</span>
          <small>{SLIP_APPROVER.title}</small>
        </div>
      </div>

      <div className="slip-foot">
        <div>
          <Signature label="Borrowed:" name={d.borrowedBy} />
          <Line label="Date:" value="" ghost />
        </div>
        <div>
          <Signature label="Returned:" name={d.returnedBy} />
          <Line label="Date:" value={formatDate(d.returnedDate)} />
        </div>
      </div>
    </div>
  )
}
