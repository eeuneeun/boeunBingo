"use client";

import { useMemo } from "react";
import CreateRoomForm from "./CreateRoomForm";
import RoomCard from "./RoomCard";
import type { RoomSummary } from "@/lib/story-game";

interface Props {
  connected: boolean;
  nickname: string;
  rooms: RoomSummary[];
  loading: boolean;
  joiningRoomId: string | null;
  error: string;
  onNicknameChange: (v: string) => void;
  onRefresh: () => void;
  onJoin: (roomId: string) => void;
}

export default function Lobby({
  connected,
  nickname,
  rooms,
  loading,
  joiningRoomId,
  error,
  onNicknameChange,
  onRefresh,
  onJoin,
}: Props) {
  // 들어갈 수 있는 방을 위로, 그 안에서는 사람이 많은 방부터
  const sorted = useMemo(
    () =>
      [...rooms].sort((a, b) => {
        const aOpen = a.status === "WAITING" && a.playerCount < a.maxPlayers;
        const bOpen = b.status === "WAITING" && b.playerCount < b.maxPlayers;
        if (aOpen !== bOpen) return aOpen ? -1 : 1;
        return b.playerCount - a.playerCount;
      }),
    [rooms],
  );

  return (
    <div className="mx-auto max-w-lg space-y-6 px-4 py-12">
      <div className="space-y-2">
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-medium ${
            connected ? "text-teal-700" : "text-slate-400"
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              connected ? "bg-teal-500" : "animate-pulse bg-slate-300"
            }`}
          />
          {connected ? "서버에 연결됨" : "서버에 연결하는 중…"}
        </span>
        <h1 className="text-2xl font-bold leading-snug tracking-tight">
          단어 이어달리기 결말 게임
        </h1>
        <p className="text-sm text-slate-500">
          단어 카드로 문장을 이어 쓰고, 나만의 비밀 결말에 먼저 도착하세요.
        </p>
      </div>

      <label className="block space-y-1">
        <span className="text-xs font-semibold text-slate-600">내 닉네임</span>
        <input
          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          placeholder="게임에서 쓸 이름"
          value={nickname}
          maxLength={12}
          onChange={(e) => onNicknameChange(e.target.value)}
        />
      </label>

      {error && (
        <p role="alert" className="text-sm text-rose-600">
          {error}
        </p>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-600">
            방 목록 {sorted.length > 0 && `(${sorted.length})`}
          </h2>
          <button
            type="button"
            onClick={onRefresh}
            disabled={!connected || loading}
            className="rounded-lg px-2.5 py-1 text-xs font-medium text-slate-500 transition hover:bg-white disabled:opacity-50"
          >
            {loading ? "불러오는 중…" : "새로고침"}
          </button>
        </div>

        {sorted.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-400">
            {loading
              ? "방을 찾는 중이에요…"
              : "열려 있는 방이 없어요. 아래에서 새 방을 만들어보세요."}
          </div>
        ) : (
          <ul className="space-y-2.5">
            {sorted.map((room) => (
              <RoomCard
                key={room.roomId}
                room={room}
                joining={joiningRoomId === room.roomId}
                onJoin={onJoin}
              />
            ))}
          </ul>
        )}

        <CreateRoomForm
          disabled={!connected || joiningRoomId !== null}
          onCreate={onJoin}
        />
      </section>
    </div>
  );
}
