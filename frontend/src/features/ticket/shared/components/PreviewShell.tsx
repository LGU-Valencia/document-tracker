import { useEffect } from 'react'
import type { ReactNode } from 'react'

/** Full-screen print preview frame shared by the Service Request Form and the Borrow Slip. */
export function PreviewShell({
  title = 'Print preview',
  printLabel,
  onClose,
  children,
}: {
  title?: string
  printLabel: string
  onClose: () => void
  children: ReactNode
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  return (
    <div className="preview-overlay" role="dialog" aria-modal="true" aria-label={title}>
      <div className="preview-bar no-print">
        <strong>{title}</strong>
        <div>
          <button type="button" className="btn secondary" onClick={onClose}>Close</button>
          <button type="button" className="btn" onClick={() => window.print()}>{printLabel}</button>
        </div>
      </div>
      <div className="preview-scroll">{children}</div>
    </div>
  )
}
