"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

type Phase = "title" | "play" | "over";
type TargetKind = "donut" | "churu" | "bomb";
type ToastKind = "slice" | "combo" | "bomb" | "miss";

interface FlyingTarget {
  id: number;
  x: number; // 0~100 (%)
  y: number; // 0~100 (%)
  vx: number;
  vy: number;
  kind: TargetKind;
  sliced: boolean;
}

interface SliceFx {
  id: number;
  x: number;
  y: number;
  label: string;
  kind: ToastKind;
}

interface ToastState {
  id: number;
  kind: ToastKind;
  text: string;
}

const LANES: { key: "1" | "2" | "3" | "4"; x: number; label: string }[] = [
  { key: "1", x: 18, label: "좌측" },
  { key: "2", x: 39, label: "중좌" },
  { key: "3", x: 61, label: "중우" },
  { key: "4", x: 82, label: "우측" },
];

const BEST_STORAGE_KEY = "cat_donut_slice_best_v1";
const GUIDE_STORAGE_KEY = "cat_donut_slice_hide_guide_v1";

function getToastStyle(kind: ToastKind) {
  switch (kind) {
    case "combo":
      return "border-amber-300 bg-amber-400/20 text-amber-200 shadow-[0_0_20px_rgba(251,191,36,0.35)]";
    case "slice":
      return "border-[#FF7AB8] bg-[#FF3D9A]/25 text-pink-100 shadow-[0_0_18px_rgba(255,61,154,0.3)]";
    case "bomb":
      return "border-rose-400 bg-rose-600/35 text-rose-100 shadow-[0_0_22px_rgba(225,29,72,0.45)]";
    case "miss":
      return "border-slate-500 bg-slate-800/80 text-slate-200";
  }
}

