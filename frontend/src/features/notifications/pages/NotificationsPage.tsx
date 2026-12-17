import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  FileText,
  Mail,
  Trash2,
} from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Tabs } from '@/components/ui/Tabs';
import { Button } from '@/components/ui/Button';
import { LoadingState } from '@/components/ui/LoadingState';
import { useToast } from '@/hooks/useToast';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import {
  computeCounts,
  type NotificationTab,
} from '@/features/notifications/types/notification';
import {
  tabToServerFilter,
  useNotifications,
} from '@/features/notifications/hooks/useNotifications';
import {
  NotificationEmpty,
  NotificationRow,
  NotificationStatCard,
} from '@/features/notifications/components';

const PAGE_SIZE = 50;

export function NotificationsPage() {
  const toast = useToast();
  const confirm = useConfirm();
  const [tab, setTab] = useState<NotificationTab>('all');
  const [markingAll, setMarkingAll] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const {
    items,
    loading,
    errorMessage,
    fetchList,
    markRead,
    markAllRead,
    remove,
    clearAll,
    unreadCount,
  } = useNotifications();

  // Server-side filter for the active tab — re-fetch only when tab or
  // pageSize change, not on every render.
  useEffect(() => {
    void fetchList({ ...tabToServerFilter(tab), pageSize: PAGE_SIZE });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  // Surface fetch/action errors once; the list also shows an inline retry state.
  useEffect(() => {
    if (errorMessage) toast.error('Notifications', errorMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errorMessage]);

  const counts = useMemo(() => computeCounts(items), [items]);
  const sorted = useMemo(
    () =>
      [...items].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      ),
    [items],
  );

  const retry = () => {
    void fetchList({ ...tabToServerFilter(tab), pageSize: PAGE_SIZE });
  };

  const handleToggleRead = async (id: string) => {
    const target = items.find(n => n.id === id);
    if (!target || target.read || processingId) return;
    setProcessingId(id);
    try {
      const count = await markRead([id]);
      if (count !== null) setAnnouncement('Notification marked as read.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleMarkAllRead = async () => {
    if (counts.unread === 0 || markingAll) return;
    setMarkingAll(true);
    try {
      const count = await markAllRead();
      if (count !== null) {
        setAnnouncement(
          count === 1 ? '1 notification marked as read.' : `${count} notifications marked as read.`,
        );
        toast.success('All marked as read', `${count} notification${count === 1 ? '' : 's'} updated.`);
      } else {
        toast.error('Could not mark all as read', 'Please retry.');
      }
    } finally {
      setMarkingAll(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (processingId) return;
    const ok = await confirm({
      title: 'Delete notification',
      description: 'This notification will be permanently removed. This cannot be undone.',
      confirmText: 'Delete',
      variant: 'danger',
    });
    if (!ok) return;
    setProcessingId(id);
    try {
      const success = await remove(id);
      if (success) {
        setAnnouncement('Notification deleted.');
        toast.success('Notification deleted');
      } else if (success === false) {
        toast.error('Could not delete', 'Please retry.');
      }
    } finally {
      setProcessingId(null);
    }
  };

  const handleClearAll = async () => {
    if (clearing) return;
    const ok = await confirm({
      title: 'Clear all notifications',
      description: 'This will permanently remove all your notifications. This action cannot be undone.',
      confirmText: 'Clear All',
      variant: 'danger',
    });
    if (!ok) return;
    setClearing(true);
    try {
      const removed = await clearAll();
      if (removed !== null) {
        setAnnouncement(`${removed} notification${removed === 1 ? '' : 's'} removed.`);
        toast.success('Notifications cleared', `${removed} removed from your inbox.`);
      } else {
        toast.error('Could not clear notifications', 'Please retry.');
      }
    } finally {
      setClearing(false);
    }
  };

  const handleTabChange = (next: string) => {
    setTab(next as NotificationTab);
  };

  const tabItems = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'unread', label: 'Unread', count: counts.unread },
    { id: 'document', label: 'Documents', count: counts.document },
    { id: 'system', label: 'System', count: counts.system },
    { id: 'reminder', label: 'Reminders', count: counts.reminder },
  ];

  const actionBusy = markingAll || clearing || processingId !== null;
  const showInlineError = Boolean(errorMessage) && !loading && sorted.length > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Stay updated on document activities and system events"
        actions={
          <>
            {counts.unread > 0 && (
              <Button
                variant="outline"
                leftIcon={<CheckCircle2 className="w-4 h-4" />}
                onClick={() => void handleMarkAllRead()}
                loading={markingAll}
                disabled={loading || actionBusy}
              >
                Mark All Read
              </Button>
            )}
            {items.length > 0 && (
              <Button
                variant="outline"
                leftIcon={<Trash2 className="w-4 h-4" />}
                onClick={() => void handleClearAll()}
                loading={clearing}
                disabled={loading || actionBusy}
              >
                Clear All
              </Button>
            )}
          </>
        }
      />

      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <NotificationStatCard label="Total" value={counts.all} icon={<Bell className="w-5 h-5" />} />
        <NotificationStatCard
          label="Unread"
          value={counts.unread}
          icon={<Mail className="w-5 h-5" />}
          accent="brand"
        />
        <NotificationStatCard
          label="Document"
          value={counts.document}
          icon={<FileText className="w-5 h-5" />}
          accent="indigo"
        />
        <NotificationStatCard
          label="System"
          value={counts.system}
          icon={<AlertTriangle className="w-5 h-5" />}
          accent="amber"
        />
      </div>

      <Card padded={false}>
        <div className="px-5 pt-4 border-b border-slate-200">
          <Tabs value={tab} onChange={handleTabChange} items={tabItems} />
        </div>

        {showInlineError && (
          <div
            className="ui-fade-in flex flex-wrap items-center justify-between gap-3 border-b border-rose-100 bg-rose-50/70 px-5 py-3"
            role="alert"
          >
            <p className="text-sm text-rose-700">{errorMessage}</p>
            <Button variant="outline" size="sm" onClick={retry}>
              Retry
            </Button>
          </div>
        )}

        {loading && items.length > 0 && (
          <div
            className="ui-fade-in flex items-center border-b border-slate-100 px-5 py-2 text-xs text-slate-500"
            role="status"
            aria-live="polite"
          >
            Refreshing notifications…
          </div>
        )}

        <div className="divide-y divide-slate-100">
          {loading && items.length === 0 ? (
            <LoadingState label="Loading notifications…" className="py-10" />
          ) : errorMessage && sorted.length === 0 && !loading ? (
            <div className="px-5 py-12 text-center" role="alert">
              <p className="text-sm font-semibold text-slate-900">Could not load notifications</p>
              <p className="mt-1 text-xs text-slate-500">{errorMessage}</p>
              <Button variant="outline" size="sm" className="mt-4" onClick={retry}>
                Try again
              </Button>
            </div>
          ) : sorted.length === 0 ? (
            <NotificationEmpty
              icon={<Bell className="w-7 h-7" />}
              title="No notifications"
              description={
                tab === 'unread'
                  ? "You're all caught up!"
                  : 'No notifications in this category.'
              }
            />
          ) : (
            sorted.map(n => (
              <NotificationRow
                key={n.id}
                notification={n}
                onToggleRead={id => void handleToggleRead(id)}
                onDelete={id => void handleDelete(id)}
                busy={processingId === n.id}
              />
            ))
          )}
        </div>
      </Card>

      {unreadCount > 0 && (
        <p className="text-xs text-slate-500 text-center">
          {unreadCount} unread notification{unreadCount === 1 ? '' : 's'} on the server.
        </p>
      )}
    </div>
  );
}
