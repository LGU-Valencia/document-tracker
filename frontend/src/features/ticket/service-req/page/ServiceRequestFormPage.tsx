import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'
import { trackPath } from '@/app/ticketRoutes'
import { CopyRefButton } from '@/components/ui/CopyRefButton'
import { BusyOverlay } from '@/features/ticket/shared/components/LogoLoader'
import { PrintPreview } from '@/features/ticket/service-req/components/PrintPreview'
import { PrintSheet } from '@/features/ticket/service-req/components/PrintSheet'
import { focusFirstInvalidField } from '@/features/ticket/shared/lib/formValidation'
import { useServiceRequestForm } from '@/features/ticket/service-req/hooks/useServiceRequestForm'
import type { ServiceRequestErrorKey } from '@/features/ticket/service-req/hooks/useServiceRequestForm'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { SuccessModal } from '@/components/ui/SuccessModal'
import { EmailVerifyGate } from '@/features/ticket/shared/components/EmailVerifyGate'
import valenciaLogo from '@/features/ticket/shared/assets/valencia-logo.jpg'
import '@/features/ticket/service-req/styles/serviceRequestForm.css'

/** The form opens after the client verifies an email address (the confirmation is mailed there). */
export function ServiceRequestFormPage() {
  return (
    <EmailVerifyGate title="Service Request Form.">
      <ServiceRequestForm />
    </EmailVerifyGate>
  )
}

