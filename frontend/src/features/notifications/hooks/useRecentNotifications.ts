import { useCallback, useEffect, useState } from 'react';
import { notificationsService } from '@/features/notifications/services/notifications.service';
import { subscribeSse } from '@/lib/sseClient';
import type { NotificationItem } from '@/features/notifications/types/notification';

export interface UseRecentNotificationsReturn {
  items: NotificationItem[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
}

export function useRecentNotifications(
  active: boolean,
  limit = 6,
  unreadOnly = false,
): UseRecentNotificationsReturn {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await notificationsService.list({
        pageSize: limit,
        ...(unreadOnly ? { read: false } : {}),
      });
      setItems(list.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load notifications.');
    } finally {
      setLoading(false);
    }
  }, [limit, unreadOnly]);

  useEffect(() => {
    if (active) void refresh();
  }, [active, refresh]);

  // Live push: prepend new notifications and bump the unread count.
  useEffect(() => {
    if (!active) return;
    const unsubscribe = subscribeSse<NotificationItem>('/notifications/stream', (event) => {
      setItems(prev => [event, ...prev].slice(0, limit));
    });
    return unsubscribe;
  }, [active, limit]);

  const markRead = useCallback(
    async (id: string) => {
      if (unreadOnly) {
        setItems(prev => prev.filter(n => n.id !== id));
      } else {
        setItems(prev =>
          prev.map(n => (n.id === id ? { ...n, read: true, readAt: new Date().toISOString() } : n)),
        );
      }
      try {
        await notificationsService.markRead([id]);
      } catch {
        // Re-sync from server on failure.
        void refresh();
      }
    },
    [unreadOnly, refresh],
  );

  return { items, loading, error, refresh, markRead };
}
