import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ClipboardList, Clock, Package, Plus, Truck, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/features/authentication/hooks/useAuth';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Table } from '@/components/ui/Table';
import { LoadingState } from '@/components/ui/LoadingState';
import { Skeleton } from '@/components/ui/skeleton';
import { CountUp } from '@/components/ui/CountUp';
import { prefersReducedMotion } from '@/lib/motion';
import { TICKET_ROUTES } from '@/app/ticketRoutes';
import { ticketingApi, type TicketingStats } from '../api/ticketingApi';
import { isTicketReloadEvent, useTicketStream } from '../hooks/useTicketStream';
import { BR_STATUS, PriorityBadge, SR_STATUS, StatusPill, formatDate } from '../components/ticketingUi';
import { canCreateTickets } from '../workflow';

function StatCard(props: {
  label: string;
  value: number;
  icon: React.ReactNode;
  tone: string;
  note?: string;
  loading?: boolean;
}) {
  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-600">{props.label}</p>
          {props.loading ? (
            <div className="mt-2 h-9 flex items-center">
              <Skeleton className="h-7 w-16" aria-hidden="true" />
            </div>
          ) : (
            <p className="text-3xl font-semibold text-slate-900 mt-2 tabular-nums">
              <CountUp value={props.value} />
            </p>
          )}
        </div>
        <span className={`flex h-10 w-10 items-center justify-center rounded-lg ${props.tone}`}>{props.icon}</span>
      </div>
      {props.note && (
        props.loading ? (
          <div className="mt-2 h-4 flex items-center">
            <Skeleton className="h-3 w-20" aria-hidden="true" />
          </div>
        ) : (
          <p className="mt-2 text-[11px] text-slate-500">{props.note}</p>
        )
      )}
    </Card>
  );
}

function Bar(props: { label: string; count: number; total: number; color: string }) {
  const pct = props.total > 0 ? Math.round((props.count / props.total) * 100) : 0;
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion() || typeof requestAnimationFrame !== 'function') {
      setWidth(pct);
      return;
    }
    const frame = requestAnimationFrame(() => setWidth(pct));
    return () => cancelAnimationFrame(frame);
  }, [pct]);

  return (
    <div>
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-slate-800">{props.label}</span>
        <span className="text-xs text-slate-500">{props.count} · {pct}%</span>
      </div>
      <div className="mt-1.5 h-1.5 rounded-full bg-slate-100">
        <div
          className={`h-1.5 rounded-full transition-[width] duration-500 ease-out ${props.color}`}
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  );
}

function ChartSkeleton({ rows }: { rows: number }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index}>
          <div className="flex items-center justify-between">
            <div className="h-5 flex items-center">
              <Skeleton className="h-4 w-24" aria-hidden="true" />
            </div>
            <div className="h-4 flex items-center">
              <Skeleton className="h-3 w-14" aria-hidden="true" />
            </div>
          </div>
          <Skeleton className="mt-1.5 h-1.5 w-full rounded-full" aria-hidden="true" />
        </div>
      ))}
    </div>
  );
}

