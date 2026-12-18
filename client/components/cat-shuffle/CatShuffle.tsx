"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type RoundPhase = "title" | "peek" | "shuffling" | "guess" | "reveal" | "over";

type SwapTrail = {
  id: number;
  fromSlot: number;
  toSlot: number;
  direction: 1 | -1;
};

const STORAGE_KEY = "cat_shuffle_best";
const SWAP_PAIRS: [number, number][] = [
  [0, 1],
  [1, 2],
  [0, 2],
];

function slotCenterX(slotIndex: number): number {
  return 17 + slotIndex * 33;
}

export default function CatShuffle() {
  const [phase, setPhase] = useState<RoundPhase>("title");
  // slots[visualSlot] = cupId (0, 1, 2)
  const [slots, setSlots] = useState<number[]>([0, 1, 2]);
  const [prizeCupId, setPrizeCupId] = useState<number>(1);
  const [boneCupId, setBoneCupId] = useState<number | null>(null);
  const [pickedCupId, setPickedCupId] = useState<number | null>(null);
  const [swappingIds, setSwappingIds] = useState<[number, number] | null>(null);
  const [swapTrail, setSwapTrail] = useState<SwapTrail | null>(null);

  const [round, setRound] = useState(1);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [hp, setHp] = useState(3);
  const [statusText, setStatusText] = useState("황금 츄르 위치를 기억하세요!");
  const [soundOn, setSoundOn] = useState(true);

  const soundOnRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const timersRef = useRef<number[]>([]);
  const trailSeqRef = useRef(1);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) setBest(Number(saved) || 0);
    return () => clearTimers();
  }, [clearTimers]);

  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  const playTone = useCallback(
    (
      freq: number,
      duration = 0.08,
      type: OscillatorType = "triangle",
      gainPeak = 0.13,
    ) => {
      if (!soundOnRef.current || typeof window === "undefined") return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
        const ctx = audioCtxRef.current;
        if (ctx.state === "suspended") void ctx.resume();

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(gainPeak, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(
          0.001,
          ctx.currentTime + duration,
        );

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + duration);
      } catch {
        // 무시
      }
    },
    [],
  );

  const saveBest = useCallback((val: number) => {
    setBest((prev) => {
      const next = Math.max(prev, val);
      localStorage.setItem(STORAGE_KEY, String(next));
      return next;
    });
  }, []);

  const runRound = useCallback(
    (targetRound: number) => {
      clearTimers();
      const prize = Math.floor(Math.random() * 3);
      const hasBone = targetRound >= 2;
      let bone: number | null = null;
      if (hasBone) {
        const candidates = [0, 1, 2].filter((id) => id !== prize);
        bone = candidates[Math.floor(Math.random() * candidates.length)];
      }

      let currentSlots = [0, 1, 2];

      setRound(targetRound);
      setPrizeCupId(prize);
      setBoneCupId(bone);
      setPickedCupId(null);
      setSwappingIds(null);
      setSwapTrail(null);
      setSlots(currentSlots);
      setPhase("peek");
      setStatusText(
        hasBone
          ? `ROUND ${targetRound} · 🥇 츄르와 🦴 뼈 위치를 기억하세요!`
          : `ROUND ${targetRound} · 🥇 황금 츄르를 확인하세요!`,
      );
      playTone(587.33, 0.09, "triangle", 0.12);

      const swapCount = Math.min(12, 4 + targetRound);
      const stepMs = Math.max(185, 410 - targetRound * 26);

      const tStart = window.setTimeout(() => {
        setPhase("shuffling");
        setStatusText("셔플 중! 🦴 뼈 컵을 피해서 추적하세요...");

        for (let i = 0; i < swapCount; i++) {
          const tSwap = window.setTimeout(() => {
            const [a, b] =
              SWAP_PAIRS[Math.floor(Math.random() * SWAP_PAIRS.length)];
            const cupA = currentSlots[a];
            const cupB = currentSlots[b];
            currentSlots = [...currentSlots];
            currentSlots[a] = cupB;
            currentSlots[b] = cupA;

            const trailId = trailSeqRef.current++;
            const direction: 1 | -1 = i % 2 === 0 ? 1 : -1;

            setSlots(currentSlots);
            setSwappingIds([cupA, cupB]);
            setSwapTrail({ id: trailId, fromSlot: a, toSlot: b, direction });
            playTone(340 + (i % 3) * 65, 0.055, "sine", 0.09);

            const tClear = window.setTimeout(
              () => {
                setSwappingIds(null);
                setSwapTrail((cur) => (cur?.id === trailId ? null : cur));
              },
              Math.max(110, stepMs - 55),
            );
            timersRef.current.push(tClear);
          }, i * stepMs);
          timersRef.current.push(tSwap);
        }

        const tGuess = window.setTimeout(
          () => {
            setSwappingIds(null);
            setSwapTrail(null);
            setPhase("guess");
            setStatusText("🥇 황금 츄르가 숨겨진 컵을 탭하세요!");
            playTone(784, 0.08, "triangle", 0.12);
          },
          swapCount * stepMs + 140,
        );
        timersRef.current.push(tGuess);
      }, 1150);

      timersRef.current.push(tStart);
    },
    [clearTimers, playTone],
  );

  const startGame = useCallback(() => {
    setScore(0);
    setCombo(0);
    setHp(3);
    runRound(1);
  }, [runRound]);

  const handlePickCup = useCallback(
    (cupId: number) => {
      if (phase !== "guess") return;
      clearTimers();
      setSwapTrail(null);
      setPickedCupId(cupId);
      setPhase("reveal");

      if (cupId === prizeCupId) {
        const nextCombo = combo + 1;
        const gained = 100 * round + (nextCombo - 1) * 40;
        const nextScore = score + gained;
        setCombo(nextCombo);
        setScore(nextScore);
        setStatusText(`정답! +${gained}점`);
        [659.25, 880, 1046.5].forEach((f, idx) => {
          const t = window.setTimeout(
            () => playTone(f, 0.11, "triangle", 0.15),
            idx * 65,
          );
          timersRef.current.push(t);
        });

        const tNext = window.setTimeout(() => {
          runRound(round + 1);
        }, 1050);
        timersRef.current.push(tNext);
      } else {
        const hitBone = boneCupId !== null && cupId === boneCupId;
        const penalty = hitBone ? 60 * round : 0;
        const nextScore = Math.max(0, score - penalty);
        const nextHp = Math.max(0, hp - 1);

        setCombo(0);
        setScore(nextScore);
        setHp(nextHp);
        setStatusText(
          hitBone
            ? `생선 뼈 함정! -${penalty}점 & 체력 -1`
            : "헛탕! 다른 컵에 있었어요.",
        );

        playTone(hitBone ? 140 : 190, hitBone ? 0.28 : 0.22, "sawtooth", 0.13);

        if (nextHp <= 0) {
          saveBest(nextScore);
          const tOver = window.setTimeout(() => {
            setPhase("over");
          }, 950);
          timersRef.current.push(tOver);
        } else {
          const tNext = window.setTimeout(() => {
            runRound(round);
          }, 1200);
          timersRef.current.push(tNext);
        }
      }
    },
    [
      phase,
      clearTimers,
      prizeCupId,
      boneCupId,
      combo,
      round,
      score,
      hp,
      playTone,
      runRound,
      saveBest,
    ],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (phase === "guess") {
        if (e.key === "1") handlePickCup(0);
        else if (e.key === "2") handlePickCup(1);
        else if (e.key === "3") handlePickCup(2);
      } else if (
        (phase === "title" || phase === "over") &&
        (e.key === " " || e.key === "Enter")
      ) {
        e.preventDefault();
        startGame();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, handlePickCup, startGame]);

  const cupColors = [
    "bg-amber-300 border-amber-700",
    "bg-indigo-300 border-indigo-700",
    "bg-pink-300 border-pink-700",
  ];

  const trailFromX = swapTrail ? slotCenterX(swapTrail.fromSlot) : 0;
  const trailToX = swapTrail ? slotCenterX(swapTrail.toSlot) : 0;
  const trailMidX = (trailFromX + trailToX) / 2;
  const trailCurveY = swapTrail?.direction === 1 ? 12 : 88;

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-2.5 px-3 py-2 sm:gap-3 sm:p-4 select-none">
      {/* 셔플 궤적 반짝임 애니메이션 */}
      <style>{`
        @keyframes shuffleTrailSpark {
          0% {
            transform: translate(-50%, -50%) scale(0.5) rotate(0deg);
            opacity: 0.2;
          }
          50% {
            transform: translate(-50%, -50%) scale(1.25) rotate(120deg);
            opacity: 1;
          }
          100% {
            transform: translate(-50%, -50%) scale(0.7) rotate(220deg);
            opacity: 0;
          }
        }
      `}</style>

      {/* 상단 HUD */}
      <div className="flex items-center justify-between rounded-2xl bg-amber-50 px-3.5 py-2.5 text-sm font-bold text-slate-800 shadow-xs">
        <span>{"❤️".repeat(hp) || "💔"}</span>
        <span className="text-base text-indigo-600">🥇 {score}점</span>
        <span>👑 {best}점</span>
        <button
          type="button"
          onClick={() => setSoundOn((prev) => !prev)}
          className="rounded-lg bg-white px-2 py-1 text-xs font-extrabold text-slate-700 shadow-2xs touch-manipulation"
        >
          {soundOn ? "🔊 ON" : "🔇 OFF"}
        </button>
      </div>

      {/* 라운드 & 콤보 */}
      <div className="flex min-h-6 items-center justify-between px-1 text-xs font-extrabold">
        <span className="text-slate-600">
          ROUND {round} · {statusText}
        </span>
        {combo >= 2 && (
          <span className="rounded-full bg-amber-200 px-2.5 py-0.5 text-amber-950">
            🔥 {combo}x
          </span>
        )}
      </div>

      {/* 셔플 스테이지 */}
      <div className="relative flex h-[58svh] min-h-[380px] max-h-[560px] w-full flex-col items-center justify-center rounded-3xl border-2 border-slate-900/15 bg-gradient-to-b from-amber-100 via-indigo-50 to-pink-100 p-4 shadow-md sm:h-96 touch-manipulation">
        <div className="relative h-48 w-full">
          {/* 맞바뀌는 두 컵의 이동 경로 아크 + 반짝임 스파크 */}
          {phase === "shuffling" && swapTrail && (
            <div
              key={swapTrail.id}
              className="pointer-events-none absolute inset-0 z-10"
            >
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="h-full w-full overflow-visible"
              >
                <defs>
                  <linearGradient
                    id="shuffleArcGrad"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="0%"
                  >
                    <stop offset="0%" stopColor="#F472B6" stopOpacity="0.9" />
                    <stop offset="50%" stopColor="#FACC15" stopOpacity="1" />
                    <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.9" />
                  </linearGradient>
                </defs>
                <path
                  d={`M ${trailFromX} 50 Q ${trailMidX} ${trailCurveY} ${trailToX} 50`}
                  fill="none"
                  stroke="url(#shuffleArcGrad)"
                  strokeWidth="2.6"
                  strokeDasharray="5 4"
                  strokeLinecap="round"
                />
              </svg>

              {[
                { x: trailFromX, y: 50, glyph: "✨", delay: "0ms" },
                { x: trailMidX, y: trailCurveY, glyph: "⭐", delay: "40ms" },
                { x: trailToX, y: 50, glyph: "✨", delay: "80ms" },
              ].map((pt, idx) => (
                <span
                  key={idx}
                  style={{
                    position: "absolute",
                    left: `${pt.x}%`,
                    top: `${pt.y}%`,
                    fontSize: "1.15rem",
                    textShadow: "0 0 8px rgba(255,255,255,0.95)",
                    animation: `shuffleTrailSpark 320ms ease-out ${pt.delay} forwards`,
                  }}
                >
                  {pt.glyph}
                </span>
              ))}
            </div>
          )}

          {slots.map((cupId, slotIndex) => {
            const leftPercent = slotCenterX(slotIndex);
            const isPrize = cupId === prizeCupId;
            const isBone = boneCupId !== null && cupId === boneCupId;
            const isPicked = cupId === pickedCupId;
            const isSwapping = swappingIds?.includes(cupId) ?? false;
            const liftCup =
              phase === "peek"
                ? isPrize || isBone
                : phase === "reveal"
                  ? isPrize || isBone || isPicked
                  : false;

            const revealEmoji = isPrize
              ? "🥇"
              : isBone
                ? "🦴"
                : isPicked
                  ? "💨"
                  : "";

            return (
              <button
                key={cupId}
                type="button"
                disabled={phase !== "guess"}
                onPointerDown={(e) => {
                  e.preventDefault();
                  handlePickCup(cupId);
                }}
                style={{ left: `${leftPercent}%` }}
                className={`absolute top-1/2 z-20 flex w-24 -translate-x-1/2 -translate-y-1/2 flex-col items-center transition-all duration-200 ${
                  isSwapping
                    ? "-translate-y-[66%] scale-105 ring-2 ring-amber-300/90 rounded-2xl"
                    : ""
                } ${phase === "guess" ? "cursor-pointer hover:-translate-y-[56%]" : "cursor-default"}`}
              >
                <div
                  className={`flex h-24 w-20 flex-col items-center justify-end rounded-t-2xl rounded-b-lg border-2 pb-2 shadow-sm transition-transform duration-200 ${
                    cupColors[cupId]
                  } ${liftCup ? "-translate-y-9" : "translate-y-0"} ${
                    phase === "reveal" && isPicked && isBone
                      ? "ring-4 ring-rose-500"
                      : ""
                  }`}
                >
                  <span className="rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-black text-slate-800">
                    {cupId + 1}
                  </span>
                </div>

                {/* 컵 아래 아이템 */}
                <div className="-mt-5 flex h-9 items-center justify-center text-2xl">
                  {liftCup ? revealEmoji : ""}
                </div>
              </button>
            );
          })}
        </div>

        {phase === "title" && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 rounded-3xl bg-slate-900/65 p-4 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-extrabold">냥 컵 셔플!</div>
            <p className="text-xs text-slate-200">
              🥇 황금 츄르를 찾고, 2라운드부터 섞이는 🦴 생선 뼈 함정을
              피하세요!
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-pink-500 px-6 py-3 text-sm font-extrabold text-white shadow-md hover:bg-pink-600 touch-manipulation"
            >
              ▶ 게임 시작
            </button>
          </div>
        )}

        {phase === "over" && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 rounded-3xl bg-slate-900/70 p-4 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-extrabold">셔플 종료!</div>
            <p className="text-xs text-slate-200">
              최종 점수: {score}점 · 도달 라운드: ROUND {round} (최고: {best}점)
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-pink-500 px-6 py-3 text-sm font-extrabold text-white shadow-md hover:bg-pink-600 touch-manipulation"
            >
              ↻ 다시 도전
            </button>
          </div>
        )}
      </div>

      {/* 하단 컵 선택 버튼 */}
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2].map((cupId) => (
          <button
            key={cupId}
            type="button"
            disabled={phase !== "guess"}
            onPointerDown={(e) => {
              e.preventDefault();
              handlePickCup(cupId);
            }}
            className={`rounded-2xl py-3.5 text-sm font-extrabold text-white shadow-xs transition touch-manipulation ${
              phase === "guess"
                ? "bg-indigo-600 active:scale-95"
                : "bg-slate-400 cursor-not-allowed"
            }`}
          >
            컵 {cupId + 1}
          </button>
        ))}
      </div>
    </div>
  );
}
