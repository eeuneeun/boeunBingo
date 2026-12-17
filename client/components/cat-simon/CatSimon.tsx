"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type PadId = 0 | 1 | 2 | 3;

const PADS: {
  id: PadId;
  emoji: string;
  label: string;
  idleClass: string;
  activeClass: string;
}[] = [
  {
    id: 0,
    emoji: "🐟",
    label: "1 (Q)",
    idleClass: "bg-pink-200/80 border-pink-400 text-pink-950",
    activeClass: "bg-pink-500 border-pink-900 text-white scale-95 shadow-lg",
  },
  {
    id: 1,
    emoji: "🧶",
    label: "2 (W)",
    idleClass: "bg-amber-200/80 border-amber-400 text-amber-950",
    activeClass:
      "bg-amber-400 border-amber-900 text-slate-950 scale-95 shadow-lg",
  },
  {
    id: 2,
    emoji: "🧀",
    label: "3 (A)",
    idleClass: "bg-sky-200/80 border-sky-400 text-sky-950",
    activeClass: "bg-sky-400 border-sky-900 text-slate-950 scale-95 shadow-lg",
  },
  {
    id: 3,
    emoji: "⭐",
    label: "4 (S)",
    idleClass: "bg-violet-200/80 border-violet-400 text-violet-950",
    activeClass:
      "bg-violet-500 border-violet-900 text-white scale-95 shadow-lg",
  },
];

