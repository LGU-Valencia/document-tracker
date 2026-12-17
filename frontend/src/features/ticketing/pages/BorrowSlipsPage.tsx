import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ClipboardCheck, Eye, MoreVertical, PackageCheck, PackageOpen, PenLine, Plus, Printer, RotateCcw, XCircle } from 'lucide-react';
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
import { focusFirstInvalidField } from '@/features/ticket/shared/lib/formValidation';
import { ticketingApi, type BorrowRow } from '../api/ticketingApi';
import { isTicketReloadEvent, useTicketStream } from '../hooks/useTicketStream';
import {
  ActionModal, BR_STATUS, Field, PrintTicketDialog, StatusPill, WorkflowTimeline, formatDate, useBusy,
  type WorkflowTimelineItem,
} from '../components/ticketingUi';
import {
  BR_STAGES, BR_STATUS_ORDER, canCreateTickets, canManageBorrowSlips, readRowField, stageState,
} from '../workflow';

type Dialog =
  | { kind: 'view' | 'accept' | 'release' | 'mark-return' | 'sign' | 'reject' | 'print'; row: BorrowRow }
  | { kind: 'create' }
  | null;

/** Filter value -> does the row match. "overdue" is derived, the rest are stored statuses. */
const FILTERS: Array<{ value: string; label: string; match: (r: BorrowRow) => boolean }> = [
  { value: '', label: 'All Status', match: () => true },
  { value: 'pending', label: 'Pending Review', match: r => r.status === 'pending' },
  { value: 'accepted', label: 'Accepted', match: r => r.status === 'accepted' },
  { value: 'slip_submitted', label: 'Ready to Release', match: r => r.status === 'slip_submitted' },
  { value: 'borrowed', label: 'Borrowed', match: r => r.status === 'released' && !r.overdue },
  { value: 'overdue', label: 'Overdue', match: r => r.overdue },
  { value: 'returned', label: 'Returned', match: r => ['returned', 'client_signed', 'completed'].includes(r.status) },
  { value: 'rejected', label: 'Rejected', match: r => r.status === 'rejected' },
];

