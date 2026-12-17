import { useEffect, useId, useRef } from 'react';
import { Link } from 'react-router-dom';
import { createPortal } from 'react-dom';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Check, X } from 'lucide-react';
import { trackPath } from '@/app/ticketRoutes';
import { CopyRefButton } from '@/components/ui/CopyRefButton';
import { Button } from '@/components/ui/Button';
import './SuccessModal.css';

interface SuccessModalProps {
  open: boolean;
  /** The generated reference shown to the requester, e.g. SR-2026-0001-XXXXX. */
  refNo: string;
  kind: 'service-request' | 'borrow-slip';
  heading?: string;
  message?: string;
  /** Show the "Track request" button (defaults to true). */
  showTrack?: boolean;
  onClose: () => void;
}

const KIND_LABELS: Record<SuccessModalProps['kind'], { heading: string; message: string }> = {
  'service-request': {
    heading: 'Request submitted',
    message: 'Your service request has been received by ICT/ITSD. Save the reference number below to track it.',
  },
  'borrow-slip': {
    heading: 'Borrow slip submitted',
    message: 'Your borrow slip has been received. Save the reference number below to track its progress.',
  },
};

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Large animated success confirmation shown only after the backend confirms
 * the submission. Includes a drawn checkmark, subtle confetti, the ticket
 * reference with a Copy button, and a Track-request link.
 *
 * - Respects the user's reduced-motion preference (see SuccessModal.css).
 * - Only rendered when `open` is true and `refNo` is non-empty.
 */
export function SuccessModal({ open, refNo, kind, heading, message, showTrack = true, onClose }: SuccessModalProps) {
  const headingId = useId();
  const messageId = useId();
  const cardRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open || !refNo) return;
    const prev = document.body.style.overflow;
    const prevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = 'hidden';
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', handleEsc);

    const focusTimer = window.setTimeout(() => {
      const card = cardRef.current;
      if (!card) return;
      const firstFocusable = card.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      (firstFocusable ?? card).focus({ preventScroll: true });
    }, 0);

    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', handleEsc);
      window.clearTimeout(focusTimer);
      if (prevFocus && document.contains(prevFocus)) {
        prevFocus.focus({ preventScroll: true });
      }
    };
  }, [open, refNo]);

  if (!open || !refNo) return null;
  const copy = KIND_LABELS[kind] ?? KIND_LABELS['service-request'];

  const handleKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab') return;
    const card = cardRef.current;
    if (!card) return;
    const focusables = Array.from(card.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
    if (focusables.length === 0) {
      e.preventDefault();
      card.focus();
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    <div className="success-modal-overlay" role="dialog" aria-modal="true" aria-labelledby={headingId} aria-describedby={messageId}>
      <div
        ref={cardRef}
        className="success-modal-card"
        tabIndex={-1}
        onKeyDown={handleKeyDown}
      >
        <button type="button" className="success-modal-close" onClick={onClose} aria-label="Close">
          <X className="h-5 w-5" />
        </button>

        <div className="success-check" aria-hidden="true">
          <svg viewBox="0 0 52 52" className="success-check-circle">
            <circle cx="26" cy="26" r="24" fill="none" className="success-check-track" />
            <circle cx="26" cy="26" r="24" fill="none" className="success-check-draw" />
            <path fill="none" d="M14 27 l8 8 l16 -16" className="success-check-mark" />
          </svg>
        </div>

        {/* Subtle confetti, disabled under prefers-reduced-motion */}
        <div className="success-confetti" aria-hidden="true">
          {Array.from({ length: 18 }).map((_, i) => (
            <span key={i} className="confetti-piece" style={{ '--i': i } as React.CSSProperties} />
          ))}
        </div>

        <h2 id={headingId} className="success-modal-title">{heading ?? copy.heading}</h2>
        <p id={messageId} className="success-modal-message">{message ?? copy.message}</p>

        <div className="success-ref-row">
          <span className="success-ref">{refNo}</span>
          <CopyRefButton value={refNo} label />
        </div>

        <div className="success-modal-actions">
          {showTrack && (
            <Link className="success-modal-track" to={trackPath(refNo)}>
              Track this request
            </Link>
          )}
          <Button variant="outline" onClick={onClose}>Close</Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
