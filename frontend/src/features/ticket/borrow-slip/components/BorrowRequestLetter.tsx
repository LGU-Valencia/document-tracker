import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'
import { trackPath } from '@/app/ticketRoutes'
import { lookupsApi } from '@/features/ticket/shared/services/lookups.service'
import { borrowSlipApi } from '@/features/ticket/borrow-slip/services/borrowSlip.service'
import { rememberRequest } from '@/features/ticket/user/services/myRequests'
import { BusyOverlay } from '@/features/ticket/shared/components/LogoLoader'
import { OFFICES } from '@/features/ticket/shared/constants/offices'
import { LETTER_STORAGE_KEY, SLIP_APPROVER } from '@/features/ticket/shared/constants/defaults'
import { useAction } from '@/features/ticket/shared/hooks/useAction'
import { getJson, setJson } from '@/features/ticket/shared/lib/storage'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { SuccessModal } from '@/components/ui/SuccessModal'
import { CopyRefButton } from '@/components/ui/CopyRefButton'
import {
  focusFirstInvalidField,
  useFormValidation,
  validateDateNotBefore,
  validateOptionalContactNumber,
  validateRequired,
} from '@/features/ticket/shared/lib/formValidation'
import type { ValidationSchema } from '@/features/ticket/shared/lib/formValidation'
import { TicketPrintControls } from '@/features/ticket/shared/components/TicketPrintControls'
import { BorrowRequestLetterPreview } from '@/features/ticket/borrow-slip/components/BorrowRequestLetterPreview'
import { BorrowRequestLetterPrintSheet } from '@/features/ticket/borrow-slip/components/BorrowRequestLetterPrintSheet'
import type { BorrowRequestLetterData } from '@/features/ticket/borrow-slip/components/BorrowRequestLetterPrintSheet'
import valenciaLogo from '@/features/ticket/shared/assets/valencia-logo.jpg'
import itsdLogo from '@/features/ticket/shared/assets/itsd-logo.jpg'

const EMPTY: BorrowRequestLetterData = {
  office: '',
  name: '',
  contactNumber: '',
  equipmentRequested: '',
  activity: '',
  activityDate: '',
  returnDate: '',
  purpose: '',
}

type LetterErrorKey = 'office' | 'name' | 'contactNumber' | 'equipmentRequested' | 'activity' | 'returnDate'

const LETTER_SCHEMA: ValidationSchema<BorrowRequestLetterData, LetterErrorKey> = {
  office: (l) => validateRequired(l.office, 'Please select an office.'),
  name: (l) => validateRequired(l.name, 'Please enter the requester name.'),
  contactNumber: (l) => validateOptionalContactNumber(l.contactNumber),
  equipmentRequested: (l) => validateRequired(l.equipmentRequested, 'Please specify the equipment requested.'),
  activity: (l) => validateRequired(l.activity, 'Please enter the activity or event.'),
  returnDate: (l) =>
    validateDateNotBefore(
      l.returnDate,
      l.activityDate,
      'Expected return date cannot be earlier than the date of activity.',
    ),
}

function isValidatedLetterKey(key: keyof BorrowRequestLetterData): key is LetterErrorKey {
  return (
    key === 'office' ||
    key === 'name' ||
    key === 'contactNumber' ||
    key === 'equipmentRequested' ||
    key === 'activity' ||
    key === 'returnDate'
  )
}

function loadLetter(): BorrowRequestLetterData {
  const saved = getJson<Partial<BorrowRequestLetterData>>(LETTER_STORAGE_KEY)
  return saved ? { ...EMPTY, ...saved } : EMPTY
}

