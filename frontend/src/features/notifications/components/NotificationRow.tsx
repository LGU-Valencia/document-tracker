import { Link } from 'react-router-dom';
import { AlertTriangle, Clock, FileText, Trash2 } from 'lucide-react';
import type { NotificationItem, NotificationType } from '@/features/notifications/types/notification';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { cn, formatRelative } from '@/lib/utils';

interface NotificationRowProps {
  notification: NotificationItem;
  onToggleRead: (id: string) => void;
  onDelete: (id: string) => void;
  /** True while a read/delete request for this row is in flight. */
  busy?: boolean;
}

const TYPE_ICON: Record<NotificationType, typeof FileText> = {
  document: FileText,
  system: AlertTriangle,
  reminder: Clock,
};

const TYPE_BADGE: Record<NotificationType, 'indigo' | 'amber' | 'blue'> = {
  document: 'indigo',
  system: 'amber',
  reminder: 'blue',
};

const TYPE_CHIP: Record<NotificationType, string> = {
  document: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  system: 'bg-amber-50 text-amber-700 border-amber-200',
  reminder: 'bg-blue-50 text-blue-700 border-blue-200',
};

function formatExact(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function NotificationRow({ notification, onToggleRead, onDelete, busy = false }: NotificationRowProps) {
  const Icon = TYPE_ICON[notification.type];
  const unread = !notification.read;

  return (
    <div
      data-read={notification.read ? 'true' : 'false'}
      className={cn(
        'ui-fade-in flex items-start gap-3 border-l-2 px-5 py-3 transition-colors duration-200',
        notification.read
          ? 'border-l-transparent bg-white hover:bg-slate-50'
          : 'border-l-brand-500 bg-brand-50/40 hover:bg-brand-50/60',
      )}
    >
      {unread ? (
        <button
          type="button"
          onClick={() => onToggleRead(notification.id)}
          disabled={busy}
          className="relative -m-1 mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors duration-150 hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1 disabled:opacity-50"
          aria-label={`Mark "${notification.title}" as read`}
          title="Mark as read"
        >
          <span className="h-2 w-2 shrink-0 rounded-full bg-brand-500" aria-hidden="true" />
        </button>
      ) : (
        <span className="relative mt-1 flex h-6 w-6 shrink-0 items-center justify-center" aria-hidden="true">
          <span className="h-2 w-2 shrink-0 rounded-full bg-slate-300" />
        </span>
      )}
      <div
        className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-md border',
          TYPE_CHIP[notification.type],
        )}
        aria-hidden="true"
      >
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {unread && <span className="sr-only">Unread notification.</span>}
          <p
            className={cn(
              'text-sm',
              notification.read ? 'font-medium text-slate-700' : 'font-semibold text-slate-900',
            )}
          >
            {notification.title}
          </p>
          <Badge variant={TYPE_BADGE[notification.type]} size="sm">
            {notification.type}
          </Badge>
          {unread && (
            <Badge variant="brand" size="sm">
              New
            </Badge>
          )}
        </div>
        <p className={cn('mt-0.5 text-sm break-words', notification.read ? 'text-slate-500' : 'text-slate-700')}>
          {notification.message}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-3">
          <time
            dateTime={notification.createdAt}
            title={formatExact(notification.createdAt)}
            className={cn('text-xs', notification.read ? 'text-slate-400' : 'text-slate-500')}
          >
            {formatRelative(notification.createdAt)}
          </time>
          {notification.link && (
            <Link
              to={notification.link}
              onClick={() => onToggleRead(notification.id)}
              aria-label={`View related notification: ${notification.title}`}
              className="rounded text-xs font-medium text-brand-600 hover:text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              View related →
            </Link>
          )}
        </div>
      </div>
      <div className="shrink-0">
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Delete notification: ${notification.title}`}
          title="Delete notification"
          leftIcon={<Trash2 className="h-4 w-4" />}
          className="min-h-9 min-w-9"
          onClick={() => onDelete(notification.id)}
          disabled={busy}
        >
          <span className="sr-only">Delete</span>
        </Button>
      </div>
    </div>
  );
}
