"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Phase = "title" | "play" | "over";
type HookState = "aiming" | "reeling" | "snagged" | "broken";

type FishItem = {
  id: string;
  name: string;
  emoji: string;
  score: number;
  speed: number;
  zoneWidth: number;
  tensionGain: number;
  rarity: "일반" | "희귀" | "전설" | "쓰레기";
};

const FISH_POOL: FishItem[] = [
  {
    id: "sardine",
    name: "은빛 멸치",
    emoji: "🐟",
    score: 15,
    speed: 1.15,
    zoneWidth: 28,
    tensionGain: 14,
    rarity: "일반",
  },
  {
    id: "mackerel",
    name: "통통 고등어",
    emoji: "🐠",
    score: 25,
    speed: 1.45,
    zoneWidth: 24,
    tensionGain: 17,
    rarity: "일반",
  },
  {
    id: "puffer",
    name: "빵빵 복어",
    emoji: "🐡",
    score: 40,
    speed: 1.75,
    zoneWidth: 20,
    tensionGain: 21,
    rarity: "희귀",
  },
  {
    id: "octopus",
    name: "문어 아저씨",
    emoji: "🐙",
    score: 55,
    speed: 2.0,
    zoneWidth: 17,
    tensionGain: 24,
    rarity: "희귀",
  },
  {
    id: "golden",
    name: "전설의 황금고래",
    emoji: "🐳",
    score: 110,
    speed: 2.4,
    zoneWidth: 13,
    tensionGain: 29,
    rarity: "전설",
  },
  {
    id: "cucumber",
    name: "공포의 오이",
    emoji: "🥒",
    score: -20,
    speed: 1.35,
    zoneWidth: 26,
    tensionGain: 18,
    rarity: "쓰레기",
  },
  {
    id: "boot",
    name: "낡은 장화",
    emoji: "🥾",
    score: -15,
    speed: 1.3,
    zoneWidth: 26,
    tensionGain: 16,
    rarity: "쓰레기",
  },
];

const GAME_SECONDS = 60;
const STORAGE_KEY = "cat_fish_best";

function pickRandomFish(): FishItem {
  const r = Math.random();
  if (r < 0.26) return FISH_POOL[0];
  if (r < 0.48) return FISH_POOL[1];
  if (r < 0.63) return FISH_POOL[2];
  if (r < 0.73) return FISH_POOL[3];
  if (r < 0.79) return FISH_POOL[4];
  if (r < 0.9) return FISH_POOL[5];
  return FISH_POOL[6];
}

