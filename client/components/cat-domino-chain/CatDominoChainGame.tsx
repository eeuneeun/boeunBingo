"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

type Phase = "title" | "play" | "over";
type GateState = "ready" | "bomb";
type ToastKind = "chain" | "bonus" | "bomb" | "miss";

interface RollingOrb {
  id: number;
  lane: number; // 0~3
  y: number; // 0~100 (%)
  speed: number;
  kind: "orb" | "gold";
  scored: boolean;
}

interface ToastState {
  id: number;
  kind: ToastKind;
  text: string;
}

const LANES: { key: "1" | "2" | "3" | "4"; label: string }[] = [
  { key: "1", label: "1구역" },
  { key: "2", label: "2구역" },
  { key: "3", label: "3구역" },
  { key: "4", label: "4구역" },
];

const GATE_Y = 74;
const BEST_STORAGE_KEY = "cat_domino_chain_best_v1";
const GUIDE_STORAGE_KEY = "cat_domino_chain_hide_guide_v1";

function getToastStyle(kind: ToastKind) {
  switch (kind) {
    case "bonus":
      return "border-amber-300 bg-amber-400/20 text-amber-200 shadow-[0_0_20px_rgba(251,191,36,0.35)]";
    case "chain":
      return "border-[#FF7AB8] bg-[#FF3D9A]/25 text-pink-100 shadow-[0_0_18px_rgba(255,61,154,0.3)]";
    case "bomb":
      return "border-rose-400 bg-rose-600/35 text-rose-100 shadow-[0_0_22px_rgba(225,29,72,0.45)]";
    case "miss":
      return "border-slate-500 bg-slate-800/80 text-slate-200";
  }
}

