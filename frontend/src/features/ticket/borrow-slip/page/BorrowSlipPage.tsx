import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronDown } from 'lucide-react'
import { trackPath } from '@/app/ticketRoutes'
import { BusyOverlay } from '@/features/ticket/shared/components/LogoLoader'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { SuccessModal } from '@/components/ui/SuccessModal'
import { CopyRefButton } from '@/components/ui/CopyRefButton'
import { EmailVerifyGate } from '@/features/ticket/shared/components/EmailVerifyGate'
import { BorrowRequestLetter } from '@/features/ticket/borrow-slip/components/BorrowRequestLetter'
import { BorrowSlipPreview } from '@/features/ticket/borrow-slip/components/BorrowSlipPreview'
import { BorrowSlipPrintSheet } from '@/features/ticket/borrow-slip/components/BorrowSlipPrintSheet'
import { TicketPrintControls } from '@/features/ticket/shared/components/TicketPrintControls'
import { PENDING_REF_KEY, SLIP_APPROVER } from '@/features/ticket/shared/constants/defaults'
import { focusFirstInvalidField } from '@/features/ticket/shared/lib/formValidation'
import { useBorrowSlipForm } from '@/features/ticket/borrow-slip/hooks/useBorrowSlipForm'
import type { BorrowSlipErrorKey } from '@/features/ticket/borrow-slip/hooks/useBorrowSlipForm'
import { getJson } from '@/features/ticket/shared/lib/storage'
import { EQUIPMENT_TYPES } from '@/features/ticket/borrow-slip/types/BorrowSlip'
import valenciaLogo from '@/features/ticket/shared/assets/valencia-logo.jpg'
import itsdLogo from '@/features/ticket/shared/assets/itsd-logo.jpg'
import '@/features/ticket/service-req/styles/serviceRequestForm.css'
import '@/features/ticket/borrow-slip/styles/borrowForms.css'

