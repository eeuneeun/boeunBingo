"use client";

import { useState } from "react";
import { request } from "@/lib/socket";
import { GameMode, useGame } from "@/store/gameStore";

const MODES: { value: GameMode; label: string; desc: string }[] = [
  { value: "numbers", label: "숫자 빙고", desc: "1~25 숫자" },
  { value: "champions", label: "챔피언 빙고", desc: "롤 챔피언 25명" },
];

export default function Lobby() {
  const [code, setCode] = useState("");
  const [mode, setMode] = useState<GameMode>("numbers");

  const error = useGame((s) => s.error);
  const setError = useGame((s) => s.setError);

  const run = async (event: string, payload?: object) => {
    setError(null);
    const res = await request(event, payload);
    if (!res.ok) setError(res.error ?? "요청에 실패했습니다.");
  };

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

        <button
          type="button"
          className="btn-primary w-full"
          onClick={() => run("room:create", { mode })}
        >
          방 만들기
        </button>

        <div className="flex items-center gap-3 text-[13px] text-muted">
          <span className="h-px flex-1 bg-line" />
          또는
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
    </div>
  );
}