export default function CatDominoChainGame() {
  const [phase, setPhase] = useState<Phase>("title");
  const [gates, setGates] = useState<GateState[]>([
    "ready",
    "bomb",
    "ready",
    "bomb",
  ]);
  const [orbs, setOrbs] = useState<RollingOrb[]>([]);
  const [activeLane, setActiveLane] = useState<number | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [shake, setShake] = useState(false);

  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [chain, setChain] = useState(0);
  const [lives, setLives] = useState(3);

  const [showGuide, setShowGuide] = useState(false);
  const [hideGuideAgain, setHideGuideAgain] = useState(false);
  const [pausedByGuide, setPausedByGuide] = useState(false);

  const gatesRef = useRef<GateState[]>(gates);
  const orbsRef = useRef<RollingOrb[]>([]);
  const scoreRef = useRef(0);
  const chainRef = useRef(0);
  const livesRef = useRef(3);
  const spawnTimerRef = useRef(0.45);
  const seqRef = useRef(1);
  const toastTimerRef = useRef<number | null>(null);
  const laneTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const saved = Number(
        window.localStorage.getItem(BEST_STORAGE_KEY) ?? "0",
      );
      if (Number.isFinite(saved) && saved > 0) setBest(saved);
      if (window.localStorage.getItem(GUIDE_STORAGE_KEY) !== "1") {
        setShowGuide(true);
      }
    } catch {
      setShowGuide(true);
    }
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (laneTimerRef.current) window.clearTimeout(laneTimerRef.current);
    };
  }, []);

  const triggerToast = useCallback((kind: ToastKind, text: string) => {
    const id = seqRef.current++;
    setToast({ id, kind, text });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 1050);
  }, []);

  const saveBest = useCallback((finalScore: number) => {
    try {
      const prev = Number(window.localStorage.getItem(BEST_STORAGE_KEY) ?? "0");
      const nextBest = Math.max(prev, finalScore);
      window.localStorage.setItem(BEST_STORAGE_KEY, String(nextBest));
      setBest(nextBest);
    } catch {
      setBest((prev) => Math.max(prev, finalScore));
    }
  }, []);

  const startGame = useCallback(() => {
    const initGates: GateState[] = ["ready", "bomb", "ready", "bomb"];
    gatesRef.current = initGates;
    orbsRef.current = [];
    scoreRef.current = 0;
    chainRef.current = 0;
    livesRef.current = 3;
    spawnTimerRef.current = 0.3;

    setGates(initGates);
    setOrbs([]);
    setActiveLane(null);
    setToast(null);
    setScore(0);
    setChain(0);
    setLives(3);
    setPausedByGuide(false);
    setPhase("play");
  }, []);

  const openGuide = useCallback(() => {
    if (phase === "play") setPausedByGuide(true);
    setShowGuide(true);
  }, [phase]);

  const closeGuide = useCallback(() => {
    try {
      if (hideGuideAgain) window.localStorage.setItem(GUIDE_STORAGE_KEY, "1");
    } catch {
      // ignore
    }
    setShowGuide(false);
    setPausedByGuide(false);
  }, [hideGuideAgain]);

  const toggleGate = useCallback(
    (laneIndex: number) => {
      if (laneIndex < 0 || laneIndex > 3) return;
      setActiveLane(laneIndex);
      if (laneTimerRef.current) window.clearTimeout(laneTimerRef.current);
      laneTimerRef.current = window.setTimeout(() => {
        setActiveLane((prev) => (prev === laneIndex ? null : prev));
      }, 190);

      if (phase !== "play" || pausedByGuide) return;
      const next = gatesRef.current.map((g, i) =>
        i === laneIndex ? (g === "ready" ? "bomb" : "ready") : g,
      );
      gatesRef.current = next;
      setGates(next);
    },
    [phase, pausedByGuide],
  );

  useEffect(() => {
    if (showGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || phase !== "play") return;
      const idx = LANES.findIndex((l) => l.key === e.key);
      if (idx !== -1) {
        e.preventDefault();
        toggleGate(idx);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showGuide, phase, toggleGate]);

  useEffect(() => {
    if (phase !== "play" || pausedByGuide) return;
    let raf = 0;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.035, (now - last) / 1000);
      last = now;

      spawnTimerRef.current -= dt;
      const list = orbsRef.current.map((o) => ({ ...o }));

      if (spawnTimerRef.current <= 0) {
        spawnTimerRef.current = Math.max(0.46, 1.02 - scoreRef.current / 7000);
        const lane = Math.floor(Math.random() * 4);
        list.push({
          id: seqRef.current++,
          lane,
          y: -4,
          speed: 38 + Math.min(28, scoreRef.current / 450),
          kind: Math.random() < 0.24 ? "gold" : "orb",
          scored: false,
        });
      }

      const nextList: RollingOrb[] = [];
      let lostLife = false;

      for (const orb of list) {
        orb.y += orb.speed * dt;

        if (!orb.scored && orb.y >= GATE_Y) {
          orb.scored = true;
          const gate = gatesRef.current[orb.lane];
          if (gate === "ready") {
            const nextChain = chainRef.current + 1;
            chainRef.current = nextChain;
            setChain(nextChain);
            const base = orb.kind === "gold" ? 240 : 120;
            const gained = base + (nextChain - 1) * 25;
            scoreRef.current += gained;
            setScore(scoreRef.current);
            saveBest(scoreRef.current);
            triggerToast(
              nextChain >= 4 ? "bonus" : "chain",
              nextChain >= 4
                ? `${nextChain}연쇄 도미노! +${gained}점`
                : `도미노 연결! +${gained}점`,
            );
          } else {
            chainRef.current = 0;
            setChain(0);
            lostLife = true;
            setShake(true);
            window.setTimeout(() => setShake(false), 300);
            triggerToast("bomb", "폭탄 게이트 충돌! (-1♥)");
          }
        }

        if (orb.y <= 104) {
          nextList.push(orb);
        }
      }

      orbsRef.current = nextList;
      setOrbs(nextList);

      if (lostLife) {
        const nextLives = livesRef.current - 1;
        livesRef.current = nextLives;
        setLives(nextLives);
        if (nextLives <= 0) {
          saveBest(scoreRef.current);
          setPhase("over");
          return;
        }
      }

      raf = window.requestAnimationFrame(step);
    };

    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [phase, pausedByGuide, saveBest, triggerToast]);

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-black px-3 py-2 text-white select-none">
      <style>{`
        @keyframes dominoShake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-6px); }
          50% { transform: translateX(6px); }
          75% { transform: translateX(-3px); }
        }
        .domino-shake {
          animation: dominoShake 0.3s ease-in-out;
        }
      `}</style>

      <header className="mx-auto flex h-[64px] w-full max-w-md shrink-0 items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-950 px-3.5 text-sm font-bold sm:h-[76px] sm:text-base">
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-[#6D3DF5]/25 px-2.5 py-1 text-[#D6C8FF]">
            도미노 체인
          </span>
          <span className="font-mono text-amber-300">{score}점</span>
          {chain > 0 && <span className="text-[#FF7AB8]">{chain}체인</span>}
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-sm text-[#FF7AB8]">♥ {lives}</span>
          <button
            type="button"
            onClick={openGuide}
            className="rounded-lg border border-slate-700 px-3 py-1 text-sm font-bold text-slate-100 hover:bg-slate-800"
          >
            룰
          </button>
          <span className="hidden rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-xs text-emerald-300 sm:inline-block">
            BEST {Math.max(best, score)}
          </span>
        </div>
      </header>

      <main className="mx-auto mt-2 flex min-h-0 w-full max-w-md flex-1 flex-col gap-2">
        <div className="relative shrink-0 rounded-2xl border border-[#6D3DF5]/45 bg-[#6D3DF5]/12 px-3 py-1.5 text-center text-xs font-extrabold text-[#EFE9FF] sm:text-sm">
          {pausedByGuide
            ? "룰 확인 중 (일시정지)"
            : "1·2·3·4 키나 레인을 눌러 도미노 게이트(초록/보라)를 맞추세요!"}

          {toast && (
            <div
              key={toast.id}
              role="status"
              className={[
                "pointer-events-none absolute top-full left-1/2 z-30 mt-1.5 -translate-x-1/2 whitespace-nowrap rounded-full border-2 px-4 py-1 text-xs font-black backdrop-blur-sm sm:text-sm",
                getToastStyle(toast.kind),
              ].join(" ")}
            >
              {toast.text}
            </div>
          )}
        </div>

        <div
          className={[
            "relative grid min-h-0 w-full flex-1 grid-cols-4 overflow-hidden rounded-3xl border-2 border-[#6D3DF5]/65 bg-slate-950",
            shake ? "domino-shake border-rose-500" : "",
          ].join(" ")}
        >
          {LANES.map((lane, idx) => {
            const laneOrbs = orbs.filter((o) => o.lane === idx);
            const gate = gates[idx];
            const isLit = activeLane === idx;

            return (
              <button
                key={lane.key}
                type="button"
                onPointerDown={() => toggleGate(idx)}
                className={[
                  "relative flex h-full flex-col justify-between border-r border-slate-800/70 p-2 last:border-r-0 transition-all duration-150",
                  isLit
                    ? "bg-gradient-to-t from-[#FF3D9A]/30 via-white/18 to-cyan-300/12 shadow-[inset_0_0_28px_rgba(255,255,255,0.28)]"
                    : "bg-transparent hover:bg-slate-900/40",
                ].join(" ")}
              >
                <div className="mx-auto flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-xs font-black text-slate-200">
                  {lane.key}
                </div>

                {laneOrbs.map((orb) => (
                  <div
                    key={orb.id}
                    style={{ top: `${orb.y}%` }}
                    className={[
                      "pointer-events-none absolute left-1/2 h-9 w-9 -translate-x-1/2 -translate-y-1/2 rounded-full border-2",
                      orb.kind === "gold"
                        ? "border-white bg-amber-300 shadow-[0_0_16px_rgba(253,224,71,0.9)]"
                        : "border-cyan-200 bg-[#FF3D9A] shadow-[0_0_14px_rgba(255,61,154,0.85)]",
                    ].join(" ")}
                  />
                ))}

                {/* 도미노 게이트 */}
                <div
                  style={{ top: `${GATE_Y}%` }}
                  className={[
                    "pointer-events-none absolute right-1.5 left-1.5 flex h-9 -translate-y-1/2 items-center justify-center rounded-xl border-2 text-xs font-black",
                    gate === "ready"
                      ? "border-emerald-300 bg-[#6D3DF5] text-white shadow-[0_0_14px_rgba(110,231,183,0.55)]"
                      : "border-rose-400 bg-rose-950/90 text-rose-200",
                  ].join(" ")}
                >
                  {gate === "ready" ? "도미노" : "폭탄"}
                </div>
              </button>
            );
          })}
        </div>

        <div className="grid shrink-0 grid-cols-4 gap-1.5">
          {LANES.map((lane, idx) => {
            const isLit = activeLane === idx;
            const isReady = gates[idx] === "ready";
            return (
              <button
                key={lane.key}
                type="button"
                onPointerDown={() => toggleGate(idx)}
                className={[
                  "rounded-xl border py-1.5 text-xs font-black transition-all duration-150",
                  isLit
                    ? "scale-105 border-amber-200 bg-amber-300 text-slate-950 shadow-[0_0_18px_rgba(253,224,71,0.75)]"
                    : isReady
                      ? "border-emerald-400/70 bg-slate-950 text-emerald-200"
                      : "border-rose-500/70 bg-slate-950 text-rose-200",
                ].join(" ")}
              >
                {lane.key} · {isReady ? "도미노" : "폭탄"}
              </button>
            );
          })}
        </div>
      </main>

      {(phase === "title" || phase === "over") && !showGuide && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
          <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-slate-700 bg-slate-950 p-5 text-center text-white shadow-2xl">
            <div className="text-2xl font-black">
              {phase === "title" ? "냥냥 도미노 체인" : "게임 오버!"}
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
              {phase === "title"
                ? "1·2·3·4 키나 터치로 도미노 게이트를 전환해 구슬을 연쇄 연결하세요."
                : `최종 ${score}점 · 최고 ${Math.max(best, score)}점`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-4 w-full rounded-xl bg-[#6D3DF5] py-3 text-base font-black text-white hover:bg-[#5b2ee0]"
            >
              {phase === "title" ? "▶ 시작하기" : "↻ 다시 도전"}
            </button>
          </div>
        </div>
      )}

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="domino-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-700 bg-slate-950 p-5 text-white shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-[#6D3DF5]/25 px-3 py-0.5 text-xs font-bold text-[#D6C8FF]">
                게임 방법
              </span>
              <button
                type="button"
                onClick={closeGuide}
                className="rounded-lg px-2.5 py-1 text-sm text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                닫기
              </button>
            </div>
            <h2 id="domino-guide-title" className="mt-2.5 text-2xl font-black">
              냥냥 도미노 체인
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-200">
              <li>
                <strong className="text-white">조작 (1·2·3·4):</strong> 키보드{" "}
                <span className="font-mono text-amber-300">1·2·3·4</span> 또는
                레인 탭으로 해당 구역의 도미노/폭탄 게이트를 전환합니다.
              </li>
              <li>
                <strong className="text-emerald-300">연쇄 체인:</strong> 구슬이
                `도미노` 게이트를 통과하면 점수·체인이 올라갑니다.
              </li>
              <li>
                <strong className="text-rose-400">폭탄 주의:</strong> `폭탄`
                게이트에 닿으면 체인이 끊기고 ♥가 줄어듭니다.
              </li>
            </ul>
            <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm text-slate-200">
              <input
                type="checkbox"
                checked={hideGuideAgain}
                onChange={(e) => setHideGuideAgain(e.target.checked)}
                className="h-4 w-4 accent-[#6D3DF5]"
              />
              <span>다시 보지 않기</span>
            </label>
            <button
              type="button"
              onClick={closeGuide}
              className="mt-4 w-full rounded-xl bg-[#6D3DF5] py-3 text-base font-black text-white hover:bg-[#5b2ee0]"
            >
              {pausedByGuide ? "이어서 플레이" : "확인"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