function ServiceRequestForm() {
  const {
    form, set, onBlur, offices, categories, sealMissing, onSealError,
    submitting, submitted, successOpen, ticketNo, error, apiError, fieldErrors, isFieldValid,
    handleSubmit, confirmSubmit, resetSubmitted, clearForm,
  } = useServiceRequestForm()
  const [previewing, setPreviewing] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [clearOpen, setClearOpen] = useState(false)

  const idPrefix = useId()
  const fieldId = (name: string) => `${idPrefix}-${name}`

  const onFormSubmit = async () => {
    const errors = await handleSubmit()
    if (errors) {
      // Validation failed — highlight the first invalid field and stay on the form.
      const order: ServiceRequestErrorKey[] = ['office', 'contactNumber', 'name', 'requestDetails']
      const invalidIds = order.filter((k) => Boolean(errors[k])).map((k) => fieldId(k))
      focusFirstInvalidField(invalidIds)
      return
    }
    // Validation passed — open the confirmation modal instead of submitting directly.
    setConfirmOpen(true)
  }

  const onConfirmSubmit = async () => {
    const ok = await confirmSubmit()
    if (ok) setConfirmOpen(false)
  }

  return (
    <>
      <BusyOverlay show={submitting} label="Submitting your request" />

      <main className="srf-page srf-has-sticky-bar no-print">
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
          {/* Document reference + autosave indicator */}
          <div className="srf-meta-bar">
            <p className="srf-form-ref">
              ICT Form A (Revised February 1, 2024). This form is not for sale. Reproduction is allowed.
            </p>
            <span className="srf-autosave" role="status" aria-live="polite">
              <span className="srf-autosave-dot" aria-hidden="true" />
              Your entries are saved in this browser.
            </span>
          </div>

          {/* Official Document Header */}
          <header className="srf-header">
            <div className="srf-identity">
              {sealMissing ? (
                <div className="srf-seal-fallback" aria-hidden="true" />
              ) : (
                <img
                  src={valenciaLogo}
                  alt="City Government of Valencia official seal"
                  className="srf-seal"
                  onError={onSealError}
                />
              )}
              <div className="srf-headings">
                <p className="srf-gov-name">City Government of Valencia</p>
                <p className="srf-gov-sub">City of Golden Harvest</p>
                <h1 className="srf-title">ICT/ITSD Service Request Form</h1>
              </div>
            </div>

            <div className="srf-isrf-box srf-field">
              <label htmlFor={fieldId('isrfNo')} className="srf-label">
                ISRF No.
              </label>
              <input
                id={fieldId('isrfNo')}
                type="text"
                className="srf-input"
                placeholder="Enter ISRF number"
                value={form.isrfNo}
                onChange={(e) => set('isrfNo', e.target.value)}
              />
            </div>
          </header>

          {/* Section 1: Requester Information */}
          <section className="srf-section" aria-labelledby={fieldId('sec-requester')}>
            <div className="srf-section-head">
              <h2 id={fieldId('sec-requester')} className="srf-section-title">
                Requester Information
              </h2>
            </div>

            <div className="srf-grid-2">
              <div className="srf-field">
                <label htmlFor={fieldId('office')} className="srf-label">
                  Office
                  <span className="srf-req" aria-hidden="true">*</span>
                </label>
                <div className="srf-select-wrap">
                  <select
                    id={fieldId('office')}
                    className={`srf-select${!form.office ? ' srf-select-placeholder' : ''}${fieldErrors.office ? ' is-error' : isFieldValid('office', form) ? ' is-valid' : ''}`}
                    value={form.office}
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
                <label htmlFor={fieldId('contactNumber')} className="srf-label">
                  Contact Number
                </label>
                <input
                  id={fieldId('contactNumber')}
                  type="tel"
                  className={`srf-input${fieldErrors.contactNumber ? ' is-error' : isFieldValid('contactNumber', form) ? ' is-valid' : ''}`}
                  placeholder="e.g. 0912 345 6789"
                  value={form.contactNumber}
                  aria-invalid={Boolean(fieldErrors.contactNumber)}
                  aria-describedby={fieldErrors.contactNumber ? fieldId('contactNumber-err') : undefined}
                  onChange={(e) => set('contactNumber', e.target.value)}
                  onBlur={() => onBlur('contactNumber')}
                />
                {fieldErrors.contactNumber && (
                  <p id={fieldId('contactNumber-err')} className="srf-error-msg" role="alert">
                    {fieldErrors.contactNumber}
                  </p>
                )}
              </div>

              <div className="srf-field">
                <label htmlFor={fieldId('name')} className="srf-label">
                  Name
                  <span className="srf-req" aria-hidden="true">*</span>
                </label>
                <input
                  id={fieldId('name')}
                  type="text"
                  className={`srf-input${fieldErrors.name ? ' is-error' : isFieldValid('name', form) ? ' is-valid' : ''}`}
                  placeholder="Full name of requester"
                  value={form.name}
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
                  Date
                </label>
                <input
                  id={fieldId('date')}
                  type="date"
                  className="srf-input"
                  value={form.date}
                  onChange={(e) => set('date', e.target.value)}
                />
              </div>
            </div>
          </section>

          {/* Section 2: Request Details */}
          <section className="srf-section" aria-labelledby={fieldId('sec-request')}>
            <div className="srf-section-head">
              <h2 id={fieldId('sec-request')} className="srf-section-title">
                Request Details
              </h2>
            </div>

            <div className="srf-split-2">
              <div className="srf-col">
                <div className="srf-field">
                  <label htmlFor={fieldId('tagNumber')} className="srf-label">
                    Tag Number
                  </label>
                  <input
                    id={fieldId('tagNumber')}
                    type="text"
                    className="srf-input"
                    placeholder="Property or asset tag number"
                    value={form.tagNumber}
                    onChange={(e) => set('tagNumber', e.target.value)}
                  />
                </div>

                <fieldset className="srf-fieldset">
                  <legend className="srf-legend">With Power Cord</legend>
                  <div className="srf-radio-group cols-2">
                    <label className="srf-radio-option">
                      <input
                        type="radio"
                        name="power"
                        checked={form.withPowerCord === 'yes'}
                        onChange={() => set('withPowerCord', 'yes')}
                      />
                      <span>Yes</span>
                    </label>
                    <label className="srf-radio-option">
                      <input
                        type="radio"
                        name="power"
                        checked={form.withPowerCord === 'no'}
                        onChange={() => set('withPowerCord', 'no')}
                      />
                      <span>No</span>
                    </label>
                  </div>
                </fieldset>

                <fieldset className="srf-fieldset">
                  <legend className="srf-legend">Level</legend>
                  <div className="srf-radio-group cols-3">
                    {(['1', '2', '3'] as const).map((n) => (
                      <label key={n} className="srf-radio-option">
                        <input
                          type="radio"
                          name="level"
                          checked={form.level === n}
                          onChange={() => set('level', n)}
                        />
                        <span>{n}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              </div>

              <div className="srf-col">
                <div className="srf-field srf-field-grow">
                  <label htmlFor={fieldId('requestDetails')} className="srf-label">
                    Request Details
                    <span className="srf-req" aria-hidden="true">*</span>
                  </label>
                  <textarea
                    id={fieldId('requestDetails')}
                    className={`srf-textarea srf-textarea-tall${fieldErrors.requestDetails ? ' is-error' : isFieldValid('requestDetails', form) ? ' is-valid' : ''}`}
                    placeholder="Describe the issue, requested service, or support needed…"
                    value={form.requestDetails}
                    aria-required="true"
                    aria-invalid={Boolean(fieldErrors.requestDetails)}
                    aria-describedby={fieldErrors.requestDetails ? fieldId('details-err') : undefined}
                    onChange={(e) => set('requestDetails', e.target.value)}
                    onBlur={() => onBlur('requestDetails')}
                  />
                  {fieldErrors.requestDetails && (
                    <p id={fieldId('details-err')} className="srf-error-msg" role="alert">
                      {fieldErrors.requestDetails}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Section 3: Service Information & Technical Assessment */}
          <section className="srf-section" aria-label="Service and Diagnosis">
            <div className="srf-split-2">
              <div className="srf-col">
                <h2 className="srf-subhead">Service Information</h2>

                <div className="srf-field">
                  <label htmlFor={fieldId('serviceType')} className="srf-label">
                    Service Type
                  </label>
                  <input
                    id={fieldId('serviceType')}
                    type="text"
                    className="srf-input"
                    placeholder="e.g. Repair, Installation, Network"
                    value={form.serviceType}
                    onChange={(e) => set('serviceType', e.target.value)}
                  />
                </div>

                <div className="srf-field">
                  <label htmlFor={fieldId('category')} className="srf-label">
                    Category
                  </label>
                  <div className="srf-select-wrap">
                    <select
                      id={fieldId('category')}
                      className={`srf-select${!form.category ? ' srf-select-placeholder' : ''}`}
                      value={form.category}
                      onChange={(e) => set('category', e.target.value)}
                    >
                      <option value="">Select category…</option>
                      {categories.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                    <ChevronDown className="srf-select-icon" size={16} aria-hidden="true" />
                  </div>
                </div>

                <div className="srf-field">
                  <label htmlFor={fieldId('equipment')} className="srf-label">
                    Equipment
                  </label>
                  <input
                    id={fieldId('equipment')}
                    type="text"
                    className="srf-input"
                    placeholder="e.g. Desktop PC, Printer, Laptop"
                    value={form.equipment}
                    onChange={(e) => set('equipment', e.target.value)}
                  />
                </div>
              </div>

              <div className="srf-col">
                <h2 className="srf-subhead">Technical Assessment</h2>

                <div className="srf-field srf-field-grow">
                  <label htmlFor={fieldId('diagnosis')} className="srf-label">
                    Diagnosis
                  </label>
                  <textarea
                    id={fieldId('diagnosis')}
                    className="srf-textarea"
                    placeholder="Initial findings or technical assessment…"
                    value={form.diagnosis}
                    onChange={(e) => set('diagnosis', e.target.value)}
                  />
                </div>

                <div className="srf-field srf-field-grow">
                  <label htmlFor={fieldId('action')} className="srf-label">
                    Action/Recommendation
                  </label>
                  <textarea
                    id={fieldId('action')}
                    className="srf-textarea"
                    placeholder="Recommended action or resolution…"
                    value={form.action}
                    onChange={(e) => set('action', e.target.value)}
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
                  Request submitted. Your ticket number is <strong>{ticketNo}</strong>. Save it to track your request. A copy was sent to your email. Salamat!
                </div>
              )}

              {submitted && ticketNo && (
                <div className="srf-post-submit">
                  <CopyRefButton value={ticketNo} label />
                  <Link className="srf-btn srf-btn-secondary" to={trackPath(ticketNo)}>
                    Track this request
                  </Link>
                </div>
              )}
            </div>
          )}

          </div>

          {/* Fixed Bottom Form Action Bar */}          <footer className="srf-actions-sticky no-print">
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
                {submitting ? 'Submitting…' : 'Submit Request Form'}
              </button>
            </div>
          </footer>
        </form>
      </main>

      {/* Direct Ctrl+P official printable sheet (only when PrintPreview modal is closed) */}
      {!previewing && (
        <div className="srf-print-only" aria-hidden="true">
          <PrintSheet d={form} />
        </div>
      )}

      {previewing && <PrintPreview form={form} onClose={() => setPreviewing(false)} />}

      {/* Confirmation before the real submit */}
      <ConfirmModal
        open={confirmOpen}
        title="Submit this service request?"
        description={<>You are submitting this ICT/ITSD service request to <strong>{form.office || 'your office'}</strong> for <strong>{form.name || 'the requester'}</strong>. ICT/ITSD will review it and assign a technician.</>}
        confirmLabel="Submit request"
        cancelLabel="Keep editing"
        busy={submitting}
        error={apiError}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void onConfirmSubmit()}
      />

      <ConfirmModal
        open={clearOpen}
        title="Clear this service request form?"
        description="All entries on this form will be removed from this browser. This cannot be undone."
        danger
        confirmLabel="Clear form"
        cancelLabel="Keep entries"
        onCancel={() => setClearOpen(false)}
        onConfirm={() => {
          clearForm()
          setClearOpen(false)
        }}
      />

      {/* Large animated success confirmation shown only after the API confirms */}
      <SuccessModal
        open={successOpen}
        refNo={ticketNo}
        kind="service-request"
        onClose={resetSubmitted}
      />
    </>
  )
}
