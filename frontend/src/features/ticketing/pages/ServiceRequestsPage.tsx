import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { formatMinutes } from '@/features/ticket/shared/lib/format';
import { focusFirstInvalidField } from '@/features/ticket/shared/lib/formValidation';
import { ticketingApi, type Priority, type ServiceRow } from '../api/ticketingApi';
import { isTicketReloadEvent, useTicketStream } from '../hooks/useTicketStream';
import {
  ActionModal, Field, PRIORITY_OPTIONS, PriorityBadge, PrintTicketDialog, SR_STATUS, StatusPill,
  WorkflowTimeline, formatDate, useBusy, type WorkflowTimelineItem,
} from '../components/ticketingUi';
import {
  SR_STAGES, SR_STATUS_ORDER, canCreateTickets, canManageServiceRequests, canUseServiceActions,
  readRowField, stageState,
} from '../workflow';

type Dialog =
  | { kind: 'view' | 'accept' | 'reject' | 'assign' | 'start' | 'complete' | 'print'; row: ServiceRow }
  | { kind: 'create' }
  | null;

const STATUS_FILTERS = [
  { value: '', label: 'All Status' },
  ...Object.entries(SR_STATUS).map(([value, s]) => ({ value, label: s.label })),
];

export function ServiceRequestsPage() {
  const { user, hasPermission } = useAuth();
  const role = user?.role;
  const canCreate = canCreateTickets(role);
  const canManage = canManageServiceRequests(role);
  const canUseActions = canUseServiceActions(role);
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
  const [priorityBusyId, setPriorityBusyId] = useState<string | null>(null);
  const priorityBusyRef = useRef<string | null>(null);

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
    onEvent: (event) => { if (isTicketReloadEvent(event)) void load(); },
  });

  // "New Request" on the dashboard opens the create dialog for roles allowed to create.
  useEffect(() => {
    if (!params.get('new')) return;
    if (canCreate) setDialog({ kind: 'create' });
    setParams({}, { replace: true });
  }, [params, setParams, canCreate]);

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

  const canAccept = (r: ServiceRow) => canManage && r.status === 'pending';
  const canAssign = (r: ServiceRow) => canManage && ['accepted', 'assigned'].includes(r.status);
  const canReject = (r: ServiceRow) => canManage && ['pending', 'accepted'].includes(r.status);
  const canStart = (r: ServiceRow) => canUseActions && r.status === 'assigned';
  const canComplete = (r: ServiceRow) => canUseActions && ['accepted', 'assigned', 'in_progress'].includes(r.status);

  const done = (msg: string, updated?: ServiceRow) => {
    toast.success(msg);
    if (updated) setRows(prev => prev.map(r => (r.id === updated.id ? updated : r)));
    else void load();
    setDialog(null);
  };

  const changePriority = (r: ServiceRow, next: Priority) => {
    if (next === r.priority || priorityBusyRef.current) return;
    priorityBusyRef.current = r.id;
    setPriorityBusyId(r.id);
    void ticketingApi.setServicePriority(r.id, next)
      .then(u => {
        toast.success('Priority updated.');
        setRows(prev => prev.map(x => (x.id === u.id ? u : x)));
      })
      .catch(err => toast.error('Could not update priority', err instanceof Error ? err.message : undefined))
      .finally(() => {
        if (priorityBusyRef.current === r.id) {
          priorityBusyRef.current = null;
          setPriorityBusyId(null);
        }
      });
  };

  const menu = (r: ServiceRow): DropdownItem[] => {
    const items: DropdownItem[] = [{ id: 'view', label: 'View details', icon: <Eye className="h-4 w-4" />, onClick: () => setDialog({ kind: 'view', row: r }) }];
    if (canAccept(r)) items.push({ id: 'accept', label: 'Accept request', icon: <ClipboardCheck className="h-4 w-4" />, onClick: () => setDialog({ kind: 'accept', row: r }) });
    if (canAssign(r)) items.push({ id: 'assign', label: r.status === 'assigned' ? 'Reassign technician' : 'Assign technician', icon: <UserPlus className="h-4 w-4" />, onClick: () => setDialog({ kind: 'assign', row: r }) });
    if (canStart(r)) items.push({ id: 'start', label: 'Start work', icon: <Play className="h-4 w-4" />, onClick: () => setDialog({ kind: 'start', row: r }) });
    if (canComplete(r)) items.push({ id: 'complete', label: 'Mark completed', icon: <CheckCircle2 className="h-4 w-4" />, onClick: () => setDialog({ kind: 'complete', row: r }) });
    items.push({ id: 'print', label: 'Print ticket', icon: <Printer className="h-4 w-4" />, onClick: () => setDialog({ kind: 'print', row: r }) });
    if (canReject(r)) items.push({ id: 'reject', label: 'Reject request', icon: <XCircle className="h-4 w-4" />, destructive: true, onClick: () => setDialog({ kind: 'reject', row: r }) });
    return items;
  };

  const selectedRow = dialog && 'row' in dialog ? rows.find(r => r.id === dialog.row.id) ?? dialog.row : null;

  return (
    <>
      <PageHeader
        eyebrow="Ticketing System"
        title="Service Request"
        description="Track and manage service requests submitted by offices"
        actions={canCreate ? <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setDialog({ kind: 'create' })}>Create Request</Button> : undefined}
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
                      disabled={priorityBusyId !== null}
                      onChange={e => {
                        const next = e.target.value as Priority;
                        changePriority(r, next);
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
            { key: 'act', header: 'Actions', align: 'center', stickyRight: true, cell: r => (
              <div className="flex items-center justify-center gap-0.5">
                <button
                  type="button"
                  onClick={() => setDialog({ kind: 'view', row: r })}
                  className="ui-focusable rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-700"
                  title="View details"
                  aria-label={`View ${r.ticketNo}`}
                >
                  <Eye className="h-4 w-4" />
                </button>
                {canAccept(r) && (
                  <button
                    type="button"
                    onClick={() => setDialog({ kind: 'accept', row: r })}
                    className="ui-focusable rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-emerald-700"
                    title="Accept request"
                    aria-label={`Accept ${r.ticketNo}`}
                  >
                    <ClipboardCheck className="h-4 w-4" />
                  </button>
                )}
                {canAssign(r) && (
                  <button
                    type="button"
                    onClick={() => setDialog({ kind: 'assign', row: r })}
                    className="ui-focusable rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-700"
                    title={r.status === 'assigned' ? 'Reassign technician' : 'Assign technician'}
                    aria-label={`Assign technician for ${r.ticketNo}`}
                  >
                    <UserPlus className="h-4 w-4" />
                  </button>
                )}
                {canStart(r) && (
                  <button
                    type="button"
                    onClick={() => setDialog({ kind: 'start', row: r })}
                    className="ui-focusable rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-700"
                    title="Start work"
                    aria-label={`Start work on ${r.ticketNo}`}
                  >
                    <Play className="h-4 w-4" />
                  </button>
                )}
                {canComplete(r) && (
                  <button
                    type="button"
                    onClick={() => setDialog({ kind: 'complete', row: r })}
                    className="ui-focusable rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-emerald-700"
                    title="Mark completed"
                    aria-label={`Complete ${r.ticketNo}`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                  </button>
                )}
                <Dropdown trigger={<span className="ui-focusable inline-flex rounded p-1.5 text-slate-500 hover:bg-slate-100" aria-label="More actions"><MoreVertical className="h-4 w-4" /></span>} items={menu(r)} />
              </div>
            ) },
          ]}
        />
        <div className="border-t border-slate-200 p-4">
          <Pagination {...pager} totalItems={filtered.length} onPageChange={pager.setPage} onPageSizeChange={pager.setPageSize} />
        </div>
      </Card>

      {dialog?.kind === 'view' && selectedRow && <ViewDialog row={selectedRow} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'print' && (
        <PrintTicketDialog open onClose={() => setDialog(null)} info={{ ref: dialog.row.ticketNo, kind: 'service-request', name: dialog.row.name, office: dialog.row.office }} />
      )}
      {dialog?.kind === 'accept' && <AcceptDialog row={dialog.row} onClose={() => setDialog(null)} onDone={u => done('Request accepted.', u)} />}
      {dialog?.kind === 'reject' && <RejectDialog row={dialog.row} onClose={() => setDialog(null)} onDone={u => done('Request rejected.', u)} />}
      {dialog?.kind === 'assign' && <AssignDialog row={dialog.row} onClose={() => setDialog(null)} onDone={u => done(dialog.row.status === 'assigned' ? 'Technician reassigned.' : 'Technician assigned.', u)} />}
      {dialog?.kind === 'start' && <StartDialog row={dialog.row} onClose={() => setDialog(null)} onDone={u => done('Work started.', u)} />}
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

function ViewDialog({ row, onClose }: { row: ServiceRow; onClose: () => void }) {
  const rejected = row.status === 'rejected';
  const items: WorkflowTimelineItem[] = SR_STAGES.map((stage, index) => {
    const time = readRowField(row, stage.timeField);
    return {
      key: stage.key,
      label: stage.label,
      time,
      by: readRowField(row, stage.actorField),
      state: rejected ? (time ? 'done' : 'upcoming') : stageState(SR_STATUS_ORDER, row.status, index),
    };
  }).filter(item => !rejected || item.state === 'done');
  const hasResolution = Boolean(row.accomplishedAt || row.action || row.remarks || row.techName);

  return (
    <Modal open onClose={onClose} size="lg" title={<span className="inline-flex items-center gap-2">{row.ticketNo}<CopyRefButton value={row.ticketNo} /></span>} description="Service request details" footer={<Button variant="outline" onClick={onClose}>Close</Button>}>
      <div key={row.status} className="ui-fade-in mb-4 flex flex-wrap items-center gap-2"><StatusPill map={SR_STATUS} status={row.status} /><PriorityBadge priority={row.priority} /></div>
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
        <Field label="Assignment status">{row.technicianName ? 'Assigned' : 'Unassigned'}</Field>
        <Field label="Assigned technician">{row.technicianName}</Field>
        <Field label="Section / unit">{row.sectionName}</Field>
        {row.assignedAt && <Field label="Assigned by">{row.assignedBy}</Field>}
        {row.diagnosis && <div className="sm:col-span-2"><Field label="Diagnosis">{row.diagnosis}</Field></div>}
        {hasResolution && <Field label="Resolution">{row.resolved ? 'Resolved' : 'Not resolved'}</Field>}
        {hasResolution && row.techName && <Field label="Resolution technician">{row.techName}</Field>}
        {row.action && <div className="sm:col-span-2"><Field label="Action taken">{row.action}</Field></div>}
        {row.remarks && <div className="sm:col-span-2"><Field label="Remarks">{row.remarks}</Field></div>}
        {row.rejectReason && <div className="sm:col-span-2"><Field label="Reason for rejection">{row.rejectReason}</Field></div>}
        {rejected && row.rejectedBy && <Field label="Rejected by">{row.rejectedBy}</Field>}
      </div>
      <WorkflowTimeline
        items={items}
        rejected={rejected ? { by: row.rejectedBy, reason: row.rejectReason } : null}
      />
      {row.totalMinutes != null && (
        <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
          Time to resolve: <strong>{formatMinutes(row.totalMinutes)}</strong> (waiting {formatMinutes(row.waitingMinutes)}, work {formatMinutes(row.workingMinutes)})
        </div>
      )}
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

const SR_REJECT_REASON_ID = 'sr-reject-reason';

function RejectDialog({ row, onClose, onDone }: { row: ServiceRow; onClose: () => void; onDone: (u: ServiceRow) => void }) {
  const { busy, error, run } = useBusy();
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const trimmed = reason.trim();
  const reasonError = (touched || attempted) && !trimmed ? 'Enter a reason for rejecting this request.' : undefined;

  const handleSubmit = () => {
    if (busy) return;
    if (!trimmed) {
      setAttempted(true);
      focusFirstInvalidField([SR_REJECT_REASON_ID]);
      return;
    }
    void run(async () => onDone(await ticketingApi.serviceAction(row.id, 'reject', { reason: trimmed })));
  };

  return (
    <ActionModal title="Reject request" description={`${row.ticketNo} · ${row.name}`} submitLabel="Reject" danger busy={busy} error={error} onClose={onClose} onSubmit={handleSubmit}>
      <Textarea
        id={SR_REJECT_REASON_ID}
        label="Reason"
        required
        error={reasonError}
        valid={Boolean(trimmed) && !reasonError}
        value={reason}
        onChange={e => setReason(e.target.value)}
        onBlur={() => setTouched(true)}
        placeholder="The requester will see this reason on Track Request"
      />
    </ActionModal>
  );
}

function AssignDialog({ row, onClose, onDone }: { row: ServiceRow; onClose: () => void; onDone: (u: ServiceRow) => void }) {
  const { busy, error, run } = useBusy();
  const [techs, setTechs] = useState<Array<{ id: string; name: string; office: string | null }>>([]);
  const [techId, setTechId] = useState(row.technicianId ?? '');
  const [techLoading, setTechLoading] = useState(true);
  const [techError, setTechError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  useEffect(() => {
    let active = true;
    setTechLoading(true);
    setTechError('');
    ticketingApi.technicians()
      .then(list => { if (active) setTechs(list); })
      .catch(e => {
        if (active) {
          setTechs([]);
          setTechError(e instanceof Error ? e.message : 'Could not load technicians.');
        }
      })
      .finally(() => { if (active) setTechLoading(false); });
    return () => { active = false; };
  }, [reloadKey]);
  const tech = techs.find(t => t.id === techId);
  const assigning = row.status === 'assigned';
  const [techTouched, setTechTouched] = useState(false);
  const [techAttempted, setTechAttempted] = useState(false);
  const techFieldError =
    (techTouched || techAttempted) && !tech && !techLoading && techs.length > 0
      ? 'Select a technician to assign.'
      : undefined;
  // The client's submitted request is the source of truth for Section / unit.
  // Existing assignments may already carry a section; prefer the client's original category.
  const section = row.category ?? row.sectionName ?? '';
  const noTechnicians = !techLoading && !techError && techs.length === 0;
  const handleSubmit = () => {
    if (busy || techLoading) return;
    if (!tech) {
      if (techs.length > 0) {
        setTechAttempted(true);
        focusFirstInvalidField(['assign-tech']);
      }
      return;
    }
    void run(async () => onDone(await ticketingApi.serviceAction(row.id, 'assign', { technicianId: tech.id, technicianName: tech.name, sectionName: section })));
  };
  return (
    <ActionModal
      title={assigning ? 'Reassign technician' : 'Assign technician'}
      description={`${row.ticketNo} · ${row.name}`}
      submitLabel={assigning ? 'Reassign' : 'Assign'}
      busy={busy}
      error={error}
      onClose={onClose}
      disabled={techLoading || noTechnicians}
      onSubmit={handleSubmit}
    >
      {assigning && row.technicianName && (
        <p className="text-sm text-slate-600">
          Currently assigned to <span className="font-medium text-slate-900">{row.technicianName}</span>.
        </p>
      )}
      <div>
        <span className="mb-1.5 block text-sm font-medium text-slate-700">Section / unit</span>
        <div className="flex min-h-10 items-center rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
          {section || <span className="italic text-slate-400">Not provided by the requester</span>}
        </div>
        <p className="mt-1.5 text-xs text-slate-500">
          Taken from the client&apos;s original request and used as-is.
        </p>
      </div>
      <div>
        <Select
          id="assign-tech"
          label="Technician"
          required
          error={techFieldError}
          valid={Boolean(tech) && !techLoading}
          value={techId}
          onChange={e => { setTechId(e.target.value); setTechTouched(true); }}
          onBlur={() => setTechTouched(true)}
          disabled={techLoading || busy || techs.length === 0}
        >
          <option value="">{techLoading ? 'Loading technicians…' : 'Select technician…'}</option>
          {techs.map(t => <option key={t.id} value={t.id}>{t.name}{t.office ? ` — ${t.office}` : ''}</option>)}
        </Select>
        {techLoading && <LoadingState compact label="Loading technicians…" className="py-2" />}
        {techError && (
          <div className="ui-fade-in mt-2 flex items-center justify-between gap-3 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">
            <span>{techError}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => setReloadKey(k => k + 1)}>Retry</Button>
          </div>
        )}
        {noTechnicians && (
          <p className="mt-1.5 text-xs text-slate-500">No active technicians are available to assign.</p>
        )}
      </div>
    </ActionModal>
  );
}

function StartDialog({ row, onClose, onDone }: { row: ServiceRow; onClose: () => void; onDone: (u: ServiceRow) => void }) {
  const { busy, error, run } = useBusy();
  return (
    <ActionModal
      title="Start work"
      description={`${row.ticketNo} · ${row.name}`}
      submitLabel="Start work"
      busy={busy}
      error={error}
      onClose={onClose}
      onSubmit={() => void run(async () => onDone(await ticketingApi.serviceAction(row.id, 'start')))}
    >
      <p className="text-sm leading-relaxed text-slate-600">
        Start working on this request? Its status will change from Assigned to In Progress.
      </p>
      <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
        <p><span className="font-medium">Assigned technician:</span> {row.technicianName || '—'}</p>
        <p className="mt-1"><span className="font-medium">Section / unit:</span> {row.sectionName || '—'}</p>
      </div>
    </ActionModal>
  );
}

const SR_COMPLETE_ACTION_ID = 'sr-complete-action';

function CompleteDialog({ row, onClose, onDone }: { row: ServiceRow; onClose: () => void; onDone: (u: ServiceRow) => void }) {
  const { busy, error, run } = useBusy();
  const [action, setAction] = useState('');
  const [remarks, setRemarks] = useState('');
  const [resolved, setResolved] = useState(true);
  const [touched, setTouched] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const trimmed = action.trim();
  const actionError = (touched || attempted) && !trimmed ? 'Describe the action taken to complete this request.' : undefined;

  const handleSubmit = () => {
    if (busy) return;
    if (!trimmed) {
      setAttempted(true);
      focusFirstInvalidField([SR_COMPLETE_ACTION_ID]);
      return;
    }
    void run(async () => onDone(await ticketingApi.serviceAction(row.id, 'complete', { action: trimmed, remarks, resolved })));
  };

  return (
    <ActionModal title="Mark completed" description={`${row.ticketNo} · ${row.name}`} submitLabel="Complete" busy={busy} error={error} onClose={onClose} onSubmit={handleSubmit}>
      <Textarea
        id={SR_COMPLETE_ACTION_ID}
        label="Action taken"
        required
        error={actionError}
        valid={Boolean(trimmed) && !actionError}
        value={action}
        onChange={e => setAction(e.target.value)}
        onBlur={() => setTouched(true)}
      />
      <Textarea label="Remarks (optional)" value={remarks} onChange={e => setRemarks(e.target.value)} />
      <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={resolved} onChange={e => setResolved(e.target.checked)} /> Problem resolved</label>
    </ActionModal>
  );
}

const SR_CREATE_IDS = {
  office: 'sr-create-office',
  name: 'sr-create-name',
  requestDetails: 'sr-create-requestDetails',
} as const;
type SRCreateRequiredKey = keyof typeof SR_CREATE_IDS;

function CreateDialog({ onClose, onDone }: { onClose: () => void; onDone: (u: ServiceRow) => void }) {
  const { busy, error, run } = useBusy();
  const [offices, setOffices] = useState<string[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [f, setF] = useState({ office: '', name: '', contactNumber: '', category: '', equipment: '', tagNumber: '', priority: 'medium', requestDetails: '' });
  const [touched, setTouched] = useState<Partial<Record<SRCreateRequiredKey, boolean>>>({});
  const [attempted, setAttempted] = useState(false);
  useEffect(() => {
    ticketingApi.offices().then(o => setOffices(o.map(x => x.name))).catch(() => undefined);
    ticketingApi.categories().then(c => setCategories(c.map(x => x.name))).catch(() => undefined);
  }, []);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF(prev => ({ ...prev, [k]: e.target.value }));
  const errors: Partial<Record<SRCreateRequiredKey, string>> = {
    office: f.office.trim() ? undefined : 'Enter or select the requesting office.',
    name: f.name.trim() ? undefined : 'Enter the requester name.',
    requestDetails: f.requestDetails.trim() ? undefined : 'Describe the service request.',
  };
  const showError = (key: SRCreateRequiredKey) => ((touched[key] || attempted) ? errors[key] : undefined);
  const markTouched = (key: SRCreateRequiredKey) => setTouched(prev => (prev[key] ? prev : { ...prev, [key]: true }));
  const handleSubmit = () => {
    if (busy) return;
    const invalid = (Object.keys(errors) as SRCreateRequiredKey[]).filter(key => errors[key]);
    if (invalid.length > 0) {
      setAttempted(true);
      focusFirstInvalidField(invalid.map(key => SR_CREATE_IDS[key]));
      return;
    }
    void run(async () => onDone(await ticketingApi.createServiceRequest(f)));
  };
  return (
    <ActionModal
      title="Create request"
      description="Record a service request on behalf of an office"
      submitLabel="Create request"
      busy={busy}
      error={error}
      onClose={onClose}
      onSubmit={handleSubmit}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Input
            id={SR_CREATE_IDS.office}
            label="Office"
            required
            error={showError('office')}
            valid={Boolean(f.office.trim()) && !errors.office}
            list="tk-offices"
            value={f.office}
            onChange={set('office')}
            onBlur={() => markTouched('office')}
          />
          <datalist id="tk-offices">{offices.map(o => <option key={o} value={o} />)}</datalist>
        </div>
        <Input
          id={SR_CREATE_IDS.name}
          label="Requester name"
          required
          error={showError('name')}
          valid={Boolean(f.name.trim()) && !errors.name}
          value={f.name}
          onChange={set('name')}
          onBlur={() => markTouched('name')}
        />
        <Input label="Contact number" value={f.contactNumber} onChange={set('contactNumber')} />
        <Select label="Category" value={f.category} onChange={set('category')}>
          <option value="">Select category…</option>
          {categories.map(c => <option key={c} value={c}>{c}</option>)}
        </Select>
        <Input label="Equipment" value={f.equipment} onChange={set('equipment')} placeholder="e.g. System Unit" />
        <Input label="Tag number" value={f.tagNumber} onChange={set('tagNumber')} />
        <Select label="Priority" value={f.priority} onChange={set('priority')} options={PRIORITY_OPTIONS} />
        <div className="sm:col-span-2">
          <Textarea
            id={SR_CREATE_IDS.requestDetails}
            label="Request details"
            required
            error={showError('requestDetails')}
            valid={Boolean(f.requestDetails.trim()) && !errors.requestDetails}
            value={f.requestDetails}
            onChange={set('requestDetails')}
            onBlur={() => markTouched('requestDetails')}
          />
        </div>
      </div>
    </ActionModal>
  );
}
