"use client";

import { useState } from "react";

export default function SecretEndingCard({ ending }: { ending: string }) {
  const [revealed, setRevealed] = useState(false);

  return (
    <section className="flex flex-col justify-between gap-4 rounded-2xl bg-[#2A1B4A] p-5 text-violet-50">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-violet-200">
          🔒 나의 비밀 결말
        </p>
        <button
          type="button"
          onClick={() => setRevealed((v) => !v)}
          className="rounded-lg bg-white/10 px-2.5 py-1 text-xs font-medium text-violet-100 transition hover:bg-white/20"
        >
          {revealed ? "숨기기" : "확인하기"}
        </button>
      </div>

      <p
        className={`text-lg font-semibold leading-snug transition ${
          revealed ? "" : "select-none blur-md"
        }`}
        aria-hidden={!revealed}
      >
        {ending}
      </p>

      <p className="text-xs text-violet-300">
        {revealed
          ? "다른 사람에게 보이지 않게 주의하세요."
          : "다른 사람이 볼 수 있으니 필요할 때만 확인하세요."}
      </p>
    </section>
  );
}
