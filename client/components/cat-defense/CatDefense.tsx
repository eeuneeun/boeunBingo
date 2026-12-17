"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Lane = 0 | 1 | 2;

type Enemy = {
  id: number;
  lane: Lane;
  x: number; // 0(왼쪽 고양이 앞) ~ 100(오른쪽 츄르 창고)
  speed: number;
  golden: boolean;
};

type Shot = {
  id: number;
  lane: Lane;
  x: number;
};

const GAME_TIME = 45;
const LANE_LABELS = ["상단 레인", "중앙 레인", "하단 레인"];

export default function CatDefense() {
  const [phase, setPhase] = useState<"title" | "play" | "over">("title");
  const [lane, setLane] = useState<Lane>(1);
  const [hp, setHp] = useState(3);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(GAME_TIME);
  const [enemies, setEnemies] = useState<Enemy[]>([]);
  const [shots, setShots] = useState<Shot[]>([]);
  const [banner, setBanner] = useState<string>("");

  const laneRef = useRef<Lane>(1);
  const hpRef = useRef(3);
  const comboRef = useRef(0);
  const enemiesRef = useRef<Enemy[]>([]);
  const shotsRef = useRef<Shot[]>([]);
  const nextIdRef = useRef(1);
  const slowUntilRef = useRef(0);

  useEffect(() => {
    const saved = localStorage.getItem("cat_defense_best");
    if (saved) setBest(Number(saved) || 0);
  }, []);

  useEffect(() => {
    laneRef.current = lane;
  }, [lane]);

  const setBannerTimed = useCallback((msg: string) => {
    setBanner(msg);
    setTimeout(() => {
      setBanner((prev) => (prev === msg ? "" : prev));
    }, 1200);
  }, []);

  const startGame = useCallback(() => {
    laneRef.current = 1;
    hpRef.current = 3;
    comboRef.current = 0;
    enemiesRef.current = [];
    shotsRef.current = [];
    slowUntilRef.current = 0;

    setLane(1);
    setHp(3);
    setScore(0);
    setCombo(0);
    setTimeLeft(GAME_TIME);
    setEnemies([]);
    setShots([]);
    setBanner("");
    setPhase("play");
  }, []);

  const moveLane = useCallback(
    (delta: -1 | 1) => {
      if (phase !== "play") return;
      setLane((prev) => {
        const next = Math.max(0, Math.min(2, prev + delta)) as Lane;
        laneRef.current = next;
        return next;
      });
    },
    [phase],
  );

  const fireShot = useCallback(() => {
    if (phase !== "play") return;
    const id = nextIdRef.current++;
    const currentLane = laneRef.current;
    const newShot: Shot = { id, lane: currentLane, x: 16 };
    shotsRef.current = [...shotsRef.current, newShot];
    setShots(shotsRef.current);
  }, [phase]);

  // 타이머
  useEffect(() => {
    if (phase !== "play") return;
    const timer = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timer);
          setPhase("over");
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [phase]);

  // 최고 기록 저장
  useEffect(() => {
    if (phase === "over") {
      setScore((s) => {
        setBest((b) => {
          const nextBest = Math.max(b, s);
          localStorage.setItem("cat_defense_best", String(nextBest));
          return nextBest;
        });
        return s;
      });
    }
  }, [phase]);

  // 적 생성 및 이동/충돌 루프
  useEffect(() => {
    if (phase !== "play") return;

    const spawnTimer = setInterval(() => {
      const id = nextIdRef.current++;
      const targetLane = Math.floor(Math.random() * 3) as Lane;
      const golden = Math.random() < 0.16;
      const baseSpeed = golden ? 0.58 : 0.42 + Math.random() * 0.25;
      enemiesRef.current = [
        ...enemiesRef.current,
        { id, lane: targetLane, x: 96, speed: baseSpeed, golden },
      ];
    }, 1050);

    let raf = 0;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min(40, now - last) / 16.67;
      last = now;
      const slowFactor = now < slowUntilRef.current ? 0.55 : 1;

      // 탄환 이동
      const movedShots = shotsRef.current
        .map((sh) => ({ ...sh, x: sh.x + 2.3 * dt }))
        .filter((sh) => sh.x <= 102);

      // 적 이동
      let nextEnemies = enemiesRef.current.map((en) => ({
        ...en,
        x: en.x - en.speed * slowFactor * dt,
      }));

      const hitShotIds = new Set<number>();
      const hitEnemyIds = new Set<number>();
      let gainedScore = 0;

      for (const sh of movedShots) {
        for (const en of nextEnemies) {
          if (hitEnemyIds.has(en.id)) continue;
          if (sh.lane === en.lane && Math.abs(sh.x - en.x) < 5.5) {
            hitShotIds.add(sh.id);
            hitEnemyIds.add(en.id);
            comboRef.current += 1;
            const mult = 1 + Math.floor(comboRef.current / 5) * 0.25;
            const pts = Math.round((en.golden ? 50 : 15) * mult);
            gainedScore += pts;

            if (en.golden) {
              slowUntilRef.current = now + 3500;
              setBannerTimed("✨ 황금 오이! 3.5초 슬로우 +50점");
            }
          }
        }
      }

      if (gainedScore > 0) {
        setScore((s) => s + gainedScore);
        setCombo(comboRef.current);
      }

      nextEnemies = nextEnemies.filter((en) => !hitEnemyIds.has(en.id));
      const remainingShots = movedShots.filter((sh) => !hitShotIds.has(sh.id));

      // 창고 도달 체크 (x <= 8)
      const breached = nextEnemies.filter((en) => en.x <= 8);
      if (breached.length > 0) {
        nextEnemies = nextEnemies.filter((en) => en.x > 8);
        comboRef.current = 0;
        setCombo(0);
        hpRef.current = Math.max(0, hpRef.current - breached.length);
        setHp(hpRef.current);
        setBannerTimed("🥒 오이가 츄르 창고에 침입했어요!");
        if (hpRef.current <= 0) {
          setPhase("over");
        }
      }

      shotsRef.current = remainingShots;
      enemiesRef.current = nextEnemies;
      setShots(remainingShots);
      setEnemies(nextEnemies);

      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => {
      clearInterval(spawnTimer);
      cancelAnimationFrame(raf);
    };
  }, [phase, setBannerTimed]);

  // 키보드 조작
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (phase !== "play") {
        if (k === "enter" || k === " ") {
          e.preventDefault();
          startGame();
        }
        return;
      }
      if (k === "arrowup" || k === "w") {
        e.preventDefault();
        moveLane(-1);
      } else if (k === "arrowdown" || k === "s") {
        e.preventDefault();
        moveLane(1);
      } else if (
        k === " " ||
        k === "arrowright" ||
        k === "d" ||
        k === "enter"
      ) {
        e.preventDefault();
        fireShot();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, moveLane, fireShot, startGame]);

  return (
    <div className="mx-auto flex max-w-md flex-col gap-3 p-4 select-none">
      {/* 상단 HUD */}
      <div className="flex items-center justify-between rounded-2xl bg-amber-50 px-4 py-3 text-sm font-bold text-slate-800 shadow-xs">
        <span>⏱️ {timeLeft}s</span>
        <span>{"❤️".repeat(hp) || "💔"}</span>
        <span className="text-base text-rose-600">⭐ {score}</span>
        <span>👑 {best}</span>
      </div>

      {/* 상태 알림 */}
      <div className="flex min-h-6 items-center justify-between px-1 text-xs font-bold">
        <span className="text-slate-600">{LANE_LABELS[lane]}</span>
        {combo >= 2 && (
          <span className="rounded-full bg-pink-100 px-2.5 py-0.5 text-pink-700">
            🔥 {combo} COMBO
          </span>
        )}
        {banner && <span className="text-emerald-700">{banner}</span>}
      </div>

      {/* 3레인 디펜스 필드 */}
      <div className="relative flex h-60 w-full flex-col justify-between overflow-hidden rounded-3xl border-2 border-slate-900/10 bg-gradient-to-r from-purple-100 via-pink-50 to-amber-100 p-3 shadow-md">
        {[0, 1, 2].map((r) => {
          const idx = r as Lane;
          const active = lane === idx;
          return (
            <div
              key={r}
              onClick={() => {
                laneRef.current = idx;
                setLane(idx);
              }}
              className={`relative flex h-16 w-full cursor-pointer items-center rounded-2xl border transition ${
                active
                  ? "border-indigo-500 bg-white/85 shadow-xs"
                  : "border-transparent bg-white/45"
              }`}
            >
              {/* 고양이 수비수 */}
              <div className="ml-2 text-2xl">{active ? "🐱" : "🐈"}</div>

              {/* 발사된 생선 탄환 */}
              {shots
                .filter((sh) => sh.lane === idx)
                .map((sh) => (
                  <div
                    key={sh.id}
                    className="pointer-events-none absolute top-1/2 -translate-y-1/2 text-lg"
                    style={{ left: `${sh.x}%` }}
                  >
                    🐟
                  </div>
                ))}

              {/* 몰려오는 오이 */}
              {enemies
                .filter((en) => en.lane === idx)
                .map((en) => (
                  <div
                    key={en.id}
                    className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-2xl ${
                      en.golden
                        ? "drop-shadow-[0_0_8px_rgba(250,204,21,0.95)]"
                        : ""
                    }`}
                    style={{ left: `${en.x}%` }}
                  >
                    {en.golden ? "✨🥒" : "🥒"}
                  </div>
                ))}

              {/* 오른쪽 츄르 창고 */}
              <div className="ml-auto mr-1 text-xl" title="츄르 창고">
                🥫
              </div>
            </div>
          );
        })}

        {/* 시작 / 종료 오버레이 */}
        {phase !== "play" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-900/55 p-4 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-extrabold">
              {phase === "title" ? "냥 방어 대작전!" : "츄르 창고 방어 종료!"}
            </div>
            <p className="text-xs text-slate-200">
              {phase === "title"
                ? "위/아래로 줄을 바꾸고 스페이스(또는 발사 버튼)로 생선을 날려 오이를 막으세요!"
                : `최종 점수: ${score}점 (최고 기록: ${best}점)`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-pink-500 px-6 py-2.5 text-sm font-extrabold text-white shadow-md hover:bg-pink-600"
            >
              {phase === "title" ? "▶ 게임 시작" : "↻ 다시 도전"}
            </button>
          </div>
        )}
      </div>

      {/* 하단 조작 버튼 */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            moveLane(-1);
          }}
          className="rounded-2xl bg-slate-200 py-3.5 text-sm font-extrabold text-slate-800 active:bg-slate-300"
        >
          ▲ 위 (W/↑)
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            moveLane(1);
          }}
          className="rounded-2xl bg-slate-200 py-3.5 text-sm font-extrabold text-slate-800 active:bg-slate-300"
        >
          ▼ 아래 (S/↓)
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            fireShot();
          }}
          className="rounded-2xl bg-indigo-600 py-3.5 text-sm font-extrabold text-white shadow-sm active:bg-indigo-700"
        >
          🐟 발사 (SPACE)
        </button>
      </div>
    </div>
  );
}
