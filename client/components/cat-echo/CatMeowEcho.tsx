"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

type Phase = "title" | "show" | "input" | "over";
type PadId = 0 | 1 | 2 | 3;

interface PadSpec {
  id: PadId;
  label: string;
  keyHint: string;
  emoji: string;
  freq: number;
  idleClass: string;
  activeClass: string;
}

const PADS: PadSpec[] = [
  {
    id: 0,
    label: "도 · 골골",
    keyHint: "1 / A",
    emoji: "😺",
    freq: 261.63, // C4
    idleClass: "border-rose-400/40 bg-rose-950/60 text-rose-100",
    activeClass:
      "border-rose-200 bg-rose-400 text-slate-950 scale-95 shadow-lg shadow-rose-500/40",
  },
  {
    id: 1,
    label: "미 · 야옹",
    keyHint: "2 / S",
    emoji: "😸",
    freq: 329.63, // E4
    idleClass: "border-amber-400/40 bg-amber-950/60 text-amber-100",
    activeClass:
      "border-amber-200 bg-amber-300 text-slate-950 scale-95 shadow-lg shadow-amber-400/40",
  },
  {
    id: 2,
    label: "솔 · 냥!",
    keyHint: "3 / D",
    emoji: "😻",
    freq: 392.0, // G4
    idleClass: "border-emerald-400/40 bg-emerald-950/60 text-emerald-100",
    activeClass:
      "border-emerald-200 bg-emerald-400 text-slate-950 scale-95 shadow-lg shadow-emerald-500/40",
  },
  {
    id: 3,
    label: "높은도 · 그릉",
    keyHint: "4 / F",
    emoji: "😽",
    freq: 523.25, // C5
    idleClass: "border-sky-400/40 bg-sky-950/60 text-sky-100",
    activeClass:
      "border-sky-200 bg-sky-300 text-slate-950 scale-95 shadow-lg shadow-sky-400/40",
  },
];

const STORAGE_KEY = "cat_meow_echo_best_v1";
const GUIDE_HIDE_KEY = "cat_meow_echo_hide_guide_v1";

