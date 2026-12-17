import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, ClipboardCheck, Eye, MoreVertical, Play, Plus, Printer, RotateCcw, UserPlus, XCircle } from 'lucide-react';
import { useAuth } from '@/features/authentication/hooks/useAuth';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Table } from '@/components/ui/Table';
import { LoadingState } from '@/components/ui/LoadingState';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { Input, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { CopyRefButton } from '@/components/ui/CopyRefButton';
import { Dropdown, type DropdownItem } from '@/components/ui/Dropdown';
import { Pagination } from '@/components/ui/Pagination';
import { usePagination } from '@/hooks/usePagination';
import { useToast } from '@/hooks/useToast';
import { ticketingApi, type Priority, type ServiceRow } from '../api/ticketingApi';
import { useTicketStream } from '../hooks/useTicketStream';
import {
  Field, PRIORITY_OPTIONS, PriorityBadge, PrintTicketDialog, SR_STATUS, StatusPill, TimelineRow, formatDate, useBusy,
} from '../components/ticketingUi';

type Dialog =
  | { kind: 'view' | 'accept' | 'reject' | 'assign' | 'complete' | 'print'; row: ServiceRow }
  | { kind: 'create' }
  | null;

const STATUS_FILTERS = [
  { value: '', label: 'All Status' },
  ...Object.entries(SR_STATUS).map(([value, s]) => ({ value, label: s.label })),
];

export function ServiceRequestsPage() {
  const { user, hasPermission } = useAuth();
  const isAdmin = user?.role === 'system_admin';
  const canManagePriority = hasPermission('ticketing.priority.manage');
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [rows, setRows] = useState<ServiceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [category, setCategory] = useState('');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [dialog, setDialog] = useState<Dialog>(null);

  const load = useCallback(async () => {
    try {
      setRows(await ticketingApi.serviceRequests());
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load service requests.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  // Live updates: reload the list when a ticketing event arrives for this user.
  useTicketStream({
    onEvent: () => { void load(); },
  });

  // "New Request" on the dashboard opens the create dialog.
  useEffect(() => {
    if (params.get('new')) {
      setDialog({ kind: 'create' });
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  const categories = useMemo(() => Array.from(new Set(rows.map(r => r.category).filter((c): c is string => !!c))).sort(), [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = rows.filter(r =>
      (!status || r.status === status) &&
      (!priority || r.priority === priority) &&
      (!category || r.category === category) &&
      (!q || [r.ticketNo, r.name, r.office, r.requestDetails, r.category, r.technicianName].some(v => v?.toLowerCase().includes(q))),
    );
    return list.sort((a, b) => (sortDir === 'asc' ? 1 : -1) * (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()));
  }, [rows, search, status, priority, category, sortDir]);

  const pager = usePagination({ totalItems: filtered.length });
  const pageRows = filtered.slice(pager.start, pager.end);
  const reset = () => { setSearch(''); setStatus(''); setPriority(''); setCategory(''); pager.setPage(1); };

  const done = (msg: string, updated?: ServiceRow) => {
    toast.success(msg);
    if (updated) setRows(prev => prev.map(r => (r.id === updated.id ? updated : r)));
    else void load();
    setDialog(null);
  };

  const quick = async (r: ServiceRow, action: string, msg: string) => {
    try { done(msg, await ticketingApi.serviceAction(r.id, action)); }
    catch (e) { toast.error('Could not update', e instanceof Error ? e.message : undefined); }
  };

  const menu = (r: ServiceRow): DropdownItem[] => {
    const items: DropdownItem[] = [{ id: 'view', label: 'View details', icon: <Eye className="h-4 w-4" />, onClick: () => setDialog({ kind: 'view', row: r }) }];
    if (r.status === 'pending') items.push({ id: 'accept', label: 'Accept request', icon: <ClipboardCheck className="h-4 w-4" />, onClick: () => setDialog({ kind: 'accept', row: r }) });
    if (['accepted', 'assigned'].includes(r.status)) items.push({ id: 'assign', label: r.status === 'assigned' ? 'Reassign technician' : 'Assign technician', icon: <UserPlus className="h-4 w-4" />, onClick: () => setDialog({ kind: 'assign', row: r }) });
    items.push({ id: 'print', label: 'Print ticket', icon: <Printer className="h-4 w-4" />, onClick: () => setDialog({ kind: 'print', row: r }) });
    if (['pending', 'accepted'].includes(r.status)) items.push({ id: 'reject', label: 'Reject request', icon: <XCircle className="h-4 w-4" />, destructive: true, onClick: () => setDialog({ kind: 'reject', row: r }) });
    return items;
  };

  return (
    <>
      <PageHeader
        eyebrow="Ticketing System"
        title="Service Request"
        description="Track and manage service requests submitted by offices"
        actions={isAdmin ? undefined : <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setDialog({ kind: 'create' })}>Create Request</Button>}
      />

      <Card padded={false}>
        <div className="flex flex-wrap items-center gap-3 p-4">
          <SearchInput value={search} onChange={v => { setSearch(v); pager.setPage(1); }} placeholder="Search reference, name, office…" className="w-full sm:w-72" />
          <div className="w-44"><Select value={status} onChange={e => { setStatus(e.target.value); pager.setPage(1); }} options={STATUS_FILTERS} /></div>
          <div className="w-44"><Select value={priority} onChange={e => { setPriority(e.target.value); pager.setPage(1); }} options={[{ value: '', label: 'All Priorities' }, ...PRIORITY_OPTIONS]} /></div>
          <div className="w-44"><Select value={category} onChange={e => { setCategory(e.target.value); pager.setPage(1); }} options={[{ value: '', label: 'All Categories' }, ...categories.map(c => ({ value: c, label: c }))]} /></div>
          <Button variant="outline" className="ml-auto" leftIcon={<RotateCcw className="h-4 w-4" />} onClick={reset}>Reset filters</Button>
        </div>
        {error && <p className="mx-4 mb-3 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{error}</p>}
        <Table
          className="border-x-0 rounded-none"
          data={pageRows}
          keyExtractor={r => r.id}
          sortKey="date"
          sortDirection={sortDir}
          onSort={() => setSortDir(d => (d === 'asc' ? 'desc' : 'asc'))}
          emptyState={
            loading ? (
              <LoadingState label="Loading service requests…" />
            ) : (
              <div className="py-12 text-center text-sm text-slate-500">No service requests found.</div>
            )
          }
          columns={[
            { key: 'ref', header: 'Reference', cell: r => <span className="font-mono text-xs font-semibold text-brand-700" title={r.ticketNo}>{r.ticketNo.split('-').slice(0, 3).join('-')}</span> },
            { key: 'who', header: 'Requester / Office', cell: r => <div><p className="font-medium text-slate-900">{r.name}</p><p className="text-xs text-slate-500">{r.office}</p></div> },
            { key: 'svc', header: 'Service / Description', cell: r => <div className="max-w-xs"><p className="font-medium text-slate-900">{r.category || 'Service request'}</p><p className="text-xs text-slate-500 line-clamp-1">{r.requestDetails}</p></div> },
            { key: 'prio', header: 'Priority', cell: r => (
              <div className="inline-flex items-center gap-1.5">
                <PriorityBadge priority={r.priority} />
                {canManagePriority && ['pending', 'accepted', 'assigned', 'in_progress'].includes(r.status) && (
                  <span className="relative inline-block">
                    <Select
                      aria-label={`Change priority for ${r.ticketNo}`}
                      value={r.priority}
                      onChange={e => {
                        const next = e.target.value as Priority;
                        if (next !== r.priority) {
                          void ticketingApi.setServicePriority(r.id, next)
                            .then(u => { toast.success('Priority updated.'); setRows(prev => prev.map(x => (x.id === u.id ? u : x))); })
                            .catch(err => toast.error('Could not update priority', err instanceof Error ? err.message : undefined));
                        }
                      }}
                      options={PRIORITY_OPTIONS}
                      className="h-7 w-[7.5rem] text-xs [&>select]:py-0"
                      onClick={e => e.stopPropagation()}
                    />
                  </span>
                )}
              </div>
            ) },
            { key: 'st', header: 'Status', cell: r => <StatusPill map={SR_STATUS} status={r.status} /> },
            { key: 'to', header: 'Assigned To', cell: r => <span className="text-slate-700">{r.technicianName || 'Unassigned'}</span> },
            { key: 'date', header: <>Date<br />Requested</>, sortable: true, cell: r => <span className="text-xs text-slate-600 whitespace-nowrap">{formatDate(r.createdAt)}</span> },
            { key: 'act', header: 'Actions', align: 'center', cell: r => (
              <div className="flex items-center justify-center gap-0.5">
                <button
                  type="button"
                  onClick={() => setDialog({ kind: 'view', row: r })}
                  className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-700"
                  title="View details"
                  aria-label={`View ${r.ticketNo}`}
                >
                  <Eye className="h-4 w-4" />
                </button>
                {r.status === 'pending' && (
                  <button
                    type="button"
                    onClick={() => setDialog({ kind: 'accept', row: r })}
                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-emerald-700"
                    title="Accept request"
                    aria-label={`Accept ${r.ticketNo}`}
                  >
                    <ClipboardCheck className="h-4 w-4" />
                  </button>
                )}
                {['accepted', 'assigned'].includes(r.status) && (
                  <button
                    type="button"
                    onClick={() => setDialog({ kind: 'assign', row: r })}
                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-700"
                    title={r.status === 'assigned' ? 'Reassign technician' : 'Assign technician'}
                    aria-label={`Assign technician for ${r.ticketNo}`}
                  >
                    <UserPlus className="h-4 w-4" />
                  </button>
                )}
                {r.status === 'assigned' && (
                  <button
                    type="button"
                    onClick={() => void quick(r, 'start', 'Work started.')}
                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-700"
                    title="Start work"
                    aria-label={`Start work on ${r.ticketNo}`}
                  >
                    <Play className="h-4 w-4" />
                  </button>
                )}
                {['accepted', 'assigned', 'in_progress'].includes(r.status) && (
                  <button
                    type="button"
                    onClick={() => setDialog({ kind: 'complete', row: r })}
                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-emerald-700"
                    title="Mark completed"
                    aria-label={`Complete ${r.ticketNo}`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                  </button>
                )}
                <Dropdown trigger={<span className="inline-flex rounded p-1.5 text-slate-500 hover:bg-slate-100" aria-label="More actions"><MoreVertical className="h-4 w-4" /></span>} items={menu(r)} />
              </div>
            ) },
          ]}
        />
        <div className="border-t border-slate-200 p-4">
          <Pagination {...pager} totalItems={filtered.length} onPageChange={pager.setPage} onPageSizeChange={pager.setPageSize} />
        </div>
      </Card>

      {dialog?.kind === 'view' && <ViewDialog row={dialog.row} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'print' && (
        <PrintTicketDialog open onClose={() => setDialog(null)} info={{ ref: dialog.row.ticketNo, kind: 'service-request', name: dialog.row.name, office: dialog.row.office }} />
      )}
      {dialog?.kind === 'accept' && <AcceptDialog row={dialog.row} onClose={() => setDialog(null)} onDone={u => done('Request accepted.', u)} />}
      {dialog?.kind === 'reject' && <RejectDialog row={dialog.row} onClose={() => setDialog(null)} onDone={u => done('Request rejected.', u)} />}
      {dialog?.kind === 'assign' && <AssignDialog row={dialog.row} onClose={() => setDialog(null)} onDone={u => done('Technician assigned.', u)} />}
      {dialog?.kind === 'complete' && <CompleteDialog row={dialog.row} onClose={() => setDialog(null)} onDone={u => done('Request completed.', u)} />}
      {dialog?.kind === 'create' && (
        <CreateDialog onClose={() => setDialog(null)} onDone={u => {
          setRows(prev => [u, ...prev]);
          setDialog({ kind: 'print', row: u });
          toast.success('Request created.');
        }} />
      )}
    </>
  );
}

// ------------------------------------------------------------------ dialogs

/** "2 h 15 min" style text for a number of minutes. */
function formatMinutes(m: number | null | undefined): string {
  if (m == null) return '—'
  if (m < 1) return 'less than 1 min'
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), r = m % 60
  return [d ? d + ' d' : '', h ? h + ' h' : '', r ? r + ' min' : ''].filter(Boolean).join(' ')
}

function ViewDialog({ row, onClose }: { row: ServiceRow; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} size="lg" title={<span className="inline-flex items-center gap-2">{row.ticketNo}<CopyRefButton value={row.ticketNo} /></span>} description="Service request details" footer={<Button variant="outline" onClick={onClose}>Close</Button>}>
      <div className="mb-4 flex flex-wrap items-center gap-2"><StatusPill map={SR_STATUS} status={row.status} /><PriorityBadge priority={row.priority} /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Office">{row.office}</Field>
        <Field label="Requester">{row.name}</Field>
        <Field label="Contact number">{row.contactNumber}</Field>
        <Field label="Tag number">{row.tagNumber}</Field>
        <Field label="Category">{row.category}</Field>
        <Field label="Equipment">{[row.equipment, row.serviceType].filter(Boolean).join(' · ')}</Field>
        <Field label="Power cord">{row.withPowerCord}</Field>
        <Field label="Level">{row.level}</Field>
        <div className="sm:col-span-2"><Field label="Request details">{row.requestDetails}</Field></div>
        {row.diagnosis && <div className="sm:col-span-2"><Field label="Diagnosis">{row.diagnosis}</Field></div>}
        <Field label="Assigned to">{[row.technicianName, row.sectionName].filter(Boolean).join(' · ')}</Field>
        {row.action && <div className="sm:col-span-2"><Field label="Action taken">{row.action}</Field></div>}
        {row.remarks && <div className="sm:col-span-2"><Field label="Remarks">{row.remarks}</Field></div>}
        {row.rejectReason && <div className="sm:col-span-2"><Field label="Reason for rejection">{row.rejectReason}</Field></div>}
      </div>
      <ul className="mt-5 rounded-md border border-slate-200 px-3 py-1">
        <TimelineRow label="Submitted" time={row.createdAt} />
        <TimelineRow label="Accepted" time={row.acceptedAt} by={row.acceptedBy} />
        <TimelineRow label="Assigned" time={row.assignedAt} by={row.assignedBy} />
        <TimelineRow label="Work started" time={row.startedAt} />
        <TimelineRow label="Completed" time={row.accomplishedAt} />
        <TimelineRow label="Client received" time={row.receivedAt} by={row.receivedBy} />
        {row.totalMinutes != null && (
          <li className="py-2 text-sm text-slate-700">Time to resolve: <strong>{formatMinutes(row.totalMinutes)}</strong> (waiting {formatMinutes(row.waitingMinutes)}, work {formatMinutes(row.workingMinutes)})</li>
        )}
      </ul>
    </Modal>
  );
}

function ActionModal(props: { title: string; description?: string; submitLabel: string; danger?: boolean; busy: boolean; error: string; onClose: () => void; onSubmit: () => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <Modal open onClose={props.onClose} title={props.title} description={props.description}
      footer={<><Button variant="outline" onClick={props.onClose}>Cancel</Button><Button variant={props.danger ? 'danger' : 'primary'} loading={props.busy} disabled={props.disabled} onClick={props.onSubmit}>{props.submitLabel}</Button></>}>
      <div className="space-y-4">
        {props.children}
        {props.error && <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{props.error}</p>}
      </div>
    </Modal>
  );
}

function AcceptDialog({ row, onClose, onDone }: { row: ServiceRow; onClose: () => void; onDone: (u: ServiceRow) => void }) {
  const { busy, error, run } = useBusy();
  return (
    <ActionModal title="Accept request" description={`${row.ticketNo} · ${row.name}`} submitLabel="Accept" busy={busy} error={error} onClose={onClose}
      onSubmit={() => void run(async () => onDone(await ticketingApi.serviceAction(row.id, 'accept')))}>
      <p className="text-sm leading-relaxed text-slate-600">
        Accepting this request confirms it for processing. The initial diagnosis is recorded by the
        assigned technician once work begins — no assessment is needed here.
      </p>
    </ActionModal>
  );
}

function RejectDialog({ row, onClose, onDone }: { row: ServiceRow; onClose: () => void; onDone: (u: ServiceRow) => void }) {
  const { busy, error, run } = useBusy();
  const [reason, setReason] = useState('');
  return (
    <ActionModal title="Reject request" description={`${row.ticketNo} · ${row.name}`} submitLabel="Reject" danger busy={busy} error={error} onClose={onClose} disabled={!reason.trim()}
      onSubmit={() => void run(async () => onDone(await ticketingApi.serviceAction(row.id, 'reject', { reason })))}>
      <Textarea label="Reason" required value={reason} onChange={e => setReason(e.target.value)} placeholder="The requester will see this reason on Track Request" />
    </ActionModal>
  );
}

function AssignDialog({ row, onClose, onDone }: { row: ServiceRow; onClose: () => void; onDone: (u: ServiceRow) => void }) {
  const { busy, error, run } = useBusy();
  const [techs, setTechs] = useState<Array<{ id: string; name: string; office: string | null }>>([]);
  const [techId, setTechId] = useState(row.technicianId ?? '');
  useEffect(() => { ticketingApi.technicians().then(setTechs).catch(() => setTechs([])); }, []);
  const tech = techs.find(t => t.id === techId);
  // The client's submitted request is the source of truth for Section / unit.
  // Existing assignments may already carry a section; prefer the client's original category.
  const section = row.category ?? row.sectionName ?? '';
  return (
    <ActionModal title="Assign technician" description={`${row.ticketNo} · ${row.name}`} submitLabel="Assign" busy={busy} error={error} onClose={onClose} disabled={!tech}
      onSubmit={() => void run(async () => onDone(await ticketingApi.serviceAction(row.id, 'assign', { technicianId: tech!.id, technicianName: tech!.name, sectionName: section })))}>
      <div>
        <span className="mb-1.5 block text-sm font-medium text-slate-700">Section / unit</span>
        <div className="flex min-h-10 items-center rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
          {section || <span className="italic text-slate-400">Not provided by the requester</span>}
        </div>
        <p className="mt-1.5 text-xs text-slate-500">
          Taken from the client&apos;s original request and used as-is.
        </p>
      </div>
      <Select label="Technician" required value={techId} onChange={e => setTechId(e.target.value)}>
        <option value="">Select technician…</option>
        {techs.map(t => <option key={t.id} value={t.id}>{t.name}{t.office ? ` — ${t.office}` : ''}</option>)}
      </Select>
    </ActionModal>
  );
}

function CompleteDialog({ row, onClose, onDone }: { row: ServiceRow; onClose: () => void; onDone: (u: ServiceRow) => void }) {
  const { busy, error, run } = useBusy();
  const [action, setAction] = useState('');
  const [remarks, setRemarks] = useState('');
  const [resolved, setResolved] = useState(true);
  return (
    <ActionModal title="Mark completed" description={`${row.ticketNo} · ${row.name}`} submitLabel="Complete" busy={busy} error={error} onClose={onClose} disabled={!action.trim()}
      onSubmit={() => void run(async () => onDone(await ticketingApi.serviceAction(row.id, 'complete', { action, remarks, resolved })))}>
      <Textarea label="Action taken" required value={action} onChange={e => setAction(e.target.value)} />
      <Textarea label="Remarks (optional)" value={remarks} onChange={e => setRemarks(e.target.value)} />
      <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={resolved} onChange={e => setResolved(e.target.checked)} /> Problem resolved</label>
    </ActionModal>
  );
}

function CreateDialog({ onClose, onDone }: { onClose: () => void; onDone: (u: ServiceRow) => void }) {
  const { busy, error, run } = useBusy();
  const [offices, setOffices] = useState<string[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [f, setF] = useState({ office: '', name: '', contactNumber: '', category: '', equipment: '', tagNumber: '', priority: 'medium', requestDetails: '' });
  useEffect(() => {
    ticketingApi.offices().then(o => setOffices(o.map(x => x.name))).catch(() => undefined);
    ticketingApi.categories().then(c => setCategories(c.map(x => x.name))).catch(() => undefined);
  }, []);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF(prev => ({ ...prev, [k]: e.target.value }));
  const valid = f.office.trim() && f.name.trim() && f.requestDetails.trim();
  return (
    <Modal open onClose={onClose} size="lg" title="Create request" description="Record a service request on behalf of an office"
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={!valid} onClick={() => void run(async () => onDone(await ticketingApi.createServiceRequest(f)))}>Create request</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Input label="Office" required list="tk-offices" value={f.office} onChange={set('office')} />
          <datalist id="tk-offices">{offices.map(o => <option key={o} value={o} />)}</datalist>
        </div>
        <Input label="Requester name" required value={f.name} onChange={set('name')} />
        <Input label="Contact number" value={f.contactNumber} onChange={set('contactNumber')} />
        <Select label="Category" value={f.category} onChange={set('category')}>
          <option value="">Select category…</option>
          {categories.map(c => <option key={c} value={c}>{c}</option>)}
        </Select>
        <Input label="Equipment" value={f.equipment} onChange={set('equipment')} placeholder="e.g. System Unit" />
        <Input label="Tag number" value={f.tagNumber} onChange={set('tagNumber')} />
        <Select label="Priority" value={f.priority} onChange={set('priority')} options={PRIORITY_OPTIONS} />
        <div className="sm:col-span-2"><Textarea label="Request details" required value={f.requestDetails} onChange={set('requestDetails')} /></div>
      </div>
      {error && <p className="mt-4 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{error}</p>}
    </Modal>
  );
}
