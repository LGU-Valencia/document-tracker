import { API_BASE_URL } from '@/lib/apiConfig';
import { refreshAccessToken } from '@/lib/apiClient';

/**
 * A tiny singleton SSE client.
 *
 * - One EventSource per URL, shared by every subscriber (no duplicate
 *   connections across components).
 * - Auto-reconnects with exponential backoff when the connection drops.
 * - If the stream ends with an authentication failure (cookie expired), it
 *   refreshes the access token once before reconnecting, so a logged-in user
 *   is not kicked out on a 10-minute token boundary.
 * - The access cookie is httpOnly, so EventSource.withCredentials is the only
 *   way the browser can authenticate the stream.
 */

type Listener<T = unknown> = (event: T) => void;

interface Connection {
  es: EventSource | null;
  listeners: Set<Listener>;
  retryMs: number;
  reconnectTimer: number | null;
  closed: boolean;
}

const connections = new Map<string, Connection>();

function getConnection(url: string): Connection {
  let conn = connections.get(url);
  if (!conn) {
    conn = { es: null, listeners: new Set(), retryMs: 1000, reconnectTimer: null, closed: false };
    connections.set(url, conn);
    open(url, conn);
  }
  return conn;
}

function open(url: string, conn: Connection): void {
  if (conn.closed || conn.es) return;
  try {
    conn.es = new EventSource(url, { withCredentials: true });
  } catch {
    scheduleReconnect(url, conn);
    return;
  }

  conn.es.onopen = () => {
    conn.retryMs = 1000; // reset backoff on a successful open
  };

  conn.es.onmessage = (msg: MessageEvent) => {
    if (conn.closed) return;
    let payload: unknown;
    try {
      payload = JSON.parse(msg.data as string);
    } catch {
      payload = msg.data;
    }
    conn.listeners.forEach((l) => {
      try {
        l(payload);
      } catch {
        // A listener must never break the stream for the others.
      }
    });
  };

  conn.es.onerror = () => {
    if (conn.closed) return;
    close(conn);
    // The server closes the stream after 10 min because the access cookie
    // expired; refresh it once so the reconnection succeeds.
    void refreshAccessToken().finally(() => scheduleReconnect(url, conn));
  };
}

function close(conn: Connection): void {
  if (conn.es) {
    conn.es.onopen = null;
    conn.es.onmessage = null;
    conn.es.onerror = null;
    conn.es.close();
    conn.es = null;
  }
}

function scheduleReconnect(url: string, conn: Connection): void {
  if (conn.closed || conn.reconnectTimer !== null) return;
  conn.reconnectTimer = window.setTimeout(() => {
    conn.reconnectTimer = null;
    if (!conn.closed) open(url, conn);
  }, conn.retryMs);
  conn.retryMs = Math.min(conn.retryMs * 2, 30_000);
}

/** Subscribe to an SSE stream. Returns an unsubscribe function. */
export function subscribeSse<T = unknown>(path: string, listener: Listener<T>): () => void {
  const url = `${API_BASE_URL}${path}`;
  const conn = getConnection(url);
  conn.listeners.add(listener as Listener);
  return () => {
    conn.listeners.delete(listener as Listener);
    if (conn.listeners.size === 0) {
      conn.closed = true;
      if (conn.reconnectTimer !== null) {
        window.clearTimeout(conn.reconnectTimer);
        conn.reconnectTimer = null;
      }
      close(conn);
      connections.delete(url);
    }
  };
}
