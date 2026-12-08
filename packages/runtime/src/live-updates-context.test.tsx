import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  LIVE_FALLBACK_POLL_INTERVAL_MS,
  LiveUpdatesProvider,
  useLivePollingInterval,
  useLiveUpdates,
} from './live-updates-context';
import type { LiveUpdateEvent } from './live-update-stream';

class FakeEventSource {
  static latest: FakeEventSource | null = null;
  onopen: ((event: Event) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  private readonly listeners = new Map<string, (event: MessageEvent<string>) => void>();
  constructor(readonly url: string) {
    FakeEventSource.latest = this;
  }
  addEventListener(type: string, listener: (event: MessageEvent<string>) => void) {
    this.listeners.set(type, listener);
  }
  close() {}
  emit(type: string, data: unknown) {
    this.listeners.get(type)?.(new MessageEvent(type, { data: JSON.stringify(data) }));
  }
}

const createEventSource = (url: string) => new FakeEventSource(url);

function Probe({ onEvent }: { onEvent: (event: LiveUpdateEvent) => void }) {
  const interval = useLivePollingInterval(10_000);
  useLiveUpdates(onEvent);
  return <output data-testid="interval">{interval}</output>;
}

afterEach(() => {
  cleanup();
  FakeEventSource.latest = null;
});

const flush = () => act(async () => {});

describe('LiveUpdatesProvider', () => {
  it('polls at the read’s own cadence until the stream is healthy, then at the fallback', async () => {
    const onEvent = vi.fn();
    const view = render(
      <LiveUpdatesProvider
        apiBaseUrl="https://runtime.example/"
        issueTicket={() => Promise.resolve('t')}
        createEventSource={createEventSource}
      >
        <Probe onEvent={onEvent} />
      </LiveUpdatesProvider>,
    );
    expect(view.getByTestId('interval').textContent).toBe('10000');
    await flush();
    expect(FakeEventSource.latest?.url).toBe(
      'https://runtime.example/api/v1/live-updates/stream?ticket=t',
    );
    act(() => FakeEventSource.latest!.onopen?.(new Event('open')));
    expect(view.getByTestId('interval').textContent).toBe(String(LIVE_FALLBACK_POLL_INTERVAL_MS));
    act(() => FakeEventSource.latest!.onerror?.(new Event('error')));
    expect(view.getByTestId('interval').textContent).toBe('10000');
  });

  it('delivers stream events to subscribers', async () => {
    const onEvent = vi.fn();
    render(
      <LiveUpdatesProvider
        apiBaseUrl=""
        issueTicket={() => Promise.resolve('t')}
        createEventSource={createEventSource}
      >
        <Probe onEvent={onEvent} />
      </LiveUpdatesProvider>,
    );
    await flush();
    act(() => FakeEventSource.latest!.onopen?.(new Event('open')));
    act(() => FakeEventSource.latest!.emit('notifications.changed', {}));
    act(() => FakeEventSource.latest!.emit('queue.changed', { sellingLocationId: 'loc-1' }));
    expect(onEvent.mock.calls.map(([event]) => event)).toEqual([
      { type: 'notifications.changed' },
      { type: 'queue.changed', sellingLocationId: 'loc-1' },
    ]);
  });

  it('without a provider, reads keep their own polling cadence', () => {
    const view = render(<Probe onEvent={vi.fn()} />);
    expect(view.getByTestId('interval').textContent).toBe('10000');
  });
});
