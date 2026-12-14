'use client';

import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '@draft-arena/shared';
import { io, type Socket } from 'socket.io-client';
import { API_URL } from './api';

export type TypedDraftSocket = Socket<
  ServerToClientEvents,
  ClientToServerEvents
>;

export function createDraftSocket(): TypedDraftSocket {
  return io(API_URL, {
    transports: ['websocket', 'polling'],
    autoConnect: true,
  });
}
