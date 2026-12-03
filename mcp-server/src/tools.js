import { z } from 'zod';

const MAX_CHARS = 20000;

const text = (value) => {
  let s = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
  if (s.length > MAX_CHARS) s = s.slice(0, MAX_CHARS) + `\n… (truncated, ${s.length - MAX_CHARS} more characters; narrow the query)`;
  return { content: [{ type: 'text', text: s }] };
};

const fail = (e) => ({ isError: true, content: [{ type: 'text', text: e instanceof Error ? e.message : String(e) }] });
const run = (fn) => async (args) => {
  try { return text(await fn(args ?? {})); } catch (e) { return fail(e); }
};

const READ = { readOnlyHint: true, openWorldHint: false };
const WRITE = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };

const has = (v, q) => !q || JSON.stringify(v).toLowerCase().includes(q.toLowerCase());

export function registerTools(server, dms, { allowWrite = false } = {}) {
  /* ------------------------------ Ticketing (read) ------------------------------ */
  server.registerTool('ticketing_stats', {
    title: 'Ticketing statistics',
    description: 'Totals for service requests (total, pending, in progress, completed, rejected) and borrow slips (pending, borrowed, overdue, returned), plus the latest records. Scoped by the logged-in role.',
    inputSchema: {},
    annotations: READ,
  }, run(() => dms.get('/ticketing/stats')));

  server.registerTool('ticketing_list_service_requests', {
    title: 'List service requests',
    description: 'List ticketing service requests (ticket number, requester, office, category, priority, status, assignee). Optional filters.',
    inputSchema: {
      status: z.enum(['pending', 'accepted', 'assigned', 'in_progress', 'completed', 'received', 'rejected']).optional(),
      priority: z.enum(['Low', 'Medium', 'High', 'Urgent']).optional(),
      category: z.enum(['Hardware', 'Software', 'Web']).optional(),
      search: z.string().max(200).optional().describe('Text to look for (ticket no., name, office, problem)'),
      limit: z.number().int().min(1).max(100).default(25),
    },
    annotations: READ,
  }, run(async ({ status, priority, category, search, limit = 25 }) => {
    const rows = await dms.get('/ticketing/service-requests');
    return (rows ?? [])
      .filter((r) => (!status || r.status === status) && (!priority || r.priority === priority)
        && (!category || String(r.category).toLowerCase() === category.toLowerCase()) && has(r, search))
      .slice(0, limit);
  }));

  server.registerTool('ticketing_list_borrow_slips', {
    title: 'List borrow slips',
    description: 'List equipment borrow slips (reference, borrower, office, item, quantity, dates, status).',
    inputSchema: {
      status: z.enum(['pending', 'accepted', 'slip_submitted', 'released', 'returned', 'client_signed', 'completed', 'rejected', 'overdue']).optional(),
      search: z.string().max(200).optional(),
      limit: z.number().int().min(1).max(100).default(25),
    },
    annotations: READ,
  }, run(async ({ status, search, limit = 25 }) => {
    const rows = await dms.get('/ticketing/borrow-slips');
    return (rows ?? []).filter((r) => (!status || r.status === status) && has(r, search)).slice(0, limit);
  }));

  server.registerTool('ticketing_list_technicians', {
    title: 'List technicians',
    description: 'IT Technicians that a service request can be assigned to (id, name, office).',
    inputSchema: {},
    annotations: READ,
  }, run(() => dms.get('/ticketing/technicians')));

  server.registerTool('ticketing_track', {
    title: 'Track a request',
    description: 'Public tracking of a service request or borrow slip by its reference number (e.g. SR-2026-0001-XXXXX). No login needed.',
    inputSchema: { reference: z.string().min(3).max(60) },
    annotations: READ,
  }, run(({ reference }) => dms.get(`/ticketing/public/track/${encodeURIComponent(reference)}`, undefined, { auth: false })));

  /* ------------------------------ Document tracker (read) ------------------------------ */
  server.registerTool('documents_list', {
    title: 'Search documents',
    description: 'Search documents of the Document Tracker. Returns tracking number, title, status, priority, offices.',
    inputSchema: {
      search: z.string().max(250).optional(),
      status: z.string().max(40).optional().describe('Document status, e.g. REGISTERED, RECEIVED, ARCHIVED'),
      priority: z.string().max(40).optional().describe('e.g. LOW, NORMAL, HIGH, URGENT'),
      page: z.number().int().min(1).default(1),
      pageSize: z.number().int().min(1).max(50).default(20),
    },
    annotations: READ,
  }, run((q) => dms.get('/documents', q)));

  server.registerTool('documents_get', {
    title: 'Get a document',
    description: 'Full details of one document by its id (UUID).',
    inputSchema: { id: z.string().uuid() },
    annotations: READ,
  }, run(({ id }) => dms.get(`/documents/${id}`)));

  server.registerTool('documents_timeline', {
    title: 'Document timeline',
    description: 'Routing history and timeline of a document (who sent, received, when).',
    inputSchema: { id: z.string().uuid() },
    annotations: READ,
  }, run(({ id }) => dms.get(`/documents/${id}/timeline`)));

  server.registerTool('documents_inbox', {
    title: 'Inbox',
    description: 'Documents addressed to the logged-in user\'s office.',
    inputSchema: { search: z.string().max(250).optional(), page: z.number().int().min(1).default(1), pageSize: z.number().int().min(1).max(50).default(20) },
    annotations: READ,
  }, run((q) => dms.get('/documents/inbox', q)));

  server.registerTool('documents_outbox', {
    title: 'Outbox',
    description: 'Documents originating from the logged-in user\'s office.',
    inputSchema: { search: z.string().max(250).optional(), page: z.number().int().min(1).default(1), pageSize: z.number().int().min(1).max(50).default(20) },
    annotations: READ,
  }, run((q) => dms.get('/documents/outbox', q)));

  server.registerTool('offices_list', {
    title: 'List offices',
    description: 'Offices of the organization (id, code, name).',
    inputSchema: {},
    annotations: READ,
  }, run(() => dms.get('/offices', { pageSize: 100 })));

  /* ------------------------------ Ticketing (write, opt-in) ------------------------------ */
  if (!allowWrite) return;

  server.registerTool('ticketing_service_request_action', {
    title: 'Act on a service request',
    description: 'Change a service request: accept, reject (needs reason), assign (needs technicianId + technicianName), start, complete (needs actionTaken), or set priority. Allowed only if the logged-in role may do it (Admin/Supervisor; Technician only start/complete).',
    inputSchema: {
      id: z.string().min(1).describe('Service request id (from ticketing_list_service_requests)'),
      action: z.enum(['accept', 'reject', 'assign', 'start', 'complete', 'priority']),
      reason: z.string().max(500).optional(),
      diagnosis: z.string().max(2000).optional(),
      priority: z.enum(['Low', 'Medium', 'High', 'Urgent']).optional(),
      technicianId: z.string().max(100).optional(),
      technicianName: z.string().max(200).optional(),
      sectionName: z.string().max(200).optional(),
      actionTaken: z.string().max(2000).optional(),
      remarks: z.string().max(2000).optional(),
      resolved: z.boolean().optional(),
    },
    annotations: WRITE,
  }, run(({ id, action, actionTaken, ...rest }) =>
    dms.post(`/ticketing/service-requests/${encodeURIComponent(id)}/${action}`, { ...rest, ...(actionTaken ? { action: actionTaken } : {}) })));

  server.registerTool('ticketing_borrow_slip_action', {
    title: 'Act on a borrow slip',
    description: 'Change a borrow slip: accept, reject (needs reason), release, return, or sign. Allowed only for Admin/Supervisor roles.',
    inputSchema: {
      id: z.string().min(1),
      action: z.enum(['accept', 'reject', 'release', 'return', 'sign']),
      reason: z.string().max(500).optional(),
      returnedBy: z.string().max(200).optional(),
    },
    annotations: WRITE,
  }, run(({ id, action, ...rest }) => dms.post(`/ticketing/borrow-slips/${encodeURIComponent(id)}/${action}`, rest)));
}
