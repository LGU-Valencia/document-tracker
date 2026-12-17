import { apiFetch } from '@/lib/apiClient';

export type Priority = 'low' | 'medium' | 'high' | 'urgent';

export interface ServiceRow {
  id: string;
  ticketNo: string;
  status: string;
  priority: Priority;
  office: string | null;
  name: string | null;
  contactNumber: string | null;
  date: string | null;
  tagNumber: string | null;
  requestDetails: string | null;
  withPowerCord: string | null;
  level: string | null;
  serviceType: string | null;
  category: string | null;
  equipment: string | null;
  diagnosis: string | null;
  action: string | null;
  remarks: string | null;
  resolved: boolean;
  techName: string | null;
  sectionName: string | null;
  technicianId: string | null;
  technicianName: string | null;
  rejectReason: string | null;
  rejectedBy: string | null;
  createdAt: string;
  acceptedAt: string | null;
  acceptedBy: string | null;
  assignedAt: string | null;
  assignedBy: string | null;
  startedAt: string | null;
  waitingMinutes?: number | null;
  workingMinutes?: number | null;
  totalMinutes?: number | null;
  accomplishedAt: string | null;
  receivedAt: string | null;
  receivedBy: string | null;
}

export interface BorrowRow {
  id: string;
  refNo: string;
  status: string;
  overdue: boolean;
  office: string;
  name: string;
  contactNumber: string | null;
  equipmentRequested: string;
  quantity: number;
  activity: string;
  activityDate: string | null;
  returnDate: string | null;
  purpose: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  rejectReason: string | null;
  releasedBy: string | null;
  releasedAt: string | null;
  returnedAt: string | null;
  clientSignedBy: string | null;
  clientSignedAt: string | null;
  receivedBy: string | null;
  completedAt: string | null;
  createdAt: string;
  slip: Record<string, unknown> | null;
}

export interface TicketingStats {
  serviceRequests: { total: number; pending: number; inProgress: number; completed: number; rejected: number };
  borrowSlips: { total: number; pending: number; borrowed: number; overdue: number; returned: number; active: number };
  recent: ServiceRow[];
  recentBorrow: BorrowRow[];
}

const json = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body ?? {}) });

export const ticketingApi = {
  stats: () => apiFetch<TicketingStats>('/ticketing/stats'),
  technicians: () => apiFetch<Array<{ id: string; name: string; office: string | null }>>('/ticketing/technicians'),
  offices: () => apiFetch<Array<{ id: string; name: string }>>('/ticketing/public/offices'),
  categories: () => apiFetch<Array<{ id: string; name: string }>>('/ticketing/public/categories'),

  serviceRequests: () => apiFetch<ServiceRow[]>('/ticketing/service-requests'),
  createServiceRequest: (body: Record<string, unknown>) => apiFetch<ServiceRow>('/ticketing/service-requests', json(body)),
  serviceAction: (id: string, action: string, body?: Record<string, unknown>) =>
    apiFetch<ServiceRow>(`/ticketing/service-requests/${id}/${action}`, json(body)),
  setServicePriority: (id: string, priority: Priority) =>
    apiFetch<ServiceRow>(`/ticketing/service-requests/${id}/priority`, json({ priority })),

  borrowSlips: () => apiFetch<BorrowRow[]>('/ticketing/borrow-slips'),
  createBorrowSlip: (body: Record<string, unknown>) => apiFetch<BorrowRow>('/ticketing/borrow-slips', json(body)),
  borrowAction: (id: string, action: string, body?: Record<string, unknown>) =>
    apiFetch<BorrowRow>(`/ticketing/borrow-slips/${id}/${action}`, json(body)),
};

/** Path of the authenticated SSE stream that delivers ticketing events. */
export const TICKET_STREAM_PATH = '/ticketing/events';
