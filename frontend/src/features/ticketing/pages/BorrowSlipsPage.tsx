import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, ClipboardCheck, Eye, MoreVertical, PackageCheck, PackageOpen, PenLine, Plus, Printer, RotateCcw, XCircle } from 'lucide-react';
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
import { ticketingApi, type BorrowRow } from '../api/ticketingApi';
import { useTicketStream } from '../hooks/useTicketStream';
import { BR_STATUS, Field, PrintTicketDialog, StatusPill, TimelineRow, formatDate, useBusy } from '../components/ticketingUi';

type Dialog =
  | { kind: 'view' | 'reject' | 'print'; row: BorrowRow }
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
  const isAdmin = user?.role === 'system_admin';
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
    if (params.get('new')) { setDialog({ kind: 'create' }); setParams({}, { replace: true }); }
  }, [params, setParams]);

  // Live updates: reload the list when a ticketing event arrives for this user.
  useTicketStream({
    onEvent: () => { void load(); },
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

  const done = (msg: string, updated?: BorrowRow) => {
    toast.success(msg);
    if (updated) setRows(prev => prev.map(r => (r.id === updated.id ? updated : r)));
    else void load();
    setDialog(null);
  };
  const quick = async (r: BorrowRow, action: string, msg: string) => {
    try { done(msg, await ticketingApi.borrowAction(r.id, action)); }
    catch (e) { toast.error('Could not update', e instanceof Error ? e.message : undefined); }
  };

  const menu = (r: BorrowRow): DropdownItem[] => {
    const items: DropdownItem[] = [{ id: 'view', label: 'View details', icon: <Eye className="h-4 w-4" />, onClick: () => setDialog({ kind: 'view', row: r }) }];
    items.push({ id: 'print', label: 'Print ticket', icon: <Printer className="h-4 w-4" />, onClick: () => setDialog({ kind: 'print', row: r }) });
    if (['pending', 'accepted'].includes(r.status)) items.push({ id: 'reject', label: 'Reject request', icon: <XCircle className="h-4 w-4" />, destructive: true, onClick: () => setDialog({ kind: 'reject', row: r }) });
    return items;
  };

  return (
    <>
      <PageHeader
        eyebrow="Ticketing System"
        title="Borrow Slip"
        description="Manage equipment and item borrowing records"
        actions={isAdmin ? undefined : <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setDialog({ kind: 'create' })}>Create Slip</Button>}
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
            { key: 'actions', header: 'Actions', align: 'center', cell: r => (
              <div className="flex items-center justify-center gap-0.5">
                <button
                  type="button"
                  onClick={() => setDialog({ kind: 'view', row: r })}
                  className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-700"
                  title="View details"
                  aria-label={`View ${r.refNo}`}
                >
                  <Eye className="h-4 w-4" />
                </button>
                {r.status === 'pending' && (
                  <button
                    type="button"
                    onClick={() => void quick(r, 'accept', 'Request letter accepted.')}
                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-emerald-700"
                    title="Accept request letter"
                    aria-label={`Accept ${r.refNo}`}
                  >
                    <ClipboardCheck className="h-4 w-4" />
                  </button>
                )}
                {r.status === 'slip_submitted' && (
                  <button
                    type="button"
                    onClick={() => void quick(r, 'release', 'Item released.')}
                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-700"
                    title="Release item"
                    aria-label={`Release ${r.refNo}`}
                  >
                    <PackageOpen className="h-4 w-4" />
                  </button>
                )}
                {r.status === 'released' && (
                  <button
                    type="button"
                    onClick={() => void quick(r, 'return', 'Item returned.')}
                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-emerald-700"
                    title="Mark as returned"
                    aria-label={`Mark ${r.refNo} as returned`}
                  >
                    <PackageCheck className="h-4 w-4" />
                  </button>
                )}
                {['returned', 'client_signed'].includes(r.status) && (
                  <button
                    type="button"
                    onClick={() => void quick(r, 'sign', 'Borrow slip completed.')}
                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-teal-700"
                    title="Sign as receiver"
                    aria-label={`Sign ${r.refNo}`}
                  >
                    <PenLine className="h-4 w-4" />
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
        <PrintTicketDialog open onClose={() => setDialog(null)} info={{ ref: dialog.row.refNo, kind: 'borrow-slip', name: dialog.row.name, office: dialog.row.office }} />
      )}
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
  return (
    <Modal open onClose={onClose} size="lg" title={<span className="inline-flex items-center gap-2">{row.refNo}<CopyRefButton value={row.refNo} /></span>} description="Borrow slip details" footer={<Button variant="outline" onClick={onClose}>Close</Button>}>
      <div className="mb-4"><StatusPill map={BR_STATUS} status={row.status} overdue={row.overdue} /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Borrower">{row.name}</Field>
        <Field label="Office">{row.office}</Field>
        <Field label="Contact number">{row.contactNumber}</Field>
        <Field label="Item / equipment">{row.equipmentRequested}{row.quantity > 1 ? ` × ${row.quantity}` : ''}</Field>
        <Field label="Activity">{row.activity}</Field>
        <Field label="Date of activity">{row.activityDate ? formatDate(row.activityDate) : ''}</Field>
        <Field label="Expected return">{row.returnDate ? formatDate(row.returnDate) : ''}</Field>
        <Field label="Purpose">{row.purpose}</Field>
        {row.slip && (
          <>
            <Field label="Brand / model">{[row.slip.brand, row.slip.model].filter(Boolean).join(' / ')}</Field>
            <Field label="Serial number">{row.slip.serialNumber as string}</Field>
            <Field label="Tag number">{row.slip.tagNumber as string}</Field>
            <Field label="PAR number">{row.slip.parNumber as string}</Field>
          </>
        )}
        {row.rejectReason && <div className="sm:col-span-2"><Field label="Reason for rejection">{row.rejectReason}</Field></div>}
      </div>
      <ul className="mt-5 rounded-md border border-slate-200 px-3 py-1">
        <TimelineRow label="Request letter submitted" time={row.createdAt} />
        <TimelineRow label="Reviewed" time={row.reviewedAt} by={row.reviewedBy} />
        <TimelineRow label="Item released" time={row.releasedAt} by={row.releasedBy} />
        <TimelineRow label="Item returned" time={row.returnedAt} />
        <TimelineRow label="Client signed" time={row.clientSignedAt} by={row.clientSignedBy} />
        <TimelineRow label="Completed" time={row.completedAt} by={row.receivedBy} />
      </ul>
    </Modal>
  );
}

function RejectDialog({ row, onClose, onDone }: { row: BorrowRow; onClose: () => void; onDone: (u: BorrowRow) => void }) {
  const { busy, error, run } = useBusy();
  const [reason, setReason] = useState('');
  return (
    <Modal open onClose={onClose} title="Reject request" description={`${row.refNo} · ${row.name}`}
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button variant="danger" loading={busy} disabled={!reason.trim()} onClick={() => void run(async () => onDone(await ticketingApi.borrowAction(row.id, 'reject', { reason })))}>Reject</Button></>}>
      <Textarea label="Reason" required value={reason} onChange={e => setReason(e.target.value)} placeholder="The borrower will see this reason on Track Request" />
      {error && <p className="mt-4 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{error}</p>}
    </Modal>
  );
}

function CreateDialog({ onClose, onDone }: { onClose: () => void; onDone: (u: BorrowRow) => void }) {
  const { busy, error, run } = useBusy();
  const [offices, setOffices] = useState<string[]>([]);
  const [f, setF] = useState({ office: '', name: '', contactNumber: '', equipmentRequested: '', quantity: '1', activity: '', returnDate: '', purpose: '', brand: '', serialNumber: '', tagNumber: '' });
  useEffect(() => { ticketingApi.offices().then(o => setOffices(o.map(x => x.name))).catch(() => undefined); }, []);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF(prev => ({ ...prev, [k]: e.target.value }));
  const valid = f.office.trim() && f.name.trim() && f.equipmentRequested.trim();
  return (
    <Modal open onClose={onClose} size="lg" title="Create slip" description="Record an equipment loan. It is ready to release right away."
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={!valid} onClick={() => void run(async () => onDone(await ticketingApi.createBorrowSlip({ ...f, quantity: Number(f.quantity) || 1 })))}>Create slip</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Borrower name" required value={f.name} onChange={set('name')} />
        <div>
          <Input label="Office" required list="tk-offices-b" value={f.office} onChange={set('office')} />
          <datalist id="tk-offices-b">{offices.map(o => <option key={o} value={o} />)}</datalist>
        </div>
        <Input label="Contact number" value={f.contactNumber} onChange={set('contactNumber')} />
        <Input label="Item / equipment" required value={f.equipmentRequested} onChange={set('equipmentRequested')} placeholder="e.g. Projector" />
        <Input label="Quantity" type="number" min={1} value={f.quantity} onChange={set('quantity')} />
        <Input label="Expected return" type="date" value={f.returnDate} onChange={set('returnDate')} />
        <Input label="Brand" value={f.brand} onChange={set('brand')} />
        <Input label="Serial number" value={f.serialNumber} onChange={set('serialNumber')} />
        <Input label="Tag number" value={f.tagNumber} onChange={set('tagNumber')} />
        <Input label="Activity" value={f.activity} onChange={set('activity')} />
        <div className="sm:col-span-2"><Textarea label="Purpose" value={f.purpose} onChange={set('purpose')} /></div>
      </div>
      {error && <p className="mt-4 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{error}</p>}
    </Modal>
  );
}
