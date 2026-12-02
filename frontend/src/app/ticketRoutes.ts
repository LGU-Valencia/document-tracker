/**
 * Ticketing routes. Requester pages (forms, track) need no login; the admin pages are inside the DMS layout.
 */
export const TICKET_ROUTES = {
  // requester (public)
  serviceRequestForm: '/ticketing/forms/service-request',
  borrowSlipForm: '/ticketing/forms/borrow-slip',
  track: '/ticketing/track',
  // admin (DMS login)
  dashboard: '/ticketing/dashboard',
  serviceRequests: '/ticketing/service-requests',
  borrowSlips: '/ticketing/borrow-slips',
} as const

export const trackPath = (ref: string) => `${TICKET_ROUTES.track}/${encodeURIComponent(ref)}`

/** IT Technicians and Section Supervisors work in the Ticketing system only. */
export const isTicketingOnly = (role?: string | null): boolean => role === 'technician' || role === 'supervisor';
