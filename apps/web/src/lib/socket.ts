'use client';

import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '@draft-arena/shared';
import { io } from 'socket.io-client';
import { API_URL } from './api';

type EventName = keyof ServerToClientEvents | 'connect';

type ListenerFor<K extends EventName> = K extends 'connect'
  ? () => void
  : K extends keyof ServerToClientEvents
    ? ServerToClientEvents[K]
    : never;

export interface TypedDraftSocket {
  on<K extends EventName>(event: K, listener: ListenerFor<K>): void;
  emit<K extends keyof ClientToServerEvents>(
    event: K,
    ...args: Parameters<ClientToServerEvents[K]>
  ): void;
  disconnect(): void;
}

function shouldUseNativeWebSocket(): boolean {
  if (process.env.NEXT_PUBLIC_REALTIME_TRANSPORT === 'ws') return true;
  if (process.env.NEXT_PUBLIC_REALTIME_TRANSPORT === 'socketio') return false;
  return /\.neon\.tech/i.test(API_URL);
}

function createNativeWebSocketAdapter(): TypedDraftSocket {
  const listeners = new Map<string, Set<(...args: unknown[]) => void>>();
  const pendingQueue: string[] = [];
  let ws: WebSocket | null = null;
  let closed = false;
  let retryAttempt = 0;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  const dispatch = (event: string, ...args: unknown[]) => {
    const handlers = listeners.get(event);
    if (!handlers) return;
    for (const fn of handlers) {
      fn(...args);
    }
  };

  const wsUrl =
    API_URL.replace(/\/+$/, '').replace(/^http/i, (m) =>
      m.toLowerCase() === 'https' ? 'wss' : 'ws',
    ) + '/ws';

  const connect = () => {
    if (closed || typeof window === 'undefined') return;
    const socket = new WebSocket(wsUrl);
    ws = socket;

    socket.onopen = () => {
      retryAttempt = 0;
      while (pendingQueue.length > 0 && socket.readyState === WebSocket.OPEN) {
        const frame = pendingQueue.shift();
        if (frame) socket.send(frame);
      }
      dispatch('connect');
    };

    socket.onmessage = (ev) => {
      if (typeof ev.data !== 'string') return;
      try {
        const parsed = JSON.parse(ev.data) as {
          event?: string;
          payload?: unknown;
        };
        if (!parsed.event || parsed.event === 'ping') return;
        dispatch(parsed.event, parsed.payload);
      } catch {
        // ignore malformed frames
      }
    };

    socket.onclose = () => {
      if (closed) return;
      const delay = Math.min(1000 * 2 ** retryAttempt, 10_000);
      retryAttempt += 1;
      reconnectTimer = setTimeout(connect, delay);
    };

    socket.onerror = () => {
      socket.close();
    };
  };

  connect();

  return {
    on(event, listener) {
      let set = listeners.get(event);
      if (!set) {
        set = new Set();
        listeners.set(event, set);
      }
      set.add(listener as (...args: unknown[]) => void);

      if (event === 'connect' && ws && ws.readyState === WebSocket.OPEN) {
        (listener as () => void)();
      }
    },
    emit(event, ...args) {
      const frame = JSON.stringify({ event, payload: args[0] });
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(frame);
      } else {
        pendingQueue.push(frame);
      }
    },
    disconnect() {
      closed = true;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      listeners.clear();
      pendingQueue.length = 0;
      ws?.close();
      ws = null;
    },
  };
}

export function createDraftSocket(): TypedDraftSocket {
  if (shouldUseNativeWebSocket()) {
    return createNativeWebSocketAdapter();
  }

  return io(API_URL, {
    transports: ['websocket', 'polling'],
    autoConnect: true,
  }) as unknown as TypedDraftSocket;
}
