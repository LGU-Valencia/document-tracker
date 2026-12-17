import { useEffect, useState, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description?: ReactNode;
  /** Optional API error shown inside the dialog so the user can retry or cancel. */
  error?: string;
  /** Renders a warning icon and a danger-styled confirm button. */
  danger?: boolean;
  confirmLabel?: string;
  cancelLabel?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Small confirmation gate for important actions.
 *
 * - Shows a clear explanation of what will happen.
 * - Cancel closes the modal without doing anything.
 * - Confirm runs the caller's action (which sets busy + handles the request).
 * - While busy the confirm button shows a spinner and both buttons are disabled,
 *   preventing duplicate submissions.
 */
export function ConfirmModal({
  open,
  title,
  description,
  error,
  danger = false,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  busy = false,
  onCancel,
  onConfirm,
}: ConfirmModalProps) {
  const [confirming, setConfirming] = useState(false);
  const isBusy = busy || confirming;

  // Reset the internal guard whenever the modal closes or the caller's request finishes.
  useEffect(() => {
    if (!open) setConfirming(false);
  }, [open]);

  useEffect(() => {
    if (!busy) setConfirming(false);
  }, [busy]);

  const handleConfirm = () => {
    if (isBusy) return;
    setConfirming(true);
    onConfirm();
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!isBusy) onCancel();
      }}
      title={
        <span className="flex items-center gap-2">
          {danger && <AlertTriangle className="h-5 w-5 text-rose-600" aria-hidden="true" />}
          {title}
        </span>
      }
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onCancel} disabled={isBusy}>
            {cancelLabel}
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={handleConfirm} loading={isBusy} disabled={busy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {(description || error) ? (
        <div className="space-y-3">
          {description ? (
            <div className="text-sm text-slate-600 leading-relaxed">{description}</div>
          ) : null}
          {error ? (
            <p
              className="ui-fade-in rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
              role="alert"
            >
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </Modal>
  );
}