export default function CatMeowEcho() {
  const [phase, setPhase] = useState<Phase>("title");
  const [showGuideModal, setShowGuideModal] = useState(true);
  const [dontShowGuide, setDontShowGuide] = useState(false);

  const [sequence, setSequence] = useState<PadId[]>([]);
  const [inputIndex, setInputIndex] = useState(0);
  const [activePad, setActivePad] = useState<PadId | null>(null);
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [lives, setLives] = useState(3);
  const [toast, setToast] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState(true);

  const phaseRef = useRef<Phase>("title");
  const seqRef = useRef<PadId[]>([]);
  const inputIdxRef = useRef(0);
  const roundRef = useRef(0);
  const scoreRef = useRef(0);
  const livesRef = useRef(3);
  const soundOnRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const timersRef = useRef<number[]>([]);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  const clearScheduled = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }, []);

  useEffect(() => {
    let active = true;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (active && saved) setBest(Number(saved) || 0);
      const hidden = window.localStorage.getItem(GUIDE_HIDE_KEY) === "1";
      if (active && hidden) {
        setDontShowGuide(true);
        setShowGuideModal(true);
      }
    } catch {
      // ignore
    }
    return () => {
      active = false;
      clearScheduled();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, [clearScheduled]);

  const playTone = useCallback(
    (
      freq: number,
      duration = 0.22,
      type: OscillatorType = "triangle",
      gainPeak = 0.14,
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
        // ignore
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

  const flashPad = useCallback(
    (padId: PadId, ms = 240) => {
      setActivePad(padId);
      playTone(PADS[padId].freq, ms / 1000, "triangle", 0.14);
      const t = window.setTimeout(() => {
        setActivePad((cur) => (cur === padId ? null : cur));
      }, ms);
      timersRef.current.push(t);
    },
    [playTone],
  );

  const playSequence = useCallback(
    (seq: PadId[]) => {
      clearScheduled();
      phaseRef.current = "show";
      setPhase("show");
      setInputIndex(0);
      inputIdxRef.current = 0;

      const stepGap = Math.max(360, 620 - seq.length * 22);
      seq.forEach((padId, i) => {
        const t = window.setTimeout(
          () => {
            flashPad(padId, Math.max(200, stepGap - 140));
          },
          380 + i * stepGap,
        );
        timersRef.current.push(t);
      });

      const done = window.setTimeout(
        () => {
          phaseRef.current = "input";
          setPhase("input");
          showToast("똑같이 연주하세요!");
        },
        420 + seq.length * stepGap,
      );
      timersRef.current.push(done);
    },
    [clearScheduled, flashPad, showToast],
  );

  const finishGame = useCallback(() => {
    clearScheduled();
    phaseRef.current = "over";
    setPhase("over");
    setActivePad(null);
    setBest((cur) => {
      const next = Math.max(cur, scoreRef.current);
      try {
        window.localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
    playTone(165, 0.28, "sawtooth", 0.11);
  }, [clearScheduled, playTone]);

  const startGame = useCallback(() => {
    try {
      if (dontShowGuide) window.localStorage.setItem(GUIDE_HIDE_KEY, "1");
      else window.localStorage.removeItem(GUIDE_HIDE_KEY);
    } catch {
      // ignore
    }

    clearScheduled();
    const first: PadId[] = [
      Math.floor(Math.random() * 4) as PadId,
      Math.floor(Math.random() * 4) as PadId,
    ];
    seqRef.current = first;
    roundRef.current = 1;
    scoreRef.current = 0;
    livesRef.current = 3;
    inputIdxRef.current = 0;

    setShowGuideModal(false);
    setSequence(first);
    setRound(1);
    setScore(0);
    setLives(3);
    setInputIndex(0);
    setToast("잘 듣고 기억하세요!");
    playSequence(first);
  }, [clearScheduled, dontShowGuide, playSequence]);

  const handlePadPress = useCallback(
    (padId: PadId) => {
      if (phaseRef.current !== "input") return;

      flashPad(padId, 180);
      const expected = seqRef.current[inputIdxRef.current];

      if (padId === expected) {
        const nextIdx = inputIdxRef.current + 1;
        inputIdxRef.current = nextIdx;
        setInputIndex(nextIdx);
        scoreRef.current += 30;
        setScore(scoreRef.current);

        if (nextIdx >= seqRef.current.length) {
          const bonus = 80 + roundRef.current * 25;
          scoreRef.current += bonus;
          setScore(scoreRef.current);
          const nextRound = roundRef.current + 1;
          roundRef.current = nextRound;
          setRound(nextRound);

          const nextSeq: PadId[] = [
            ...seqRef.current,
            Math.floor(Math.random() * 4) as PadId,
          ];
          seqRef.current = nextSeq;
          setSequence(nextSeq);
          phaseRef.current = "show";
          setPhase("show");
          showToast(`라운드 클리어! +${bonus}점`);

          const t = window.setTimeout(() => {
            playSequence(nextSeq);
          }, 820);
          timersRef.current.push(t);
        }
      } else {
        const nextLives = Math.max(0, livesRef.current - 1);
        livesRef.current = nextLives;
        setLives(nextLives);
        playTone(170, 0.22, "sawtooth", 0.12);

        if (nextLives <= 0) {
          finishGame();
        } else {
          showToast("앗, 음이 달랐어요! 다시 들려드릴게요");
          phaseRef.current = "show";
          setPhase("show");
          const t = window.setTimeout(() => {
            playSequence(seqRef.current);
          }, 880);
          timersRef.current.push(t);
        }
      }
    },
    [finishGame, flashPad, playSequence, playTone, showToast],
  );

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
        clearScheduled();
        setShowGuideModal(true);
        return;
      }
      if (phaseRef.current !== "input") return;

      if (
        e.key === "1" ||
        e.key === "a" ||
        e.key === "A" ||
        e.key === "ArrowLeft"
      ) {
        e.preventDefault();
        handlePadPress(0);
      } else if (
        e.key === "2" ||
        e.key === "s" ||
        e.key === "S" ||
        e.key === "ArrowDown"
      ) {
        e.preventDefault();
        handlePadPress(1);
      } else if (
        e.key === "3" ||
        e.key === "d" ||
        e.key === "D" ||
        e.key === "ArrowUp"
      ) {
        e.preventDefault();
        handlePadPress(2);
      } else if (
        e.key === "4" ||
        e.key === "f" ||
        e.key === "F" ||
        e.key === "ArrowRight"
      ) {
        e.preventDefault();
        handlePadPress(3);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [clearScheduled, handlePadPress, showGuideModal, startGame]);

  return (
    <div className="safari-scroll-guard flex min-h-[calc(100dvh-100px)] w-full flex-col items-center gap-3 overflow-y-auto bg-slate-950 px-3 py-3 text-white select-none">
      {/* HUD */}
      <div className="flex w-full max-w-[420px] items-center justify-between rounded-2xl border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs font-bold">
        <span>🎵 라운드 {round}</span>
        <span className="text-sm font-black text-amber-300">{score}점</span>
        <span>{"❤️".repeat(Math.max(0, lives)) || "💔"}</span>
        <span>최고 {Math.max(best, score)}</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              clearScheduled();
              setShowGuideModal(true);
            }}
            className="rounded-lg bg-slate-800 px-2 py-1 text-[11px] text-slate-200"
          >
            규칙 (H)
          </button>
          <button
            type="button"
            onClick={() => setSoundOn((p) => !p)}
            className="rounded-lg bg-indigo-500/25 px-2 py-1 text-[11px] text-indigo-200"
          >
            {soundOn ? "ON" : "OFF"}
          </button>
        </div>
      </div>

      {/* 진행 상태 */}
      <div className="flex w-full max-w-[420px] items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/80 px-4 py-2 text-xs font-bold text-slate-300">
        <span>
          {phase === "show"
            ? "👂 시범 연주 중..."
            : phase === "input"
              ? `🎹 입력 ${inputIndex} / ${sequence.length}`
              : phase === "over"
                ? "연주 종료"
                : "준비 완료"}
        </span>
        <span className="text-amber-200">{toast ?? " "}</span>
      </div>

      {/* 2x2 고양이 오케스트라 패드 */}
      <div className="relative grid w-full max-w-[420px] grid-cols-2 gap-3 rounded-3xl border border-slate-800 bg-slate-900/60 p-4 shadow-xl">
        {PADS.map((pad) => {
          const isOn = activePad === pad.id;
          return (
            <button
              key={pad.id}
              type="button"
              disabled={phase !== "input"}
              onClick={() => handlePadPress(pad.id)}
              className={`flex h-32 cursor-pointer flex-col items-center justify-center gap-1 rounded-3xl border-2 transition duration-100 disabled:cursor-default ${
                isOn ? pad.activeClass : pad.idleClass
              }`}
            >
              <span className="text-4xl">{pad.emoji}</span>
              <span className="text-sm font-black">{pad.label}</span>
              <span className="rounded-full bg-black/25 px-2 py-0.5 text-[10px] font-bold">
                {pad.keyHint}
              </span>
            </button>
          );
        })}

        {phase === "title" && !showGuideModal && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-3xl bg-slate-950/80 p-5 text-center">
            <div className="text-lg font-black">관악 냥 오케스트라</div>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ▶ 연주 시작
            </button>
          </div>
        )}

        {phase === "over" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-3xl bg-slate-950/88 p-5 text-center">
            <div className="text-xl font-black">공연 종료!</div>
            <p className="text-xs text-slate-300">
              최종 {score}점 · 라운드 {round} · 최고 {Math.max(best, score)}점
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ↻ 다시 연주 (R)
            </button>
          </div>
        )}
      </div>

      <div className="w-full max-w-[420px] text-center text-[11px] text-slate-400">
        PC 키보드: <strong>1·2·3·4</strong> / <strong>A·S·D·F</strong> /{" "}
        <strong>←↓↑→</strong> 연주 · <strong>M</strong> 소리 ·{" "}
        <strong>R</strong> 재시작
      </div>

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-3xl border border-slate-700 bg-slate-950 p-5 text-white shadow-2xl">
            <span className="inline-block rounded-full bg-indigo-500/25 px-2.5 py-0.5 text-[11px] font-bold text-indigo-200">
              신작 기억·리듬
            </span>
            <h2 className="mt-2 text-xl font-black">관악 냥 오케스트라</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              4마리 고양이의 울음 순서와 소리를 기억해 똑같이 따라 치세요.
            </p>
            <ul className="mt-3 space-y-2 rounded-2xl border border-slate-800 bg-slate-900/80 p-3 text-xs text-slate-200">
              <li>
                • <strong>시범 연주:</strong> 반짝이는 패드 순서를 끝까지 보고
                기억합니다.
              </li>
              <li>
                • <strong>따라 치기 (1~4 / A·S·D·F / 터치):</strong> 순서가 맞을
                때마다 점수 적립!
              </li>
              <li>
                • <strong>하트 3개:</strong> 틀리면 같은 패턴을 다시 들려주며,
                하트가 모두 소진되면 종료됩니다.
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
              className="mt-4 w-full rounded-2xl bg-amber-400 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ▶ 연주 시작 (Enter)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
