import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { TicketPrintControls } from '@/features/ticket/shared/components/TicketPrintControls';
import type { Priority } from '../api/ticketingApi';
import {
  BR_STATUS_META,
  SR_STATUS_META,
  type WorkflowStageState,
} from '../workflow';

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

/** Staff status maps derived from the shared canonical definitions. */
export const SR_STATUS: Record<string, { label: string; variant: BadgeVariant }> = SR_STATUS_META;
export const BR_STATUS: Record<string, { label: string; variant: BadgeVariant }> = BR_STATUS_META;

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

export interface WorkflowTimelineItem {
  key: string;
  label: string;
  time?: string | null;
  by?: string | null;
  state: WorkflowStageState;
}

export interface RejectionTimelineEntry {
  by?: string | null;
  time?: string | null;
  reason?: string | null;
}

/**
 * Shared progress/timeline used by ticket detail dialogs.
 * Completed, current, and upcoming stages use the same visual meaning as the public Timeline.
 */
export function WorkflowTimeline({
  items,
  rejected,
}: {
  items: WorkflowTimelineItem[];
  rejected?: RejectionTimelineEntry | null;
}) {
  return (
    <ol
      key={rejected ? 'rejected' : items.map(item => item.state).join('-')}
      className="ui-fade-in mt-5 rounded-md border border-slate-200 px-3 py-1"
      aria-label="Ticket progress"
    >
      {items.map(item => (
        <li
          key={item.key}
          aria-current={item.state === 'current' ? 'step' : undefined}
          className="flex items-start gap-3 border-b border-slate-100 py-2 last:border-0"
        >
          <span
            className={cn(
              'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors duration-200',
              item.state === 'done' && 'border-emerald-600 bg-emerald-600 text-white',
              item.state === 'current' && 'border-brand-600 bg-white text-brand-700 ring-2 ring-brand-100',
              item.state === 'upcoming' && 'border-slate-300 bg-white',
            )}
            aria-hidden="true"
          >
            {item.state === 'done' && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
            {item.state === 'current' && <span className="h-1.5 w-1.5 rounded-full bg-brand-600" />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
              <span
                className={cn(
                  'text-sm transition-colors duration-200',
                  item.state === 'done' && 'text-slate-700',
                  item.state === 'current' && 'font-semibold text-brand-700',
                  item.state === 'upcoming' && 'text-slate-400',
                )}
              >
                {item.label}
              </span>
              {item.time ? (
                <span className="shrink-0 text-xs text-slate-500">{formatDateTime(item.time)}</span>
              ) : item.state === 'current' ? (
                <span className="shrink-0 text-xs text-slate-400">Current stage</span>
              ) : null}
            </div>
            {item.by && <p className="mt-0.5 text-xs text-slate-500">By {item.by}</p>}
          </div>
        </li>
      ))}
      {rejected && (
        <li className="flex items-start gap-3 border-t border-slate-100 py-2" aria-current="step">
          <span
            className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-rose-500 bg-rose-50 text-rose-600"
            aria-hidden="true"
          >
            <X className="h-2.5 w-2.5" strokeWidth={3} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
              <span className="text-sm font-semibold text-rose-700">Rejected</span>
              {rejected.time && <span className="shrink-0 text-xs text-slate-500">{formatDateTime(rejected.time)}</span>}
            </div>
            {rejected.by && <p className="mt-0.5 text-xs text-slate-500">By {rejected.by}</p>}
            {rejected.reason && <p className="mt-1 break-words text-sm text-slate-600">{rejected.reason}</p>}
          </div>
        </li>
      )}
    </ol>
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

/** Confirmation/action dialog shell used by the ticketing workflow actions. */
export function ActionModal(props: {
  title: string;
  description?: string;
  submitLabel: string;
  danger?: boolean;
  busy: boolean;
  error: string;
  onClose: () => void;
  onSubmit: () => void;
  children: ReactNode;
  disabled?: boolean;
}) {
  const closeIfIdle = () => {
    if (!props.busy) props.onClose();
  };
  return (
    <Modal
      open
      onClose={closeIfIdle}
      title={props.title}
      description={props.description}
      footer={
        <>
          <Button variant="outline" onClick={closeIfIdle} disabled={props.busy}>Cancel</Button>
          <Button
            variant={props.danger ? 'danger' : 'primary'}
            loading={props.busy}
            disabled={props.disabled || props.busy}
            onClick={props.onSubmit}
          >
            {props.submitLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {props.children}
        {props.error && (
          <p className="ui-fade-in rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">
            {props.error}
          </p>
        )}
      </div>
    </Modal>
  );
}

/**
 * Small hook for the "run an action, show the error in the dialog" pattern.
 * A ref guard prevents duplicate submissions before React applies the busy state.
 */
export function useBusy() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const busyRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const run = async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    if (busyRef.current) return undefined;
    busyRef.current = true;
    setBusy(true);
    setError('');
    try {
      return await fn();
    } catch (e) {
      if (mountedRef.current) {
        setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
      }
      return undefined;
    } finally {
      busyRef.current = false;
      if (mountedRef.current) setBusy(false);
    }
  };
  return { busy, error, setError, run };
}
