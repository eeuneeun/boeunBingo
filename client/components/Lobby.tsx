"use client";

import { useState } from "react";
import { request } from "@/lib/socket";
import { GameType, useGame } from "@/store/gameStore";

const GAME_TYPES: { value: GameType; label: string; desc: string }[] = [
  { value: "number", label: "숫자 빙고", desc: "1~25 숫자" },
  { value: "champion", label: "챔피언 빙고", desc: "롤 챔피언 25명" },
];

export default function Lobby() {
  const [code, setCode] = useState("");
  const [gameType, setGameType] = useState<GameType>("number");

  const error = useGame((s) => s.error);
  const setError = useGame((s) => s.setError);

  const run = async (event: string, payload?: object) => {
    setError(null);
    const res = await request(event, payload);
    if (!res.ok) setError(res.error ?? "요청에 실패했습니다.");
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="text-sm font-medium text-gray-700">게임 종류</p>
        <div className="grid grid-cols-2 gap-2">
          {GAME_TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              aria-pressed={gameType === t.value}
              onClick={() => setGameType(t.value)}
              className={`rounded-lg border p-3 text-left transition-colors ${
                gameType === t.value
                  ? "border-blue-600 bg-blue-50 text-blue-900"
                  : "border-gray-300 text-gray-700 hover:border-gray-400"
              }`}
            >
              <span className="block text-sm font-medium">{t.label}</span>
              <span className="block text-xs opacity-70">{t.desc}</span>
            </button>
          ))}
        </div>
      </div>

      <button
        className="w-full rounded-lg bg-blue-600 p-3 font-medium text-white hover:bg-blue-700"
        onClick={() => run("room:create", { gameType })}
      >
        방 만들기
      </button>
      <p className="-mt-3 text-center text-xs text-gray-400">
        최대 5명까지 함께할 수 있어요
      </p>

      <div className="flex items-center gap-3 text-sm text-gray-400">
        <span className="h-px flex-1 bg-gray-200" />
        또는
        <span className="h-px flex-1 bg-gray-200" />
      </div>

      <div className="flex gap-2">
        <input
          className="min-w-0 flex-1 rounded-lg border border-gray-300 p-3 uppercase tracking-widest outline-none focus:border-blue-500"
          placeholder="방 코드"
          maxLength={4}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
        />
        <button
          className="rounded-lg bg-gray-900 px-5 font-medium text-white hover:bg-black"
          onClick={() => run("room:join", { roomId: code })}
        >
          입장
        </button>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
