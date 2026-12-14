import type {
  ClientRole,
  DraftAnalysisReport,
  DraftRoomState,
  Side,
} from './types';

export interface RoomJoinedPayload {
  room: DraftRoomState;
  analysis: DraftAnalysisReport;
  role: ClientRole;
  spectatorCount: number;
}

export interface RoomStatePayload {
  room: DraftRoomState;
  analysis: DraftAnalysisReport;
  spectatorCount: number;
}

export interface RoomHoverPayload {
  heroId: string | null;
  side: Side;
}

export interface RoomErrorPayload {
  message: string;
  code?: string;
}

export interface ClientToServerEvents {
  'room:join': (payload: { code: string; token?: string }) => void;
  'room:ready': (payload: { code: string; side?: Side }) => void;
  'room:hover': (payload: { code: string; heroId: string | null }) => void;
  'room:lock': (payload: { code: string; heroId: string }) => void;
  'room:rematch': (payload: { code: string }) => void;
}

export interface ServerToClientEvents {
  'room:joined': (payload: RoomJoinedPayload) => void;
  'room:state': (payload: RoomStatePayload) => void;
  'room:hover': (payload: RoomHoverPayload) => void;
  'room:error': (payload: RoomErrorPayload) => void;
}