export default function CatFish() {
  const [phase, setPhase] = useState<Phase>("title");
  const [hookState, setHookState] = useState<HookState>("aiming");
  const [timeLeft, setTimeLeft] = useState(GAME_SECONDS);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [targetFish, setTargetFish] = useState<FishItem>(FISH_POOL[0]);
  const [zoneStart, setZoneStart] = useState(36);
  const [cursor, setCursor] = useState(50);
  const [progress, setProgress] = useState(0); // 0 ~ 100 낚아올리기 진행도
  const [tension, setTension] = useState(12); // 0 ~ 100 텐션
  const [caughtIds, setCaughtIds] = useState<string[]>([]);
  const [lastCatch, setLastCatch] = useState<{
    text: string;
    ok: boolean;
  } | null>(null);

  const phaseRef = useRef<Phase>("title");
  const hookStateRef = useRef<HookState>("aiming");
  const dirRef = useRef(1);
  const cursorRef = useRef(50);
  const progressRef = useRef(0);
  const tensionRef = useRef(12);
  const comboRef = useRef(0);
  const scoreRef = useRef(0);
  const fishRef = useRef<FishItem>(FISH_POOL[0]);
  const zoneStartRef = useRef(36);
  const recoveryTimerRef = useRef<number | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    hookStateRef.current = hookState;
  }, [hookState]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) setBest(Number(saved) || 0);
    } catch {
      // 무시
    }
  }, []);

  const clearRecoveryTimer = useCallback(() => {
    if (recoveryTimerRef.current !== null) {
      window.clearTimeout(recoveryTimerRef.current);
      recoveryTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearRecoveryTimer(), [clearRecoveryTimer]);

  const spawnNext = useCallback(() => {
    const next = pickRandomFish();
    const start = Math.floor(14 + Math.random() * (72 - next.zoneWidth));
    fishRef.current = next;
    zoneStartRef.current = start;
    progressRef.current = 0;
    tensionRef.current = 12;
    hookStateRef.current = "aiming";

    setTargetFish(next);
    setZoneStart(start);
    setProgress(0);
    setTension(12);
    setHookState("aiming");
  }, []);

  const triggerLineSnap = useCallback(
    (reason: string) => {
      clearRecoveryTimer();
      hookStateRef.current = "broken";
      setHookState("broken");

      comboRef.current = 0;
      setCombo(0);

      const nextScore = Math.max(0, scoreRef.current - 30);
      scoreRef.current = nextScore;
      setScore(nextScore);

      progressRef.current = 0;
      tensionRef.current = 0;
      setProgress(0);
      setTension(0);
      setLastCatch({ text: `${reason} (-30점)`, ok: false });

      recoveryTimerRef.current = window.setTimeout(() => {
        recoveryTimerRef.current = null;
        if (phaseRef.current === "play") {
          spawnNext();
        }
      }, 1400);
    },
    [clearRecoveryTimer, spawnNext],
  );

  const startGame = useCallback(() => {
    clearRecoveryTimer();
    scoreRef.current = 0;
    comboRef.current = 0;
    cursorRef.current = 50;

    setScore(0);
    setCombo(0);
    setTimeLeft(GAME_SECONDS);
    setCaughtIds([]);
    setLastCatch(null);
    setCursor(50);
    setPhase("play");
    phaseRef.current = "play";
    spawnNext();
  }, [clearRecoveryTimer, spawnNext]);

  // 타이머
  useEffect(() => {
    if (phase !== "play") return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          clearRecoveryTimer();
          setPhase("over");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, clearRecoveryTimer]);

  // 최고 기록 저장
  useEffect(() => {
    if (phase === "over" && score > best) {
      setBest(score);
      try {
        window.localStorage.setItem(STORAGE_KEY, String(score));
      } catch {
        // 무시
      }
    }
  }, [phase, score, best]);

  // 찌 왕복 + 텐션 감쇠/폭발 루프
  useEffect(() => {
    if (phase !== "play") return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dtSec = Math.min(0.05, (now - last) / 1000);
      const dt = dtSec * 60;
      last = now;

      if (hookStateRef.current !== "broken") {
        let nextCursor =
          cursorRef.current + dirRef.current * fishRef.current.speed * dt;
        if (nextCursor >= 96) {
          nextCursor = 96;
          dirRef.current = -1;
        } else if (nextCursor <= 4) {
          nextCursor = 4;
          dirRef.current = 1;
        }
        cursorRef.current = nextCursor;
        setCursor(nextCursor);
      }

      if (
        hookStateRef.current === "reeling" ||
        hookStateRef.current === "snagged"
      ) {
        const decay = hookStateRef.current === "snagged" ? 14 : 22;
        const nextTension = Math.max(0, tensionRef.current - decay * dtSec);
        tensionRef.current = nextTension;
        setTension(Math.round(nextTension));
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  const reelIn = useCallback(() => {
    if (phaseRef.current !== "play") return;
    const state = hookStateRef.current;
    if (state === "broken") return;

    const fish = fishRef.current;

    // 바닥 걸림 상태에서는 타이밍 릴링으로 탈출·회수
    if (state === "snagged") {
      const nextTension = Math.min(100, tensionRef.current + 26);
      tensionRef.current = nextTension;
      setTension(Math.round(nextTension));

      if (nextTension >= 100) {
        triggerLineSnap("💥 바닥에 걸린 채 텐션 100% 폭발!");
        return;
      }

      const nextProgress = Math.min(100, progressRef.current + 36);
      progressRef.current = nextProgress;
      setProgress(nextProgress);

      if (nextProgress >= 100) {
        setLastCatch({ text: "🪝 바닥 걸림 탈출! 다시 던지세요.", ok: true });
        spawnNext();
      } else {
        setLastCatch({
          text: `🪝 바닥에 걸렸어요! 한 번 더 당겨 탈출 (${nextProgress}%)`,
          ok: false,
        });
      }
      return;
    }

    const start = zoneStartRef.current;
    const end = start + fish.zoneWidth;
    const hit = cursorRef.current >= start && cursorRef.current <= end;

    if (!hit) {
      // 빗나가면 텐션이 오르고, 일정 횟수 이상 빗나가면 바닥 걸림 상태로 전환
      const nextTension = Math.min(100, tensionRef.current + 24);
      tensionRef.current = nextTension;
      setTension(Math.round(nextTension));

      if (nextTension >= 100) {
        triggerLineSnap("💥 텐션 100% 초과! 낚시줄이 끊어졌어요!");
        return;
      }

      hookStateRef.current = "snagged";
      setHookState("snagged");
      setLastCatch({
        text: "⚓ 헛탕! 찌가 바닥에 걸렸어요. 당겨서 빼내세요!",
        ok: false,
      });
      return;
    }

    // 적중: 텐션 상승 + 릴링 진행도 누적
    const nextTension = Math.min(100, tensionRef.current + fish.tensionGain);
    tensionRef.current = nextTension;
    setTension(Math.round(nextTension));

    if (nextTension >= 100) {
      triggerLineSnap("💥 텐션 100% 도달! 라인이 끊어졌어요!");
      return;
    }

    const stepGain = fish.rarity === "쓰레기" ? 100 : 52;
    const nextProgress = Math.min(100, progressRef.current + stepGain);
    progressRef.current = nextProgress;
    hookStateRef.current = "reeling";
    setProgress(nextProgress);
    setHookState("reeling");

    if (nextProgress >= 100) {
      if (fish.rarity === "쓰레기") {
        comboRef.current = 0;
        setCombo(0);
        const nextScore = Math.max(0, scoreRef.current + fish.score);
        scoreRef.current = nextScore;
        setScore(nextScore);
        setCaughtIds((prev) =>
          prev.includes(fish.id) ? prev : [...prev, fish.id],
        );
        setLastCatch({
          text: `${fish.emoji} ${fish.name}을 끌어올렸어요! (${fish.score}점) — 버리기 버튼 활용!`,
          ok: false,
        });
      } else {
        const nextCombo = comboRef.current + 1;
        comboRef.current = nextCombo;
        setCombo(nextCombo);

        const bonus = Math.floor(fish.score * (nextCombo * 0.1));
        const gained = fish.score + bonus;
        const nextScore = scoreRef.current + gained;
        scoreRef.current = nextScore;
        setScore(nextScore);

        setCaughtIds((prev) =>
          prev.includes(fish.id) ? prev : [...prev, fish.id],
        );
        setLastCatch({
          text: `${fish.emoji} ${fish.name} 낚았다! +${gained}점`,
          ok: true,
        });
      }
      spawnNext();
    } else {
      setLastCatch({
        text: `🎣 릴링 중... ${nextProgress}% (텐션 ${Math.round(nextTension)}%)`,
        ok: true,
      });
    }
  }, [spawnNext, triggerLineSnap]);

  const discardTrash = useCallback(() => {
    if (phaseRef.current !== "play") return;
    if (hookStateRef.current === "broken") return;

    const fish = fishRef.current;
    if (fish.rarity !== "쓰레기") {
      setLastCatch({
        text: "물고기는 버릴 수 없어요! 당겨서 낚으세요.",
        ok: false,
      });
      return;
    }

    // 쓰레기 투척: 감점 대신 +10 보너스 & 텐션 초기화
    const nextScore = scoreRef.current + 10;
    scoreRef.current = nextScore;
    setScore(nextScore);
    setCaughtIds((prev) =>
      prev.includes(fish.id) ? prev : [...prev, fish.id],
    );
    setLastCatch({
      text: `🗑️ ${fish.emoji} ${fish.name} 투척 완료! +10점 & 텐션 정리`,
      ok: true,
    });
    spawnNext();
  }, [spawnNext]);

  // 키보드 조작 (Space/Enter: 당기기, X/Backspace: 쓰레기 버리기)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        if (phaseRef.current === "play") reelIn();
        else startGame();
      } else if (e.key === "x" || e.key === "X" || e.key === "Backspace") {
        e.preventDefault();
        if (phaseRef.current === "play") discardTrash();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [reelIn, discardTrash, startGame]);

  const isTrash = targetFish.rarity === "쓰레기";

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 p-4 select-none">
      {/* 상단 HUD */}
      <div className="flex w-full items-center justify-between rounded-2xl bg-sky-100 px-4 py-3 font-bold text-slate-800 shadow-sm">
        <span>⏱️ {timeLeft}초</span>
        <span className="text-lg text-indigo-600">🎣 {score}점</span>
        <span>👑 {best}점</span>
      </div>

      {/* 메인 바다 스테이지 */}
      <div className="relative flex h-72 w-full flex-col items-center justify-between overflow-hidden rounded-3xl bg-gradient-to-b from-sky-200 via-cyan-200 to-blue-500 p-4 shadow-md">
        <div className="flex w-full items-center justify-between gap-2 text-xs font-semibold text-slate-800">
          <span className="rounded-full bg-white/80 px-2.5 py-1">
            {targetFish.emoji} {targetFish.name} ({targetFish.rarity})
          </span>
          {combo >= 2 && (
            <span className="rounded-full bg-amber-300 px-2.5 py-1 font-extrabold text-slate-900">
              🔥 {combo} COMBO
            </span>
          )}
        </div>

        {/* 텐션 & 회수 진행도 */}
        <div className="grid w-full grid-cols-2 gap-2 text-[11px] font-extrabold text-slate-900">
          <div className="rounded-xl bg-white/80 p-2">
            <div className="mb-1 flex justify-between">
              <span>⚡ 텐션</span>
              <span className={tension >= 75 ? "text-rose-600" : ""}>
                {tension}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full transition-all duration-100 ${
                  tension >= 75
                    ? "bg-rose-500"
                    : tension >= 45
                      ? "bg-amber-400"
                      : "bg-sky-500"
                }`}
                style={{ width: `${tension}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl bg-white/80 p-2">
            <div className="mb-1 flex justify-between">
              <span>🪝 회수</span>
              <span>{progress}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full bg-emerald-500 transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>

        {/* 고양이 & 상태 */}
        <div className="my-auto flex flex-col items-center gap-1.5">
          <div className="text-5xl">
            {hookState === "broken"
              ? "💥😿"
              : hookState === "snagged"
                ? "⚓🐱"
                : "🐱🎣"}
          </div>
          <div className="rounded-full bg-white/85 px-3 py-1 text-xs font-bold text-sky-950">
            {phase !== "play"
              ? "물고기가 기다리고 있어요"
              : hookState === "broken"
                ? "줄이 끊어졌어요! 복구 중..."
                : hookState === "snagged"
                  ? "바닥 걸림! 당겨서 빼내세요"
                  : isTrash
                    ? "오이/장화 발견! 버리기(X)로 처리하세요"
                    : "노란 칸에서 당겨 릴링하세요!"}
          </div>
        </div>

        {/* 타이밍 게이지 바 */}
        <div className="w-full">
          <div className="relative h-7 w-full overflow-hidden rounded-full border-2 border-slate-900 bg-white/95">
            <div
              className={`absolute top-0 h-full transition-all duration-150 ${
                isTrash ? "bg-lime-300" : "bg-amber-300"
              }`}
              style={{
                left: `${zoneStart}%`,
                width: `${targetFish.zoneWidth}%`,
              }}
            />
            <div
              className="absolute top-0 h-full w-1.5 -translate-x-1/2 bg-rose-600"
              style={{ left: `${cursor}%` }}
            />
          </div>
        </div>
      </div>

      {/* 피드백 토스트 */}
      <div className="min-h-6 text-center text-sm font-bold">
        {lastCatch && (
          <span className={lastCatch.ok ? "text-emerald-600" : "text-rose-500"}>
            {lastCatch.text}
          </span>
        )}
      </div>

      {/* 조작 버튼 */}
      {phase === "play" ? (
        <div className="grid w-full grid-cols-3 gap-2">
          <button
            type="button"
            disabled={hookState === "broken"}
            onPointerDown={(e) => {
              e.preventDefault();
              reelIn();
            }}
            className="col-span-2 rounded-2xl bg-indigo-600 py-4 text-base font-extrabold text-white shadow-md active:scale-98 disabled:opacity-50"
          >
            🎣 당기기 (SPACE)
          </button>
          <button
            type="button"
            disabled={hookState === "broken" || !isTrash}
            onPointerDown={(e) => {
              e.preventDefault();
              discardTrash();
            }}
            className="rounded-2xl bg-amber-500 py-4 text-sm font-extrabold text-slate-950 shadow-md active:scale-98 disabled:opacity-40"
          >
            🗑️ 버리기 (X)
          </button>
        </div>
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
          📖 이번 판 도감 ({caughtIds.length} / {FISH_POOL.length})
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
