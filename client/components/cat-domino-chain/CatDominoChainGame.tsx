"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

type Phase = "title" | "play" | "over";
type TileType = "empty" | "cat" | "gold" | "bomb";
type CatId = "cheese" | "black" | "cream" | "calico";
type ToastKind = "chain" | "bonus" | "bomb" | "rule";

interface DominoTile {
  id: number;
  type: TileType;
  locked: boolean;
  fallen: boolean;
  tilt: number;
}

interface CatCharacter {
  id: CatId;
  name: string;
  perk: string;
  accent: string;
  zoneHalfWidth: number;
  scoreMult: number;
}

interface ToastState {
  id: number;
  kind: ToastKind;
  text: string;
}

const RAIL_COUNT = 8;
const MAX_SWAPS_PER_ROUND = 2;
const BEST_STORAGE_KEY = "cat_domino_chain_best_v3";
const GUIDE_STORAGE_KEY = "cat_domino_chain_hide_guide_v3";

const CATS: CatCharacter[] = [
  {
    id: "cheese",
    name: "치즈냥",
    perk: "기본 1.0x · 안정 연쇄",
    accent: "border-amber-300 bg-amber-400/20 text-amber-200",
    zoneHalfWidth: 11,
    scoreMult: 1.0,
  },
  {
    id: "black",
    name: "깜냥",
    perk: "폭탄/잠금 1.25x · 공격형",
    accent: "border-[#C4B2FF] bg-[#6D3DF5]/30 text-[#EFE9FF]",
    zoneHalfWidth: 10,
    scoreMult: 1.25,
  },
  {
    id: "cream",
    name: "크림냥",
    perk: "골든존 +5% · 타이밍 특화",
    accent: "border-cyan-200 bg-cyan-400/20 text-cyan-100",
    zoneHalfWidth: 16,
    scoreMult: 1.05,
  },
  {
    id: "calico",
    name: "삼색냥",
    perk: "완주 +250 · 1.15x",
    accent: "border-[#FF7AB8] bg-[#FF3D9A]/25 text-pink-100",
    zoneHalfWidth: 12,
    scoreMult: 1.15,
  },
];

function createPuzzleRail(stage: number, seed: number): DominoTile[] {
  const tiles: DominoTile[] = [];
  for (let i = 0; i < RAIL_COUNT; i++) {
    const hash = (stage * 7 + seed * 13 + i * 5) % 11;
    let type: TileType = "cat";
    let locked = false;

    if (i === 0) {
      type = "cat";
    } else if (hash <= 2) {
      type = "empty";
    } else if (hash === 3 || (stage >= 2 && i === 5 && hash % 2 === 1)) {
      type = "bomb";
    } else if (hash >= 8) {
      type = "gold";
    }

    if (i > 0 && i < RAIL_COUNT - 1 && (i + stage + seed) % 3 === 0) {
      locked = true;
      if (type === "empty") type = "cat";
    }

    tiles.push({ id: i + 1, type, locked, fallen: false, tilt: 0 });
  }
  return tiles;
}

function getToastStyle(kind: ToastKind) {
  switch (kind) {
    case "bonus":
      return "border-amber-300 bg-amber-400/20 text-amber-200 shadow-[0_0_22px_rgba(251,191,36,0.35)]";
    case "chain":
      return "border-[#FF7AB8] bg-[#FF3D9A]/25 text-pink-100 shadow-[0_0_18px_rgba(255,61,154,0.3)]";
    case "bomb":
      return "border-rose-400 bg-rose-600/35 text-rose-100 shadow-[0_0_22px_rgba(225,29,72,0.45)]";
    case "rule":
      return "border-cyan-300 bg-cyan-500/20 text-cyan-100";
  }
}