function BorrowSlipForm() {
  const {
    slip,
    set,
    toggleType,
    onBlur,
    offices,
    submitting,
    loadingRequest,
    loadNotice,
    loadError,
    submitted,
    successOpen,
    lastInfo,
    error,
    apiError,
    fieldErrors,
    isFieldValid,
    handleSubmit,
    confirmSubmit,
    resetSubmitted,
    clearSlip,
    loadRequest,
  } = useBorrowSlipForm()
  const [previewing, setPreviewing] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [clearOpen, setClearOpen] = useState(false)
  const [sealMissing, setSealMissing] = useState(false)
  const otherOn = slip.equipmentTypes.includes('other')

  const idPrefix = useId()
  const fieldId = (name: string) => `${idPrefix}-${name}`

  const onFormSubmit = async () => {
    const errors = await handleSubmit()
    if (errors) {
      const order: BorrowSlipErrorKey[] = ['refNo', 'office', 'name', 'equipmentTypes', 'activity']
      const invalidIds = order.filter((k) => Boolean(errors[k])).map((k) => fieldId(k))
      focusFirstInvalidField(invalidIds)
      return
    }
    setConfirmOpen(true)
  }

  const onConfirmSubmit = async () => {
    const ok = await confirmSubmit()
    if (ok) setConfirmOpen(false)
  }

  return (
    <>
      <BusyOverlay show={submitting || loadingRequest} label={loadingRequest ? 'Loading accepted request' : 'Submitting your borrow slip'} />

      <main className="srf-page bf-page srf-has-sticky-bar no-print">
        <form
          className="srf-form"
          noValidate
          aria-busy={submitting}
          onSubmit={(e) => {
            e.preventDefault()
            void onFormSubmit()
          }}
        >
          <div className="srf-card">
          {/* Top document metadata + autosave indicator */}
          <div className="srf-meta-bar">
            <p className="srf-form-ref">
              Information Technology Services Division. Official Borrow Slip for ITSD equipment.
            </p>
            <span className="srf-autosave" role="status" aria-live="polite">
              <span className="srf-autosave-dot" aria-hidden="true" />
              Your entries are saved in this browser.
            </span>
          </div>

          {/* Official Government Document Header */}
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
                <h1 className="srf-title">ICT/ITSD Borrow Slip</h1>
              </div>
            </div>

            <div className="bf-doc-meta">
              <span className="bf-doc-meta-label">Request Reference</span>
              <span className={`bf-doc-meta-value${slip.refNo.trim() ? '' : ' bf-doc-meta-muted'}`}>
                {slip.refNo.trim() ? slip.refNo.trim().toUpperCase() : 'Not yet entered'}
              </span>
            </div>
          </header>

          {/* Section 1: Accepted Request Reference Lookup */}
          <section className="srf-section bf-ref-band" aria-labelledby={fieldId('sec-ref')}>
            <div className="srf-section-head">
              <h2 id={fieldId('sec-ref')} className="srf-section-title">
                Accepted Request Reference
              </h2>
              <p className="srf-section-desc">
                Enter the reference number from your accepted request letter to link this slip and auto-fill your details.
              </p>
            </div>

            <div className="srf-field bf-ref-grid">
              <label htmlFor={fieldId('refNo')} className="srf-label">
                Request Reference No.
                <span className="srf-req" aria-hidden="true">*</span>
              </label>
              <input
                id={fieldId('refNo')}
                type="text"
                className={`srf-input${fieldErrors.refNo || loadError ? ' is-error' : isFieldValid('refNo', slip) ? ' is-valid' : ''}`}
                placeholder="BR-2026-0001-XXXXX"
                value={slip.refNo}
                aria-required="true"
                aria-invalid={Boolean(fieldErrors.refNo || loadError)}
                aria-describedby={
                  fieldErrors.refNo
                    ? fieldId('refNo-err')
                    : loadError
                      ? fieldId('refNo-load-err')
                      : undefined
                }
                onChange={(e) => set('refNo', e.target.value.toUpperCase())}
                onBlur={() => onBlur('refNo')}
              />
              {fieldErrors.refNo && (
                <p id={fieldId('refNo-err')} className="srf-error-msg" role="alert">
                  {fieldErrors.refNo}
                </p>
              )}
              {loadError && (
                <p id={fieldId('refNo-load-err')} className="srf-error-msg ui-fade-in" role="alert">
                  {loadError}
                </p>
              )}
              <button
                type="button"
                className="srf-btn srf-btn-secondary bf-ref-btn"
                disabled={!slip.refNo.trim() || loadingRequest || submitting}
                onClick={loadRequest}
              >
                {loadingRequest ? 'Loading…' : 'Load My Request'}
              </button>
            </div>
            {loadNotice && (
              <p className="bf-load-ok ui-fade-in" role="status">
                {loadNotice}
              </p>
            )}
          </section>

          {/* Section 2: Borrower Information */}
          <section className="srf-section" aria-labelledby={fieldId('sec-borrower')}>
            <div className="srf-section-head">
              <h2 id={fieldId('sec-borrower')} className="srf-section-title">
                Borrower Information
              </h2>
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
                    className={`srf-select${!slip.office ? ' srf-select-placeholder' : ''}${fieldErrors.office ? ' is-error' : isFieldValid('office', slip) ? ' is-valid' : ''}`}
                    value={slip.office}
                    aria-required="true"
                    aria-invalid={Boolean(fieldErrors.office)}
                    aria-describedby={fieldErrors.office ? fieldId('office-err') : undefined}
                    onChange={(e) => set('office', e.target.value)}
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
                  Borrower&apos;s Name
                  <span className="srf-req" aria-hidden="true">*</span>
                </label>
                <input
                  id={fieldId('name')}
                  type="text"
                  className={`srf-input${fieldErrors.name ? ' is-error' : isFieldValid('name', slip) ? ' is-valid' : ''}`}
                  placeholder="Full name of borrower"
                  value={slip.name}
                  aria-required="true"
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={fieldErrors.name ? fieldId('name-err') : undefined}
                  onChange={(e) => set('name', e.target.value)}
                  onBlur={() => onBlur('name')}
                />
                {fieldErrors.name && (
                  <p id={fieldId('name-err')} className="srf-error-msg" role="alert">
                    {fieldErrors.name}
                  </p>
                )}
              </div>

              <div className="srf-field">
                <label htmlFor={fieldId('date')} className="srf-label">
                  Date Borrowed
                </label>
                <input
                  id={fieldId('date')}
                  type="date"
                  className="srf-input"
                  value={slip.date}
                  onChange={(e) => set('date', e.target.value)}
                />
              </div>
            </div>
          </section>

          {/* Section 3: Borrowed Equipment Details */}
          <section className="srf-section" aria-labelledby={fieldId('sec-equipment')}>
            <div className="srf-section-head">
              <h2 id={fieldId('sec-equipment')} className="srf-section-title">
                Borrowed Equipment Details
              </h2>
              <p className="srf-section-desc">
                Select all applicable equipment types and complete the asset identification specifications below.
              </p>
            </div>

            <fieldset className="srf-fieldset">
              <legend className="srf-legend">
                Equipment Type
                <span className="srf-req" aria-hidden="true"> *</span>
              </legend>
              <div
                id={fieldId('equipmentTypes')}
                className={`bf-check-grid${fieldErrors.equipmentTypes ? ' is-error' : isFieldValid('equipmentTypes', slip) ? ' is-valid' : ''}`}
                role="group"
                aria-label="Equipment type"
                aria-invalid={Boolean(fieldErrors.equipmentTypes)}
                aria-describedby={fieldErrors.equipmentTypes ? fieldId('eqtype-err') : undefined}
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                    onBlur('equipmentTypes')
                  }
                }}
              >
                {EQUIPMENT_TYPES.map((t) => (
                  <label key={t.key} className="bf-check-option">
                    <input
                      type="checkbox"
                      checked={slip.equipmentTypes.includes(t.key)}
                      onChange={() => toggleType(t.key)}
                    />
                    <span>{t.label}</span>
                  </label>
                ))}
              </div>
              {fieldErrors.equipmentTypes && (
                <p id={fieldId('eqtype-err')} className="srf-error-msg" role="alert">
                  {fieldErrors.equipmentTypes}
                </p>
              )}
            </fieldset>

            <div className="srf-field bf-other-field">
              <label htmlFor={fieldId('otherSpecify')} className="srf-label">
                Other (Specify)
              </label>
              <input
                id={fieldId('otherSpecify')}
                type="text"
                className="srf-input"
                value={slip.otherSpecify}
                disabled={!otherOn}
                placeholder={otherOn ? 'e.g. White screen, extension cord, HDMI cable' : 'Select "Other" above to specify'}
                onChange={(e) => set('otherSpecify', e.target.value)}
              />
            </div>

            <div className="bf-spec-panel">
              <div className="bf-spec-head">
                <h3 className="bf-spec-title">Equipment Description &amp; Asset Identification</h3>
                <span className="bf-spec-note">Record property details as listed on the unit</span>
              </div>

              <div className="bf-spec-body">
                <div className="srf-grid-2">
                  <div className="srf-field">
                    <label htmlFor={fieldId('tagNumber')} className="srf-label">
                      Tag Number
                    </label>
                    <input
                      id={fieldId('tagNumber')}
                      type="text"
                      className="srf-input"
                      placeholder="Property or asset tag number"
                      value={slip.tagNumber}
                      onChange={(e) => set('tagNumber', e.target.value)}
                    />
                  </div>

                  <div className="srf-field">
                    <label htmlFor={fieldId('serialNumber')} className="srf-label">
                      Serial Number
                    </label>
                    <input
                      id={fieldId('serialNumber')}
                      type="text"
                      className="srf-input"
                      placeholder="Manufacturer serial number"
                      value={slip.serialNumber}
                      onChange={(e) => set('serialNumber', e.target.value)}
                    />
                  </div>

                  <div className="srf-field">
                    <label htmlFor={fieldId('brand')} className="srf-label">
                      Brand
                    </label>
                    <input
                      id={fieldId('brand')}
                      type="text"
                      className="srf-input"
                      placeholder="e.g. Epson, Dell, Lenovo, HP"
                      value={slip.brand}
                      onChange={(e) => set('brand', e.target.value)}
                    />
                  </div>

                  <div className="srf-field">
                    <label htmlFor={fieldId('model')} className="srf-label">
                      Model
                    </label>
                    <input
                      id={fieldId('model')}
                      type="text"
                      className="srf-input"
                      placeholder="Model name or number"
                      value={slip.model}
                      onChange={(e) => set('model', e.target.value)}
                    />
                  </div>

                  <div className="srf-field">
                    <label htmlFor={fieldId('parNumber')} className="srf-label">
                      PAR Number
                    </label>
                    <input
                      id={fieldId('parNumber')}
                      type="text"
                      className="srf-input"
                      placeholder="Property Acknowledgment Receipt no."
                      value={slip.parNumber}
                      onChange={(e) => set('parNumber', e.target.value)}
                    />
                  </div>

                  <div className="srf-field">
                    <label htmlFor={fieldId('parAssignedTo')} className="srf-label">
                      PAR Assigned To
                    </label>
                    <input
                      id={fieldId('parAssignedTo')}
                      type="text"
                      className="srf-input"
                      placeholder="Accountable officer name"
                      value={slip.parAssignedTo}
                      onChange={(e) => set('parAssignedTo', e.target.value)}
                    />
                  </div>

                  <div className="srf-field bf-span-2">
                    <label htmlFor={fieldId('amount')} className="srf-label">
                      Amount
                    </label>
                    <input
                      id={fieldId('amount')}
                      type="text"
                      className="srf-input"
                      placeholder="Recorded unit valuation (if available)"
                      value={slip.amount}
                      onChange={(e) => set('amount', e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Section 4: Activity & Purpose */}
          <section className="srf-section" aria-labelledby={fieldId('sec-activity')}>
            <div className="srf-section-head">
              <h2 id={fieldId('sec-activity')} className="srf-section-title">
                Activity &amp; Purpose
              </h2>
            </div>

            <div className="srf-grid-2">
              <div className="srf-field">
                <label htmlFor={fieldId('activity')} className="srf-label">
                  Activity
                  <span className="srf-req" aria-hidden="true">*</span>
                </label>
                <input
                  id={fieldId('activity')}
                  type="text"
                  className={`srf-input${fieldErrors.activity ? ' is-error' : isFieldValid('activity', slip) ? ' is-valid' : ''}`}
                  placeholder="Name of official activity or event"
                  value={slip.activity}
                  aria-required="true"
                  aria-invalid={Boolean(fieldErrors.activity)}
                  aria-describedby={fieldErrors.activity ? fieldId('activity-err') : undefined}
                  onChange={(e) => set('activity', e.target.value)}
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
                  value={slip.activityDate}
                  onChange={(e) => set('activityDate', e.target.value)}
                />
              </div>

              <div className="srf-field bf-span-2">
                <label htmlFor={fieldId('purpose')} className="srf-label">
                  Purpose
                </label>
                <textarea
                  id={fieldId('purpose')}
                  className="srf-textarea"
                  placeholder="Briefly describe how the borrowed equipment will be used…"
                  value={slip.purpose}
                  onChange={(e) => set('purpose', e.target.value)}
                />
              </div>
            </div>
          </section>

          {/* Section 5: Borrowing Acknowledgment, Approval & Signatures */}
          <section className="srf-section" aria-labelledby={fieldId('sec-signoff')}>
            <div className="srf-section-head">
              <h2 id={fieldId('sec-signoff')} className="srf-section-title">
                Acknowledgment, Approval &amp; Signatures
              </h2>
            </div>

            <div className="bf-ack-box">
              <p className="bf-ack-title">Borrowing Agreement &amp; Accountability</p>
              <p className="bf-ack-text">
                By completing and submitting this Borrow Slip, the borrower acknowledges receipt of the listed
                ICT/ITSD equipment in good working condition and agrees to exercise proper care and return the
                item promptly to the Information Technology Services Division upon completion of the activity.
              </p>
            </div>

            <div className="bf-approver-card">
              <div>
                <p className="bf-approver-role">Recommending Approval</p>
                <p className="bf-approver-name">{SLIP_APPROVER.name}</p>
                <p className="bf-approver-title">{SLIP_APPROVER.title}</p>
              </div>
              <p className="bf-approver-note">Signature is affixed on the printed copy</p>
            </div>

            <div className="srf-grid-2">
              <div className="bf-sig-card">
                <h3 className="bf-sig-heading">Borrower Acknowledgment</h3>
                <div className="srf-field">
                  <label htmlFor={fieldId('borrowedBy')} className="srf-label">
                    Borrowed By (Signature over Printed Name)
                  </label>
                  <input
                    id={fieldId('borrowedBy')}
                    type="text"
                    className="srf-input"
                    placeholder="Printed name of borrower"
                    value={slip.borrowedBy}
                    onChange={(e) => set('borrowedBy', e.target.value)}
                  />
                </div>
              </div>

              <div className="bf-sig-card">
                <h3 className="bf-sig-heading">Return Acknowledgment</h3>
                <div className="srf-field">
                  <label htmlFor={fieldId('returnedBy')} className="srf-label">
                    Returned By (Signature over Printed Name)
                  </label>
                  <input
                    id={fieldId('returnedBy')}
                    type="text"
                    className="srf-input"
                    placeholder="Printed name upon return"
                    value={slip.returnedBy}
                    onChange={(e) => set('returnedBy', e.target.value)}
                  />
                </div>

                <div className="srf-field">
                  <label htmlFor={fieldId('returnedDate')} className="srf-label">
                    Date Returned
                  </label>
                  <input
                    id={fieldId('returnedDate')}
                    type="date"
                    className="srf-input"
                    value={slip.returnedDate}
                    onChange={(e) => set('returnedDate', e.target.value)}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Validation & Submission Feedback */}
          {(error || submitted) && (
            <div className="srf-feedback">
              {error && (
                <div className="srf-alert srf-alert-error" role="alert">
                  {error}
                </div>
              )}

              {submitted && (
                <div className="srf-alert srf-alert-success" role="status">
                  Borrow slip submitted{lastInfo?.ref ? <> for reference <strong>{lastInfo.ref}</strong></> : ''}. Salamat!
                </div>
              )}

              {submitted && lastInfo && (
                <div className="srf-post-submit">
                  <CopyRefButton value={lastInfo.ref} label />
                  <Link className="srf-btn srf-btn-secondary" to={trackPath(lastInfo.ref)}>
                    Track this request
                  </Link>
                  <TicketPrintControls
                    info={{
                      ref: lastInfo.ref,
                      kind: 'borrow-slip',
                      name: lastInfo.name,
                      office: lastInfo.office,
                    }}
                  />
                </div>
              )}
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
                  disabled={submitting}
                >
                  Clear Form
                </button>
                <button
                  type="button"
                  className="srf-btn srf-btn-secondary"
                  onClick={() => setPreviewing(true)}
                  disabled={submitting}
                >
                  Print Preview
                </button>
              </div>

              <button
                type="submit"
                className="srf-btn srf-btn-primary"
                disabled={submitting}
              >
                {submitting ? 'Submitting…' : 'Submit Borrow Slip'}
              </button>
            </div>
          </footer>
        </form>
      </main>

      {/* Direct Ctrl+P official printable sheet (only when PrintPreview modal is closed) */}
      {!previewing && (
        <div className="srf-print-only" aria-hidden="true">
          <BorrowSlipPrintSheet d={slip} />
        </div>
      )}

      {previewing && <BorrowSlipPreview slip={slip} onClose={() => setPreviewing(false)} />}

      {/* Confirmation before the real submit */}
      <ConfirmModal
        open={confirmOpen}
        title="Submit this borrow slip?"
        description={<>You are submitting the borrow slip for <strong>{slip.name || 'the borrower'}</strong> ({slip.office || 'office'}) linking reference <strong>{slip.refNo.trim().toUpperCase()}</strong>. ICT/ITSD will release the item once reviewed.</>}
        confirmLabel="Submit slip"
        cancelLabel="Keep editing"
        busy={submitting}
        error={apiError}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void onConfirmSubmit()}
      />

      <ConfirmModal
        open={clearOpen}
        title="Clear this borrow slip?"
        description="All entries on this slip will be removed from this browser. This cannot be undone."
        danger
        confirmLabel="Clear slip"
        cancelLabel="Keep entries"
        onCancel={() => setClearOpen(false)}
        onConfirm={() => {
          clearSlip()
          setClearOpen(false)
        }}
      />

      {/* Large animated confirmation shown after the backend confirms success */}
      <SuccessModal
        open={successOpen}
        refNo={lastInfo?.ref ?? ''}
        kind="borrow-slip"
        onClose={resetSubmitted}
      />    </>
  )
}

