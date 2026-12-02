import logo from '@/features/ticket/shared/assets/itsd-logo.jpg'

type Props = {
  /** Diameter of the logo in px. */
  size?: number
  /** Text shown under the logo. Pass an empty string to hide it. */
  label?: string
  /** Smaller, inline version for panels (no title / progress bar). */
  compact?: boolean
}

/** Circular ITSD logo with a rotating gold/navy ring - reusable loading indicator. */
export function LogoLoader({ size = 132, label = 'Loading', compact = false }: Props) {
  return (
    <div className={`logo-loader${compact ? ' compact' : ''}`} role="status" aria-live="polite" aria-label={label || 'Loading'}>
      <div className="ll-stage" style={{ width: size, height: size }}>
        <span className="ll-glow" />
        <svg className="ll-ring" viewBox="0 0 100 100" aria-hidden="true">
          <circle className="ll-track" cx="50" cy="50" r="47" />
          <circle className="ll-arc" cx="50" cy="50" r="47" pathLength={100} />
        </svg>
        <svg className="ll-ring ll-ring-rev" viewBox="0 0 100 100" aria-hidden="true">
          <circle className="ll-arc2" cx="50" cy="50" r="43.5" pathLength={100} />
        </svg>
        <div className="ll-logo">
          <img src={logo} alt="" draggable={false} />
          <span className="ll-shine" />
        </div>
      </div>
      {!compact && (
        <>
          <div className="ll-title">City Government of Valencia</div>
          <div className="ll-sub">Information Technology Services Division</div>
          <div className="ll-bar" aria-hidden="true"><span /></div>
        </>
      )}
      {label && <div className="ll-label">{label}<span className="ll-dots" aria-hidden="true" /></div>}
    </div>
  )
}

/** Full-screen splash shown once when the app starts. */
export function SplashScreen({ leaving }: { leaving: boolean }) {
  return (
    <div className={`splash${leaving ? ' leaving' : ''}`}>
      <LogoLoader label="Loading" />
    </div>
  )
}

/** Translucent full-screen loader for page changes, searching and submitting. */
export function BusyOverlay({ show, label = 'Please wait' }: { show: boolean; label?: string }) {
  if (!show) return null
  return (
    <div className="busy-overlay no-print">
      <LogoLoader size={96} label={label} compact />
    </div>
  )
}
