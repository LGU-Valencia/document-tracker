import { SLIP_APPROVER } from '@/features/ticket/shared/constants/defaults'
import { formatDate } from '@/features/ticket/shared/lib/format'
import valenciaSeal from '@/features/ticket/shared/assets/valencia-seal.jpg'
import itsdLogo from '@/features/ticket/shared/assets/itsd-logo.jpg'

export interface BorrowRequestLetterData {
  office: string
  name: string
  contactNumber: string
  equipmentRequested: string
  activity: string
  activityDate: string
  returnDate: string
  purpose: string
}

/** Official printable A4 government Request Letter for borrowing ITSD equipment. */
export function BorrowRequestLetterPrintSheet({
  d,
  dateLabel,
  refNo,
}: {
  d: BorrowRequestLetterData
  dateLabel: string
  refNo?: string
}) {
  return (
    <div className="paper letter-paper">
      <header className="letter-head">
        <img src={valenciaSeal} alt="City Government of Valencia seal" />
        <div className="letter-head-text">
          <p className="letter-head-republic">Republic of the Philippines · Province of Bukidnon</p>
          <p className="letter-head-city">CITY GOVERNMENT OF VALENCIA</p>
          <p className="letter-head-div">Information Technology Services Division (ICT/ITSD)</p>
        </div>
        <img src={itsdLogo} alt="ITSD seal" />
      </header>

      <h1 className="letter-doc-title">Equipment Borrow Request Letter</h1>

      <p className="letter-date">
        {refNo ? `Reference No.: ${refNo}  |  ` : ''}
        Date: {dateLabel}
      </p>

      <div className="letter-to">
        <p><strong>{SLIP_APPROVER.name}</strong></p>
        <p>{SLIP_APPROVER.title}</p>
        <p>Information Technology Services Division</p>
        <p>City Government of Valencia</p>
      </div>

      <p className="letter-subject">
        <strong>Subject:</strong> Request to Borrow ICT/ITSD Equipment
      </p>

      <p className="letter-salutation">Dear Ma&apos;am / Sir,</p>

      <p className="letter-para">
        I respectfully request permission to borrow ICT/ITSD equipment from your office for official use by{' '}
        <strong>{d.office || '____________________________'}</strong>. The details of the requested equipment and
        scheduled activity are provided below for your review and approval:
      </p>

      <table className="letter-details-table">
        <tbody>
          <tr>
            <th>Requesting Office</th>
            <td>{d.office}</td>
          </tr>
          <tr>
            <th>Requester&apos;s Name</th>
            <td>{d.name}</td>
          </tr>
          <tr>
            <th>Contact Number</th>
            <td>{d.contactNumber}</td>
          </tr>
          <tr>
            <th>Equipment Requested</th>
            <td>{d.equipmentRequested}</td>
          </tr>
          <tr>
            <th>Activity / Event</th>
            <td>{d.activity}</td>
          </tr>
          <tr>
            <th>Date of Activity</th>
            <td>{formatDate(d.activityDate)}</td>
          </tr>
          <tr>
            <th>Expected Return Date</th>
            <td>{formatDate(d.returnDate)}</td>
          </tr>
        </tbody>
      </table>

      <div className="letter-purpose-box">
        <span className="letter-purpose-label">Purpose / Additional Details</span>
        <div>{d.purpose}</div>
      </div>

      <p className="letter-para">
        We assure your office that the borrowed equipment will be handled with utmost care and returned promptly in good
        working condition upon completion of the activity. Thank you very much for your favorable consideration and
        continued support.
      </p>

      <div className="letter-signoff">
        <p className="letter-salutation">Respectfully yours,</p>

        <div className="letter-signoff-grid">
          <div className="letter-sig-col">
            <div className="letter-sig-space" />
            <div className="letter-sig-line">{d.name}</div>
            <span className="letter-sig-sub">Signature over Printed Name</span>
            {d.office && <span className="letter-sig-sub">{d.office}</span>}
            {d.contactNumber && <span className="letter-sig-sub">Contact: {d.contactNumber}</span>}
          </div>

          <div className="letter-sig-col">
            <span className="letter-sig-sub">Received / Action Taken by ITSD:</span>
            <div className="letter-sig-space" />
            <div className="letter-sig-line" />
            <span className="letter-sig-sub">Authorized ITSD Personnel &amp; Date</span>
          </div>
        </div>
      </div>
    </div>
  )
}
