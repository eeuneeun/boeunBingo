import type { Room } from './game.types.js';

export type ChatMsg =
  | {
      id: string;
      seq: number;
      type: 'user';
      userId: string;
      nickname: string;
      message: string;
      at: number;
    }
  | { id: string; seq: number; type: 'system'; message: string; at: number };

export interface ChatState {
  seq: number; // 마지막 메시지 번호
  messages: ChatMsg[];
  reads: Record<string, number>; // 사용자 id -> 읽은 마지막 번호
}

export const newChat = (): ChatState => ({ seq: 0, messages: [], reads: {} });

const MAX_KEEP = 100;

type NewMsg =
  | { type: 'user'; userId: string; nickname: string; message: string }
  | { type: 'system'; message: string };

export function pushChat(room: Room, m: NewMsg): ChatMsg {
  if (!room.chat) room.chat = newChat(); // 방어
  const chat = room.chat;
  chat.seq += 1;
  const at = Date.now();
  const msg = { ...m, id: `${chat.seq}-${at}`, seq: chat.seq, at } as ChatMsg;
  chat.messages.push(msg);
  if (chat.messages.length > MAX_KEEP) chat.messages.shift();
  // 보낸 사람은 자기 메시지까지 읽은 것으로 본다
  if (m.type === 'user') chat.reads[m.userId] = chat.seq;
  return msg;
}

/** 읽은 위치가 앞으로 나아갔으면 true */
export function markRead(room: Room, userId: string, upTo: number): boolean {
  if (!room.chat) return false; // 방어
  const now = room.chat.reads[userId] ?? 0;
  const next = Math.min(Math.floor(upTo), room.chat.seq);
  if (!Number.isFinite(next) || next <= now) return false;
  room.chat.reads[userId] = next;
  return true;
}
