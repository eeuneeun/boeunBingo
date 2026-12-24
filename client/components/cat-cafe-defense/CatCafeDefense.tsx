"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

type Phase = "title" | "play" | "over";
type EnemyKind = "crow" | "vacuum" | "boss";

interface TurretCell {
  level: number; // 0 = 빈칸, 1~3 = 츄르포탑
  cooldown: number;
}

interface LaneRaider {
  id: number;
  row: number; // 0~2
  x: number; // 100(우측 진입) -> 0(카운터 도달)
  hp: number;
  maxHp: number;
  speed: number;
  kind: EnemyKind;
  reward: number;
}

interface PulseFx {
  id: number;
  row: number;
  x: number;
  label: string;
}

const ROWS = 3;
const COLS = 3;
const MAX_HP = 100;
const PUNCH_MIN = 4;
const PUNCH_MAX = 32;
const STORAGE_KEY = "cat_cafe_defense_best_v1";
const HOW_TO_PLAY_STORAGE_KEY = "cat_cafe_defense_hide_guide_v1";

function createEmptyGrid(): TurretCell[][] {
  return Array.from({ length: ROWS }, () =>
    Array.from({ length: COLS }, () => ({ level: 0, cooldown: 0 })),
  );
}

export default function CatCafeDefenseGame() {
  const [phase, setPhase] = useState<Phase>("title");
  const [grid, setGrid] = useState<TurretCell[][]>(() => createEmptyGrid());
  const [selectedCell, setSelectedCell] = useState<{
    r: number;
    c: number;
  } | null>(null);
  const [raiders, setRaiders] = useState<LaneRaider[]>([]);
  const [fxs, setFxs] = useState<PulseFx[]>([]);
  const [coins, setCoins] = useState(120);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [hp, setHp] = useState(MAX_HP);
  const [emp, setEmp] = useState(1);
  const [wave, setWave] = useState(1);
  const [punchRow, setPunchRow] = useState<number | null>(null);

  const [showGuide, setShowGuide] = useState(false);
  const [hideGuideAgain, setHideGuideAgain] = useState(false);
  const [pausedByGuide, setPausedByGuide] = useState(false);

  const gridRef = useRef<TurretCell[][]>(grid);
  const raidersRef = useRef<LaneRaider[]>([]);
  const coinsRef = useRef(120);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const hpRef = useRef(MAX_HP);
  const empRef = useRef(1);
  const elapsedRef = useRef(0);
  const spawnTimerRef = useRef(0.9);
  const nextIdRef = useRef(1);

  useEffect(() => {
    try {
      const saved = Number(window.localStorage.getItem(STORAGE_KEY) ?? "0");
      if (Number.isFinite(saved) && saved > 0) setBest(saved);
    } catch {
      // ignore
    }

    try {
      if (window.localStorage.getItem(HOW_TO_PLAY_STORAGE_KEY) !== "1") {
        setShowGuide(true);
      }
    } catch {
      setShowGuide(true);
    }
  }, []);

  const openGuide = useCallback(() => {
    if (phase === "play") {
      setPausedByGuide(true);
    }
    setShowGuide(true);
  }, [phase]);

  const closeGuide = useCallback(() => {
    try {
      if (hideGuideAgain) {
        window.localStorage.setItem(HOW_TO_PLAY_STORAGE_KEY, "1");
      }
    } catch {
      // ignore
    }
    setShowGuide(false);
    setPausedByGuide(false);
  }, [hideGuideAgain]);

  const pushFx = useCallback((row: number, x: number, label: string) => {
    const id = nextIdRef.current++;
    setFxs((prev) => [...prev.slice(-8), { id, row, x, label }]);
    window.setTimeout(() => {
      setFxs((prev) => prev.filter((item) => item.id !== id));
    }, 520);
  }, []);

  const finishGame = useCallback(() => {
    const finalScore = scoreRef.current;
    try {
      const prev = Number(window.localStorage.getItem(STORAGE_KEY) ?? "0");
      const nextBest = Math.max(prev, finalScore);
      window.localStorage.setItem(STORAGE_KEY, String(nextBest));
      setBest(nextBest);
    } catch {
      setBest((prev) => Math.max(prev, finalScore));
    }
    setPhase("over");
  }, []);

  const startGame = useCallback(() => {
    const fresh = createEmptyGrid();
    fresh[1][0] = { level: 1, cooldown: 0 };
    gridRef.current = fresh;
    raidersRef.current = [];
    coinsRef.current = 120;
    scoreRef.current = 0;
    comboRef.current = 0;
    hpRef.current = MAX_HP;
    empRef.current = 1;
    elapsedRef.current = 0;
    spawnTimerRef.current = 0.7;
    nextIdRef.current = 1;

    setGrid(fresh);
    setSelectedCell({ r: 1, c: 0 });
    setRaiders([]);
    setFxs([]);
    setCoins(120);
    setScore(0);
    setCombo(0);
    setHp(MAX_HP);
    setEmp(1);
    setWave(1);
    setPunchRow(null);
    setPausedByGuide(false);
    setPhase("play");
  }, []);

  const handleCellClick = useCallback(
    (r: number, c: number) => {
      if (phase !== "play" || pausedByGuide) return;
      const curGrid = gridRef.current.map((row) =>
        row.map((cell) => ({ ...cell })),
      );
      const cell = curGrid[r][c];

      if (cell.level === 0) {
        if (coinsRef.current < 50) return;
        coinsRef.current -= 50;
        setCoins(coinsRef.current);
        curGrid[r][c] = { level: 1, cooldown: 0 };
        gridRef.current = curGrid;
        setGrid(curGrid);
        setSelectedCell({ r, c });
        pushFx(r, 18 + c * 8, "배치 Lv.1");
        return;
      }

      if (selectedCell && (selectedCell.r !== r || selectedCell.c !== c)) {
        const src = curGrid[selectedCell.r][selectedCell.c];
        if (src.level > 0 && src.level === cell.level && cell.level < 3) {
          curGrid[r][c] = { level: cell.level + 1, cooldown: 0 };
          curGrid[selectedCell.r][selectedCell.c] = { level: 0, cooldown: 0 };
          gridRef.current = curGrid;
          setGrid(curGrid);
          setSelectedCell({ r, c });
          scoreRef.current += 140;
          setScore(scoreRef.current);
          pushFx(r, 20 + c * 8, `합체 Lv.${cell.level + 1}!`);
          return;
        }
      }

      setSelectedCell({ r, c });
    },
    [phase, pausedByGuide, selectedCell, pushFx],
  );

  const triggerLanePunch = useCallback(
    (targetRow?: number) => {
      if (phase !== "play" || pausedByGuide) return;
      const row = targetRow ?? selectedCell?.r ?? 1;
      setPunchRow(row);
      window.setTimeout(
        () => setPunchRow((prev) => (prev === row ? null : prev)),
        140,
      );

      const list = raidersRef.current.map((item) => ({ ...item }));
      const idx = list.findIndex(
        (item) =>
          item.row === row && item.x >= PUNCH_MIN && item.x <= PUNCH_MAX,
      );

      if (idx === -1) {
        comboRef.current = 0;
        setCombo(0);
        pushFx(row, 18, "WHIFF");
        return;
      }

      const victim = list[idx];
      victim.hp -= 2;
      victim.x = Math.min(100, victim.x + 9);
      comboRef.current += 1;
      setCombo(comboRef.current);

      if (comboRef.current % 6 === 0) {
        empRef.current = Math.min(3, empRef.current + 1);
        setEmp(empRef.current);
      }

      if (victim.hp <= 0) {
        list.splice(idx, 1);
        coinsRef.current += victim.reward;
        scoreRef.current += victim.reward * 4 + comboRef.current * 15;
        setCoins(coinsRef.current);
        setScore(scoreRef.current);
        pushFx(row, 22, `KO +${victim.reward}c`);
      } else {
        pushFx(row, victim.x, "PUNCH!");
      }

      raidersRef.current = list;
      setRaiders(list);
    },
    [phase, pausedByGuide, selectedCell, pushFx],
  );

  const triggerEmp = useCallback(() => {
    if (phase !== "play" || pausedByGuide || empRef.current <= 0) return;
    empRef.current -= 1;
    setEmp(empRef.current);

    const survivors: LaneRaider[] = [];
    let gainedScore = 0;
    for (const r of raidersRef.current) {
      const nextHp = r.hp - 2;
      if (nextHp <= 0) {
        gainedScore += r.reward * 3;
      } else {
        survivors.push({ ...r, hp: nextHp, x: Math.min(100, r.x + 14) });
      }
    }
    scoreRef.current += gainedScore + 180;
    setScore(scoreRef.current);
    raidersRef.current = survivors;
    setRaiders(survivors);
    pushFx(1, 50, `EMP +${gainedScore + 180}`);
  }, [phase, pausedByGuide, pushFx]);

  useEffect(() => {
    if (phase !== "play" || pausedByGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.key === "Enter") {
        e.preventDefault();
        triggerLanePunch();
      } else if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
        e.preventDefault();
        setSelectedCell((prev) => ({
          r: Math.max(0, (prev?.r ?? 1) - 1),
          c: prev?.c ?? 0,
        }));
      } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
        e.preventDefault();
        setSelectedCell((prev) => ({
          r: Math.min(ROWS - 1, (prev?.r ?? 1) + 1),
          c: prev?.c ?? 0,
        }));
      } else if (e.key === "e" || e.key === "E") {
        triggerEmp();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, pausedByGuide, triggerLanePunch, triggerEmp]);

  useEffect(() => {
    if (phase !== "play" || pausedByGuide) return;
    let raf = 0;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      elapsedRef.current += dt;

      const nextWave = 1 + Math.floor(elapsedRef.current / 18);
      setWave((prev) => (prev === nextWave ? prev : nextWave));

      const curGrid = gridRef.current.map((row) =>
        row.map((cell) => ({ ...cell })),
      );
      const list = raidersRef.current.map((item) => ({ ...item }));

      spawnTimerRef.current -= dt;
      if (spawnTimerRef.current <= 0) {
        spawnTimerRef.current = Math.max(0.55, 1.45 - nextWave * 0.12);
        const row = Math.floor(Math.random() * ROWS);
        const roll = Math.random();
        const kind: EnemyKind =
          nextWave >= 3 && roll < 0.18
            ? "boss"
            : roll < 0.52
              ? "vacuum"
              : "crow";
        const maxHp = kind === "boss" ? 6 : kind === "vacuum" ? 3 : 2;
        list.push({
          id: nextIdRef.current++,
          row,
          x: 100,
          hp: maxHp,
          maxHp,
          speed: kind === "boss" ? 9 : kind === "vacuum" ? 13 : 18,
          kind,
          reward: kind === "boss" ? 45 : kind === "vacuum" ? 22 : 15,
        });
      }

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const cell = curGrid[r][c];
          if (cell.level === 0) continue;
          cell.cooldown -= dt;
          if (cell.cooldown <= 0) {
            const target = list.find((item) => item.row === r && item.x <= 96);
            if (target) {
              target.hp -= cell.level;
              cell.cooldown = Math.max(0.45, 1.15 - cell.level * 0.22);
            }
          }
        }
      }

      const survivors: LaneRaider[] = [];
      let hpLoss = 0;
      let gainedCoins = 0;
      let gainedScore = 0;

      for (const item of list) {
        if (item.hp <= 0) {
          gainedCoins += item.reward;
          gainedScore += item.reward * 3;
          continue;
        }
        item.x -= item.speed * dt;
        if (item.x <= 2) {
          hpLoss += item.kind === "boss" ? 28 : 16;
          comboRef.current = 0;
          continue;
        }
        survivors.push(item);
      }

      gridRef.current = curGrid;
      raidersRef.current = survivors;
      setGrid(curGrid);
      setRaiders(survivors);

      if (gainedCoins > 0 || gainedScore > 0) {
        coinsRef.current += gainedCoins;
        scoreRef.current += gainedScore;
        setCoins(coinsRef.current);
        setScore(scoreRef.current);
        setCombo(comboRef.current);
      }

      if (hpLoss > 0) {
        const nextHp = Math.max(0, hpRef.current - hpLoss);
        hpRef.current = nextHp;
        setHp(nextHp);
        setCombo(0);
        if (nextHp <= 0) {
          finishGame();
          return;
        }
      }

      raf = window.requestAnimationFrame(step);
    };

    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [phase, pausedByGuide, finishGame]);

  const activeRow = selectedCell?.r ?? 1;
  const hpPct = useMemo(
    () => Math.max(0, Math.min(100, (hp / MAX_HP) * 100)),
    [hp],
  );

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-black px-3 py-2 text-white select-none">
      <header className="mx-auto flex h-[76px] w-full max-w-3xl shrink-0 items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-950 px-3.5 text-xs font-bold sm:text-sm">
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-[#6D3DF5]/25 px-2.5 py-0.5 text-[#C4B2FF]">
            카페 디펜스
          </span>
          <span className="text-cyan-300">W{wave}</span>
          <div className="h-2.5 w-20 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-[#FF3D9A] transition-all"
              style={{ width: `${hpPct}%` }}
            />
          </div>
          <span className="font-mono text-[11px] text-slate-300">{hp}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="rounded-lg bg-slate-900 px-2 py-1 font-mono text-xs text-emerald-300">
            {coins}c
          </span>
          <button
            type="button"
            disabled={phase !== "play" || emp <= 0}
            onClick={triggerEmp}
            className="rounded-lg bg-[#FF3D9A] px-2.5 py-1 text-xs font-extrabold text-white disabled:bg-slate-900 disabled:text-slate-500"
          >
            EMP {emp}
          </button>
          <button
            type="button"
            onClick={openGuide}
            className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-bold text-slate-200 hover:bg-slate-800"
          >
            룰
          </button>
          <span className="rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-xs text-amber-300">
            {score}
          </span>
        </div>
      </header>

      <div className="mx-auto mt-2 flex min-h-0 w-full max-w-3xl flex-1 flex-col gap-2">
        <div className="grid min-h-0 flex-1 grid-rows-3 gap-2 rounded-3xl border border-slate-800 bg-slate-950 p-2.5">
          {[0, 1, 2].map((r) => (
            <div
              key={r}
              onClick={() =>
                setSelectedCell((prev) => ({ r, c: prev?.c ?? 0 }))
              }
              className={[
                "relative flex items-center overflow-hidden rounded-2xl border px-2 transition",
                activeRow === r
                  ? "border-[#6D3DF5] bg-[#6D3DF5]/10"
                  : "border-slate-800/90 bg-slate-900/50",
              ].join(" ")}
            >
              <div className="z-10 grid w-36 shrink-0 grid-cols-3 gap-1.5 sm:w-44">
                {[0, 1, 2].map((c) => {
                  const cell = grid[r][c];
                  const isSelected =
                    selectedCell?.r === r && selectedCell?.c === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCellClick(r, c);
                      }}
                      className={[
                        "flex h-12 flex-col items-center justify-center rounded-xl border text-[11px] font-black transition sm:h-14",
                        cell.level > 0
                          ? "border-[#C4B2FF] bg-[#6D3DF5]/40 text-white"
                          : "border-dashed border-slate-700 bg-slate-950/80 text-slate-400 hover:border-[#FF3D9A]",
                        isSelected ? "ring-2 ring-amber-300" : "",
                      ].join(" ")}
                    >
                      <span>{cell.level > 0 ? "🐱" : "+50c"}</span>
                      {cell.level > 0 && (
                        <span className="text-[9px] text-amber-200">
                          Lv.{cell.level}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div
                style={{
                  left: `${PUNCH_MIN}%`,
                  width: `${PUNCH_MAX - PUNCH_MIN}%`,
                }}
                className={[
                  "pointer-events-none absolute top-0 bottom-0 border-x border-dashed",
                  punchRow === r
                    ? "border-amber-300 bg-amber-300/20"
                    : "border-[#FF3D9A]/40 bg-[#FF3D9A]/5",
                ].join(" ")}
              />

              {raiders
                .filter((item) => item.row === r)
                .map((item) => (
                  <div
                    key={item.id}
                    style={{ left: `${item.x}%` }}
                    className={[
                      "pointer-events-none absolute z-20 flex h-10 -translate-x-1/2 items-center gap-1 rounded-full border px-2.5 text-xs font-black shadow-md",
                      item.kind === "boss"
                        ? "border-amber-200 bg-rose-600 text-white"
                        : item.kind === "vacuum"
                          ? "border-cyan-200 bg-slate-800 text-cyan-200"
                          : "border-white bg-[#FF3D9A] text-white",
                    ].join(" ")}
                  >
                    <span>
                      {item.kind === "boss"
                        ? "👾"
                        : item.kind === "vacuum"
                          ? "🌪"
                          : "🐦"}
                    </span>
                    <span className="font-mono text-[10px]">{item.hp}</span>
                  </div>
                ))}

              {fxs
                .filter((fx) => fx.row === r)
                .map((fx) => (
                  <div
                    key={fx.id}
                    style={{ left: `${fx.x}%` }}
                    className="pointer-events-none absolute top-1.5 z-30 -translate-x-1/2 rounded-full bg-amber-300 px-2 py-0.5 text-[10px] font-black text-slate-950"
                  >
                    {fx.label}
                  </div>
                ))}
            </div>
          ))}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            disabled={phase !== "play" || pausedByGuide}
            onClick={() => triggerLanePunch(activeRow)}
            className="flex-1 rounded-2xl bg-[#6D3DF5] py-3 text-sm font-black text-white hover:bg-[#5b2ee0] disabled:opacity-40"
          >
            {activeRow + 1}번 레인 냥펀치 (Space)
          </button>
          <div className="rounded-2xl border border-slate-800 bg-slate-950 px-3.5 py-3 text-xs font-bold text-slate-300">
            콤보{" "}
            <strong className="text-[#FF7AB8]">x{Math.max(1, combo)}</strong>
          </div>
        </div>
      </div>

      {phase !== "play" && !showGuide && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-950 p-5 text-center text-white shadow-2xl">
            <div className="text-xl font-black">
              {phase === "title" ? "냥냥 카페 디펜스" : "카운터 함락!"}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {phase === "title"
                ? "빈칸에 50c로 츄르포탑을 두고, 같은 레벨끼리 클릭 합체하세요. 펀치존에 들어온 적은 Space/버튼으로 직접 펀치합니다."
                : `웨이브 ${wave} · 최종 ${score}점 · 최고 ${Math.max(best, score)}점`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-4 w-full rounded-xl bg-[#6D3DF5] py-3 text-sm font-black text-white hover:bg-[#5b2ee0]"
            >
              {phase === "title" ? "▶ 영업 시작" : "↻ 다시 영업"}
            </button>
          </div>
        </div>
      )}

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cafe-defense-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-950 p-5 text-white shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-[#6D3DF5]/25 px-2.5 py-0.5 text-[11px] font-bold text-[#C4B2FF]">
                게임 방법
              </span>
              <button
                type="button"
                onClick={closeGuide}
                className="rounded-lg px-2 py-0.5 text-xs text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                닫기
              </button>
            </div>

            <h2
              id="cafe-defense-guide-title"
              className="mt-2.5 text-xl font-black"
            >
              냥냥 카페 디펜스
            </h2>

            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
              <li>
                <strong className="text-white">1. 포탑 배치 &amp; 합체:</strong>{" "}
                빈칸을 눌러{" "}
                <span className="font-mono text-emerald-300">50c</span>로
                츄르포탑을 두고, 같은 레벨끼리 클릭해{" "}
                <span className="text-[#C4B2FF]">Lv.3</span>까지 합치세요.
              </li>
              <li>
                <strong className="text-white">2. 레인 펀치:</strong> 분홍색
                펀치존에 들어온 침입자를{" "}
                <span className="font-mono text-amber-300">Space</span> /{" "}
                <span className="font-mono text-amber-300">Enter</span> 또는
                하단 버튼으로 직접 쳐내 콤보를 쌓으세요.
              </li>
              <li>
                <strong className="text-white">3. EMP 광역기:</strong> 6콤보마다
                EMP가 충전되며,{" "}
                <span className="font-mono text-[#FF7AB8]">E</span> 키나 상단{" "}
                <span className="font-mono text-[#FF7AB8]">EMP</span> 버튼으로
                전체를 밀어냅니다.
              </li>
              <li>
                <strong className="text-white">4. 레인 이동:</strong>{" "}
                <span className="font-mono text-cyan-300">↑/↓</span> 또는{" "}
                <span className="font-mono text-cyan-300">W/S</span>로 펀치 대상
                레인을 바꿀 수 있습니다.
              </li>
            </ul>

            <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-slate-300">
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
              className="mt-4 w-full rounded-xl bg-[#6D3DF5] py-2.5 text-sm font-black text-white hover:bg-[#5b2ee0]"
            >
              {pausedByGuide ? "이어서 영업하기" : "확인"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
