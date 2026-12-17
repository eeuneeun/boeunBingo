"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type FishItem = {
  id: string;
  name: string;
  emoji: string;
  score: number;
  speed: number;
  zoneWidth: number;
  rarity: "일반" | "희귀" | "전설" | "꽝";
};

const FISH_POOL: FishItem[] = [
  {
    id: "sardine",
    name: "은빛 멸치",
    emoji: "🐟",
    score: 10,
    speed: 1.1,
    zoneWidth: 28,
    rarity: "일반",
  },
  {
    id: "mackerel",
    name: "통통 고등어",
    emoji: "🐠",
    score: 20,
    speed: 1.4,
    zoneWidth: 24,
    rarity: "일반",
  },
  {
    id: "puffer",
    name: "빵빵 복어",
    emoji: "🐡",
    score: 35,
    speed: 1.75,
    zoneWidth: 20,
    rarity: "희귀",
  },
  {
    id: "octopus",
    name: "문어 아저씨",
    emoji: "🐙",
    score: 50,
    speed: 2.0,
    zoneWidth: 17,
    rarity: "희귀",
  },
  {
    id: "golden",
    name: "전설의 황금고래",
    emoji: "🐳",
    score: 100,
    speed: 2.4,
    zoneWidth: 13,
    rarity: "전설",
  },
  {
    id: "boot",
    name: "낡은 장화",
    emoji: "🥾",
    score: -5,
    speed: 1.3,
    zoneWidth: 26,
    rarity: "꽝",
  },
];

const GAME_SECONDS = 60;

function pickRandomFish(): FishItem {
  const r = Math.random();
  if (r < 0.32) return FISH_POOL[0];
  if (r < 0.6) return FISH_POOL[1];
  if (r < 0.78) return FISH_POOL[2];
  if (r < 0.9) return FISH_POOL[3];
  if (r < 0.96) return FISH_POOL[4];
  return FISH_POOL[5];
}

