import { useCallback, useEffect, useRef } from 'react';
import { subscribeSse } from '@/lib/sseClient';
import type { NotificationItem } from '@/features/notifications/types/notification';

/** SSE event payload for ticketing (the same shape the notifications stream sends). */
export type TicketStreamEvent = NotificationItem;

export interface UseTicketStreamOptions {
  enabled?: boolean;
  onEvent?: (event: TicketStreamEvent) => void;
}

/**
 * Subscribes the current user to the live ticketing event stream.
 *
 * The backend scopes events per authenticated user, so a user only receives
 * notifications addressed to them. The connection is a singleton: multiple
 * pages/components calling this hook share one EventSource.
 *
 * The hook keeps the latest callback in a ref, so the subscription is created
 * once per mount and cleaned up on unmount (no duplicate listeners).
 */
export function useTicketStream({ enabled = true, onEvent }: UseTicketStreamOptions) {
  const latest = useRef(onEvent);
  useEffect(() => {
    latest.current = onEvent;
  }, [onEvent]);

  const handle = useCallback((event: TicketStreamEvent) => {
    latest.current?.(event);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    return subscribeSse<TicketStreamEvent>('/ticketing/events', handle);
  }, [enabled, handle]);
}

/** True when the event is one that should trigger a data reload on ticketing pages. */
export function isTicketReloadEvent(event: TicketStreamEvent): boolean {
  const type = event.type;
  // 'system' covers ticketing notifications (new request, assignment,
  // priority/status changes) plus system messages.
  return type === 'system';
}
