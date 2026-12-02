const PHONE = '09121966207'

/** Small blue telephone on the right side of the public forms. Tap to open the phone's dialer. */
export function PhoneContact() {
  return (
    <a className="phone-contact no-print" href={`tel:${PHONE}`} aria-label="Call ITSD" title="Call ITSD">
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.02-.24c1.12.37 2.33.57 3.57.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.61 21 3 13.39 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1.02l-2.2 2.2z" />
      </svg>
    </a>
  )
}
