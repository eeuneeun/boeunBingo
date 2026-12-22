"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Phase = "title" | "play" | "round_end" | "match_end";
type AiStyle = "rush" | "comeback" | "steady";

const ROUND_TIME = 22;
const WIN_THRESHOLD = 100; // -100 (내 승리) ~ +100 (AI 승리)
const STORAGE_KEY = "cat_tug_wins";

const AI_ROSTER: { name: string; style: AiStyle; basePull: number }[] = [
  { name: "치즈냥", style: "rush", basePull: 24 },
  { name: "깜냥이", style: "steady", basePull: 27 },
  { name: "삼색이", style: "comeback", basePull: 30 },
];

export default function CatTug() {
  const [phase, setPhase] = useState<Phase>("title");
  const [round, setRound] = useState(1);
  const [playerWins, setPlayerWins] = useState(0);
  const [aiWins, setAiWins] = useState(0);
  const [totalWins, setTotalWins] = useState(0);

  const [ropePos, setRopePos] = useState(0); // 음수 = 내 쪽, 양수 = AI 쪽
  const [timeLeft, setTimeLeft] = useState(ROUND_TIME);
  const [goldenWindow, setGoldenWindow] = useState(false);
  const [roundBanner, setRoundBanner] = useState("");
  const [shake, setShake] = useState(false);
  const [soundOn, setSoundOn] = useState(true);

  const ropeRef = useRef(0);
  const goldenRef = useRef(false);
  const goldenTimerRef = useRef<number | null>(null);
  const playerWinsRef = useRef(0);
  const aiWinsRef = useRef(0);
  const roundRef = useRef(1);
  const soundOnRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const aiProfile = AI_ROSTER[(round - 1) % AI_ROSTER.length];

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) setTotalWins(Number(saved) || 0);
  }, []);

  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  const playTone = useCallback(
    (
      freq: number,
      duration = 0.07,
      type: OscillatorType = "triangle",
      gainPeak = 0.11,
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

  const clearGoldenTimer = useCallback(() => {
    if (goldenTimerRef.current !== null) {
      window.clearTimeout(goldenTimerRef.current);
      goldenTimerRef.current = null;
    }
    goldenRef.current = false;
    setGoldenWindow(false);
  }, []);

  const finishRound = useCallback(
    (playerWon: boolean, reason: string) => {
      clearGoldenTimer();
      const nextP = playerWon
        ? playerWinsRef.current + 1
        : playerWinsRef.current;
      const nextA = playerWon ? aiWinsRef.current : aiWinsRef.current + 1;
      playerWinsRef.current = nextP;
      aiWinsRef.current = nextA;
      setPlayerWins(nextP);
      setAiWins(nextA);

      setShake(true);
      window.setTimeout(() => setShake(false), 300);

      if (playerWon) {
        [587.33, 783.99, 1046.5].forEach((f, idx) => {
          window.setTimeout(() => playTone(f, 0.1, "triangle", 0.13), idx * 60);
        });
      } else {
        [329.63, 246.94, 196].forEach((f, idx) => {
          window.setTimeout(() => playTone(f, 0.12, "sawtooth", 0.1), idx * 75);
        });
      }

      if (nextP >= 2 || nextA >= 2) {
        if (nextP >= 2) {
          setTotalWins((prev) => {
            const updated = prev + 1;
            localStorage.setItem(STORAGE_KEY, String(updated));
            return updated;
          });
        }
        setRoundBanner(
          nextP >= 2 ? "토너먼트 우승! 츄르 독점!" : "아쉽지만 패배!",
        );
        setPhase("match_end");
      } else {
        setRoundBanner(reason);
        setPhase("round_end");
      }
    },
    [clearGoldenTimer, playTone],
  );

  const startRound = useCallback(
    (targetRound: number, resetMatch: boolean) => {
      clearGoldenTimer();
      if (resetMatch) {
        playerWinsRef.current = 0;
        aiWinsRef.current = 0;
        setPlayerWins(0);
        setAiWins(0);
      }
      roundRef.current = targetRound;
      setRound(targetRound);
      ropeRef.current = 0;
      setRopePos(0);
      setTimeLeft(ROUND_TIME);
      setRoundBanner("");
      setPhase("play");
      playTone(523.25, 0.08, "triangle", 0.12);
    },
    [clearGoldenTimer, playTone],
  );

  const pullRope = useCallback(() => {
    if (phase !== "play") return;

    if (goldenRef.current) {
      clearGoldenTimer();
      ropeRef.current = Math.max(-WIN_THRESHOLD, ropeRef.current - 28);
      setRopePos(ropeRef.current);
      playTone(1174.66, 0.12, "sine", 0.14);
      if (ropeRef.current <= -WIN_THRESHOLD) {
        finishRound(true, `${roundRef.current}라운드 골든 역전승!`);
      }
      return;
    }

    ropeRef.current = Math.max(-WIN_THRESHOLD, ropeRef.current - 7.5);
    setRopePos(ropeRef.current);
    playTone(620, 0.045, "triangle", 0.08);

    if (ropeRef.current <= -WIN_THRESHOLD) {
      finishRound(true, `${roundRef.current}라운드 승리!`);
    }
  }, [phase, clearGoldenTimer, playTone, finishRound]);

  // 스페이스바 / Enter 당기기
  useEffect(() => {
    if (phase !== "play") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === "Space" || e.key === "ArrowLeft") {
        e.preventDefault();
        pullRope();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, pullRope]);

  // 라운드 타이머
  useEffect(() => {
    if (phase !== "play") return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          const won = ropeRef.current <= 0;
          finishRound(
            won,
            won
              ? `${roundRef.current}라운드 판정승!`
              : `${roundRef.current}라운드 시간초과 패배`,
          );
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, finishRound]);

  // 골든 타임 랜덤 출현
  useEffect(() => {
    if (phase !== "play") return;
    const schedule = () => {
      const delay = 2600 + Math.floor(Math.random() * 2400);
      goldenTimerRef.current = window.setTimeout(() => {
        if (phase !== "play") return;
        goldenRef.current = true;
        setGoldenWindow(true);
        playTone(987.77, 0.09, "sine", 0.12);

        goldenTimerRef.current = window.setTimeout(() => {
          goldenRef.current = false;
          setGoldenWindow(false);
          schedule();
        }, 1250);
      }, delay);
    };
    schedule();
    return clearGoldenTimer;
  }, [phase, clearGoldenTimer, playTone]);

  // AI 당기기 루프
  useEffect(() => {
    if (phase !== "play") return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const profile = AI_ROSTER[(roundRef.current - 1) % AI_ROSTER.length];
      let mult = 1;
      if (profile.style === "rush" && ropeRef.current < 20) mult = 1.25;
      if (profile.style === "comeback" && ropeRef.current < -15) mult = 1.32;

      const jitter = 0.75 + Math.random() * 0.5;
      ropeRef.current = Math.min(
        WIN_THRESHOLD,
        ropeRef.current + profile.basePull * mult * jitter * dt,
      );
      setRopePos(ropeRef.current);

      if (ropeRef.current >= WIN_THRESHOLD) {
        finishRound(false, `${profile.name}에게 츄르를 빼앗겼어요!`);
        return;
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, finishRound]);

  // ropePos(-100 ~ +100) -> 10% ~ 90%
  const markerPercent = 50 + (ropePos / WIN_THRESHOLD) * 40;

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-2.5 px-3 py-2 sm:gap-3 sm:p-4 select-none">
      {/* HUD */}
      <div className="flex items-center justify-between rounded-2xl bg-amber-50 px-3.5 py-2.5 text-sm font-bold text-slate-800 shadow-xs">
        <span>{round}R (3판2선)</span>
        <span className="text-indigo-600">
          나 {playerWins} : {aiWins} {aiProfile.name}
        </span>
        <span>우승 {totalWins}</span>
        <button
          type="button"
          onClick={() => setSoundOn((prev) => !prev)}
          className="rounded-lg bg-white px-2 py-1 text-xs font-extrabold text-slate-700 shadow-2xs touch-manipulation"
        >
          {soundOn ? "소리 ON" : "소리 OFF"}
        </button>
      </div>

      {/* 줄다리기 스테이지 */}
      <div
        className={`relative flex h-60 flex-col justify-between overflow-hidden rounded-3xl border-2 border-slate-900/15 bg-gradient-to-b from-sky-100 via-amber-50 to-emerald-100 p-4 shadow-md transition-transform ${
          shake ? "translate-x-1 -rotate-[0.6deg]" : ""
        }`}
      >
        <div className="flex items-center justify-between text-xs font-black text-slate-700">
          <span>⏱ {timeLeft}s</span>
          {goldenWindow ? (
            <span className="animate-bounce rounded-full bg-amber-400 px-3 py-1 text-slate-950 shadow-sm">
              골든 타이밍! 지금 당기기!
            </span>
          ) : (
            <span className="text-slate-500">상대: {aiProfile.name}</span>
          )}
        </div>

        {/* 밧줄 & 마커 */}
        <div className="relative my-auto flex h-24 items-center">
          <div className="h-3 w-full rounded-full bg-amber-700/80 shadow-inner" />
          <div className="absolute left-1/2 top-2 bottom-2 w-0.5 -translate-x-1/2 bg-rose-400/70" />

          <div
            style={{ left: `${markerPercent}%` }}
            className="absolute -translate-x-1/2 flex flex-col items-center transition-[left] duration-75"
          >
            <span className="rounded-full border-2 border-slate-900 bg-white px-2.5 py-1 text-xs font-black text-slate-900 shadow-md">
              츄르
            </span>
            <span className="mt-1 text-[10px] font-extrabold text-slate-600">
              {ropePos <= 0
                ? `내 유리 ${Math.abs(Math.round(ropePos))}`
                : `상대 유리 ${Math.round(ropePos)}`}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs font-black text-slate-800">
          <span>나 (왼쪽)</span>
          <span>{aiProfile.name} (오른쪽)</span>
        </div>

        {phase !== "play" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-slate-950/78 p-5 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-black">
              {phase === "title" ? "냥 줄다리기" : roundBanner}
            </div>
            <p className="max-w-xs text-xs leading-relaxed text-slate-200">
              {phase === "title"
                ? "버튼이나 스페이스바로 밧줄을 당기세요! 골든 타이밍에 당기면 대역전!"
                : `현재 전적 ${playerWins} : ${aiWins}`}
            </p>
            {phase === "round_end" ? (
              <button
                type="button"
                onClick={() => startRound(round + 1, false)}
                className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 shadow-md hover:bg-amber-300 touch-manipulation"
              >
                ▶ {round + 1}라운드 시작
              </button>
            ) : (
              <button
                type="button"
                onClick={() => startRound(1, true)}
                className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 shadow-md hover:bg-amber-300 touch-manipulation"
              >
                {phase === "title" ? "▶ 힘겨루기 시작" : "↻ 다시 도전"}
              </button>
            )}
          </div>
        )}
      </div>

      {/* 당기기 버튼 */}
      <button
        type="button"
        disabled={phase !== "play"}
        onClick={pullRope}
        className={`w-full rounded-2xl border-2 py-4 text-base font-black shadow-sm transition active:scale-95 disabled:opacity-50 touch-manipulation ${
          goldenWindow
            ? "border-amber-600 bg-amber-400 text-slate-950 ring-4 ring-amber-200"
            : "border-indigo-700 bg-indigo-600 text-white hover:bg-indigo-500"
        }`}
      >
        {goldenWindow ? "골든 당기기! (대역전)" : "← 밧줄 당기기 (Space)"}
      </button>
    </div>
  );
}