/** Step 1 of the Borrow Slip process: the client submits a request letter and the admin accepts or rejects it. */
export function BorrowRequestLetter({
  onFillSlip,
  onSubmitted,
  onResetSubmitted,
}: {
  onFillSlip: () => void
  onSubmitted?: () => void
  onResetSubmitted?: () => void
}) {
  const navigate = useNavigate()
  const [letter, setLetter] = useState<BorrowRequestLetterData>(loadLetter)
  const letterRef = useRef(letter)
  letterRef.current = letter

  const [offices, setOffices] = useState<string[]>(OFFICES)
  const [refNo, setRefNo] = useState('')
  const [successOpen, setSuccessOpen] = useState(false)
  const [sent, setSent] = useState<{ name: string; office: string } | null>(null)
  const [submittedSnapshot, setSubmittedSnapshot] = useState<BorrowRequestLetterData | null>(null)
  const [validationError, setValidationError] = useState('')
  const [previewing, setPreviewing] = useState(false)
  const [sealMissing, setSealMissing] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [clearOpen, setClearOpen] = useState(false)
  const { busy, error, run } = useAction()

  const {
    fieldErrors,
    validateFieldOnBlur,
    syncFieldOnChange,
    validateAll,
    resetValidation,
    isFieldValid,
  } = useFormValidation(LETTER_SCHEMA)

  const idPrefix = useId()
  const fieldId = (name: string) => `${idPrefix}-${name}`

  const todayLabel = useMemo(
    () =>
      new Date().toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      }),
    [],
  )

  useEffect(() => {
    lookupsApi.listOffices().then((os) => os.length && setOffices(os)).catch(() => undefined)
  }, [])

  useEffect(() => {
    setJson(LETTER_STORAGE_KEY, letter)
  }, [letter])

  useEffect(() => {
    if (validationError && Object.keys(fieldErrors).length === 0) {
      setValidationError('')
    }
  }, [fieldErrors, validationError])

  const set = (key: keyof BorrowRequestLetterData) => (value: string) => {
    const nextLetter = { ...letterRef.current, [key]: value }
    letterRef.current = nextLetter
    setLetter(nextLetter)
    if (isValidatedLetterKey(key)) {
      syncFieldOnChange(key, nextLetter, { revalidateIfTouched: key === 'office' })
    }
    if (key === 'activityDate') {
      syncFieldOnChange('returnDate', nextLetter)
    }
  }

  const onBlur = (key: LetterErrorKey) => {
    validateFieldOnBlur(key, letterRef.current)
  }

  const onActivityDateBlur = () => {
    if (letterRef.current.returnDate.trim()) {
      validateFieldOnBlur('returnDate', letterRef.current)
    }
  }

  const validate = async (): Promise<boolean> => {
    const current = letterRef.current
    const nextErrors = validateAll(current)
    const errorCount = Object.keys(nextErrors).length

    if (errorCount > 0) {
      setValidationError(
        errorCount === 1
          ? 'Please fix the highlighted field before submitting.'
          : `Please fix the ${errorCount} highlighted fields before submitting.`,
      )
      const order: LetterErrorKey[] = [
        'office',
        'name',
        'contactNumber',
        'equipmentRequested',
        'activity',
        'returnDate',
      ]
      focusFirstInvalidField(order.filter((k) => Boolean(nextErrors[k])).map((k) => fieldId(k)))
      return false
    }

    setValidationError('')
    return true
  }

  const submit = async (): Promise<boolean> => {
    const current = letterRef.current
    const snapshot = { ...current }
    const ref = await run(() => borrowSlipApi.submitBorrowRequest({ ...current }))
    if (!ref) return false
    rememberRequest(ref, 'borrow-slip')
    setRefNo(ref)
    setSuccessOpen(true)
    setSent({ name: current.name, office: current.office })
    setSubmittedSnapshot(snapshot)
    letterRef.current = EMPTY
    setLetter(EMPTY)
    resetValidation()
    onSubmitted?.()
    return true
  }

  const clearLetter = () => {
    letterRef.current = EMPTY
    setLetter(EMPTY)
    resetValidation()
    setValidationError('')
  }

  if (refNo) {
    return (
      <>
        <main className="srf-page bf-page no-print">
          <article className="srf-card">
            <div className="srf-meta-bar">
              <p className="srf-form-ref">
                Information Technology Services Division. Equipment Borrow Request Letter Confirmation.
              </p>
              <span className="srf-autosave" role="status" aria-live="polite">
                <span className="srf-autosave-dot" aria-hidden="true" />
                Submitted
              </span>
            </div>

            <header className="srf-header">
              <div className="srf-identity">
                <div className="bf-seals">
                  {sealMissing ? (
                    <div className="srf-seal-fallback" aria-hidden="true" />
                  ) : (
                    <img
                      src={valenciaLogo}
                      alt="City Government of Valencia official seal"
                      className="srf-seal"
                      onError={() => setSealMissing(true)}
                    />
                  )}
                  <img
                    src={itsdLogo}
                    alt="Information Technology Services Division seal"
                    className="bf-seal-secondary"
                  />
                </div>

                <div className="srf-headings">
                  <p className="srf-gov-name">City Government of Valencia</p>
                  <p className="srf-gov-sub">Information Technology Services Division (ICT/ITSD)</p>
                  <h1 className="srf-title">Request Letter Submitted</h1>
                </div>
              </div>
            </header>

            <div className="rl-confirm-body">
              <div className="srf-alert srf-alert-success" role="status">
                Your equipment borrow request letter has been received by ICT/ITSD for review.
              </div>

              <div className="rl-ref-panel">
                <span className="rl-ref-kicker">Reference Number</span>
                <p className="rl-ref-code">{refNo}</p>
                <p className="rl-ref-note">
                  Save this reference number. The admin will review your request for equipment availability.
                  Use &ldquo;Track Request&rdquo; at the top to check if it was accepted. Once accepted,
                  proceed to Step 2 to complete the Borrow Slip.
                </p>
              </div>

              <div className="srf-post-submit">
                <CopyRefButton value={refNo} label />
                <TicketPrintControls
                  info={{
                    ref: refNo,
                    kind: 'borrow-slip',
                    name: sent?.name,
                    office: sent?.office,
                  }}
                />
              </div>
            </div>

            <footer className="srf-actions">
              <div className="srf-actions-secondary rl-confirm-secondary">
                {submittedSnapshot && (
                  <button
                    type="button"
                    className="srf-btn srf-btn-secondary"
                    onClick={() => setPreviewing(true)}
                  >
                    Print Preview
                  </button>
                )}
                <button
                  type="button"
                  className="srf-btn srf-btn-secondary"
                  onClick={() => {
                    setSuccessOpen(false)
                    onFillSlip()
                  }}
                >
                  I Already Have an Accepted Request
                </button>
                <button
                  type="button"
                  className="srf-btn srf-btn-secondary"
                  onClick={() => {
                    setSuccessOpen(false)
                    setRefNo('')
                    setSubmittedSnapshot(null)
                    onResetSubmitted?.()
                  }}
                >
                  Submit Another Letter
                </button>
              </div>

              <button
                type="button"
                className="srf-btn srf-btn-primary"
                onClick={() => {
                  setSuccessOpen(false)
                  navigate(trackPath(refNo))
                }}
              >
                Track Request
              </button>
            </footer>
          </article>
        </main>

        {!previewing && submittedSnapshot && (
          <div className="srf-print-only" aria-hidden="true">
            <BorrowRequestLetterPrintSheet d={submittedSnapshot} dateLabel={todayLabel} refNo={refNo} />
          </div>
        )}

        {previewing && submittedSnapshot && (
          <BorrowRequestLetterPreview
            letter={submittedSnapshot}
            dateLabel={todayLabel}
            refNo={refNo}
            onClose={() => setPreviewing(false)}
          />
        )}

        {/* Large animated success shown after the request letter is submitted */}
        <SuccessModal
          open={successOpen}
          refNo={refNo}
          kind="borrow-slip"
          heading="Request letter submitted"
          message="Your equipment borrow request letter has been received by ICT/ITSD for review."
          onClose={() => setSuccessOpen(false)}
        />
      </>
    )
  }

  const displayError = validationError || error

  return (
    <>
      <BusyOverlay show={busy} label="Submitting your request letter" />

      <main className="srf-page bf-page srf-has-sticky-bar no-print">
        <form
          className="srf-form"
          noValidate
          aria-busy={busy}
          onSubmit={(e) => {
            e.preventDefault()
            void validate().then((ok) => {
              if (ok) setConfirmOpen(true)
            })
          }}
        >
          <div className="srf-card">
          {/* Top document metadata + autosave indicator */}
          <div className="srf-meta-bar">
            <p className="srf-form-ref">
              Information Technology Services Division. Request letter for borrowing ITSD equipment.
            </p>
            <span className="srf-autosave" role="status" aria-live="polite">
              <span className="srf-autosave-dot" aria-hidden="true" />
              Your entries are saved in this browser.
            </span>
          </div>

          {/* Official Government Correspondence Header */}
          <header className="srf-header">
            <div className="srf-identity">
              <div className="bf-seals">
                {sealMissing ? (
                  <div className="srf-seal-fallback" aria-hidden="true" />
                ) : (
                  <img
                    src={valenciaLogo}
                    alt="City Government of Valencia official seal"
                    className="srf-seal"
                    onError={() => setSealMissing(true)}
                  />
                )}
                <img
                  src={itsdLogo}
                  alt="Information Technology Services Division seal"
                  className="bf-seal-secondary"
                />
              </div>

              <div className="srf-headings">
                <p className="srf-gov-name">City Government of Valencia</p>
                <p className="srf-gov-sub">Information Technology Services Division (ICT/ITSD)</p>
                <h1 className="srf-title">Equipment Borrow Request Letter</h1>
              </div>
            </div>

            <div className="bf-doc-meta">
              <span className="bf-doc-meta-label">Date Prepared</span>
              <span className="bf-doc-meta-value">{todayLabel}</span>
            </div>
          </header>

          {/* Section 1: Requester Information */}
          <section className="srf-section" aria-labelledby={fieldId('sec-requester')}>
            <div className="srf-section-head">
              <h2 id={fieldId('sec-requester')} className="srf-section-title">
                Requester Information
              </h2>
              <p className="srf-section-desc">
                Provide your office and contact details so ICT/ITSD can coordinate approval and equipment release.
              </p>
            </div>

            <div className="srf-grid-2">
              <div className="srf-field bf-span-2">
                <label htmlFor={fieldId('office')} className="srf-label">
                  Office / Department
                  <span className="srf-req" aria-hidden="true">*</span>
                </label>
                <div className="srf-select-wrap">
                  <select
                    id={fieldId('office')}
                    className={`srf-select${!letter.office ? ' srf-select-placeholder' : ''}${fieldErrors.office ? ' is-error' : isFieldValid('office', letter) ? ' is-valid' : ''}`}
                    value={letter.office}
                    aria-required="true"
                    aria-invalid={Boolean(fieldErrors.office)}
                    aria-describedby={fieldErrors.office ? fieldId('office-err') : undefined}
                    onChange={(e) => set('office')(e.target.value)}
                    onBlur={() => onBlur('office')}
                  >
                    <option value="">Select office…</option>
                    {offices.map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                  <ChevronDown className="srf-select-icon" size={16} aria-hidden="true" />
                </div>
                {fieldErrors.office && (
                  <p id={fieldId('office-err')} className="srf-error-msg" role="alert">
                    {fieldErrors.office}
                  </p>
                )}
              </div>

              <div className="srf-field">
                <label htmlFor={fieldId('name')} className="srf-label">
                  Requester&apos;s Name
                  <span className="srf-req" aria-hidden="true">*</span>
                </label>
                <input
                  id={fieldId('name')}
                  type="text"
                  className={`srf-input${fieldErrors.name ? ' is-error' : isFieldValid('name', letter) ? ' is-valid' : ''}`}
                  placeholder="Full name of requester"
                  value={letter.name}
                  aria-required="true"
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={fieldErrors.name ? fieldId('name-err') : undefined}
                  onChange={(e) => set('name')(e.target.value)}
                  onBlur={() => onBlur('name')}
                />
                {fieldErrors.name && (
                  <p id={fieldId('name-err')} className="srf-error-msg" role="alert">
                    {fieldErrors.name}
                  </p>
                )}
              </div>

              <div className="srf-field">
                <label htmlFor={fieldId('contactNumber')} className="srf-label">
                  Contact Number
                </label>
                <input
                  id={fieldId('contactNumber')}
                  type="tel"
                  className={`srf-input${fieldErrors.contactNumber ? ' is-error' : isFieldValid('contactNumber', letter) ? ' is-valid' : ''}`}
                  placeholder="e.g. 0912 345 6789"
                  value={letter.contactNumber}
                  aria-invalid={Boolean(fieldErrors.contactNumber)}
                  aria-describedby={fieldErrors.contactNumber ? fieldId('contactNumber-err') : undefined}
                  onChange={(e) => set('contactNumber')(e.target.value)}
                  onBlur={() => onBlur('contactNumber')}
                />
                {fieldErrors.contactNumber && (
                  <p id={fieldId('contactNumber-err')} className="srf-error-msg" role="alert">
                    {fieldErrors.contactNumber}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Section 2: Formal Letter Content */}
          <section className="srf-section" aria-labelledby={fieldId('sec-letter')}>
            <div className="srf-section-head">
              <h2 id={fieldId('sec-letter')} className="srf-section-title">
                Letter Content
              </h2>
              <p className="srf-section-desc">
                The administrator will review your request and accept it if the requested equipment is available.
              </p>
            </div>

            <div className="rl-letter-sheet">
              {/* Formal Addressee Header */}
              <div className="rl-addressee-block">
                <div>
                  <p className="rl-meta-label">To</p>
                  <p className="rl-recipient-name">{SLIP_APPROVER.name}</p>
                  <p className="rl-recipient-sub">
                    {SLIP_APPROVER.title} · Information Technology Services Division
                    <br />
                    City Government of Valencia
                  </p>
                </div>

                <div>
                  <p className="rl-meta-label">Thru / Office</p>
                  <p className="rl-recipient-sub">
                    ICT / ITSD Equipment Lending Desk
                  </p>
                </div>
              </div>

              <div className="rl-subject-line">
                <strong>Subject:</strong> Request to Borrow ICT/ITSD Equipment
              </div>

              <p className="rl-salutation">Dear Ma&apos;am / Sir,</p>

              <p className="rl-opening-copy">
                I respectfully request permission to borrow the ICT/ITSD equipment specified below for our upcoming
                official activity. Kindly review the schedule and purpose of the request:
              </p>

              <div className="srf-grid-2">
                <div className="srf-field">
                  <label htmlFor={fieldId('equipmentRequested')} className="srf-label">
                    Equipment Requested
                    <span className="srf-req" aria-hidden="true">*</span>
                  </label>
                  <input
                    id={fieldId('equipmentRequested')}
                    type="text"
                    className={`srf-input${fieldErrors.equipmentRequested ? ' is-error' : isFieldValid('equipmentRequested', letter) ? ' is-valid' : ''}`}
                    placeholder="e.g. Projector, Laptop, White Screen"
                    value={letter.equipmentRequested}
                    aria-required="true"
                    aria-invalid={Boolean(fieldErrors.equipmentRequested)}
                    aria-describedby={fieldErrors.equipmentRequested ? fieldId('equip-err') : undefined}
                    onChange={(e) => set('equipmentRequested')(e.target.value)}
                    onBlur={() => onBlur('equipmentRequested')}
                  />
                  {fieldErrors.equipmentRequested && (
                    <p id={fieldId('equip-err')} className="srf-error-msg" role="alert">
                      {fieldErrors.equipmentRequested}
                    </p>
                  )}
                </div>

                <div className="srf-field">
                  <label htmlFor={fieldId('activity')} className="srf-label">
                    Activity / Event
                    <span className="srf-req" aria-hidden="true">*</span>
                  </label>
                  <input
                    id={fieldId('activity')}
                    type="text"
                    className={`srf-input${fieldErrors.activity ? ' is-error' : isFieldValid('activity', letter) ? ' is-valid' : ''}`}
                    placeholder="Official event, meeting, or seminar"
                    value={letter.activity}
                    aria-required="true"
                    aria-invalid={Boolean(fieldErrors.activity)}
                    aria-describedby={fieldErrors.activity ? fieldId('activity-err') : undefined}
                    onChange={(e) => set('activity')(e.target.value)}
                    onBlur={() => onBlur('activity')}
                  />
                  {fieldErrors.activity && (
                    <p id={fieldId('activity-err')} className="srf-error-msg" role="alert">
                      {fieldErrors.activity}
                    </p>
                  )}
                </div>

                <div className="srf-field">
                  <label htmlFor={fieldId('activityDate')} className="srf-label">
                    Date of Activity
                  </label>
                  <input
                    id={fieldId('activityDate')}
                    type="date"
                    className="srf-input"
                    value={letter.activityDate}
                    onChange={(e) => set('activityDate')(e.target.value)}
                    onBlur={onActivityDateBlur}
                  />
                </div>

                <div className="srf-field">
                  <label htmlFor={fieldId('returnDate')} className="srf-label">
                    Expected Return Date
                  </label>
                  <input
                    id={fieldId('returnDate')}
                    type="date"
                    className={`srf-input${fieldErrors.returnDate ? ' is-error' : isFieldValid('returnDate', letter) ? ' is-valid' : ''}`}
                    value={letter.returnDate}
                    aria-invalid={Boolean(fieldErrors.returnDate)}
                    aria-describedby={fieldErrors.returnDate ? fieldId('returnDate-err') : undefined}
                    onChange={(e) => set('returnDate')(e.target.value)}
                    onBlur={() => onBlur('returnDate')}
                  />
                  {fieldErrors.returnDate && (
                    <p id={fieldId('returnDate-err')} className="srf-error-msg" role="alert">
                      {fieldErrors.returnDate}
                    </p>
                  )}
                </div>

                <div className="srf-field bf-span-2">
                  <label htmlFor={fieldId('purpose')} className="srf-label">
                    Purpose / Request Details
                  </label>
                  <textarea
                    id={fieldId('purpose')}
                    className="srf-textarea srf-textarea-tall"
                    placeholder="State the purpose of the request, venue or setup needs, and any relevant remarks for the ICT/ITSD office…"
                    value={letter.purpose}
                    onChange={(e) => set('purpose')(e.target.value)}
                  />
                </div>
              </div>

              {/* Formal Closing & Live Signatory Block */}
              <div className="rl-closing-block">
                <p className="rl-closing-phrase">
                  Thank you very much for your favorable consideration and continued support.
                  <br />
                  <strong>Respectfully yours,</strong>
                </p>

                <div className="rl-signatory">
                  <span className={`rl-signatory-name${letter.name.trim() ? '' : ' is-placeholder'}`}>
                    {letter.name.trim() || "Requester's Name"}
                  </span>
                  <span className="rl-signatory-detail">
                    {letter.office || 'Office / Department'}
                  </span>
                  {letter.contactNumber.trim() && (
                    <span className="rl-signatory-detail">
                      Contact No.: {letter.contactNumber.trim()}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Validation & Submission Feedback */}
          {displayError && (
            <div className="srf-feedback">
              <div className="srf-alert srf-alert-error" role="alert">
                {displayError}
              </div>
            </div>
          )}

          </div>

          {/* Fixed Bottom Form Action Bar */}
          <footer className="srf-actions-sticky no-print">
            <div className="srf-actions-inner">
              <div className="srf-actions-secondary">
                <button
                  type="button"
                  className="srf-btn srf-btn-secondary"
                  onClick={() => setClearOpen(true)}
                  disabled={busy}
                >
                  Clear Form
                </button>
                <button
                  type="button"
                  className="srf-btn srf-btn-secondary"
                  onClick={() => setPreviewing(true)}
                  disabled={busy}
                >
                  Print Preview
                </button>
              </div>

              <button
                type="submit"
                className="srf-btn srf-btn-primary"
                disabled={busy}
              >
                {busy ? 'Submitting…' : 'Submit Request Letter'}
              </button>
            </div>
          </footer>
        </form>
      </main>

      {/* Direct Ctrl+P official printable correspondence sheet */}
      {!previewing && (
        <div className="srf-print-only" aria-hidden="true">
          <BorrowRequestLetterPrintSheet d={letter} dateLabel={todayLabel} />
        </div>
      )}

      {previewing && (
        <BorrowRequestLetterPreview
          letter={letter}
          dateLabel={todayLabel}
          onClose={() => setPreviewing(false)}
        />
      )}

      {/* Confirmation before the real submit */}
      <ConfirmModal
        open={confirmOpen}
        title="Submit this request letter?"
        description={<>You are submitting an equipment borrow request letter to ICT/ITSD for <strong>{letter.office || 'your office'}</strong>. The admin will review it for equipment availability before you fill out the borrow slip.</>}
        confirmLabel="Submit request letter"
        cancelLabel="Keep editing"
        busy={busy}
        error={error}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          void submit().then((ok) => {
            if (ok) setConfirmOpen(false)
          })
        }}
      />

      <ConfirmModal
        open={clearOpen}
        title="Clear this request letter?"
        description="All entries on this letter will be removed from this browser. This cannot be undone."
        danger
        confirmLabel="Clear letter"
        cancelLabel="Keep entries"
        onCancel={() => setClearOpen(false)}
        onConfirm={() => {
          clearLetter()
          setClearOpen(false)
        }}
      />
    </>
  )
}
