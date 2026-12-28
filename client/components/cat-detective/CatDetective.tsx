"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

type Phase = "title" | "play" | "over";
type Fur = "치즈" | "깜냥" | "삼색" | "턱시도";
type Accessory = "방울" | "리본" | "안경" | "스카프";
type TimeSlot = "새벽" | "점심" | "저녁";

interface Suspect {
  id: number;
  name: string;
  emoji: string;
  fur: Fur;
  accessory: Accessory;
  alibiTime: TimeSlot;
}

interface CaseData {
  suspects: Suspect[];
  culpritId: number;
  clues: {
    fur: Fur;
    accessory: Accessory;
    time: TimeSlot;
  };
}

const FURS: Fur[] = ["치즈", "깜냥", "삼색", "턱시도"];
const ACCESSORIES: Accessory[] = ["방울", "리본", "안경", "스카프"];
const TIMES: TimeSlot[] = ["새벽", "점심", "저녁"];
const NAMES = [
  { name: "봉순이", emoji: "😺" },
  { name: "구름이", emoji: "😸" },
  { name: "까망이", emoji: "🐈‍⬛" },
  { name: "호두", emoji: "😼" },
];

const ROUND_SEC = 75;
const STORAGE_KEY = "cat_detective_best_v1";
const GUIDE_HIDE_KEY = "cat_detective_hide_guide_v1";

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createCase(): CaseData {
  const furs = shuffle(FURS);
  const accs = shuffle(ACCESSORIES);
  const times: TimeSlot[] = [
    TIMES[Math.floor(Math.random() * TIMES.length)],
    TIMES[Math.floor(Math.random() * TIMES.length)],
    TIMES[Math.floor(Math.random() * TIMES.length)],
    TIMES[Math.floor(Math.random() * TIMES.length)],
  ];

  const suspects: Suspect[] = NAMES.map((n, i) => ({
    id: i,
    name: n.name,
    emoji: n.emoji,
    fur: furs[i],
    accessory: accs[i],
    alibiTime: times[i],
  }));

  const culprit = suspects[Math.floor(Math.random() * suspects.length)];
  return {
    suspects,
    culpritId: culprit.id,
    clues: {
      fur: culprit.fur,
      accessory: culprit.accessory,
      time: culprit.alibiTime,
    },
  };
}