export default function CatSimon() {
  const [phase, setPhase] = useState<"title" | "watch" | "input" | "over">(
    "title",
  );
  const [round, setRound] = useState(1);
  const [score, setScore] = useState(0);
  const [bestRound, setBestRound] = useState(0);
  const [activePad, setActivePad] = useState<PadId | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [message, setMessage] = useState("");

  const sequenceRef = useRef<PadId[]>([]);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const saved = localStorage.getItem("cat_simon_best_round");
    if (saved) setBestRound(Number(saved) || 0);
  }, []);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current = [];
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const playSequence = useCallback(
    (seq: PadId[]) => {
      clearTimers();
      setPhase("watch");
      setStepIndex(0);
      setMessage("고양이 순서를 잘 기억하세요!");

      seq.forEach((pad, idx) => {
        const showAt = 450 + idx * 620;
        const hideAt = showAt + 360;

        const t1 = setTimeout(() => {
          setActivePad(pad);
        }, showAt);

        const t2 = setTimeout(() => {
          setActivePad((cur) => (cur === pad ? null : cur));
        }, hideAt);

        timersRef.current.push(t1, t2);
      });

      const finishAt = 450 + seq.length * 620 + 120;
      const tDone = setTimeout(() => {
        setActivePad(null);
        setPhase("input");
        setMessage(`순서대로 눌러주세요! (0 / ${seq.length})`);
      }, finishAt);

      timersRef.current.push(tDone);
    },
    [clearTimers],
  );

  const startGame = useCallback(() => {
    clearTimers();
    const firstPad = Math.floor(Math.random() * 4) as PadId;
    const initialSeq: PadId[] = [firstPad];
    sequenceRef.current = initialSeq;
    setRound(1);
    setScore(0);
    setStepIndex(0);
    playSequence(initialSeq);
  }, [clearTimers, playSequence]);

  const handlePadPress = useCallback(
    (pad: PadId) => {
      if (phase !== "input") return;

      setActivePad(pad);
      setTimeout(() => {
        setActivePad((cur) => (cur === pad ? null : cur));
      }, 150);

      const expected = sequenceRef.current[stepIndex];
      if (pad !== expected) {
        clearTimers();
        setBestRound((prev) => {
          const nextBest = Math.max(prev, round);
          localStorage.setItem("cat_simon_best_round", String(nextBest));
          return nextBest;
        });
        setMessage("앗, 순서가 틀렸어요!");
        setPhase("over");
        return;
      }

      const nextStep = stepIndex + 1;
      if (nextStep < sequenceRef.current.length) {
        setStepIndex(nextStep);
        setMessage(`좋아요! (${nextStep} / ${sequenceRef.current.length})`);
      } else {
        // 라운드 완료
        const earned = round * 25;
        setScore((s) => s + earned);
        const completedRound = round;
        setBestRound((prev) => {
          const nextBest = Math.max(prev, completedRound);
          localStorage.setItem("cat_simon_best_round", String(nextBest));
          return nextBest;
        });

        const nextRound = completedRound + 1;
        setRound(nextRound);
        setStepIndex(0);
        const extraPad = Math.floor(Math.random() * 4) as PadId;
        const nextSeq = [...sequenceRef.current, extraPad];
        sequenceRef.current = nextSeq;
        setMessage(`🎉 ${completedRound}라운드 성공! +${earned}점`);

        const tNext = setTimeout(() => {
          playSequence(nextSeq);
        }, 700);
        timersRef.current.push(tNext);
      }
    },
    [phase, stepIndex, round, clearTimers, playSequence],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (phase === "title" || phase === "over") {
        if (k === "enter" || k === " ") {
          e.preventDefault();
          startGame();
        }
        return;
      }
      if (phase === "input") {
        if (k === "1" || k === "q") handlePadPress(0);
        else if (k === "2" || k === "w") handlePadPress(1);
        else if (k === "3" || k === "a") handlePadPress(2);
        else if (k === "4" || k === "s") handlePadPress(3);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, handlePadPress, startGame]);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-2.5 px-3 py-2 sm:gap-3 sm:p-4 select-none">
      {/* 상단 HUD */}
      <div className="flex items-center justify-between rounded-2xl bg-violet-50 px-4 py-2.5 text-sm font-bold text-slate-800 shadow-xs">
        <span className="text-base text-indigo-600">🧩 {round}라운드</span>
        <span>⭐ {score}점</span>
        <span>👑 최고 {bestRound}R</span>
      </div>

      {/* 안내 메시지 */}
      <div className="flex min-h-6 items-center justify-center text-xs font-extrabold text-indigo-700">
        {message || "순서를 기억해 따라 눌러보세요"}
      </div>

      {/* 세로로 넉넉한 2x2 패드 스테이지 */}
      <div className="relative grid h-[58svh] min-h-[380px] max-h-[560px] w-full grid-cols-2 grid-rows-2 gap-3 overflow-hidden rounded-3xl border-2 border-slate-900/10 bg-gradient-to-b from-violet-100 via-purple-50 to-amber-100 p-3 sm:h-96 shadow-md">
        {PADS.map((pad) => {
          const isLit = activePad === pad.id;
          return (
            <button
              key={pad.id}
              type="button"
              disabled={phase !== "input"}
              onPointerDown={(e) => {
                e.preventDefault();
                handlePadPress(pad.id);
              }}
              className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 font-extrabold transition duration-150 touch-manipulation ${
                isLit ? pad.activeClass : pad.idleClass
              } ${phase !== "input" ? "cursor-default" : "cursor-pointer"}`}
            >
              <span className="text-4xl sm:text-5xl">{pad.emoji}</span>
              <span className="text-xs opacity-80">{pad.label}</span>
            </button>
          );
        })}

        {/* 시작 / 종료 오버레이 */}
        {(phase === "title" || phase === "over") && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-900/60 p-4 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-extrabold">
              {phase === "title" ? "냥 춤 따라하기!" : "기억력 도전 종료!"}
            </div>
            <p className="text-xs text-slate-200">
              {phase === "title"
                ? "반짝이는 순서를 기억했다가 똑같이 눌러 다음 라운드로 올라가세요!"
                : `${round}라운드 도달 · 최종 점수 ${score}점 (최고 ${bestRound}라운드)`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-pink-500 px-6 py-3 text-sm font-extrabold text-white shadow-md hover:bg-pink-600 touch-manipulation"
            >
              {phase === "title" ? "▶ 게임 시작" : "↻ 다시 도전"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
