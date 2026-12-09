"use client";

import { useCallback, useEffect, useState } from "react";
import { request, socket } from "@/lib/socket"; // 프로젝트의 socket 인스턴스 경로에 맞게 조정
import { GameMode, useGame } from "@/store/gameStore";
import SizePicker, { MAX_SIZE } from "@/components/SizePicker";

type RoomVisibility = "private" | "public";

interface PublicRoomItem {
  roomId: string;
  hostNickname: string;
  mode: GameMode;
  playerCount: number;
  maxPlayers: number;
  inProgress?: boolean;
}

interface RoomsListResponse {
  ok: boolean;
  error?: string;
  rooms?: PublicRoomItem[];
}

const MODES: { value: GameMode; label: string; desc: string }[] = [
  { value: "numbers", label: "숫자 빙고", desc: "1~25 숫자" },
  { value: "champions", label: "챔피언 빙고", desc: "롤 챔피언 25명" },
];

const VISIBILITIES: { value: RoomVisibility; label: string; desc: string }[] = [
  { value: "private", label: "친구와 함께", desc: "초대 코드로 입장" },
  { value: "public", label: "누구나 함께", desc: "방 목록에 공개" },
];

export default function Lobby() {
  const [code, setCode] = useState("");
  const [mode, setMode] = useState<GameMode>("numbers");
  const [visibility, setVisibility] = useState<RoomVisibility>("private");
  const [publicRooms, setPublicRooms] = useState<PublicRoomItem[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [size, setSize] = useState(5);
  // 모드를 바꿨을 때 상한을 넘지 않게

  const error = useGame((s) => s.error);
  const setError = useGame((s) => s.setError);

  const run = async (event: string, payload?: object) => {
    setError(null);
    const res = await request(event, payload);
    if (!res.ok) setError(res.error ?? "요청에 실패했습니다.");
  };

  const fetchPublicRooms = useCallback(async () => {
    setLoadingRooms(true);
    try {
      const res = (await request("rooms:list")) as RoomsListResponse;
      if (res.ok && Array.isArray(res.rooms)) {
        setPublicRooms(res.rooms);
      }
    } finally {
      setLoadingRooms(false);
    }
  }, []);

  useEffect(() => setSize((s) => Math.min(s, MAX_SIZE[mode])), [mode]);

  useEffect(() => {
    fetchPublicRooms();

    const handleRoomsList = (list: PublicRoomItem[]) => {
      if (Array.isArray(list)) setPublicRooms(list);
    };

    socket.on("rooms:list", handleRoomsList);
    socket.on("connect", fetchPublicRooms);

    return () => {
      socket.off("rooms:list", handleRoomsList);
      socket.off("connect", fetchPublicRooms);
    };
  }, [fetchPublicRooms]);

  return (
    <div className="space-y-6 pt-6">
      <div>
        <h1 className="text-brand-gradient text-4xl font-bold leading-tight tracking-tight">
          보은 빙고
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          친구들과 최대 5명까지, 가볍고 산뜻하게 즐기는 빙고
        </p>
      </div>

      <div className="card-brand space-y-4 p-5">
        <div className="space-y-1.5">
          <span className="block text-xs text-muted">게임 모드</span>
          <div className="grid grid-cols-2 gap-2">
            {MODES.map((m) => (
              <button
                key={m.value}
                type="button"
                aria-pressed={mode === m.value}
                onClick={() => setMode(m.value)}
                className={`min-h-14 rounded-xl p-3 text-left transition-colors ${
                  mode === m.value
                    ? "border-2 border-brand-purple bg-tint"
                    : "border border-[#d9d2f5] bg-white hover:border-brand-purple/50"
                }`}
              >
                <span className="block text-sm font-medium">{m.label}</span>
                <span className="block text-xs text-muted">{m.desc}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs text-muted">대전 방식</span>
          <div className="grid grid-cols-2 gap-2">
            {VISIBILITIES.map((v) => (
              <button
                key={v.value}
                type="button"
                aria-pressed={visibility === v.value}
                onClick={() => setVisibility(v.value)}
                className={`min-h-14 rounded-xl p-3 text-left transition-colors ${
                  visibility === v.value
                    ? "border-2 border-brand-purple bg-tint"
                    : "border border-[#d9d2f5] bg-white hover:border-brand-purple/50"
                }`}
              >
                <span className="block text-sm font-medium">{v.label}</span>
                <span className="block text-xs text-muted">{v.desc}</span>
              </button>
            ))}
          </div>
        </div>

        <SizePicker mode={mode} value={size} onChange={setSize} />

        <button
          type="button"
          className="btn-primary w-full"
          onClick={() => run("room:create", { mode, visibility, size })}
        >
          {visibility === "public" ? "무작위 대전 방 만들기" : "방 만들기"}
        </button>

        <div className="flex items-center gap-3 text-[13px] text-muted">
          <span className="h-px flex-1 bg-line" />
          또는 코드로 입장
          <span className="h-px flex-1 bg-line" />
        </div>

        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <label
              htmlFor="room-code"
              className="mb-1.5 block text-xs text-muted"
            >
              방 코드
            </label>
            <input
              id="room-code"
              className="h-12 w-full rounded-xl border border-[#d9d2f5] bg-white px-3.5 uppercase tracking-[0.3em] outline-none focus:border-brand-purple"
              placeholder="ABCD"
              maxLength={4}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
            />
          </div>
          <button
            type="button"
            className="h-12 rounded-xl bg-ink px-6 font-medium text-white hover:bg-ink/90"
            onClick={() => run("room:join", { roomId: code })}
          >
            입장
          </button>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>

      <div className="card-brand space-y-3 p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">무작위 대전 방 목록</h2>
            <p className="text-xs text-muted">
              공개로 열린 방을 선택해 바로 참전하세요
            </p>
          </div>
          <button
            type="button"
            onClick={fetchPublicRooms}
            disabled={loadingRooms}
            className="rounded-lg border border-[#d9d2f5] bg-white px-3 py-1.5 text-xs font-medium hover:border-brand-purple/50 disabled:opacity-50"
          >
            {loadingRooms ? "불러오는 중..." : "새로고침"}
          </button>
        </div>

        {publicRooms.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#d9d2f5] py-8 text-center text-xs text-muted">
            현재 입장 가능한 무작위 대전 방이 없습니다. 직접 방을 만들어 보세요!
          </p>
        ) : (
          <ul className="space-y-2">
            {publicRooms.map((room) => {
              const isFull = room.playerCount >= room.maxPlayers;
              const disabled = isFull || Boolean(room.inProgress);

              return (
                <li
                  key={room.roomId}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#d9d2f5] bg-white p-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-tint px-2 py-0.5 text-xs font-medium text-brand-purple">
                        {room.mode === "champions"
                          ? "챔피언 빙고"
                          : "숫자 빙고"}
                      </span>
                      <span className="truncate text-sm font-medium">
                        {room.hostNickname}님의 방
                      </span>
                      <span className="font-mono text-xs text-muted">
                        #{room.roomId}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      인원 {room.playerCount}/{room.maxPlayers}명
                      {room.inProgress ? " · 게임 진행 중" : " · 대기 중"}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => run("room:join", { roomId: room.roomId })}
                    className="shrink-0 rounded-xl bg-brand-purple px-4 py-2 text-xs font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {isFull ? "만원" : room.inProgress ? "진행 중" : "참전"}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
