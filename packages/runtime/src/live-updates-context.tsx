import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import {
  LiveUpdateStream,
  type LiveUpdateEvent,
  type LiveUpdateStatus,
  type LiveUpdateStreamOptions,
} from './live-update-stream';

/** Polling cadence for live reads while the stream is healthy: a safety net only. */
export const LIVE_FALLBACK_POLL_INTERVAL_MS = 5 * 60_000;

type Listener = (event: LiveUpdateEvent) => void;

interface LiveUpdatesContextValue {
  status: LiveUpdateStatus;
  subscribe: (listener: Listener) => () => void;
}

const LiveUpdatesContext = createContext<LiveUpdatesContextValue | null>(null);

interface LiveUpdatesProviderProps {
  /** Runtime API origin, as `apiBaseUrl` elsewhere (paths add `/api/v1`). */
  apiBaseUrl: string;
  /** Issues a stream ticket through the authenticated API. */
  issueTicket: () => Promise<string>;
  children: ReactNode;
  /** Test seam. */
  createEventSource?: LiveUpdateStreamOptions['createEventSource'];
}

/** One stream per signed-in application session; mount it inside the authenticated shell. */
export function LiveUpdatesProvider({
  apiBaseUrl,
  issueTicket,
  children,
  createEventSource,
}: LiveUpdatesProviderProps) {
  const [status, setStatus] = useState<LiveUpdateStatus>('connecting');
  const listeners = useRef(new Set<Listener>());
  const ticketIssuer = useRef(issueTicket);
  useEffect(() => {
    ticketIssuer.current = issueTicket;
  }, [issueTicket]);

  useEffect(() => {
    const stream = new LiveUpdateStream({
      streamUrl: `${apiBaseUrl.replace(/\/$/, '')}/api/v1/live-updates/stream`,
      issueTicket: () => ticketIssuer.current(),
      onEvent: (event) => listeners.current.forEach((listener) => listener(event)),
      onStatus: setStatus,
      ...(createEventSource ? { createEventSource } : {}),
    });
    stream.start();
    return () => stream.stop();
  }, [apiBaseUrl, createEventSource]);

  const value = useMemo<LiveUpdatesContextValue>(
    () => ({
      status,
      subscribe: (listener) => {
        listeners.current.add(listener);
        return () => listeners.current.delete(listener);
      },
    }),
    [status],
  );

  return <LiveUpdatesContext.Provider value={value}>{children}</LiveUpdatesContext.Provider>;
}

/** Calls `listener` for every live event (including `resync` after a reconnect). */
export function useLiveUpdates(listener: Listener): void {
  const context = useContext(LiveUpdatesContext);
  const current = useRef(listener);
  useEffect(() => {
    current.current = listener;
  }, [listener]);
  useEffect(() => context?.subscribe((event) => current.current(event)), [context]);
}

/**
 * The polling interval for a live read: the fallback cadence while the stream is healthy, the
 * read's own cadence when there is no stream or it is unavailable.
 */
export function useLivePollingInterval(intervalMs: number): number {
  const context = useContext(LiveUpdatesContext);
  return context?.status === 'healthy' ? LIVE_FALLBACK_POLL_INTERVAL_MS : intervalMs;
}