export default function CatDetective() {
  const [phase, setPhase] = useState<Phase>("title");
  const [showGuideModal, setShowGuideModal] = useState(true);
  const [dontShowGuide, setDontShowGuide] = useState(false);

  const [caseData, setCaseData] = useState<CaseData>(() => createCase());
  const [revealed, setRevealed] = useState<{
    fur: boolean;
    accessory: boolean;
    time: boolean;
  }>({ fur: false, accessory: false, time: false });
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [eliminated, setEliminated] = useState<number[]>([]);

  const [casesSolved, setCasesSolved] = useState(0);
  const [lives, setLives] = useState(3);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SEC);
  const [toast, setToast] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState(true);

  const phaseRef = useRef<Phase>("title");
  const caseRef = useRef<CaseData>(caseData);
  const revealedRef = useRef(revealed);
  const selectedRef = useRef<number | null>(null);
  const scoreRef = useRef(0);
  const livesRef = useRef(3);
  const solvedRef = useRef(0);
  const soundOnRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    caseRef.current = caseData;
  }, [caseData]);
  useEffect(() => {
    revealedRef.current = revealed;
  }, [revealed]);
  useEffect(() => {
    selectedRef.current = selectedId;
  }, [selectedId]);
  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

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
      gainPeak = 0.1,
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
    }, 1200);
  }, []);

  const finishGame = useCallback(() => {
    phaseRef.current = "over";
    setPhase("over");
    setBest((cur) => {
      const next = Math.max(cur, scoreRef.current);
      try {
        window.localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
    playTone(185, 0.22, "sawtooth", 0.1);
  }, [playTone]);

  const nextCase = useCallback(() => {
    const fresh = createCase();
    caseRef.current = fresh;
    revealedRef.current = { fur: false, accessory: false, time: false };
    selectedRef.current = null;
    setCaseData(fresh);
    setRevealed({ fur: false, accessory: false, time: false });
    setSelectedId(null);
    setEliminated([]);
  }, []);

  const startGame = useCallback(() => {
    try {
      if (dontShowGuide) window.localStorage.setItem(GUIDE_HIDE_KEY, "1");
      else window.localStorage.removeItem(GUIDE_HIDE_KEY);
    } catch {
      // ignore
    }

    scoreRef.current = 0;
    livesRef.current = 3;
    solvedRef.current = 0;
    setScore(0);
    setLives(3);
    setCasesSolved(0);
    setTimeLeft(ROUND_SEC);
    setToast("단서를 열거나 용의자를 바로 지목하세요!");
    nextCase();
    phaseRef.current = "play";
    setPhase("play");
    setShowGuideModal(false);
    playTone(620, 0.08, "triangle", 0.1);
  }, [dontShowGuide, nextCase, playTone]);

  const revealClue = useCallback(
    (key: "fur" | "accessory" | "time") => {
      if (phaseRef.current !== "play" || revealedRef.current[key]) return;
      const next = { ...revealedRef.current, [key]: true };
      revealedRef.current = next;
      setRevealed(next);
      playTone(540, 0.06, "sine", 0.08);
    },
    [playTone],
  );

  const toggleEliminate = useCallback((id: number) => {
    setEliminated((prev) =>
      prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id],
    );
  }, []);

  const accuse = useCallback(() => {
    if (phaseRef.current !== "play") return;
    const pick = selectedRef.current;
    if (pick === null) {
      showToast("먼저 범인으로 의심되는 냥이를 선택하세요!");
      return;
    }

    if (pick === caseRef.current.culpritId) {
      const usedCount =
        Number(revealedRef.current.fur) +
        Number(revealedRef.current.accessory) +
        Number(revealedRef.current.time);
      // 단서를 적게 쓸수록 고득점 (0개: 350, 1개: 270, 2개: 190, 3개: 120)
      const bonus =
        usedCount === 0
          ? 350
          : usedCount === 1
            ? 270
            : usedCount === 2
              ? 190
              : 120;
      scoreRef.current += bonus;
      solvedRef.current += 1;
      setScore(scoreRef.current);
      setCasesSolved(solvedRef.current);
      showToast(`사건 해결! +${bonus}점`);
      playTone(860, 0.14, "triangle", 0.12);
      nextCase();
    } else {
      const nextLives = Math.max(0, livesRef.current - 1);
      livesRef.current = nextLives;
      setLives(nextLives);
      scoreRef.current = Math.max(0, scoreRef.current - 40);
      setScore(scoreRef.current);
      playTone(170, 0.18, "sawtooth", 0.11);

      if (nextLives <= 0) {
        finishGame();
        return;
      }
      showToast("엉뚱한 냥이였어요! -40점");
    }
  }, [finishGame, nextCase, playTone, showToast]);

  // 타이머
  useEffect(() => {
    if (phase !== "play") return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          finishGame();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, finishGame]);

  // 키보드 조작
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

      if (e.key === "q" || e.key === "Q") {
        e.preventDefault();
        revealClue("fur");
      } else if (e.key === "w" || e.key === "W") {
        e.preventDefault();
        revealClue("accessory");
      } else if (e.key === "e" || e.key === "E") {
        e.preventDefault();
        revealClue("time");
      } else if (e.key === "1") {
        setSelectedId(0);
      } else if (e.key === "2") {
        setSelectedId(1);
      } else if (e.key === "3") {
        setSelectedId(2);
      } else if (e.key === "4") {
        setSelectedId(3);
      } else if (e.key === "Enter" || e.code === "Space") {
        e.preventDefault();
        accuse();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [accuse, revealClue, showGuideModal, startGame]);

  const clueCount =
    Number(revealed.fur) + Number(revealed.accessory) + Number(revealed.time);

  return (
    <div className="safari-scroll-guard flex min-h-[calc(100dvh-100px)] w-full flex-col items-center gap-2.5 overflow-y-auto bg-slate-950 px-3 py-3 text-slate-100 select-none">
      {/* HUD */}
      <div className="flex w-full max-w-[440px] items-center justify-between rounded-2xl border border-amber-500/30 bg-slate-900 px-3.5 py-2 text-xs font-bold">
        <span>⏱ {timeLeft}s</span>
        <span className="text-sm font-black text-amber-300">{score}점</span>
        <span>{"❤️".repeat(Math.max(0, lives)) || "💔"}</span>
        <span>해결 {casesSolved}건</span>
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
            className="cursor-pointer rounded-lg bg-amber-500/20 px-2 py-1 text-[11px] text-amber-200"
          >
            {soundOn ? "ON" : "OFF"}
          </button>
        </div>
      </div>

      {/* 단서 보드 */}
      <div className="w-full max-w-[440px] rounded-3xl border border-amber-500/30 bg-slate-900/90 p-3 shadow-xl">
        <div className="mb-2 flex items-center justify-between text-xs font-bold">
          <span className="text-amber-300">🔍 현장 단서 ({clueCount}/3)</span>
          <span className="text-[11px] text-slate-400">
            단서를 적게 쓸수록 높은 점수!
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            disabled={phase !== "play" || revealed.fur}
            onClick={() => revealClue("fur")}
            className={`cursor-pointer rounded-2xl border p-2.5 text-center text-xs transition ${
              revealed.fur
                ? "border-emerald-400/50 bg-emerald-950/60 text-emerald-100"
                : "border-slate-700 bg-slate-800 text-slate-200 hover:border-amber-400"
            }`}
          >
            <div className="text-[10px] text-slate-400">털 색깔 (Q)</div>
            <div className="mt-1 font-black">
              {revealed.fur ? caseData.clues.fur : "조사하기"}
            </div>
          </button>

          <button
            type="button"
            disabled={phase !== "play" || revealed.accessory}
            onClick={() => revealClue("accessory")}
            className={`cursor-pointer rounded-2xl border p-2.5 text-center text-xs transition ${
              revealed.accessory
                ? "border-emerald-400/50 bg-emerald-950/60 text-emerald-100"
                : "border-slate-700 bg-slate-800 text-slate-200 hover:border-amber-400"
            }`}
          >
            <div className="text-[10px] text-slate-400">소품 (W)</div>
            <div className="mt-1 font-black">
              {revealed.accessory ? caseData.clues.accessory : "조사하기"}
            </div>
          </button>

          <button
            type="button"
            disabled={phase !== "play" || revealed.time}
            onClick={() => revealClue("time")}
            className={`cursor-pointer rounded-2xl border p-2.5 text-center text-xs transition ${
              revealed.time
                ? "border-emerald-400/50 bg-emerald-950/60 text-emerald-100"
                : "border-slate-700 bg-slate-800 text-slate-200 hover:border-amber-400"
            }`}
          >
            <div className="text-[10px] text-slate-400">목격 시간 (E)</div>
            <div className="mt-1 font-black">
              {revealed.time ? caseData.clues.time : "조사하기"}
            </div>
          </button>
        </div>
      </div>

      {/* 용의자 4마리 카드 */}
      <div className="relative grid w-full max-w-[440px] grid-cols-2 gap-2.5 rounded-3xl border border-slate-800 bg-slate-900/70 p-3">
        {caseData.suspects.map((s) => {
          const isSelected = selectedId === s.id;
          const isElim = eliminated.includes(s.id);
          return (
            <div
              key={s.id}
              className={`relative rounded-2xl border p-3 transition ${
                isSelected
                  ? "border-amber-300 bg-amber-400/15 ring-1 ring-amber-300"
                  : isElim
                    ? "border-slate-800 bg-slate-950/60 opacity-45"
                    : "border-slate-700 bg-slate-800/80 hover:border-slate-500"
              }`}
            >
              <button
                type="button"
                disabled={phase !== "play"}
                onClick={() => setSelectedId(s.id)}
                className="w-full cursor-pointer text-left"
              >
                <div className="flex items-center justify-between">
                  <span className="text-2xl">{s.emoji}</span>
                  <span className="rounded-full bg-slate-950/60 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                    {s.id + 1}번
                  </span>
                </div>
                <div className="mt-1 text-sm font-black">{s.name}</div>
                <div className="mt-1.5 flex flex-wrap gap-1 text-[10px] font-bold">
                  <span className="rounded-md bg-slate-950/70 px-1.5 py-0.5 text-amber-200">
                    {s.fur}
                  </span>
                  <span className="rounded-md bg-slate-950/70 px-1.5 py-0.5 text-sky-200">
                    {s.accessory}
                  </span>
                  <span className="rounded-md bg-slate-950/70 px-1.5 py-0.5 text-pink-200">
                    {s.alibiTime}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => toggleEliminate(s.id)}
                className="absolute right-2 bottom-2 cursor-pointer rounded-md bg-slate-950/70 px-1.5 py-0.5 text-[10px] text-slate-400 hover:text-white"
              >
                {isElim ? "복구" : "제외"}
              </button>
            </div>
          );
        })}

        {phase === "title" && !showGuideModal && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-3xl bg-slate-950/82 p-5 text-center">
            <div className="text-lg font-black">관악 냥이 탐정사무소</div>
            <button
              type="button"
              onClick={startGame}
              className="cursor-pointer rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ▶ 수사 시작
            </button>
          </div>
        )}

        {phase === "over" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-3xl bg-slate-950/90 p-5 text-center">
            <div className="text-xl font-black">수사 종료!</div>
            <p className="text-xs text-slate-300">
              해결 {casesSolved}건 · 최종 {score}점 · 최고{" "}
              {Math.max(best, score)}점
            </p>
            <button
              type="button"
              onClick={startGame}
              className="cursor-pointer rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ↻ 다시 수사 (R)
            </button>
          </div>
        )}
      </div>

      {/* 토스트 & 지목 버튼 */}
      <div className="w-full max-w-[440px] space-y-2">
        {toast && (
          <div className="rounded-xl border border-amber-400/30 bg-slate-900 px-3 py-1.5 text-center text-xs font-bold text-amber-200">
            {toast}
          </div>
        )}
        <button
          type="button"
          disabled={phase !== "play" || selectedId === null}
          onClick={accuse}
          className="w-full cursor-pointer rounded-2xl bg-amber-400 py-3 text-sm font-black text-slate-950 hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {selectedId !== null
            ? `🚨 ${caseData.suspects[selectedId].name} 범인으로 지목 (Enter)`
            : "용의자 냥이를 선택하세요 (1~4)"}
        </button>
      </div>

      <div className="w-full max-w-[440px] text-center text-[11px] text-slate-400">
        PC 키보드: <strong>Q·W·E</strong> 단서 조사 · <strong>1·2·3·4</strong>{" "}
        용의자 선택 · <strong>Enter</strong> 지목 · <strong>R</strong> 재시작
      </div>

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-3xl border border-amber-500/40 bg-slate-950 p-5 text-white shadow-2xl">
            <span className="inline-block rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
              신작 추리 보드
            </span>
            <h2 className="mt-2 text-xl font-black">관악 냥이 탐정사무소</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              황금 츄르를 몰래 먹은 범인 냥이를 단서 조합으로 찾아내세요.
            </p>
            <ul className="mt-3 space-y-2 rounded-2xl border border-slate-800 bg-slate-900/80 p-3 text-xs text-slate-200">
              <li>
                • <strong>단서 조사 (Q·W·E):</strong> 털 색깔·소품·목격 시간 중
                필요한 것만 열어 범인을 좁힙니다.
              </li>
              <li>
                • <strong>제외 메모:</strong> 아닌 것 같은 냥이는 우측 하단
                <strong>제외</strong> 버튼으로 흐리게 표시하세요.
              </li>
              <li>
                • <strong>고득점 팁:</strong> 단서를 덜 열고 맞힐수록 큰 점수를
                받습니다.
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
              ▶ 수사 시작 (Enter)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
