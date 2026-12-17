"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type PlatformKind = "normal" | "fragile" | "spike";

type Platform = {
  id: number;
  x: number; // 왼쪽 기준 % (0 ~ 76)
  y: number; // 위쪽 기준 % (0 ~ 100)
  width: number; // % 단위 폭
  kind: PlatformKind;
  used?: boolean;
};

const PLAYER_Y = 22;
const PLATFORM_WIDTH = 24;

function makePlatform(id: number, y: number, seedHint = 0): Platform {
  const r = Math.random();
  let kind: PlatformKind = "normal";
  if (seedHint > 2 && r > 0.78) {
    kind = "spike";
  } else if (r > 0.56) {
    kind = "fragile";
  }
  const x = Math.floor(6 + Math.random() * (94 - PLATFORM_WIDTH - 6));
  return { id, x, y, width: PLATFORM_WIDTH, kind };
}

export default function CatJump() {
  const [phase, setPhase] = useState<"title" | "play" | "over">("title");
  const [playerX, setPlayerX] = useState(50);
  const [hp, setHp] = useState(3);
  const [depth, setDepth] = useState(0);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [statusMsg, setStatusMsg] = useState("");

  const playerXRef = useRef(50);
  const moveDirRef = useRef<-1 | 0 | 1>(0);
  const hpRef = useRef(3);
  const comboRef = useRef(0);
  const depthRef = useRef(0);
  const platformsRef = useRef<Platform[]>([]);
  const nextIdRef = useRef(100);
  const lastLandedIdRef = useRef<number | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem("cat_jump_best");
    if (saved) setBest(Number(saved) || 0);
  }, []);

  const flashMsg = useCallback((msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => {
      setStatusMsg((prev) => (prev === msg ? "" : prev));
    }, 1100);
  }, []);

  const startGame = useCallback(() => {
    const initial: Platform[] = [
      { id: 1, x: 38, y: 34, width: PLATFORM_WIDTH, kind: "normal" },
      { id: 2, x: 16, y: 54, width: PLATFORM_WIDTH, kind: "normal" },
      { id: 3, x: 58, y: 74, width: PLATFORM_WIDTH, kind: "fragile" },
      { id: 4, x: 24, y: 94, width: PLATFORM_WIDTH, kind: "normal" },
    ];
    playerXRef.current = 50;
    moveDirRef.current = 0;
    hpRef.current = 3;
    comboRef.current = 0;
    depthRef.current = 0;
    lastLandedIdRef.current = null;
    platformsRef.current = initial;

    setPlayerX(50);
    setHp(3);
    setCombo(0);
    setDepth(0);
    setPlatforms(initial);
    setStatusMsg("");
    setPhase("play");
  }, []);

  useEffect(() => {
    if (phase !== "play") return;

    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(40, now - last) / 16.67;
      last = now;

      // 좌우 이동
      let nextX = playerXRef.current + moveDirRef.current * 1.45 * dt;
      nextX = Math.max(6, Math.min(94, nextX));
      playerXRef.current = nextX;
      setPlayerX(nextX);

      // 발판 상승(고양이가 아래로 내려가는 느낌)
      const speed = 0.62 + Math.min(0.85, depthRef.current * 0.008);
      let updated = platformsRef.current
        .map((p) => ({ ...p, y: p.y - speed * dt }))
        .filter((p) => p.y > -8);

      // 발판 착지 판정
      for (const p of updated) {
        if (p.used) continue;
        const withinY = Math.abs(p.y - PLAYER_Y) < 2.4;
        const withinX = nextX >= p.x - 3 && nextX <= p.x + p.width + 3;

        if (withinY && withinX && lastLandedIdRef.current !== p.id) {
          lastLandedIdRef.current = p.id;
          if (p.kind === "spike") {
            comboRef.current = 0;
            setCombo(0);
            hpRef.current = Math.max(0, hpRef.current - 1);
            setHp(hpRef.current);
            flashMsg("🌵 가시 발판! 체력 -1");
            if (hpRef.current <= 0) {
              setPhase("over");
              return;
            }
          } else {
            const nextCombo = comboRef.current + 1;
            const bonus = Math.floor(nextCombo / 4);
            const gain = 1 + bonus;
            comboRef.current = nextCombo;
            setCombo(nextCombo);
            depthRef.current += gain;
            setDepth(depthRef.current);

            if (p.kind === "fragile") {
              p.used = true;
              flashMsg("💥 부서지는 발판!");
            }
          }
        }
      }

      updated = updated.filter((p) => !p.used);

      // 새 발판 생성
      const lowestY = updated.reduce((max, p) => Math.max(max, p.y), 0);
      if (lowestY < 86) {
        const id = nextIdRef.current++;
        updated.push(makePlatform(id, 102, depthRef.current));
      }

      platformsRef.current = updated;
      setPlatforms(updated);
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, flashMsg]);

  useEffect(() => {
    if (phase === "over" && depth > best) {
      setBest(depth);
      localStorage.setItem("cat_jump_best", String(depth));
    }
  }, [phase, depth, best]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (phase !== "play") {
        if (!e.repeat && (k === "enter" || k === " ")) {
          e.preventDefault();
          startGame();
        }
        return;
      }
      if (k === "arrowleft" || k === "a") {
        e.preventDefault();
        moveDirRef.current = -1;
      } else if (k === "arrowright" || k === "d") {
        e.preventDefault();
        moveDirRef.current = 1;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (
        ((k === "arrowleft" || k === "a") && moveDirRef.current === -1) ||
        ((k === "arrowright" || k === "d") && moveDirRef.current === 1)
      ) {
        moveDirRef.current = 0;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [phase, startGame]);

  return (
    <div className="mx-auto flex max-w-md flex-col gap-3 p-4 select-none">
      {/* 상단 HUD */}
      <div className="flex items-center justify-between rounded-2xl bg-sky-50 px-4 py-3 text-sm font-bold text-slate-800 shadow-xs">
        <span>{"❤️".repeat(hp) || "💔"}</span>
        <span className="text-base text-indigo-600">📏 {depth}m</span>
        <span>👑 {best}m</span>
      </div>

      {/* 상태 바 */}
      <div className="flex min-h-6 items-center justify-between px-1 text-xs font-bold">
        <span className="text-slate-500">
          일반 · 짝발판(부서짐) · 가시 주의
        </span>
        {combo >= 2 && (
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-800">
            🔥 {combo} COMBO
          </span>
        )}
        {statusMsg && <span className="text-rose-600">{statusMsg}</span>}
      </div>

      {/* 하강 스테이지 */}
      <div className="relative h-72 w-full overflow-hidden rounded-3xl border-2 border-slate-900/10 bg-gradient-to-b from-sky-100 via-indigo-50 to-pink-100 shadow-md">
        {/* 고양이 */}
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full text-3xl"
          style={{ left: `${playerX}%`, top: `${PLAYER_Y}%` }}
        >
          🐱
        </div>

        {/* 발판들 */}
        {platforms.map((p) => {
          const styleMap: Record<PlatformKind, string> = {
            normal: "bg-white border-slate-800 text-slate-800",
            fragile:
              "bg-amber-200 border-amber-700 text-amber-950 border-dashed",
            spike: "bg-rose-400 border-rose-900 text-white",
          };
          const labelMap: Record<PlatformKind, string> = {
            normal: "🐾",
            fragile: "💥",
            spike: "🌵",
          };
          return (
            <div
              key={p.id}
              className={`pointer-events-none absolute flex h-4 -translate-y-1/2 items-center justify-center rounded-full border-2 text-[10px] font-bold shadow-2xs ${styleMap[p.kind]}`}
              style={{ left: `${p.x}%`, top: `${p.y}%`, width: `${p.width}%` }}
            >
              {labelMap[p.kind]}
            </div>
          );
        })}

        {/* 시작 / 종료 오버레이 */}
        {phase !== "play" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-900/55 p-4 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-extrabold">
              {phase === "title" ? "냥 점프 대모험!" : "모험 종료!"}
            </div>
            <p className="text-xs text-slate-200">
              {phase === "title"
                ? "좌우로 움직여 일반 발판을 밟고 내려가세요! 가시 발판은 피하세요."
                : `도달 깊이: ${depth}m (최고 기록: ${best}m)`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-indigo-500 px-6 py-2.5 text-sm font-extrabold text-white shadow-md hover:bg-indigo-600"
            >
              {phase === "title" ? "▶ 게임 시작" : "↻ 다시 도전"}
            </button>
          </div>
        )}
      </div>

      {/* 좌우 조작 버튼 */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            moveDirRef.current = -1;
          }}
          onPointerUp={() => {
            if (moveDirRef.current === -1) moveDirRef.current = 0;
          }}
          onPointerLeave={() => {
            if (moveDirRef.current === -1) moveDirRef.current = 0;
          }}
          onPointerCancel={() => {
            if (moveDirRef.current === -1) moveDirRef.current = 0;
          }}
          className="rounded-2xl bg-slate-200 py-3.5 text-sm font-extrabold text-slate-800 active:bg-slate-300"
        >
          ◀ 왼쪽 (A / ←)
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            moveDirRef.current = 1;
          }}
          onPointerUp={() => {
            if (moveDirRef.current === 1) moveDirRef.current = 0;
          }}
          onPointerLeave={() => {
            if (moveDirRef.current === 1) moveDirRef.current = 0;
          }}
          onPointerCancel={() => {
            if (moveDirRef.current === 1) moveDirRef.current = 0;
          }}
          className="rounded-2xl bg-slate-200 py-3.5 text-sm font-extrabold text-slate-800 active:bg-slate-300"
        >
          오른쪽 (D / →) ▶
        </button>
      </div>
    </div>
  );
}