export function BorrowSlipsPage() {
  const { user } = useAuth();
  const role = user?.role;
  const canCreate = canCreateTickets(role);
  const canManage = canManageBorrowSlips(role);
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [rows, setRows] = useState<BorrowRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [dialog, setDialog] = useState<Dialog>(null);

  const load = useCallback(async () => {
    try {
      setRows(await ticketingApi.borrowSlips());
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load borrow slips.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!params.get('new')) return;
    if (canCreate) setDialog({ kind: 'create' });
    setParams({}, { replace: true });
  }, [params, setParams, canCreate]);

  // Live updates: reload the list when a ticketing event arrives for this user.
  useTicketStream({
    onEvent: (event) => { if (isTicketReloadEvent(event)) void load(); },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const match = FILTERS.find(f => f.value === status)?.match ?? (() => true);
    const borrowed = (r: BorrowRow) => new Date(r.releasedAt ?? r.createdAt).getTime();
    return rows
      .filter(r => match(r) && (!q || [r.refNo, r.name, r.office, r.equipmentRequested, r.activity].some(v => v?.toLowerCase().includes(q))))
      .sort((a, b) => (sortDir === 'asc' ? 1 : -1) * (borrowed(a) - borrowed(b)));
  }, [rows, search, status, sortDir]);

  const pager = usePagination({ totalItems: filtered.length });
  const pageRows = filtered.slice(pager.start, pager.end);

  const canAccept = (r: BorrowRow) => canManage && r.status === 'pending';
  const canRelease = (r: BorrowRow) => canManage && r.status === 'slip_submitted';
  const canReturn = (r: BorrowRow) => canManage && r.status === 'released';
  const canSign = (r: BorrowRow) => canManage && ['returned', 'client_signed'].includes(r.status);
  const canReject = (r: BorrowRow) => canManage && ['pending', 'accepted'].includes(r.status);

  const done = (msg: string, updated?: BorrowRow) => {
    toast.success(msg);
    if (updated) setRows(prev => prev.map(r => (r.id === updated.id ? updated : r)));
    else void load();
    setDialog(null);
  };

  const menu = (r: BorrowRow): DropdownItem[] => {
    const items: DropdownItem[] = [{ id: 'view', label: 'View details', icon: <Eye className="h-4 w-4" />, onClick: () => setDialog({ kind: 'view', row: r }) }];
    if (canAccept(r)) items.push({ id: 'accept', label: 'Accept request letter', icon: <ClipboardCheck className="h-4 w-4" />, onClick: () => setDialog({ kind: 'accept', row: r }) });
    if (canRelease(r)) items.push({ id: 'release', label: 'Release item', icon: <PackageOpen className="h-4 w-4" />, onClick: () => setDialog({ kind: 'release', row: r }) });
    if (canReturn(r)) items.push({ id: 'return', label: 'Mark as returned', icon: <PackageCheck className="h-4 w-4" />, onClick: () => setDialog({ kind: 'mark-return', row: r }) });
    if (canSign(r)) items.push({ id: 'sign', label: 'Sign as receiver', icon: <PenLine className="h-4 w-4" />, onClick: () => setDialog({ kind: 'sign', row: r }) });
    items.push({ id: 'print', label: 'Print ticket', icon: <Printer className="h-4 w-4" />, onClick: () => setDialog({ kind: 'print', row: r }) });
    if (canReject(r)) items.push({ id: 'reject', label: 'Reject request', icon: <XCircle className="h-4 w-4" />, destructive: true, onClick: () => setDialog({ kind: 'reject', row: r }) });
    return items;
  };

  const selectedRow = dialog && 'row' in dialog ? rows.find(r => r.id === dialog.row.id) ?? dialog.row : null;

  return (
    <>
      <PageHeader
        eyebrow="Ticketing System"
        title="Borrow Slip"
        description="Manage equipment and item borrowing records"
        actions={canCreate ? <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setDialog({ kind: 'create' })}>Create Slip</Button> : undefined}
      />

      <Card padded={false}>
        <div className="flex flex-wrap items-center gap-3 p-4">
          <SearchInput value={search} onChange={v => { setSearch(v); pager.setPage(1); }} placeholder="Search reference, borrower, item…" className="w-full sm:w-72" />
          <div className="w-48"><Select value={status} onChange={e => { setStatus(e.target.value); pager.setPage(1); }} options={FILTERS.map(f => ({ value: f.value, label: f.label }))} /></div>
          <Button variant="outline" className="ml-auto" leftIcon={<RotateCcw className="h-4 w-4" />} onClick={() => { setSearch(''); setStatus(''); pager.setPage(1); }}>Reset filters</Button>
        </div>
        {error && <p className="mx-4 mb-3 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{error}</p>}
        <Table
          className="border-x-0 rounded-none"
          data={pageRows}
          keyExtractor={r => r.id}
          sortKey="borrowed"
          sortDirection={sortDir}
          onSort={() => setSortDir(d => (d === 'asc' ? 'desc' : 'asc'))}
          emptyState={
            loading ? (
              <LoadingState label="Loading borrow slips…" />
            ) : (
              <div className="py-12 text-center text-sm text-slate-500">No borrow slips found.</div>
            )
          }
          columns={[
            { key: 'ref', header: 'Reference', cell: r => <span className="font-mono text-xs font-semibold text-brand-700" title={r.refNo}>{r.refNo.split('-').slice(0, 3).join('-')}</span> },
            { key: 'who', header: 'Borrower / Office', cell: r => <div><p className="font-medium text-slate-900">{r.name}</p><p className="text-xs text-slate-500">{r.office}</p></div> },
            { key: 'item', header: 'Item / Equipment', cell: r => <div className="max-w-xs"><p className="font-medium text-slate-900">{r.equipmentRequested}</p><p className="text-xs text-slate-500 line-clamp-1">{r.purpose || r.activity}</p></div> },
            { key: 'qty', header: 'Qty', cell: r => r.quantity },
            { key: 'borrowed', header: 'Borrowed', sortable: true, cell: r => <span className="text-xs text-slate-600 whitespace-nowrap">{formatDate(r.releasedAt ?? r.createdAt)}</span> },
            { key: 'exp', header: <>Expected<br />Return</>, cell: r => <span className="text-xs text-slate-600 whitespace-nowrap">{formatDate(r.returnDate)}</span> },
            { key: 'act', header: <>Actual<br />Return</>, cell: r => <span className="text-xs text-slate-600 whitespace-nowrap">{formatDate(r.returnedAt)}</span> },
            { key: 'st', header: 'Status', cell: r => <StatusPill map={BR_STATUS} status={r.status} overdue={r.overdue} /> },
            { key: 'actions', header: 'Actions', align: 'center', stickyRight: true, cell: r => (
              <div className="flex items-center justify-center gap-0.5">
                <button
                  type="button"
                  onClick={() => setDialog({ kind: 'view', row: r })}
                  className="ui-focusable rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-700"
                  title="View details"
                  aria-label={`View ${r.refNo}`}
                >
                  <Eye className="h-4 w-4" />
                </button>
                {canAccept(r) && (
                  <button
                    type="button"
                    onClick={() => setDialog({ kind: 'accept', row: r })}
                    className="ui-focusable rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-emerald-700"
                    title="Accept request letter"
                    aria-label={`Accept ${r.refNo}`}
                  >
                    <ClipboardCheck className="h-4 w-4" />
                  </button>
                )}
                {canRelease(r) && (
                  <button
                    type="button"
                    onClick={() => setDialog({ kind: 'release', row: r })}
                    className="ui-focusable rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-700"
                    title="Release item"
                    aria-label={`Release ${r.refNo}`}
                  >
                    <PackageOpen className="h-4 w-4" />
                  </button>
                )}
                {canReturn(r) && (
                  <button
                    type="button"
                    onClick={() => setDialog({ kind: 'mark-return', row: r })}
                    className="ui-focusable rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-emerald-700"
                    title="Mark as returned"
                    aria-label={`Mark ${r.refNo} as returned`}
                  >
                    <PackageCheck className="h-4 w-4" />
                  </button>
                )}
                {canSign(r) && (
                  <button
                    type="button"
                    onClick={() => setDialog({ kind: 'sign', row: r })}
                    className="ui-focusable rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-teal-700"
                    title="Sign as receiver"
                    aria-label={`Sign ${r.refNo}`}
                  >
                    <PenLine className="h-4 w-4" />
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
        <PrintTicketDialog open onClose={() => setDialog(null)} info={{ ref: dialog.row.refNo, kind: 'borrow-slip', name: dialog.row.name, office: dialog.row.office }} />
      )}
      {dialog?.kind === 'accept' && <AcceptDialog row={dialog.row} onClose={() => setDialog(null)} onDone={u => done('Request letter accepted.', u)} />}
      {dialog?.kind === 'release' && <ReleaseDialog row={dialog.row} onClose={() => setDialog(null)} onDone={u => done('Item released.', u)} />}
      {dialog?.kind === 'mark-return' && <ReturnDialog row={dialog.row} onClose={() => setDialog(null)} onDone={u => done('Item returned.', u)} />}
      {dialog?.kind === 'sign' && <SignDialog row={dialog.row} onClose={() => setDialog(null)} onDone={u => done('Borrow slip completed.', u)} />}
      {dialog?.kind === 'reject' && <RejectDialog row={dialog.row} onClose={() => setDialog(null)} onDone={u => done('Request rejected.', u)} />}
      {dialog?.kind === 'create' && (
        <CreateDialog onClose={() => setDialog(null)} onDone={u => {
          setRows(prev => [u, ...prev]);
          setDialog({ kind: 'print', row: u });
          toast.success('Borrow slip created.');
        }} />
      )}
    </>
  );
}

function ViewDialog({ row, onClose }: { row: BorrowRow; onClose: () => void }) {
  const rejected = row.status === 'rejected';
  const items: WorkflowTimelineItem[] = BR_STAGES.map((stage, index) => {
    const time = readRowField(row, stage.timeField);
    const slipReturnedBy = typeof row.slip?.returnedBy === 'string' && row.slip.returnedBy ? row.slip.returnedBy : null;
    const by = readRowField(row, stage.actorField) ?? (stage.key === 'returned' ? slipReturnedBy : null);
    return {
      key: stage.key,
      label: stage.label,
      time,
      by,
      state: rejected ? (time ? 'done' : 'upcoming') : stageState(BR_STATUS_ORDER, row.status, index),
    };
  });
  // For rejected rows the API only exposes the rejection review timestamp, not how far
  // the request progressed, so show only the submitted stage plus the Rejected entry.
  const visibleItems = rejected ? items.filter(item => item.key === 'pending' && item.state === 'done') : items;

  return (
    <Modal open onClose={onClose} size="lg" title={<span className="inline-flex items-center gap-2">{row.refNo}<CopyRefButton value={row.refNo} /></span>} description="Borrow slip details" footer={<Button variant="outline" onClick={onClose}>Close</Button>}>
      <div key={row.status} className="ui-fade-in mb-4"><StatusPill map={BR_STATUS} status={row.status} overdue={row.overdue} /></div>
      {row.overdue && (
        <p className="ui-fade-in mb-4 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700" role="status">
          This item is overdue. Expected return was {formatDate(row.returnDate)}.
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Borrower">{row.name}</Field>
        <Field label="Office">{row.office}</Field>
        <Field label="Contact number">{row.contactNumber}</Field>
        <Field label="Item / equipment">{row.equipmentRequested}{row.quantity > 1 ? ` × ${row.quantity}` : ''}</Field>
        <Field label="Activity">{row.activity}</Field>
        <Field label="Date of activity">{row.activityDate ? formatDate(row.activityDate) : ''}</Field>
        <Field label="Expected return">{row.returnDate ? formatDate(row.returnDate) : ''}</Field>
        <Field label="Actual return">{row.returnedAt ? formatDate(row.returnedAt) : ''}</Field>
        <Field label="Purpose">{row.purpose}</Field>
        {row.slip && (
          <>
            <Field label="Brand / model">{[row.slip.brand, row.slip.model].filter(Boolean).join(' / ')}</Field>
            <Field label="Serial number">{row.slip.serialNumber as string}</Field>
            <Field label="Tag number">{row.slip.tagNumber as string}</Field>
            <Field label="PAR number">{row.slip.parNumber as string}</Field>
            {typeof row.slip.returnedBy === 'string' && row.slip.returnedBy && <Field label="Returned by">{row.slip.returnedBy}</Field>}
          </>
        )}
        {row.rejectReason && <div className="sm:col-span-2"><Field label="Reason for rejection">{row.rejectReason}</Field></div>}
        {rejected && row.reviewedBy && <Field label="Rejected by">{row.reviewedBy}</Field>}
      </div>
      <WorkflowTimeline
        items={visibleItems}
        rejected={rejected ? { by: row.reviewedBy, time: row.reviewedAt, reason: row.rejectReason } : null}
      />
    </Modal>
  );
}

function AcceptDialog({ row, onClose, onDone }: { row: BorrowRow; onClose: () => void; onDone: (u: BorrowRow) => void }) {
  const { busy, error, run } = useBusy();
  return (
    <ActionModal title="Accept request letter" description={`${row.refNo} · ${row.name}`} submitLabel="Accept" busy={busy} error={error} onClose={onClose}
      onSubmit={() => void run(async () => onDone(await ticketingApi.borrowAction(row.id, 'accept')))}>
      <p className="text-sm leading-relaxed text-slate-600">
        Accepting this request letter lets {row.name} proceed to fill out the Borrow Slip. The item is not released until the slip is submitted.
      </p>
    </ActionModal>
  );
}

function ReleaseDialog({ row, onClose, onDone }: { row: BorrowRow; onClose: () => void; onDone: (u: BorrowRow) => void }) {
  const { busy, error, run } = useBusy();
  return (
    <ActionModal title="Release item" description={`${row.refNo} · ${row.name}`} submitLabel="Release item" busy={busy} error={error} onClose={onClose}
      onSubmit={() => void run(async () => onDone(await ticketingApi.borrowAction(row.id, 'release')))}>
      <p className="text-sm leading-relaxed text-slate-600">
        Release <strong className="font-medium text-slate-900">{row.equipmentRequested}{row.quantity > 1 ? ` × ${row.quantity}` : ''}</strong> to {row.name}? The status will change to Borrowed.
      </p>
    </ActionModal>
  );
}

function ReturnDialog({ row, onClose, onDone }: { row: BorrowRow; onClose: () => void; onDone: (u: BorrowRow) => void }) {
  const { busy, error, run } = useBusy();
  return (
    <ActionModal title="Mark as returned" description={`${row.refNo} · ${row.name}`} submitLabel="Mark returned" busy={busy} error={error} onClose={onClose}
      onSubmit={() => void run(async () => onDone(await ticketingApi.borrowAction(row.id, 'return')))}>
      <p className="text-sm leading-relaxed text-slate-600">
        Confirm that <strong className="font-medium text-slate-900">{row.equipmentRequested}</strong> was returned by {row.name}. The actual return date will be recorded as today.
      </p>
    </ActionModal>
  );
}

function SignDialog({ row, onClose, onDone }: { row: BorrowRow; onClose: () => void; onDone: (u: BorrowRow) => void }) {
  const { busy, error, run } = useBusy();
  return (
    <ActionModal title="Sign as receiver" description={`${row.refNo} · ${row.name}`} submitLabel="Complete slip" busy={busy} error={error} onClose={onClose}
      onSubmit={() => void run(async () => onDone(await ticketingApi.borrowAction(row.id, 'sign')))}>
      <p className="text-sm leading-relaxed text-slate-600">
        {row.status === 'client_signed'
          ? 'The client has already signed the receiving section. Signing as the admin receiver will mark this Borrow Slip as completed.'
          : 'Sign the receiving section as the admin receiver for this Borrow Slip? This marks the Borrow Slip as completed.'}
      </p>
    </ActionModal>
  );
}

const BS_REJECT_REASON_ID = 'bs-reject-reason';

function RejectDialog({ row, onClose, onDone }: { row: BorrowRow; onClose: () => void; onDone: (u: BorrowRow) => void }) {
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
      focusFirstInvalidField([BS_REJECT_REASON_ID]);
      return;
    }
    void run(async () => onDone(await ticketingApi.borrowAction(row.id, 'reject', { reason: trimmed })));
  };

  return (
    <ActionModal title="Reject request" description={`${row.refNo} · ${row.name}`} submitLabel="Reject" danger busy={busy} error={error} onClose={onClose} onSubmit={handleSubmit}>
      <Textarea
        id={BS_REJECT_REASON_ID}
        label="Reason"
        required
        error={reasonError}
        valid={Boolean(trimmed) && !reasonError}
        value={reason}
        onChange={e => setReason(e.target.value)}
        onBlur={() => setTouched(true)}
        placeholder="The borrower will see this reason on Track Request"
      />
    </ActionModal>
  );
}

const BS_CREATE_IDS = {
  name: 'bs-create-name',
  office: 'bs-create-office',
  equipmentRequested: 'bs-create-equipment',
  quantity: 'bs-create-quantity',
} as const;
type BSCreateKey = keyof typeof BS_CREATE_IDS;

function CreateDialog({ onClose, onDone }: { onClose: () => void; onDone: (u: BorrowRow) => void }) {
  const { busy, error, run } = useBusy();
  const [offices, setOffices] = useState<string[]>([]);
  const [f, setF] = useState({ office: '', name: '', contactNumber: '', equipmentRequested: '', quantity: '1', activity: '', returnDate: '', purpose: '', brand: '', serialNumber: '', tagNumber: '' });
  const [touched, setTouched] = useState<Partial<Record<BSCreateKey, boolean>>>({});
  const [attempted, setAttempted] = useState(false);
  useEffect(() => { ticketingApi.offices().then(o => setOffices(o.map(x => x.name))).catch(() => undefined); }, []);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF(prev => ({ ...prev, [k]: e.target.value }));
  const qtyNum = Number(f.quantity);
  const quantityInvalid = f.quantity.trim() !== '' && (!Number.isFinite(qtyNum) || !Number.isInteger(qtyNum) || qtyNum < 1);
  const errors: Partial<Record<BSCreateKey, string>> = {
    name: f.name.trim() ? undefined : 'Enter the borrower name.',
    office: f.office.trim() ? undefined : 'Enter or select the office.',
    equipmentRequested: f.equipmentRequested.trim() ? undefined : 'Enter the item or equipment requested.',
    quantity: quantityInvalid ? 'Enter a quantity of 1 or more.' : undefined,
  };
  const showError = (key: BSCreateKey) => ((touched[key] || attempted) ? errors[key] : undefined);
  const markTouched = (key: BSCreateKey) => setTouched(prev => (prev[key] ? prev : { ...prev, [key]: true }));
  const handleSubmit = () => {
    if (busy) return;
    const invalid = (Object.keys(errors) as BSCreateKey[]).filter(key => errors[key]);
    if (invalid.length > 0) {
      setAttempted(true);
      focusFirstInvalidField(invalid.map(key => BS_CREATE_IDS[key]));
      return;
    }
    void run(async () => onDone(await ticketingApi.createBorrowSlip({ ...f, quantity: Number(f.quantity) || 1 })));
  };
  return (
    <ActionModal
      title="Create slip"
      description="Record an equipment loan. It is ready to release right away."
      submitLabel="Create slip"
      busy={busy}
      error={error}
      onClose={onClose}
      onSubmit={handleSubmit}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          id={BS_CREATE_IDS.name}
          label="Borrower name"
          required
          error={showError('name')}
          valid={Boolean(f.name.trim()) && !errors.name}
          value={f.name}
          onChange={set('name')}
          onBlur={() => markTouched('name')}
        />
        <div>
          <Input
            id={BS_CREATE_IDS.office}
            label="Office"
            required
            error={showError('office')}
            valid={Boolean(f.office.trim()) && !errors.office}
            list="tk-offices-b"
            value={f.office}
            onChange={set('office')}
            onBlur={() => markTouched('office')}
          />
          <datalist id="tk-offices-b">{offices.map(o => <option key={o} value={o} />)}</datalist>
        </div>
        <Input label="Contact number" value={f.contactNumber} onChange={set('contactNumber')} />
        <Input
          id={BS_CREATE_IDS.equipmentRequested}
          label="Item / equipment"
          required
          error={showError('equipmentRequested')}
          valid={Boolean(f.equipmentRequested.trim()) && !errors.equipmentRequested}
          value={f.equipmentRequested}
          onChange={set('equipmentRequested')}
          onBlur={() => markTouched('equipmentRequested')}
          placeholder="e.g. Projector"
        />
        <Input
          id={BS_CREATE_IDS.quantity}
          label="Quantity"
          type="number"
          min={1}
          error={showError('quantity')}
          valid={f.quantity.trim() !== '' && !quantityInvalid}
          value={f.quantity}
          onChange={set('quantity')}
          onBlur={() => markTouched('quantity')}
        />
        <Input label="Expected return" type="date" value={f.returnDate} onChange={set('returnDate')} />
        <Input label="Brand" value={f.brand} onChange={set('brand')} />
        <Input label="Serial number" value={f.serialNumber} onChange={set('serialNumber')} />
        <Input label="Tag number" value={f.tagNumber} onChange={set('tagNumber')} />
        <Input label="Activity" value={f.activity} onChange={set('activity')} />
        <div className="sm:col-span-2"><Textarea label="Purpose" value={f.purpose} onChange={set('purpose')} /></div>
      </div>
    </ActionModal>
  );
}
