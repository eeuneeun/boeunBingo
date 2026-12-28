"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

type Phase = "title" | "play" | "over";
type LineColor = "amber" | "emerald" | "sky";

interface Train {
  id: number;
  color: LineColor;
  emoji: string;
  progress: number; // 0(출발) -> 100(승강장 도착)
  speed: number;
  switchLocked: boolean;
  routedColor: LineColor;
}

const LINES: {
  id: LineColor;
  label: string;
  keyHint: string;
  badge: string;
}[] = [
  { id: "amber", label: "치즈선", keyHint: "1", badge: "🧀" },
  { id: "emerald", label: "삼색선", keyHint: "2", badge: "🌿" },
  { id: "sky", label: "새벽선", keyHint: "3", badge: "🌙" },
];

const ROUND_SEC = 55;
const BEST_KEY = "cat_rail_switch_best_v1";
const GUIDE_HIDE_KEY = "cat_rail_switch_hide_guide_v1";

function createInitialTrains(): Train[] {
  return [
    {
      id: 1,
      color: "amber",
      emoji: "🐱",
      progress: 16,
      speed: 22,
      switchLocked: false,
      routedColor: "amber",
    },
    {
      id: 2,
      color: "sky",
      emoji: "🐈‍⬛",
      progress: -18,
      speed: 24,
      switchLocked: false,
      routedColor: "amber",
    },
  ];
}

