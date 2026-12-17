import type { BadgeVariant } from '@/components/ui/Badge';

/** Canonical status metadata shared by the staff pages and the public Track/My Requests views. */
export interface TicketStatusMeta {
  label: string;
  variant: BadgeVariant;
}

export const SR_STATUS_META: Record<string, TicketStatusMeta> = {
  pending: { label: 'Pending', variant: 'amber' },
  accepted: { label: 'Accepted', variant: 'blue' },
  assigned: { label: 'Assigned', variant: 'indigo' },
  in_progress: { label: 'In Progress', variant: 'blue' },
  completed: { label: 'Completed', variant: 'emerald' },
  received: { label: 'Client Received', variant: 'teal' },
  rejected: { label: 'Rejected', variant: 'rose' },
};

export const BR_STATUS_META: Record<string, TicketStatusMeta> = {
  pending: { label: 'Pending Review', variant: 'amber' },
  accepted: { label: 'Accepted', variant: 'blue' },
  slip_submitted: { label: 'Ready to Release', variant: 'indigo' },
  released: { label: 'Borrowed', variant: 'blue' },
  returned: { label: 'Returned', variant: 'emerald' },
  client_signed: { label: 'Client Signed', variant: 'teal' },
  completed: { label: 'Completed', variant: 'emerald' },
  rejected: { label: 'Rejected', variant: 'rose' },
};

export const SR_STATUS_LABELS: Record<string, string> = Object.fromEntries(
  Object.entries(SR_STATUS_META).map(([key, meta]) => [key, meta.label]),
);

export const BR_STATUS_LABELS: Record<string, string> = Object.fromEntries(
  Object.entries(BR_STATUS_META).map(([key, meta]) => [key, meta.label]),
);

export const SR_STATUS_ORDER = ['pending', 'accepted', 'assigned', 'in_progress', 'completed', 'received'] as const;

export const BR_STATUS_ORDER = [
  'pending',
  'accepted',
  'slip_submitted',
  'released',
  'returned',
  'client_signed',
  'completed',
] as const;

export type WorkflowStageState = 'done' | 'current' | 'upcoming';

export interface WorkflowStage {
  /** Matches the status this stage represents. */
  key: string;
  label: string;
  /** Property name on the staff row type, when the API exposes a timestamp for this stage. */
  timeField?: string;
  /** Property name on the staff row type, when the API exposes an actor for this stage. */
  actorField?: string;
  /** Key inside the public TrackResult `times` object, when available. */
  publicTimeKey?: string;
}

export const SR_STAGES: WorkflowStage[] = [
  { key: 'pending', label: 'Request submitted', timeField: 'createdAt', publicTimeKey: 'submitted' },
  { key: 'accepted', label: 'Accepted', timeField: 'acceptedAt', actorField: 'acceptedBy', publicTimeKey: 'accepted' },
  { key: 'assigned', label: 'Assigned', timeField: 'assignedAt', actorField: 'assignedBy', publicTimeKey: 'assigned' },
  { key: 'in_progress', label: 'In Progress', timeField: 'startedAt', publicTimeKey: 'inProgress' },
  { key: 'completed', label: 'Completed', timeField: 'accomplishedAt', publicTimeKey: 'completed' },
  { key: 'received', label: 'Client Received', timeField: 'receivedAt', actorField: 'receivedBy', publicTimeKey: 'received' },
];

export const BR_STAGES: WorkflowStage[] = [
  { key: 'pending', label: 'Request letter submitted', timeField: 'createdAt', publicTimeKey: 'submitted' },
  { key: 'accepted', label: 'Accepted', timeField: 'reviewedAt', actorField: 'reviewedBy', publicTimeKey: 'accepted' },
  { key: 'slip_submitted', label: 'Borrow slip filled out', publicTimeKey: '' },
  { key: 'released', label: 'Item released', timeField: 'releasedAt', actorField: 'releasedBy', publicTimeKey: 'released' },
  { key: 'returned', label: 'Item returned', timeField: 'returnedAt', publicTimeKey: 'returned' },
  { key: 'client_signed', label: 'Client signed receiving section', timeField: 'clientSignedAt', actorField: 'clientSignedBy', publicTimeKey: 'clientSigned' },
  { key: 'completed', label: 'Completed', timeField: 'completedAt', actorField: 'receivedBy', publicTimeKey: 'completed' },
];

/** State of a stage for an active (non-rejected) ticket based on the current status order. */
export function stageState(statusOrder: readonly string[], status: string, index: number): WorkflowStageState {
  const current = statusOrder.indexOf(status);
  if (current < 0) return 'upcoming';
  if (index < current) return 'done';
  if (index === current) return 'current';
  return 'upcoming';
}

/** Read a timestamp/actor field from a staff row without losing type safety at call sites. */
export function readRowField(row: object, field: string | undefined): string | null {
  if (!field) return null;
  const value = (row as Record<string, unknown>)[field];
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/**
 * Frontend visibility only — the backend remains the source of truth for authorization.
 * System administrators intentionally do not see Create buttons in the existing UI.
 */
export function canCreateTickets(role?: string | null): boolean {
  return role === 'office_admin' || role === 'supervisor';
}

export function canManageServiceRequests(role?: string | null): boolean {
  return role === 'system_admin' || role === 'office_admin' || role === 'supervisor';
}

export function canUseServiceActions(role?: string | null): boolean {
  return canManageServiceRequests(role) || role === 'technician';
}

export function canManageBorrowSlips(role?: string | null): boolean {
  return canManageServiceRequests(role);
}
