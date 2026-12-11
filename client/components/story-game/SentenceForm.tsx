"use client";

import { useState } from "react";

interface Props {
  isMyTurn: boolean;
  isWaiting: boolean;
  selectedWord: string;
  currentTurnName?: string;
  /** 성공하면 true를 돌려주면 입력창이 비워짐 */
  onSubmit: (sentence: string, claimEnding: boolean) => Promise<boolean>;
}

export default function SentenceForm({
  isMyTurn,
  isWaiting,
  selectedWord,
  currentTurnName,
  onSubmit,
}: Props) {
  const [sentence, setSentence] = useState("");
  const [claimEnding, setClaimEnding] = useState(false);
  const [sending, setSending] = useState(false);

  const canSubmit = isMyTurn && !!sentence.trim() && !!selectedWord && !sending;

  const submit = async () => {
    if (!canSubmit) return;
    setSending(true);
    const ok = await onSubmit(sentence.trim(), claimEnding);
    setSending(false);
    if (ok) {
      setSentence("");
      setClaimEnding(false);
    }
  };

  const placeholder = isWaiting
    ? "게임이 시작되면 여기에 문장을 쓸 수 있어요."
    : isMyTurn
      ? `"${selectedWord}" 단어를 넣어 다음 문장을 이어주세요.`
      : `${currentTurnName ?? "다른 플레이어"}님이 문장을 쓰는 중이에요…`;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className={`space-y-3 rounded-3xl p-4 transition ${
        isMyTurn
          ? "bg-white shadow-[0_8px_30px_-12px_rgba(79,70,229,0.45)] ring-2 ring-indigo-500"
          : "bg-white/60 ring-1 ring-slate-200"
      }`}
    >
      <textarea
        rows={3}
        disabled={!isMyTurn}
        value={sentence}
        onChange={(e) => setSentence(e.target.value)}
        onKeyDown={(e) => {
          // Enter = 제출, Shift+Enter = 줄바꿈 (한글 조합 중에는 무시)
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            submit();
          }
        }}
        placeholder={placeholder}
        className="w-full resize-none rounded-2xl bg-slate-50 p-3.5 text-[15px] leading-7 outline-none transition placeholder:text-slate-400 focus:bg-white focus:ring-4 focus:ring-indigo-100 disabled:bg-transparent"
        style={{ fontFamily: "var(--font-story), 'Noto Serif KR', serif" }}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label
          className={`flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition ${
            claimEnding
              ? "bg-[#2A1B4A] text-violet-50"
              : "bg-violet-50 text-violet-800 hover:bg-violet-100"
          } ${!isMyTurn ? "pointer-events-none opacity-50" : ""}`}
        >
          <input
            type="checkbox"
            className="accent-violet-500"
            checked={claimEnding}
            disabled={!isMyTurn}
            onChange={(e) => setClaimEnding(e.target.checked)}
          />
          이 문장으로 비밀 결말 달성!
        </label>

        <button
          type="submit"
          disabled={!canSubmit}
          className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-200 disabled:bg-slate-200 disabled:text-slate-400"
        >
          {sending ? "보내는 중…" : "문장 제출"}
        </button>
      </div>
    </form>
  );
}
