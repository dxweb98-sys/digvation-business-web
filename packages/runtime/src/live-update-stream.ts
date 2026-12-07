/**
 * Client for Runtime's live-update stream. Events are invalidation signals only: they say which
 * reads went stale, never what changed, so consumers refetch from the authoritative API.
 */
export type LiveUpdateEvent =
  | { type: 'queue.changed'; sellingLocationId: string }
  | { type: 'notifications.changed' }
  /** Sent after every reconnect: events may have been missed, so every live read refetches once. */
  | { type: 'resync' };

export type LiveUpdateStatus = 'connecting' | 'healthy' | 'unavailable';

interface EventSourceLike {
  onopen: ((event: Event) => void) | null;
  onerror: ((event: Event) => void) | null;
  addEventListener(type: string, listener: (event: MessageEvent<string>) => void): void;
  close(): void;
}

export interface LiveUpdateStreamOptions {
  /** Absolute stream URL without the ticket. */
  streamUrl: string;
  /** A fresh single-use ticket from the authenticated API; rejects when it cannot be issued. */
  issueTicket: () => Promise<string>;
  onEvent: (event: LiveUpdateEvent) => void;
  onStatus: (status: LiveUpdateStatus) => void;
  createEventSource?: (url: string) => EventSourceLike;
  /** Waits before reconnect attempt `attempt` (1-based). */
  backoffMs?: (attempt: number) => number;
}

const MAX_BACKOFF_MS = 30_000;

export function defaultLiveUpdateBackoff(attempt: number): number {
  const base = Math.min(MAX_BACKOFF_MS, 1_000 * 2 ** Math.max(0, attempt - 1));
  return Math.round(base * (0.8 + Math.random() * 0.4));
}

export class LiveUpdateStream {
  private source: EventSourceLike | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private attempt = 0;
  private opened = false;
  private stopped = true;

  public constructor(private readonly options: LiveUpdateStreamOptions) {}

  public start(): void {
    if (!this.stopped) return;
    // Without EventSource there is no stream: reads keep polling at their own cadence.
    if (!this.options.createEventSource && typeof EventSource === 'undefined') {
      this.options.onStatus('unavailable');
      return;
    }
    this.stopped = false;
    void this.connect();
  }

  public stop(): void {
    this.stopped = true;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.source?.close();
    this.source = null;
  }

  private async connect(): Promise<void> {
    if (!this.opened && this.attempt === 0) this.options.onStatus('connecting');
    let ticket: string;
    try {
      ticket = await this.options.issueTicket();
    } catch {
      this.scheduleReconnect();
      return;
    }
    if (this.stopped) return;
    const url = `${this.options.streamUrl}?ticket=${encodeURIComponent(ticket)}`;
    const source = (this.options.createEventSource ?? ((value) => new EventSource(value)))(url);
    this.source = source;
    source.onopen = () => {
      if (this.source !== source) return;
      // Anything after the first successful open, or after failed attempts, may have missed events.
      const reconnected = this.opened || this.attempt > 0;
      this.opened = true;
      this.attempt = 0;
      this.options.onStatus('healthy');
      if (reconnected) this.options.onEvent({ type: 'resync' });
    };
    // A ticket is single-use, so the browser's own retry can never succeed: close and start over
    // with a new ticket.
    source.onerror = () => {
      if (this.source !== source) return;
      source.close();
      this.source = null;
      this.scheduleReconnect();
    };
    source.addEventListener('queue.changed', (message) => {
      const data = parse(message.data);
      if (typeof data?.sellingLocationId === 'string')
        this.options.onEvent({ type: 'queue.changed', sellingLocationId: data.sellingLocationId });
    });
    source.addEventListener('notifications.changed', () => {
      this.options.onEvent({ type: 'notifications.changed' });
    });
  }

  private scheduleReconnect(): void {
    if (this.stopped) return;
    this.options.onStatus('unavailable');
    this.attempt += 1;
    const wait = (this.options.backoffMs ?? defaultLiveUpdateBackoff)(this.attempt);
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      void this.connect();
    }, wait);
  }
}

function parse(value: string): Record<string, unknown> | null {
  try {
    const data: unknown = JSON.parse(value);
    return typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