export default function CatDonutSliceGame() {
  const [phase, setPhase] = useState<Phase>("title");
  const [targets, setTargets] = useState<FlyingTarget[]>([]);
  const [fxs, setFxs] = useState<SliceFx[]>([]);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [shake, setShake] = useState(false);
  const [activeLane, setActiveLane] = useState<number | null>(null);

  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [lives, setLives] = useState(3);

  const [showGuide, setShowGuide] = useState(false);
  const [hideGuideAgain, setHideGuideAgain] = useState(false);
  const [pausedByGuide, setPausedByGuide] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const targetsRef = useRef<FlyingTarget[]>([]);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const livesRef = useRef(3);
  const spawnTimerRef = useRef(0.35);
  const seqRef = useRef(1);
  const pointerDownRef = useRef(false);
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

  const flashLane = useCallback((laneIndex: number) => {
    setActiveLane(laneIndex);
    if (laneTimerRef.current) window.clearTimeout(laneTimerRef.current);
    laneTimerRef.current = window.setTimeout(() => {
      setActiveLane((prev) => (prev === laneIndex ? null : prev));
    }, 180);
  }, []);

  const triggerToast = useCallback((kind: ToastKind, text: string) => {
    const id = seqRef.current++;
    setToast({ id, kind, text });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 1050);
  }, []);

  const pushFx = useCallback(
    (x: number, y: number, label: string, kind: ToastKind) => {
      const id = seqRef.current++;
      setFxs((prev) => [...prev.slice(-6), { id, x, y, label, kind }]);
      window.setTimeout(() => {
        setFxs((prev) => prev.filter((item) => item.id !== id));
      }, 620);
    },
    [],
  );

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
    targetsRef.current = [];
    scoreRef.current = 0;
    comboRef.current = 0;
    livesRef.current = 3;
    spawnTimerRef.current = 0.25;

    setTargets([]);
    setFxs([]);
    setToast(null);
    setActiveLane(null);
    setScore(0);
    setCombo(0);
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

  const sliceAtPercent = useCallback(
    (px: number, py: number, radius = 11.5) => {
      if (phase !== "play" || pausedByGuide) return;
      let changed = false;

      const nextList = targetsRef.current.map((t) => {
        if (t.sliced) return t;
        const dist = Math.hypot(t.x - px, t.y - py);
        if (dist > radius) return t;

        changed = true;
        if (t.kind === "bomb") {
          comboRef.current = 0;
          setCombo(0);
          const nextLives = livesRef.current - 1;
          livesRef.current = nextLives;
          setLives(nextLives);
          setShake(true);
          window.setTimeout(() => setShake(false), 320);
          pushFx(t.x, t.y, "BOOM -1♥", "bomb");
          triggerToast("bomb", "폭탄을 베어버렸어요! (-1♥)");
          if (nextLives <= 0) {
            saveBest(scoreRef.current);
            setPhase("over");
          }
          return { ...t, sliced: true };
        }

        const nextCombo = comboRef.current + 1;
        comboRef.current = nextCombo;
        setCombo(nextCombo);

        const base = t.kind === "churu" ? 220 : 120;
        const gained = base + (nextCombo - 1) * 20;
        scoreRef.current += gained;
        setScore(scoreRef.current);
        saveBest(scoreRef.current);

        const fxKind: ToastKind = nextCombo >= 4 ? "combo" : "slice";
        pushFx(t.x, t.y, `+${gained}`, fxKind);
        triggerToast(
          fxKind,
          nextCombo >= 4
            ? `${nextCombo}연속 슬라이스! +${gained}점`
            : `깔끔한 커트! +${gained}점`,
        );
        return { ...t, sliced: true, vy: -26 };
      });

      if (changed) {
        targetsRef.current = nextList;
        setTargets(nextList);
      }
    },
    [phase, pausedByGuide, pushFx, saveBest, triggerToast],
  );

  const handleLaneKeySlice = useCallback(
    (laneIndex: number) => {
      const lane = LANES[laneIndex];
      if (!lane) return;
      flashLane(laneIndex);
      if (phase !== "play" || pausedByGuide) return;

      // 해당 구역 세로 칼럼에서 가장 가까운 미절단 타깃 우선 판정
      const candidate = targetsRef.current
        .filter((t) => !t.sliced && Math.abs(t.x - lane.x) <= 13.5)
        .sort((a, b) => Math.abs(a.y - 56) - Math.abs(b.y - 56))[0];

      if (candidate) {
        sliceAtPercent(candidate.x, candidate.y, 14);
      } else {
        sliceAtPercent(lane.x, 56, 12);
      }
    },
    [flashLane, phase, pausedByGuide, sliceAtPercent],
  );

  const handlePointerSlice = useCallback(
    (clientX: number, clientY: number) => {
      const el = stageRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const px = ((clientX - rect.left) / rect.width) * 100;
      const py = ((clientY - rect.top) / rect.height) * 100;
      sliceAtPercent(px, py, 11.5);
    },
    [sliceAtPercent],
  );

  useEffect(() => {
    if (showGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || phase !== "play") return;
      const idx = LANES.findIndex((l) => l.key === e.key);
      if (idx !== -1) {
        e.preventDefault();
        handleLaneKeySlice(idx);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showGuide, phase, handleLaneKeySlice]);

  useEffect(() => {
    if (phase !== "play" || pausedByGuide) return;
    let raf = 0;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.035, (now - last) / 1000);
      last = now;

      spawnTimerRef.current -= dt;
      const list = targetsRef.current.map((t) => ({ ...t }));

      if (spawnTimerRef.current <= 0) {
        spawnTimerRef.current = Math.max(0.42, 0.92 - scoreRef.current / 6000);
        const r = Math.random();
        const kind: TargetKind =
          r < 0.2 ? "bomb" : r < 0.45 ? "churu" : "donut";
        const startX = 16 + Math.random() * 68;
        list.push({
          id: seqRef.current++,
          x: startX,
          y: 102,
          vx: (50 - startX) * 0.45 + (Math.random() - 0.5) * 16,
          vy: -(98 + Math.random() * 22),
          kind,
          sliced: false,
        });
      }

      const nextList: FlyingTarget[] = [];
      let lostLife = false;

      for (const t of list) {
        t.vy += 96 * dt;
        t.x += t.vx * dt;
        t.y += t.vy * dt;

        if (t.y > 112 && t.vy > 0) {
          if (!t.sliced && t.kind !== "bomb") {
            lostLife = true;
            comboRef.current = 0;
          }
          continue;
        }
        nextList.push(t);
      }

      targetsRef.current = nextList;
      setTargets(nextList);

      if (lostLife) {
        setCombo(0);
        const nextLives = livesRef.current - 1;
        livesRef.current = nextLives;
        setLives(nextLives);
        triggerToast("miss", "도넛을 놓쳤어요! (-1♥)");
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
    <div className="flex h-[calc(100dvh-120px)] w-full flex-col overflow-hidden bg-black px-3 py-2 text-white select-none">
      <style>{`
        @keyframes sliceShake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-6px); }
          50% { transform: translateX(6px); }
          75% { transform: translateX(-3px); }
        }
        .slice-shake {
          animation: sliceShake 0.3s ease-in-out;
        }
      `}</style>

      <header className="mx-auto flex h-[64px] w-full max-w-md shrink-0 items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-950 px-3.5 text-sm font-bold sm:h-[76px] sm:text-base">
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-[#6D3DF5]/25 px-2.5 py-1 text-[#D6C8FF]">
            도넛 슬라이스
          </span>
          <span className="font-mono text-amber-300">{score}점</span>
          {combo > 0 && <span className="text-[#FF7AB8]">{combo}콤보</span>}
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
            : "드래그 또는 1·2·3·4 구역키로 도넛·츄르를 베고 폭탄은 피하세요!"}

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
          ref={stageRef}
          onPointerDown={(e) => {
            pointerDownRef.current = true;
            handlePointerSlice(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!pointerDownRef.current) return;
            handlePointerSlice(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            pointerDownRef.current = false;
          }}
          onPointerCancel={() => {
            pointerDownRef.current = false;
          }}
          className={[
            "relative min-h-0 w-full flex-1 cursor-crosshair touch-none overflow-hidden rounded-3xl border-2 border-[#6D3DF5]/65 bg-slate-950",
            shake ? "slice-shake border-rose-500" : "",
          ].join(" ")}
        >
          {/* 1·2·3·4 구역 하이라이트 칼럼 */}
          <div className="pointer-events-none absolute inset-0 grid grid-cols-4">
            {LANES.map((lane, idx) => {
              const isLit = activeLane === idx;
              return (
                <div
                  key={lane.key}
                  className={[
                    "relative flex flex-col justify-end border-r border-slate-800/50 last:border-r-0 transition-all duration-150",
                    isLit
                      ? "bg-gradient-to-t from-[#FF3D9A]/35 via-white/18 to-cyan-300/12 shadow-[inset_0_0_28px_rgba(255,255,255,0.28)]"
                      : "bg-transparent",
                  ].join(" ")}
                >
                  <div
                    className={[
                      "mx-auto mb-2 flex h-7 w-7 items-center justify-center rounded-lg border text-xs font-black transition-all duration-150",
                      isLit
                        ? "scale-110 border-white bg-amber-300 text-slate-950 shadow-[0_0_16px_rgba(253,224,71,0.95)]"
                        : "border-slate-700/80 bg-slate-900/75 text-slate-300",
                    ].join(" ")}
                  >
                    {lane.key}
                  </div>
                </div>
              );
            })}
          </div>

          {targets.map((t) => (
            <div
              key={t.id}
              style={{ left: `${t.x}%`, top: `${t.y}%` }}
              className={[
                "pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2 transition-opacity",
                t.sliced ? "scale-125 opacity-45" : "opacity-100",
              ].join(" ")}
            >
              {t.kind === "bomb" ? (
                <svg
                  viewBox="0 0 64 64"
                  className="h-12 w-12 sm:h-14 sm:w-14"
                  aria-hidden="true"
                >
                  <circle
                    cx="32"
                    cy="36"
                    r="18"
                    fill="#E11D48"
                    stroke="#FFE4E6"
                    strokeWidth="3"
                  />
                  <path
                    d="M32 18 Q40 9 47 14"
                    fill="none"
                    stroke="#FDE047"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M25 32 L30 37 M30 32 L25 37 M39 32 L34 37 M34 32 L39 37"
                    stroke="#FFF1F2"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                </svg>
              ) : t.kind === "churu" ? (
                <svg
                  viewBox="0 0 64 64"
                  className="h-12 w-12 sm:h-14 sm:w-14"
                  aria-hidden="true"
                >
                  <circle
                    cx="32"
                    cy="32"
                    r="20"
                    fill="#FDE047"
                    stroke="#FFFBEB"
                    strokeWidth="3"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r="8"
                    fill="#6D3DF5"
                    stroke="#1A1240"
                    strokeWidth="2.5"
                  />
                </svg>
              ) : (
                <svg
                  viewBox="0 0 64 64"
                  className="h-12 w-12 sm:h-14 sm:w-14"
                  aria-hidden="true"
                >
                  <circle
                    cx="32"
                    cy="32"
                    r="20"
                    fill="#FF3D9A"
                    stroke="#67E8F9"
                    strokeWidth="3"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r="8"
                    fill="#0F172A"
                    stroke="#FFFBEB"
                    strokeWidth="2.5"
                  />
                </svg>
              )}
            </div>
          ))}

          {fxs.map((fx) => (
            <div
              key={fx.id}
              style={{ left: `${fx.x}%`, top: `${fx.y}%` }}
              className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-300 px-3 py-1 text-xs font-black text-slate-950 shadow-lg sm:text-sm"
            >
              {fx.label}
            </div>
          ))}
        </div>

        <div className="grid shrink-0 grid-cols-4 gap-1.5">
          {LANES.map((lane, idx) => {
            const isLit = activeLane === idx;
            return (
              <button
                key={lane.key}
                type="button"
                onPointerDown={() => handleLaneKeySlice(idx)}
                className={[
                  "rounded-xl border py-1.5 text-xs font-black transition-all duration-150",
                  isLit
                    ? "border-amber-200 bg-amber-300 text-slate-950 shadow-[0_0_18px_rgba(253,224,71,0.75)]"
                    : "border-slate-800 bg-slate-950 text-slate-200 hover:border-[#6D3DF5]",
                ].join(" ")}
              >
                {lane.key} · {lane.label}
              </button>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center justify-between text-xs text-slate-300">
          <span>키보드: 1·2·3·4 구역 커트</span>
          <span>최고 {Math.max(best, score)}점</span>
        </div>
      </main>

      {(phase === "title" || phase === "over") && !showGuide && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
          <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-slate-700 bg-slate-950 p-5 text-center text-white shadow-2xl">
            <div className="text-2xl font-black">
              {phase === "title" ? "냥냥 도넛 슬라이스" : "게임 오버!"}
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
              {phase === "title"
                ? "튀어오르는 도넛과 황금 츄르를 드래그나 1·2·3·4 키로 베고 폭탄은 피하세요."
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
          aria-labelledby="donut-guide-title"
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
            <h2 id="donut-guide-title" className="mt-2.5 text-2xl font-black">
              냥냥 도넛 슬라이스
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-200">
              <li>
                <strong className="text-white">키보드 조작 (1·2·3·4):</strong>{" "}
                화면을 4개 세로 구역으로 나눠{" "}
                <span className="font-mono text-amber-300">1</span>(좌측),{" "}
                <span className="font-mono text-amber-300">2</span>(중좌),{" "}
                <span className="font-mono text-amber-300">3</span>(중우),{" "}
                <span className="font-mono text-amber-300">4</span>(우측) 키를
                누르면 해당 영역이 밝게 빛나며 타깃을 베어냅니다. (연타 방지
                적용)
              </li>
              <li>
                <strong className="text-white">마우스·터치 조작:</strong>{" "}
                스테이지 위를 빠르게 드래그해도 직접 슬라이스할 수 있습니다.
              </li>
              <li>
                <strong className="text-amber-300">점수 &amp; 주의:</strong>{" "}
                도넛 +120, 황금 츄르 +220(콤보 보너스). 폭탄을 베거나 도넛을
                놓치면 ♥가 줄어듭니다.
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