export default function CatRailSwitch() {
  const [phase, setPhase] = useState<Phase>("title");
  const [showGuideModal, setShowGuideModal] = useState(true);
  const [dontShowGuide, setDontShowGuide] = useState(false);

  const [switchColor, setSwitchColor] = useState<LineColor>("amber");
  const [trains, setTrains] = useState<Train[]>(() => createInitialTrains());
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [lives, setLives] = useState(3);
  const [timeLeft, setTimeLeft] = useState(ROUND_SEC);
  const [toast, setToast] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState(true);

  const phaseRef = useRef<Phase>("title");
  const switchRef = useRef<LineColor>("amber");
  const trainsRef = useRef<Train[]>(createInitialTrains());
  const spawnAccRef = useRef(0.7);
  const nextIdRef = useRef(10);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const livesRef = useRef(3);
  const soundOnRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    switchRef.current = switchColor;
  }, [switchColor]);
  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    let active = true;
    try {
      const saved = window.localStorage.getItem(BEST_KEY);
      if (active && saved) setBest(Number(saved) || 0);
      const hidden = window.localStorage.getItem(GUIDE_HIDE_KEY) === "1";
      if (active && hidden) {
        setDontShowGuide(true);
        setShowGuideModal(true);
      }
    } catch {
      // ignore storage errors
    }
    return () => {
      active = false;
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, []);

  const playTone = useCallback(
    (
      freq: number,
      duration = 0.08,
      type: OscillatorType = "triangle",
      peak = 0.09,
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
        gain.gain.setValueAtTime(peak, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(
          0.001,
          ctx.currentTime + duration,
        );
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + duration);
      } catch {
        // ignore audio errors
      }
    },
    [],
  );

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current !== null)
      window.clearTimeout(toastTimerRef.current);
    setToast(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 1050);
  }, []);

  const finishGame = useCallback(() => {
    phaseRef.current = "over";
    setPhase("over");
    setBest((prev) => {
      const next = Math.max(prev, scoreRef.current);
      try {
        window.localStorage.setItem(BEST_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
    playTone(175, 0.22, "sawtooth", 0.1);
  }, [playTone]);

  const setSwitch = useCallback(
    (next: LineColor) => {
      if (phaseRef.current !== "play") return;
      switchRef.current = next;
      setSwitchColor(next);
      playTone(
        next === "amber" ? 520 : next === "emerald" ? 640 : 760,
        0.05,
        "sine",
        0.07,
      );
    },
    [playTone],
  );

  const startGame = useCallback(() => {
    try {
      if (dontShowGuide) window.localStorage.setItem(GUIDE_HIDE_KEY, "1");
      else window.localStorage.removeItem(GUIDE_HIDE_KEY);
    } catch {
      // ignore storage errors
    }

    const init = createInitialTrains();
    trainsRef.current = init;
    spawnAccRef.current = 0.7;
    scoreRef.current = 0;
    comboRef.current = 0;
    livesRef.current = 3;
    switchRef.current = "amber";

    setTrains(init);
    setSwitchColor("amber");
    setScore(0);
    setCombo(0);
    setLives(3);
    setTimeLeft(ROUND_SEC);
    setToast("분기점을 지나기 전에 색깔 선로를 맞추세요!");
    setShowGuideModal(false);
    phaseRef.current = "play";
    setPhase("play");
    playTone(660, 0.08, "triangle", 0.1);
  }, [dontShowGuide, playTone]);

  useEffect(() => {
    const isTyping = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target.isContentEditable
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || isTyping(e.target)) return;

      if (showGuideModal) {
        if (e.key === "Enter" || e.code === "Space" || e.key === "Escape") {
          e.preventDefault();
          startGame();
        }
        return;
      }

      if ((e.key === "r" || e.key === "R") && phaseRef.current === "over") {
        e.preventDefault();
        startGame();
        return;
      }
      if (e.key === "m" || e.key === "M") {
        e.preventDefault();
        setSoundOn((p) => !p);
        return;
      }
      if (e.key === "h" || e.key === "H" || e.key === "?") {
        e.preventDefault();
        setShowGuideModal(true);
        return;
      }
      if (phaseRef.current !== "play") return;

      if (e.key === "1") {
        e.preventDefault();
        setSwitch("amber");
      } else if (e.key === "2") {
        e.preventDefault();
        setSwitch("emerald");
      } else if (e.key === "3") {
        e.preventDefault();
        setSwitch("sky");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setSwitch, showGuideModal, startGame]);

  useEffect(() => {
    if (phase !== "play") return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          finishGame();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, finishGame]);

  useEffect(() => {
    if (phase !== "play") return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      spawnAccRef.current += dt;
      if (spawnAccRef.current >= 1.55 && trainsRef.current.length < 5) {
        spawnAccRef.current = 0;
        const spec = LINES[Math.floor(Math.random() * LINES.length)];
        const emoji =
          spec.id === "amber" ? "🐱" : spec.id === "emerald" ? "😸" : "🐈‍⬛";
        trainsRef.current = [
          ...trainsRef.current,
          {
            id: nextIdRef.current++,
            color: spec.id,
            emoji,
            progress: -14,
            speed: 22 + Math.min(14, scoreRef.current / 350),
            switchLocked: false,
            routedColor: switchRef.current,
          },
        ];
      }

      const active: Train[] = [];
      let lost = 0;

      for (const t of trainsRef.current) {
        const nextProgress = t.progress + t.speed * dt;
        let switchLocked = t.switchLocked;
        let routedColor = t.routedColor;

        if (!switchLocked && nextProgress >= 56) {
          switchLocked = true;
          routedColor = switchRef.current;
        }

        if (nextProgress >= 100) {
          if (routedColor === t.color) {
            comboRef.current += 1;
            const gained = 100 + Math.min(120, (comboRef.current - 1) * 20);
            scoreRef.current += gained;
            setCombo(comboRef.current);
            setScore(scoreRef.current);
            showToast(`안전 도착! +${gained}점`);
            playTone(840, 0.08, "triangle", 0.09);
          } else {
            comboRef.current = 0;
            setCombo(0);
            lost += 1;
            playTone(190, 0.14, "sawtooth", 0.1);
          }
        } else {
          active.push({
            ...t,
            progress: nextProgress,
            switchLocked,
            routedColor,
          });
        }
      }

      trainsRef.current = active;
      setTrains(active);

      if (lost > 0) {
        const nextLives = Math.max(0, livesRef.current - lost);
        livesRef.current = nextLives;
        setLives(nextLives);
        showToast("잘못된 승강장 도착!");
        if (nextLives <= 0) {
          finishGame();
          return;
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [finishGame, phase, playTone, showToast]);

  return (
    <div className="safari-scroll-guard flex min-h-[calc(100dvh-100px)] w-full flex-col items-center gap-2.5 overflow-y-auto bg-slate-950 px-3 py-3 text-slate-100 select-none">
      {/* HUD */}
      <div className="flex w-full max-w-[440px] items-center justify-between rounded-2xl border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs font-bold">
        <span>⏱ {timeLeft}s</span>
        <span className="text-sm font-black text-amber-300">{score}점</span>
        <span>{"❤️".repeat(Math.max(0, lives)) || "💔"}</span>
        <span>
          {combo >= 2 ? `🔥${combo}` : `최고 ${Math.max(best, score)}`}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowGuideModal(true)}
            className="cursor-pointer rounded-lg bg-slate-800 px-2 py-1 text-[11px] text-slate-200"
          >
            규칙 (H)
          </button>
          <button
            type="button"
            onClick={() => setSoundOn((p) => !p)}
            className="cursor-pointer rounded-lg bg-indigo-500/25 px-2 py-1 text-[11px] text-indigo-200"
          >
            {soundOn ? "ON" : "OFF"}
          </button>
        </div>
      </div>

      {/* 선로 스테이지 */}
      <div className="relative w-full max-w-[440px] overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/80 p-4 shadow-xl">
        <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-300">
          <span>
            🚉 분기 스위치: {LINES.find((l) => l.id === switchColor)?.label}
          </span>
          <span className="text-amber-200">
            {toast ?? "56% 지점 전에 전환"}
          </span>
        </div>

        <div className="relative space-y-3 py-2">
          {LINES.map((line) => {
            const isCurrentSwitch = switchColor === line.id;
            const trackTone =
              line.id === "amber"
                ? "border-amber-400/50 bg-amber-950/35"
                : line.id === "emerald"
                  ? "border-emerald-400/50 bg-emerald-950/35"
                  : "border-sky-400/50 bg-sky-950/35";

            const laneTrains = trains.filter((t) =>
              t.switchLocked
                ? t.routedColor === line.id
                : t.progress < 56 && line.id === "amber",
            );

            return (
              <div
                key={line.id}
                className={`relative flex h-14 items-center justify-between rounded-2xl border px-3 ${trackTone}`}
              >
                <span className="text-xs font-black text-slate-200">
                  {line.badge} {line.label}
                </span>

                {/* 분기 마커 */}
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-black ${
                    isCurrentSwitch
                      ? "bg-white text-slate-950"
                      : "bg-slate-800 text-slate-400"
                  }`}
                >
                  분기
                </span>

                <span className="text-xs font-black text-slate-200">
                  승강장
                </span>

                {laneTrains.map((t) => (
                  <div
                    key={t.id}
                    style={{
                      left: `${Math.max(8, Math.min(84, t.progress * 0.82))}%`,
                    }}
                    className="pointer-events-none absolute top-1/2 -translate-y-1/2 rounded-xl border border-white/40 bg-slate-950/90 px-2 py-1 text-sm shadow"
                  >
                    {t.emoji}
                    <span className="ml-1 text-[10px] font-bold">
                      {t.color === "amber"
                        ? "🧀"
                        : t.color === "emerald"
                          ? "🌿"
                          : "🌙"}
                    </span>
                  </div>
                ))}
              </div>
            );
          })}
        </div>

        {phase === "title" && !showGuideModal && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-3xl bg-slate-950/82 p-5 text-center">
            <div className="text-lg font-black">관악 냥이 전철 스위치</div>
            <button
              type="button"
              onClick={startGame}
              className="cursor-pointer rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ▶ 관제 시작
            </button>
          </div>
        )}

        {phase === "over" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-3xl bg-slate-950/90 p-5 text-center">
            <div className="text-xl font-black">관제 종료!</div>
            <p className="text-xs text-slate-300">
              최종 {score}점 · 최고 {Math.max(best, score)}점
            </p>
            <button
              type="button"
              onClick={startGame}
              className="cursor-pointer rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ↻ 다시 관제 (R)
            </button>
          </div>
        )}
      </div>

      {/* 스위치 버튼 */}
      <div className="grid w-full max-w-[440px] grid-cols-3 gap-2">
        {LINES.map((line) => {
          const active = switchColor === line.id;
          return (
            <button
              key={line.id}
              type="button"
              disabled={phase !== "play"}
              onClick={() => setSwitch(line.id)}
              className={`cursor-pointer rounded-2xl border py-3 text-xs font-black transition ${
                active
                  ? "border-amber-300 bg-amber-300 text-slate-950"
                  : "border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500"
              }`}
            >
              {line.badge} {line.label} ({line.keyHint})
            </button>
          );
        })}
      </div>

      <div className="w-full max-w-[440px] text-center text-[11px] text-slate-400">
        PC 키보드: <strong>1·2·3</strong> 선로 전환 · <strong>M</strong> 소리 ·{" "}
        <strong>H</strong> 규칙 · <strong>R</strong> 재시작
      </div>

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-3xl border border-slate-700 bg-slate-950 p-5 text-white shadow-2xl">
            <span className="inline-block rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
              신작 관제 퍼즐
            </span>
            <h2 className="mt-2 text-xl font-black">관악 냥이 전철 스위치</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              열차 배지의 색깔(🧀·🌿·🌙)에 맞춰 분기 스위치를 전환해 같은 색
              승강장으로 보내세요.
            </p>
            <ul className="mt-3 space-y-2 rounded-2xl border border-slate-800 bg-slate-900/80 p-3 text-xs text-slate-200">
              <li>
                • <strong>스위치 전환 (1·2·3 / 버튼):</strong> 열차가 분기를
                지나기 전에 선로를 맞춥니다.
              </li>
              <li>
                • <strong>연속 콤보:</strong> 오착 없이 이어 보내면 보너스
                점수가 누적됩니다.
              </li>
            </ul>
            <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={dontShowGuide}
                onChange={(e) => setDontShowGuide(e.target.checked)}
                className="h-4 w-4 accent-amber-400"
              />
              <span>다음부터 시작 시 자동으로 닫기</span>
            </label>
            <button
              type="button"
              onClick={startGame}
              className="mt-4 w-full cursor-pointer rounded-2xl bg-amber-400 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ▶ 관제 시작 (Enter)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
