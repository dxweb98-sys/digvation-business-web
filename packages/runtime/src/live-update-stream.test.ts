import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  LiveUpdateStream,
  type LiveUpdateEvent,
  type LiveUpdateStatus,
} from './live-update-stream';

class FakeEventSource {
  static created: FakeEventSource[] = [];
  onopen: ((event: Event) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  closed = false;
  private readonly listeners = new Map<string, (event: MessageEvent<string>) => void>();
  constructor(readonly url: string) {
    FakeEventSource.created.push(this);
  }
  addEventListener(type: string, listener: (event: MessageEvent<string>) => void) {
    this.listeners.set(type, listener);
  }
  close() {
    this.closed = true;
  }
  open() {
    this.onopen?.(new Event('open'));
  }
  fail() {
    this.onerror?.(new Event('error'));
  }
  emit(type: string, data: unknown) {
    this.listeners.get(type)?.(new MessageEvent(type, { data: JSON.stringify(data) }));
  }
}

function harness(issueTicket = vi.fn(() => Promise.resolve('ticket'))) {
  const events: LiveUpdateEvent[] = [];
  const statuses: LiveUpdateStatus[] = [];
  const backoff = vi.fn((attempt: number) => attempt * 1_000);
  const stream = new LiveUpdateStream({
    streamUrl: '/api/v1/live-updates/stream',
    issueTicket,
    onEvent: (event) => events.push(event),
    onStatus: (status) => statuses.push(status),
    createEventSource: (url) => new FakeEventSource(url),
    backoffMs: backoff,
  });
  return { stream, events, statuses, issueTicket, backoff };
}

const latest = () => FakeEventSource.created.at(-1)!;

beforeEach(() => {
  vi.useFakeTimers();
  FakeEventSource.created = [];
});
afterEach(() => {
  vi.useRealTimers();
});

describe('LiveUpdateStream', () => {
  it('opens the stream with a fresh ticket and reports healthy', async () => {
    const { stream, statuses } = harness();
    stream.start();
    await vi.runOnlyPendingTimersAsync();
    expect(latest().url).toBe('/api/v1/live-updates/stream?ticket=ticket');
    latest().open();
    expect(statuses).toEqual(['connecting', 'healthy']);
    stream.stop();
  });

  it('passes on invalidation events only', async () => {
    const { stream, events } = harness();
    stream.start();
    await vi.runOnlyPendingTimersAsync();
    latest().open();
    latest().emit('queue.changed', { sellingLocationId: 'loc-1' });
    latest().emit('queue.changed', { unexpected: true });
    latest().emit('notifications.changed', {});
    expect(events).toEqual([
      { type: 'queue.changed', sellingLocationId: 'loc-1' },
      { type: 'notifications.changed' },
    ]);
    stream.stop();
  });

  it('reconnects with backoff and a new ticket, then asks for one refetch', async () => {
    const { stream, events, statuses, issueTicket, backoff } = harness();
    stream.start();
    await vi.runOnlyPendingTimersAsync();
    latest().open();
    const first = latest();
    first.fail();
    expect(first.closed).toBe(true);
    expect(statuses.at(-1)).toBe('unavailable');
    expect(backoff).toHaveBeenLastCalledWith(1);

    await vi.advanceTimersByTimeAsync(1_000);
    expect(issueTicket).toHaveBeenCalledTimes(2);
    expect(latest()).not.toBe(first);
    latest().open();
    expect(statuses.at(-1)).toBe('healthy');
    expect(events).toEqual([{ type: 'resync' }]);
    stream.stop();
  });

  it('backs off further while attempts keep failing, and resets once open', async () => {
    const issueTicket = vi.fn((): Promise<string> => Promise.reject(new Error('offline')));
    const { stream, backoff } = harness(issueTicket);
    stream.start();
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(1_000);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(backoff.mock.calls.map(([attempt]) => attempt)).toEqual([1, 2, 3]);
    issueTicket.mockResolvedValue('ticket');
    await vi.advanceTimersByTimeAsync(3_000);
    latest().open();
    latest().fail();
    expect(backoff).toHaveBeenLastCalledWith(1);
    stream.stop();
  });

  it('stops without reconnecting', async () => {
    const { stream, issueTicket } = harness();
    stream.start();
    await vi.runOnlyPendingTimersAsync();
    latest().open();
    stream.stop();
    expect(latest().closed).toBe(true);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(issueTicket).toHaveBeenCalledTimes(1);
  });
});

describe('LiveUpdateStream without EventSource', () => {
  it('reports unavailable and never asks for a ticket', () => {
    const issueTicket = vi.fn(() => Promise.resolve('ticket'));
    const statuses: LiveUpdateStatus[] = [];
    const original = globalThis.EventSource;
    // @ts-expect-error -- simulating a browser without EventSource
    delete globalThis.EventSource;
    try {
      new LiveUpdateStream({
        streamUrl: '/s',
        issueTicket,
        onEvent: vi.fn(),
        onStatus: (status) => statuses.push(status),
      }).start();
    } finally {
      if (original) globalThis.EventSource = original;
    }
    expect(statuses).toEqual(['unavailable']);
    expect(issueTicket).not.toHaveBeenCalled();
  });
});
