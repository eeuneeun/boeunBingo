"use client";

import { useState } from "react";
import { request } from "@/lib/socket";
import { GameMode, useGame } from "@/store/gameStore";

const MODES: { value: GameMode; title: string; desc: string }[] = [
  { value: "numbers", title: "숫자 모드", desc: "1~35 중 25개를 골라 배치" },
  {
    value: "champions",
    title: "챔피언 모드",
    desc: "롤 챔피언 35명 중 25명을 골라 배치",
  },
];

export default function Lobby() {
  const [mode, setMode] = useState<GameMode>("numbers");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const error = useGame((s) => s.error);
  const setError = useGame((s) => s.setError);

  const run = async (event: string, payload?: object) => {
    setError(null);
    setBusy(true);
    const res = await request(event, payload);
    setBusy(false);
    if (!res.ok) setError(res.error ?? "요청에 실패했습니다.");
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-2">
        {MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            onClick={() => setMode(m.value)}
            className={`rounded-lg border p-3 text-left ${
              mode === m.value
                ? "border-blue-600 bg-blue-50 ring-2 ring-blue-500"
                : "border-gray-300 hover:bg-gray-50"
            }`}
          >
            <p className="font-medium">{m.title}</p>
            <p className="mt-1 text-xs text-gray-500">{m.desc}</p>
          </button>
        ))}
      </div>

      <button
        disabled={busy}
        className="w-full rounded-lg bg-blue-600 p-3 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        onClick={() => run("room:create", { mode })}
      >
        {mode === "numbers"
          ? "숫자 모드로 방 만들기"
          : "챔피언 모드로 방 만들기"}
      </button>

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
          onChange={(e) => setCode(e.target.value)}
        />
        <button
          disabled={busy}
          className="rounded-lg bg-gray-900 px-5 font-medium text-white hover:bg-black disabled:opacity-50"
          onClick={() => run("room:join", { roomId: code })}
        >
          입장
        </button>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