/** Borrow Slip process: 1) request letter, 2) the borrow slip once the admin accepted it. */
export function BorrowSlipPage() {
  const [startedWithPendingRef] = useState(() => Boolean(getJson<string>(PENDING_REF_KEY)))
  const [step, setStep] = useState<'letter' | 'slip'>(() => (startedWithPendingRef ? 'slip' : 'letter'))
  const [letterCompleted, setLetterCompleted] = useState(startedWithPendingRef)

  const letterState = step === 'letter' ? 'current' : letterCompleted ? 'complete' : 'upcoming'
  const slipState = step === 'slip' ? 'current' : 'upcoming'
  const stateLabel = (state: 'current' | 'complete' | 'upcoming') =>
    state === 'current' ? 'Current step' : state === 'complete' ? 'Completed' : 'Upcoming'

  return (
    <>
      <nav className="bf-steps-wrap no-print" aria-label="Borrow slip process">
        <div className="bf-steps">
          <button
            type="button"
            data-state={letterState}
            aria-current={step === 'letter' ? 'step' : undefined}
            className={`bf-step-btn${step === 'letter' ? ' active' : ''}${letterState === 'complete' ? ' is-complete' : ''}`}
            onClick={() => setStep('letter')}
          >
            <span className="bf-step-num" aria-hidden="true">
              {letterState === 'complete' ? <Check className="h-4 w-4" /> : '1'}
            </span>
            <span className="bf-step-copy">
              <span className="bf-step-title">Request Letter</span>
              <span className="bf-step-desc">Submit formal request for equipment availability</span>
              <span className="bf-step-state">{stateLabel(letterState)}</span>
            </span>
          </button>

          <button
            type="button"
            data-state={slipState}
            aria-current={step === 'slip' ? 'step' : undefined}
            className={`bf-step-btn${step === 'slip' ? ' active' : ''}`}
            onClick={() => setStep('slip')}
          >
            <span className="bf-step-num" aria-hidden="true">2</span>
            <span className="bf-step-copy">
              <span className="bf-step-title">Borrow Slip</span>
              <span className="bf-step-desc">Complete once your request letter is accepted</span>
              <span className="bf-step-state">{stateLabel(slipState)}</span>
            </span>
          </button>
        </div>
      </nav>
      <div key={step} className="bf-step-panel ui-fade-in">
        {step === 'letter' ? (
          <EmailVerifyGate title="Borrow Request Letter.">
            <BorrowRequestLetter
              onFillSlip={() => {
                setLetterCompleted(true)
                setStep('slip')
              }}
              onSubmitted={() => setLetterCompleted(true)}
              onResetSubmitted={() => setLetterCompleted(false)}
            />
          </EmailVerifyGate>
        ) : (
          <BorrowSlipForm />
        )}
      </div>
    </>
  )
}