export default function CatDominoChainGame() {
  const [phase, setPhase] = useState<Phase>("title");
  const [stage, setStage] = useState(1);
  const [catId, setCatId] = useState<CatId>("cheese");
  const [rail, setRail] = useState<DominoTile[]>(() => createPuzzleRail(1, 1));
  const [selectedTool, setSelectedTool] = useState<"cat" | "gold">("cat");
  const [swapsLeft, setSwapsLeft] = useState(MAX_SWAPS_PER_ROUND);
  const [isRolling, setIsRolling] = useState(false);

  // 타이밍 커서 (0~100%)
  const [cursorX, setCursorX] = useState(50);
  const [freezeLeft, setFreezeLeft] = useState(0);

  // 아이템 충전 횟수
  const [magnetCount, setMagnetCount] = useState(1);
  const [wrenchCount, setWrenchCount] = useState(1);
  const [freezeCount, setFreezeCount] = useState(1);

  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [lives, setLives] = useState(3);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [shake, setShake] = useState(false);

  const [showGuide, setShowGuide] = useState(false);
  const [hideGuideAgain, setHideGuideAgain] = useState(false);
  const [pausedByGuide, setPausedByGuide] = useState(false);

  const railRef = useRef<DominoTile[]>(rail);
  const swapsRef = useRef(MAX_SWAPS_PER_ROUND);
  const rollingRef = useRef(false);
  const cursorRef = useRef(50);
  const cursorDirRef = useRef<1 | -1>(1);
  const freezeRef = useRef(0);
  const stageRef = useRef(1);
  const scoreRef = useRef(0);
  const livesRef = useRef(3);
  const seedRef = useRef(2);
  const timersRef = useRef<number[]>([]);
  const toastSeqRef = useRef(1);

  const activeCat = useMemo(
    () => CATS.find((c) => c.id === catId) ?? CATS[0],
    [catId],
  );

  // 스테이지별 두뇌 조건 (교체 제한 규칙)
  const stageRuleText = useMemo(() => {
    const mode = stage % 3;
    if (mode === 1) return "조건: 폭탄 인접 칸은 직접 교체 불가";
    if (mode === 2) return "조건: 황금 도미노는 잠금 해제 후에만 교체 가능";
    return "조건: 1·8번 칸 고정 · 남은 교체 횟수 계산 필수";
  }, [stage]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }, []);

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
    return () => clearTimers();
  }, [clearTimers]);

  const triggerToast = useCallback((kind: ToastKind, text: string) => {
    const id = toastSeqRef.current++;
    setToast({ id, kind, text });
    const t = window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 1400);
    timersRef.current.push(t);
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

  // 타이밍 커서 루프
  useEffect(() => {
    if (phase !== "play" || pausedByGuide) return;
    let raf = 0;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;

      let freeze = freezeRef.current;
      if (freeze > 0) {
        freeze = Math.max(0, freeze - dt);
        freezeRef.current = freeze;
        setFreezeLeft(Number(freeze.toFixed(1)));
      }

      const speed = (freeze > 0 ? 32 : 76) + Math.min(44, stageRef.current * 6);
      let nextX = cursorRef.current + cursorDirRef.current * speed * dt;
      if (nextX >= 92) {
        nextX = 92;
        cursorDirRef.current = -1;
      } else if (nextX <= 8) {
        nextX = 8;
        cursorDirRef.current = 1;
      }
      cursorRef.current = nextX;
      setCursorX(nextX);

      raf = window.requestAnimationFrame(step);
    };

    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [phase, pausedByGuide]);

  const startGame = useCallback(() => {
    clearTimers();
    rollingRef.current = false;
    stageRef.current = 1;
    scoreRef.current = 0;
    livesRef.current = 3;
    swapsRef.current = MAX_SWAPS_PER_ROUND;
    freezeRef.current = 0;

    const fresh = createPuzzleRail(1, seedRef.current++);
    railRef.current = fresh;

    setStage(1);
    setScore(0);
    setLives(3);
    setSwapsLeft(MAX_SWAPS_PER_ROUND);
    setFreezeLeft(0);
    setMagnetCount(1);
    setWrenchCount(1);
    setFreezeCount(1);
    setRail(fresh);
    setIsRolling(false);
    setToast(null);
    setPausedByGuide(false);
    setPhase("play");
  }, [clearTimers]);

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

  const canSwapTile = useCallback(
    (index: number, currentRail: DominoTile[], tool: "cat" | "gold") => {
      const tile = currentRail[index];
      if (!tile) return { ok: false, reason: "잘못된 칸입니다." };
      if (swapsRef.current <= 0) {
        return {
          ok: false,
          reason: "이번 라운드 교체 횟수를 모두 썼어요! 아이템을 쓰세요.",
        };
      }
      if (tile.locked) {
        return {
          ok: false,
          reason: "자물쇠 도미노는 [해제 스패너]로 먼저 푸세요.",
        };
      }
      const mode = stageRef.current % 3;
      if (mode === 1) {
        const nearBomb =
          currentRail[index - 1]?.type === "bomb" ||
          currentRail[index + 1]?.type === "bomb";
        if (nearBomb) {
          return { ok: false, reason: "폭탄 인접 칸은 직접 교체할 수 없어요." };
        }
      } else if (mode === 2 && tool === "gold" && tile.type === "bomb") {
        return {
          ok: false,
          reason: "폭탄 위에는 황금 도미노를 바로 덮을 수 없어요.",
        };
      } else if (mode === 0 && (index === 0 || index === RAIL_COUNT - 1)) {
        return {
          ok: false,
          reason: "1번·8번 시작/끝 도미노는 고정되어 있어요.",
        };
      }
      return { ok: true, reason: "" };
    },
    [],
  );

  const handleTileClick = useCallback(
    (index: number) => {
      if (phase !== "play" || pausedByGuide || rollingRef.current) return;
      const check = canSwapTile(index, railRef.current, selectedTool);
      if (!check.ok) {
        triggerToast("rule", check.reason);
        return;
      }

      const nextRail = railRef.current.map((t, i) => {
        if (i !== index) return t;
        const nextType: TileType =
          t.type === "empty"
            ? selectedTool
            : t.type === "bomb"
              ? selectedTool
              : "empty";
        return { ...t, type: nextType };
      });
      railRef.current = nextRail;
      setRail(nextRail);

      swapsRef.current -= 1;
      setSwapsLeft(swapsRef.current);
    },
    [canSwapTile, pausedByGuide, phase, selectedTool, triggerToast],
  );

  // 아이템 사용
  const useMagnetItem = useCallback(() => {
    if (
      phase !== "play" ||
      pausedByGuide ||
      rollingRef.current ||
      magnetCount <= 0
    )
      return;
    const emptyIdx = railRef.current.findIndex((t) => t.type === "empty");
    if (emptyIdx === -1) {
      triggerToast("rule", "채울 빈칸이 없어요.");
      return;
    }
    const next = railRef.current.map((t, i) =>
      i === emptyIdx ? { ...t, type: "gold" as TileType, locked: false } : t,
    );
    railRef.current = next;
    setRail(next);
    setMagnetCount((c) => c - 1);
    triggerToast("bonus", `자석 츄르! ${emptyIdx + 1}번 칸 황금 도미노 장착`);
  }, [magnetCount, pausedByGuide, phase, triggerToast]);

  const useWrenchItem = useCallback(() => {
    if (
      phase !== "play" ||
      pausedByGuide ||
      rollingRef.current ||
      wrenchCount <= 0
    )
      return;
    const lockIdx = railRef.current.findIndex((t) => t.locked);
    if (lockIdx === -1) {
      triggerToast("rule", "해제할 자물쇠 칸이 없어요.");
      return;
    }
    const next = railRef.current.map((t, i) =>
      i === lockIdx ? { ...t, locked: false } : t,
    );
    railRef.current = next;
    setRail(next);
    setWrenchCount((c) => c - 1);
    triggerToast("chain", `해제 스패너! ${lockIdx + 1}번 자물쇠 해제`);
  }, [pausedByGuide, phase, triggerToast, wrenchCount]);

  const useFreezeItem = useCallback(() => {
    if (phase !== "play" || pausedByGuide || freezeCount <= 0) return;
    freezeRef.current = 3.0;
    setFreezeLeft(3.0);
    setFreezeCount((c) => c - 1);
    triggerToast("rule", "타임 프리즈! 타이밍 커서 감속(3초)");
  }, [freezeCount, pausedByGuide, phase, triggerToast]);

  const pushChain = useCallback(() => {
    if (phase !== "play" || pausedByGuide || rollingRef.current) return;
    rollingRef.current = true;
    setIsRolling(true);

    const isGoldenTiming =
      Math.abs(cursorRef.current - 50) <= activeCat.zoneHalfWidth;
    const timingMult = isGoldenTiming ? 1.5 : 0.75;
    const stepDelay = isGoldenTiming ? 95 : 155;

    triggerToast(
      isGoldenTiming ? "bonus" : "rule",
      isGoldenTiming ? "GOLDEN TIMING! 연쇄 1.5x" : "타이밍 빗나감 (0.75x)",
    );

    const snapshot = railRef.current.map((t) => ({
      ...t,
      fallen: false,
      tilt: 0,
    }));
    railRef.current = snapshot;
    setRail(snapshot);

    let chainCount = 0;
    let gained = 0;

    for (let i = 0; i < RAIL_COUNT; i++) {
      const t = window.setTimeout(() => {
        const tile = railRef.current[i];
        if (!tile) return;

        if (tile.type === "empty") {
          finish(false, `${i + 1}번 빈칸에서 체인 중단!`);
          return;
        }

        const updated = railRef.current.map((item, idx) =>
          idx === i ? { ...item, fallen: true, tilt: 72 } : item,
        );
        railRef.current = updated;
        setRail(updated);

        if (tile.type === "bomb") {
          setShake(true);
          const s = window.setTimeout(() => setShake(false), 320);
          timersRef.current.push(s);
          finish(false, "폭탄 도미노 폭발! (-1♥)");
          return;
        }

        chainCount += 1;
        const base = tile.type === "gold" ? 190 : 100;
        gained += Math.round(
          (base + chainCount * 25) * activeCat.scoreMult * timingMult,
        );

        if (i === RAIL_COUNT - 1) {
          const finishBonus =
            (260 * stageRef.current + (activeCat.id === "calico" ? 250 : 0)) *
            (isGoldenTiming ? 1.2 : 1);
          gained += Math.round(finishBonus);
          finish(true, `연쇄 완주! +${gained}점`);
        }
      }, i * stepDelay);

      timersRef.current.push(t);
    }

    function finish(cleared: boolean, msg: string) {
      for (const id of timersRef.current) window.clearTimeout(id);
      timersRef.current = [];

      const nextScore = scoreRef.current + gained;
      scoreRef.current = nextScore;
      setScore(nextScore);
      saveBest(nextScore);
      triggerToast(cleared ? "bonus" : "bomb", msg);

      if (cleared) {
        const nextStage = stageRef.current + 1;
        stageRef.current = nextStage;
        const nextTimer = window.setTimeout(() => {
          rollingRef.current = false;
          setIsRolling(false);
          setStage(nextStage);
          swapsRef.current = MAX_SWAPS_PER_ROUND;
          setSwapsLeft(MAX_SWAPS_PER_ROUND);
          const nextRail = createPuzzleRail(nextStage, seedRef.current++);
          railRef.current = nextRail;
          setRail(nextRail);
          if (nextStage % 2 === 0) {
            setMagnetCount((c) => c + 1);
            setWrenchCount((c) => c + 1);
          }
        }, 650);
        timersRef.current.push(nextTimer);
        return;
      }

      const nextLives = livesRef.current - 1;
      livesRef.current = nextLives;
      setLives(nextLives);
      if (nextLives <= 0) {
        rollingRef.current = false;
        setIsRolling(false);
        setPhase("over");
        return;
      }

      const resetTimer = window.setTimeout(() => {
        rollingRef.current = false;
        setIsRolling(false);
        swapsRef.current = MAX_SWAPS_PER_ROUND;
        setSwapsLeft(MAX_SWAPS_PER_ROUND);
        const resetRail = railRef.current.map((t) => ({
          ...t,
          fallen: false,
          tilt: 0,
        }));
        railRef.current = resetRail;
        setRail(resetRail);
      }, 650);
      timersRef.current.push(resetTimer);
    }
  }, [activeCat, pausedByGuide, phase, saveBest, triggerToast]);

  useEffect(() => {
    if (showGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || phase !== "play") return;
      if (e.code === "Space" || e.key === "Enter") {
        e.preventDefault();
        pushChain();
        return;
      }
      const num = Number(e.key);
      if (num >= 1 && num <= RAIL_COUNT) {
        e.preventDefault();
        handleTileClick(num - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleTileClick, phase, pushChain, showGuide]);

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-black px-3 py-2 text-white select-none">
      <style>{`
        @keyframes dominoMindShake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-7px); }
          50% { transform: translateX(7px); }
          75% { transform: translateX(-4px); }
        }
        .domino-mind-shake {
          animation: dominoMindShake 0.32s ease-in-out;
        }
      `}</style>

      <header className="mx-auto flex h-[64px] w-full max-w-xl shrink-0 items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-950 px-3.5 text-sm font-bold sm:h-[76px] sm:text-base">
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-[#6D3DF5]/25 px-2.5 py-1 text-[#D6C8FF]">
            도미노 체인
          </span>
          <span className="text-cyan-300">S{stage}</span>
          <span className="font-mono text-amber-300">{score}점</span>
          <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-xs text-[#FF7AB8]">
            SW {swapsLeft}
          </span>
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

      <main className="mx-auto mt-2 flex min-h-0 w-full max-w-xl flex-1 flex-col justify-between gap-2 rounded-3xl border-2 border-[#6D3DF5]/65 bg-slate-950 p-3">
        {/* 조건 배너 + 토스트 */}
        <div className="relative rounded-2xl border border-[#6D3DF5]/40 bg-[#6D3DF5]/12 px-3 py-1.5 text-center text-xs font-extrabold text-[#EFE9FF] sm:text-sm">
          {pausedByGuide ? "룰 확인 중 (일시정지)" : stageRuleText}
          {toast && (
            <div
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

        {/* 고양이 캐릭터 4마리 선택 바 */}
        <div className="grid grid-cols-4 gap-1.5">
          {CATS.map((cat) => {
            const active = cat.id === catId;
            return (
              <button
                key={cat.id}
                type="button"
                disabled={isRolling}
                onClick={() => setCatId(cat.id)}
                className={[
                  "rounded-xl border px-2 py-1.5 text-left transition",
                  active
                    ? `${cat.accent} ring-2 ring-white/70`
                    : "border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-600",
                ].join(" ")}
              >
                <div className="text-xs font-black">{cat.name}</div>
                <div className="truncate text-[10px] opacity-85">
                  {cat.perk}
                </div>
              </button>
            );
          })}
        </div>

        {/* 타이밍 게이지 */}
        <div className="relative h-7 w-full overflow-hidden rounded-full border border-slate-700 bg-slate-900">
          <div
            style={{
              left: `${50 - activeCat.zoneHalfWidth}%`,
              width: `${activeCat.zoneHalfWidth * 2}%`,
            }}
            className="absolute inset-y-0 bg-amber-300/35 border-x-2 border-amber-300"
          />
          <div
            style={{ left: `${cursorX}%` }}
            className="absolute inset-y-0 w-2 -translate-x-1/2 rounded-full bg-cyan-300 shadow-[0_0_12px_rgba(103,232,249,0.95)]"
          />
          <div className="relative z-10 flex h-full items-center justify-between px-3 text-[11px] font-black text-slate-200">
            <span>GOLDEN TIMING (1.5x)</span>
            {freezeLeft > 0 && (
              <span className="text-cyan-200">FREEZE {freezeLeft}s</span>
            )}
          </div>
        </div>

        {/* 도미노 레일 */}
        <section
          className={[
            "relative flex min-h-0 flex-1 flex-col justify-end rounded-3xl border border-slate-800 bg-gradient-to-b from-slate-900/70 via-slate-950 to-[#180d35] p-2.5",
            shake ? "domino-mind-shake border-rose-500" : "",
          ].join(" ")}
        >
          <div className="grid grid-cols-8 items-end gap-1.5 border-b-4 border-[#6D3DF5] pb-2 pt-8">
            {rail.map((tile, idx) => (
              <button
                key={tile.id}
                type="button"
                disabled={isRolling}
                onClick={() => handleTileClick(idx)}
                className="group relative flex h-32 flex-col items-center justify-end focus:outline-none"
              >
                <span className="mb-1 font-mono text-[10px] text-slate-400">
                  {idx + 1}
                </span>
                {tile.locked && (
                  <span className="mb-0.5 rounded bg-slate-800 px-1 py-0.5 text-[9px] font-black text-amber-300">
                    LOCK
                  </span>
                )}
                {tile.type === "empty" ? (
                  <div className="flex h-16 w-full items-center justify-center rounded-lg border-2 border-dashed border-slate-600 bg-slate-900/60 text-[10px] font-bold text-slate-400 group-hover:border-amber-300">
                    빈칸
                  </div>
                ) : (
                  <div
                    style={{
                      transform: `rotate(${tile.fallen ? tile.tilt : 0}deg)`,
                      transformOrigin: "bottom center",
                    }}
                    className={[
                      "flex h-20 w-full flex-col items-center justify-between rounded-lg border-2 py-1.5 text-[10px] font-black transition-transform duration-150",
                      tile.type === "bomb"
                        ? "border-rose-300 bg-rose-600 text-white"
                        : tile.type === "gold"
                          ? "border-white bg-amber-300 text-slate-950"
                          : "border-cyan-200 bg-[#FF3D9A] text-white",
                    ].join(" ")}
                  >
                    <span>
                      {tile.type === "bomb"
                        ? "💣"
                        : tile.type === "gold"
                          ? "★"
                          : "🐱"}
                    </span>
                    <span className="h-1 w-4 rounded-full bg-current opacity-60" />
                  </div>
                )}
              </button>
            ))}
          </div>
        </section>

        {/* 아이템 3종 */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            disabled={isRolling || magnetCount <= 0}
            onClick={useMagnetItem}
            className="rounded-xl border border-amber-300/60 bg-slate-900 py-2 text-xs font-black text-amber-200 disabled:opacity-40"
          >
            자석 츄르 ({magnetCount})
          </button>
          <button
            type="button"
            disabled={isRolling || wrenchCount <= 0}
            onClick={useWrenchItem}
            className="rounded-xl border border-cyan-300/60 bg-slate-900 py-2 text-xs font-black text-cyan-200 disabled:opacity-40"
          >
            해제 스패너 ({wrenchCount})
          </button>
          <button
            type="button"
            disabled={freezeCount <= 0}
            onClick={useFreezeItem}
            className="rounded-xl border border-[#FF7AB8]/60 bg-slate-900 py-2 text-xs font-black text-pink-200 disabled:opacity-40"
          >
            타임 프리즈 ({freezeCount})
          </button>
        </div>

        {/* 교체 도구 + 밀기 */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedTool("cat")}
            className={[
              "rounded-xl border py-2.5 text-xs font-black",
              selectedTool === "cat"
                ? "border-cyan-200 bg-[#FF3D9A] text-white"
                : "border-slate-700 bg-slate-900 text-slate-200",
            ].join(" ")}
          >
            🐱 냥이 장착
          </button>
          <button
            type="button"
            onClick={() => setSelectedTool("gold")}
            className={[
              "rounded-xl border py-2.5 text-xs font-black",
              selectedTool === "gold"
                ? "border-white bg-amber-300 text-slate-950"
                : "border-slate-700 bg-slate-900 text-slate-200",
            ].join(" ")}
          >
            ★ 황금 장착
          </button>
          <button
            type="button"
            disabled={isRolling}
            onClick={pushChain}
            className="rounded-xl bg-[#6D3DF5] py-2.5 text-xs font-black text-white hover:bg-[#5b2ee0] disabled:opacity-40"
          >
            ▶ 밀기 (Space)
          </button>
        </div>
      </main>

      {(phase === "title" || phase === "over") && !showGuide && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
          <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-slate-700 bg-slate-950 p-5 text-center text-white shadow-2xl">
            <div className="text-2xl font-black">
              {phase === "title" ? "냥냥 도미노 체인" : "체인 종료!"}
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
              {phase === "title"
                ? "스테이지별 교체 조건과 골든 타이밍을 계산해 아이템·고양이 조합으로 완주하세요."
                : `스테이지 ${stage} · 최종 ${score}점 · 최고 ${Math.max(best, score)}점`}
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
          aria-labelledby="domino-mind-guide"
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
            <h2 id="domino-mind-guide" className="mt-2.5 text-2xl font-black">
              냥냥 도미노 체인 (두뇌판)
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-200">
              <li>
                <strong className="text-white">조건부 교체:</strong> 라운드당
                교체는 2번만 가능하며, 잠금(`LOCK`)이나 스테이지별 제한 조건이
                걸린 칸은 직접 못 바꿉니다.
              </li>
              <li>
                <strong className="text-amber-300">타이밍 &amp; 고양이:</strong>{" "}
                커서가 황금존에 있을 때 `Space`/밀기를 누르면 1.5x 연쇄! 고양이
                4마리마다 특성이 다릅니다.
              </li>
              <li>
                <strong className="text-cyan-300">아이템:</strong> 자석
                츄르(빈칸 황금화), 해제 스패너(잠금 해제), 타임 프리즈(3초
                감속)를 전략적으로 쓰세요.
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
