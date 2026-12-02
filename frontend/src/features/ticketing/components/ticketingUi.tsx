import { useState, type ReactNode } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { TicketPrintControls } from '@/features/ticket/shared/components/TicketPrintControls';
import type { Priority } from '../api/ticketingApi';

export const formatDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';

export const formatDateTime = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
    : '—';

export const PRIORITY_OPTIONS: Array<{ value: Priority; label: string }> = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
];

const PRIORITY_VARIANT: Record<Priority, BadgeVariant> = { low: 'slate', medium: 'blue', high: 'orange', urgent: 'rose' };

export function PriorityBadge({ priority }: { priority: Priority }) {
  const label = PRIORITY_OPTIONS.find(p => p.value === priority)?.label ?? priority;
  return <Badge variant={PRIORITY_VARIANT[priority] ?? 'slate'}>{label}</Badge>;
}

export const SR_STATUS: Record<string, { label: string; variant: BadgeVariant }> = {
  pending: { label: 'Pending', variant: 'amber' },
  accepted: { label: 'Accepted', variant: 'blue' },
  assigned: { label: 'Assigned', variant: 'indigo' },
  in_progress: { label: 'In Progress', variant: 'blue' },
  completed: { label: 'Completed', variant: 'emerald' },
  received: { label: 'Client Received', variant: 'teal' },
  rejected: { label: 'Rejected', variant: 'rose' },
};

export const BR_STATUS: Record<string, { label: string; variant: BadgeVariant }> = {
  pending: { label: 'Pending Review', variant: 'amber' },
  accepted: { label: 'Accepted', variant: 'blue' },
  slip_submitted: { label: 'Ready to Release', variant: 'indigo' },
  released: { label: 'Borrowed', variant: 'blue' },
  returned: { label: 'Returned', variant: 'emerald' },
  client_signed: { label: 'Client Signed', variant: 'teal' },
  completed: { label: 'Returned', variant: 'emerald' },
  rejected: { label: 'Rejected', variant: 'rose' },
};

export function StatusPill({ map, status, overdue }: { map: typeof SR_STATUS; status: string; overdue?: boolean }) {
  if (overdue) return <Badge variant="rose">Overdue</Badge>;
  const s = map[status] ?? { label: status, variant: 'slate' as BadgeVariant };
  return <Badge variant={s.variant}>{s.label}</Badge>;
}

/** A labelled value in a details view. */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</p>
      <div className="text-sm text-slate-900 mt-0.5 break-words">{children || '—'}</div>
    </div>
  );
}

export function TimelineRow({ label, time, by }: { label: string; time: string | null; by?: string | null }) {
  if (!time) return null;
  return (
    <li className="flex items-baseline justify-between gap-3 text-sm py-1.5 border-b border-slate-100 last:border-0">
      <span className="text-slate-700">{label}{by ? <span className="text-slate-500"> · {by}</span> : null}</span>
      <span className="text-xs text-slate-500 shrink-0">{formatDateTime(time)}</span>
    </li>
  );
}

/**
 * The thermal-printer controls (58 mm / 80 mm, QR as image or text, Connect, Print ticket)
 * in a dialog. The same controls appear on the requester forms after submitting.
 */
export function PrintTicketDialog(props: {
  open: boolean;
  onClose: () => void;
  info: { ref: string; kind: 'service-request' | 'borrow-slip'; name?: string | null; office?: string | null };
}) {
  const { open, onClose, info } = props;
  return (
    <Modal open={open} onClose={onClose} title="Print ticket" description={info.ref} size="md"
      footer={<Button variant="outline" onClick={onClose}>Close</Button>}>
      <div className="ticket-scope" data-theme="light" style={{ background: 'transparent' }}>
        <div className="print-ticket-row">
          <TicketPrintControls info={{ ...info, name: info.name ?? undefined, office: info.office ?? undefined }} />
        </div>
        <p className="text-xs text-slate-500 mt-3">
          Choose the paper width, connect the Bluetooth printer once, then print. The QR code opens Track Request for this reference number.
        </p>
      </div>
    </Modal>
  );
}

/** Small hook for the "run an action, show the error in the dialog" pattern. */
export function useBusy() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    setBusy(true);
    setError('');
    try {
      return await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
      return undefined;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, run };
}