export function TicketingDashboardPage() {
  const { user } = useAuth();
  const role = user?.role;
  const isAdmin = role === 'system_admin'; // System Administrator only oversees, no create buttons
  const canCreate = canCreateTickets(role);
  const navigate = useNavigate();
  const [stats, setStats] = useState<TicketingStats | null>(null);
  const [error, setError] = useState('');

  const loadStats = useCallback(() => {
    ticketingApi.stats()
      .then(s => { setStats(s); setError(''); })
      .catch(e => setError(e instanceof Error ? e.message : 'Could not load the dashboard.'));
  }, []);

  useEffect(() => { loadStats(); }, [loadStats]);

  // Live updates: refresh counters/recent lists only for ticketing (system) events.
  useTicketStream({
    onEvent: (event) => { if (isTicketReloadEvent(event)) loadStats(); },
  });

  const sr = stats?.serviceRequests;
  const bs = stats?.borrowSlips;
  const initialLoading = stats === null && !error;

  return (
    <>
      <PageHeader
        eyebrow="Ticketing System"
        title="Ticketing Dashboard"
        description="Overview of service requests and equipment borrow slips"
        actions={
          isAdmin ? undefined : (
            <>
              <Button variant="outline" leftIcon={<Package className="h-4 w-4" />} onClick={() => navigate(TICKET_ROUTES.borrowSlips)}>Borrow Slips</Button>
              {canCreate && (
                <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => navigate(`${TICKET_ROUTES.serviceRequests}?new=1`)}>New Request</Button>
              )}
            </>
          )
        }
      />
      {error && <p className="ui-fade-in mb-4 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{error}</p>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard loading={initialLoading} label="Total Requests" value={sr?.total ?? 0} icon={<ClipboardList className="h-5 w-5" />} tone="bg-slate-100 text-slate-500" />
        <StatCard loading={initialLoading} label="Pending" value={sr?.pending ?? 0} icon={<Clock className="h-5 w-5" />} tone="bg-slate-100 text-slate-500" />
        <StatCard loading={initialLoading} label="In Progress" value={sr?.inProgress ?? 0} icon={<Truck className="h-5 w-5" />} tone="bg-slate-100 text-slate-500" />
        <StatCard loading={initialLoading} label="Completed" value={sr?.completed ?? 0} icon={<CheckCircle2 className="h-5 w-5" />} tone="bg-slate-100 text-slate-500" />
        <StatCard loading={initialLoading} label="Active Borrow Slips" value={bs?.active ?? 0} icon={<Package className="h-5 w-5" />} tone="bg-slate-100 text-slate-500" note={`${bs?.overdue ?? 0} overdue`} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card padded={false}>
          <div className="p-5 pb-3">
            <CardHeader
              className="mb-0"
              title="Recent Service Requests"
              description="Latest submitted requests"
              action={<Link to={TICKET_ROUTES.serviceRequests} className="inline-flex items-center gap-1 text-sm font-medium text-slate-700 hover:text-brand-700">View all <ArrowRight className="h-4 w-4" /></Link>}
            />
          </div>
          <Table
            className="border-0 rounded-none"
            data={stats?.recent ?? []}
            keyExtractor={r => r.id}
            emptyState={initialLoading ? <LoadingState label="Loading recent requests…" /> : undefined}
            onRowClick={() => navigate(TICKET_ROUTES.serviceRequests)}
            columns={[
              { key: 'ref', header: 'Reference', cell: r => <span className="font-mono text-xs font-semibold text-brand-700">{r.ticketNo.split('-').slice(0, 3).join('-')}</span> },
              { key: 'who', header: 'Requester', cell: r => <div><p className="font-medium text-slate-900">{r.name}</p><p className="text-xs text-slate-500">{r.office}</p></div> },
              { key: 'prio', header: 'Priority', cell: r => <PriorityBadge priority={r.priority} /> },
              { key: 'st', header: 'Status', cell: r => <StatusPill map={SR_STATUS} status={r.status} /> },
              { key: 'dt', header: 'Requested', cell: r => <span className="text-xs text-slate-600">{formatDate(r.createdAt)}</span> },
            ]}
          />
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Request Status" description="Current breakdown of records" />
            {initialLoading ? (
              <ChartSkeleton rows={3} />
            ) : (
              <div className="space-y-4">
                <Bar label="Pending" count={sr?.pending ?? 0} total={sr?.total ?? 0} color="bg-slate-400" />
                <Bar label="In Progress" count={sr?.inProgress ?? 0} total={sr?.total ?? 0} color="bg-slate-600" />
                <Bar label="Completed" count={sr?.completed ?? 0} total={sr?.total ?? 0} color="bg-slate-800" />
              </div>
            )}
          </Card>
          <Card>
            <CardHeader title="Borrow Slip Status" description="Current breakdown of records" />
            {initialLoading ? (
              <ChartSkeleton rows={4} />
            ) : (
              <div className="space-y-4">
                <Bar label="Pending" count={bs?.pending ?? 0} total={bs?.total ?? 0} color="bg-slate-400" />
                <Bar label="Borrowed" count={bs?.borrowed ?? 0} total={bs?.total ?? 0} color="bg-slate-600" />
                <Bar label="Overdue" count={bs?.overdue ?? 0} total={bs?.total ?? 0} color="bg-slate-900" />
                <Bar label="Returned" count={bs?.returned ?? 0} total={bs?.total ?? 0} color="bg-slate-800" />
              </div>
            )}
          </Card>
        </div>
      </div>

      <Card className="mt-6" padded={false}>
        <div className="p-5 pb-3">
          <CardHeader
            className="mb-0"
            title="Recent Borrow Slips"
            description="Latest equipment borrowing records"
            action={<Link to={TICKET_ROUTES.borrowSlips} className="inline-flex items-center gap-1 text-sm font-medium text-slate-700 hover:text-brand-700">View all <ArrowRight className="h-4 w-4" /></Link>}
          />
        </div>
        <Table
          className="border-0 rounded-none"
          data={stats?.recentBorrow ?? []}
          keyExtractor={r => r.id}
          emptyState={initialLoading ? <LoadingState label="Loading recent borrow slips…" /> : undefined}
          onRowClick={() => navigate(TICKET_ROUTES.borrowSlips)}
          columns={[
            { key: 'ref', header: 'Reference', cell: r => <span className="font-mono text-xs font-semibold text-brand-700">{r.refNo.split('-').slice(0, 3).join('-')}</span> },
            { key: 'who', header: 'Borrower', cell: r => <div><p className="font-medium text-slate-900">{r.name}</p><p className="text-xs text-slate-500">{r.office}</p></div> },
            { key: 'item', header: 'Item', cell: r => <span className="text-slate-800">{r.equipmentRequested}</span> },
            { key: 'ret', header: 'Expected return', cell: r => <span className="text-xs text-slate-600">{formatDate(r.returnDate)}</span> },
            { key: 'st', header: 'Status', cell: r => <StatusPill map={BR_STATUS} status={r.status} overdue={r.overdue} /> },
          ]}
        />
      </Card>
    </>
  );
}