export default function CatFish() {
  const [phase, setPhase] = useState<"title" | "play" | "over">("title");
  const [timeLeft, setTimeLeft] = useState(GAME_SECONDS);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [targetFish, setTargetFish] = useState<FishItem>(FISH_POOL[0]);
  const [zoneStart, setZoneStart] = useState(36);
  const [cursor, setCursor] = useState(50);
  const [caughtIds, setCaughtIds] = useState<string[]>([]);
  const [lastCatch, setLastCatch] = useState<{
    text: string;
    ok: boolean;
  } | null>(null);

  const dirRef = useRef(1);
  const cursorRef = useRef(50);
  const fishRef = useRef<FishItem>(FISH_POOL[0]);
  const zoneStartRef = useRef(36);

  useEffect(() => {
    const saved = localStorage.getItem("cat_fish_best");
    if (saved) setBest(Number(saved) || 0);
  }, []);

  const spawnNext = useCallback(() => {
    const next = pickRandomFish();
    const start = Math.floor(15 + Math.random() * (70 - next.zoneWidth));
    fishRef.current = next;
    zoneStartRef.current = start;
    setTargetFish(next);
    setZoneStart(start);
  }, []);

  const startGame = useCallback(() => {
    setScore(0);
    setCombo(0);
    setTimeLeft(GAME_SECONDS);
    setCaughtIds([]);
    setLastCatch(null);
    cursorRef.current = 50;
    setCursor(50);
    spawnNext();
    setPhase("play");
  }, [spawnNext]);

  // 타이머
  useEffect(() => {
    if (phase !== "play") return;
    const id = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          setPhase("over");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [phase]);

  // 최고 기록 저장
  useEffect(() => {
    if (phase === "over" && score > best) {
      setBest(score);
      localStorage.setItem("cat_fish_best", String(score));
    }
  }, [phase, score, best]);

  // 찌 게이지 왕복 애니메이션
  useEffect(() => {
    if (phase !== "play") return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(40, now - last) / 16.67;
      last = now;
      let next =
        cursorRef.current + dirRef.current * fishRef.current.speed * dt;
      if (next >= 96) {
        next = 96;
        dirRef.current = -1;
      } else if (next <= 4) {
        next = 4;
        dirRef.current = 1;
      }
      cursorRef.current = next;
      setCursor(next);
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  const reelIn = useCallback(() => {
    if (phase !== "play") return;
    const fish = fishRef.current;
    const start = zoneStartRef.current;
    const end = start + fish.zoneWidth;
    const hit = cursorRef.current >= start && cursorRef.current <= end;

    if (hit) {
      const nextCombo = fish.rarity === "꽝" ? 0 : combo + 1;
      const bonus =
        fish.rarity === "꽝" ? 0 : Math.floor(fish.score * (nextCombo * 0.1));
      const gained = fish.score + bonus;
      setCombo(nextCombo);
      setScore((s) => Math.max(0, s + gained));
      setCaughtIds((prev) =>
        prev.includes(fish.id) ? prev : [...prev, fish.id],
      );
      setLastCatch({
        text:
          fish.rarity === "꽝"
            ? `${fish.emoji} ${fish.name}... (${gained}점)`
            : `${fish.emoji} ${fish.name} 낚았다! +${gained}점`,
        ok: fish.rarity !== "꽝",
      });
    } else {
      setCombo(0);
      setLastCatch({ text: "💦 앗, 줄이 빠졌다냥!", ok: false });
    }

    spawnNext();
  }, [phase, combo, spawnNext]);

  // 스페이스바 / 엔터 조작
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        if (phase === "play") reelIn();
        else startGame();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, reelIn, startGame]);

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 p-4 select-none">
      {/* 상단 HUD */}
      <div className="flex w-full items-center justify-between rounded-2xl bg-sky-100 px-4 py-3 font-bold text-slate-800 shadow-sm">
        <span>⏱️ {timeLeft}초</span>
        <span className="text-lg text-indigo-600">🎣 {score}점</span>
        <span>👑 {best}점</span>
      </div>

      {/* 메인 바다 스테이지 */}
      <div className="relative flex h-64 w-full flex-col items-center justify-between overflow-hidden rounded-3xl bg-gradient-to-b from-sky-200 via-cyan-200 to-blue-400 p-5 shadow-md">
        <div className="flex w-full items-center justify-between text-sm font-semibold text-slate-700">
          <span>
            입질 중: <strong>{targetFish.rarity}</strong> 어종
          </span>
          {combo >= 2 && (
            <span className="rounded-full bg-amber-300 px-2.5 py-0.5 text-xs font-extrabold text-slate-900">
              🔥 {combo} COMBO
            </span>
          )}
        </div>

        {/* 고양이 & 물속 실루엣 */}
        <div className="my-auto flex flex-col items-center gap-2">
          <div className="text-5xl">🐱🎣</div>
          <div className="rounded-full bg-white/70 px-3 py-1 text-xs font-bold text-sky-900">
            {phase === "play"
              ? "찌가 노란 칸에 올 때 당기세요!"
              : "물고기가 기다리고 있어요"}
          </div>
        </div>

        {/* 타이밍 게이지 바 */}
        <div className="w-full">
          <div className="relative h-7 w-full overflow-hidden rounded-full border-2 border-slate-900 bg-white/90">
            {/* 목표 황금 구간 */}
            <div
              className="absolute top-0 h-full bg-amber-300 transition-all duration-150"
              style={{
                left: `${zoneStart}%`,
                width: `${targetFish.zoneWidth}%`,
              }}
            />
            {/* 움직이는 바늘 */}
            <div
              className="absolute top-0 h-full w-1.5 -translate-x-1/2 bg-rose-500"
              style={{ left: `${cursor}%` }}
            />
          </div>
        </div>
      </div>

      {/* 피드백 토스트 */}
      <div className="h-6 text-center text-sm font-bold">
        {lastCatch && (
          <span className={lastCatch.ok ? "text-emerald-600" : "text-rose-500"}>
            {lastCatch.text}
          </span>
        )}
      </div>

      {/* 조작 버튼 */}
      {phase === "play" ? (
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            reelIn();
          }}
          className="w-full rounded-2xl bg-indigo-600 py-4 text-lg font-extrabold text-white shadow-md active:scale-98"
        >
          🎣 낚싯대 당기기! (SPACE)
        </button>
      ) : (
        <button
          type="button"
          onClick={startGame}
          className="w-full rounded-2xl bg-pink-500 py-4 text-lg font-extrabold text-white shadow-md active:scale-98"
        >
          {phase === "title" ? "▶ 낚시 시작하기" : "↻ 한 판 더 하기"}
        </button>
      )}

      {/* 도감 요약 */}
      <div className="w-full rounded-2xl bg-slate-100 p-3">
        <div className="mb-2 text-xs font-bold text-slate-600">
          📖 이번 판 물고기 도감 ({caughtIds.length} / {FISH_POOL.length})
        </div>
        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          {FISH_POOL.map((f) => {
            const unlocked = caughtIds.includes(f.id);
            return (
              <div
                key={f.id}
                className={`rounded-xl p-2 font-semibold ${
                  unlocked
                    ? "bg-white text-slate-800 shadow-xs"
                    : "bg-slate-200/70 text-slate-400"
                }`}
              >
                <div className="text-lg">{unlocked ? f.emoji : "❓"}</div>
                <div>{unlocked ? f.name : "???"}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
