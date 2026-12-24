"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

type Phase = "title" | "play" | "over";

interface CardItem {
  uid: number;
  pairId: string;
  symbol: string;
  label: string;
  flipped: boolean;
  matched: boolean;
}

const PAIRS = [
  { pairId: "fish", symbol: "🐟", label: "생선" },
  { pairId: "can", symbol: "🥫", label: "캔" },
  { pairId: "churu", symbol: "✨", label: "츄르" },
  { pairId: "cheese", symbol: "🧀", label: "치즈냥" },
  { pairId: "crown", symbol: "👑", label: "왕냥이" },
  { pairId: "paw", symbol: "🐾", label: "젤리" },
] as const;

const ROUND_SEC = 50;
const STORAGE_KEY = "cat_memory_best_v1";

function createOrderedDeck(): CardItem[] {
  return [...PAIRS, ...PAIRS].map((item, idx) => ({
    uid: idx + 1,
    pairId: item.pairId,
    symbol: item.symbol,
    label: item.label,
    flipped: false,
    matched: false,
  }));
}

function shuffleInClient(items: CardItem[]): CardItem[] {
  const next = items.map((c) => ({ ...c, flipped: false, matched: false }));
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

export default function CatMemory() {
  const [phase, setPhase] = useState<Phase>("title");
  const [deck, setDeck] = useState<CardItem[]>(() => createOrderedDeck());
  const [selectedUids, setSelectedUids] = useState<number[]>([]);
  const [locked, setLocked] = useState(false);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [moves, setMoves] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SEC);

  const phaseRef = useRef<Phase>("title");
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const timeLeftRef = useRef(ROUND_SEC);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    timeLeftRef.current = timeLeft;
  }, [timeLeft]);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      setDeck((prev) => shuffleInClient(prev));
      try {
        const saved = Number(window.localStorage.getItem(STORAGE_KEY) ?? "0");
        if (Number.isFinite(saved) && saved > 0) setBest(saved);
      } catch {
        // ignore
      }
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };
  }, []);

  const finishGame = useCallback((bonus = 0) => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }

    const finalScore = Math.max(0, scoreRef.current + bonus);
    scoreRef.current = finalScore;
    phaseRef.current = "over";

    setScore(finalScore);
    setLocked(false);
    setSelectedUids([]);
    setPhase("over");

    try {
      const prev = Number(window.localStorage.getItem(STORAGE_KEY) ?? "0");
      const nextBest = Math.max(prev, finalScore);
      window.localStorage.setItem(STORAGE_KEY, String(nextBest));
      setBest(nextBest);
    } catch {
      setBest((prev) => Math.max(prev, finalScore));
    }
  }, []);

  const startGame = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }

    scoreRef.current = 0;
    comboRef.current = 0;
    timeLeftRef.current = ROUND_SEC;
    phaseRef.current = "play";

    setDeck((prev) => shuffleInClient(prev));
    setSelectedUids([]);
    setLocked(false);
    setScore(0);
    setCombo(0);
    setMoves(0);
    setTimeLeft(ROUND_SEC);
    setPhase("play");
  }, []);

  useEffect(() => {
    if (phase !== "play") return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          timeLeftRef.current = 0;
          finishGame(0);
          return 0;
        }
        const next = prev - 1;
        timeLeftRef.current = next;
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, finishGame]);

  const matchedPairs = useMemo(
    () => deck.filter((c) => c.matched).length / 2,
    [deck],
  );

  const handleFlip = useCallback(
    (uid: number) => {
      if (phaseRef.current !== "play" || locked) return;
      const target = deck.find((c) => c.uid === uid);
      if (!target || target.flipped || target.matched) return;

      const nextDeck = deck.map((c) =>
        c.uid === uid ? { ...c, flipped: true } : c,
      );
      const nextSelected = [...selectedUids, uid];

      setDeck(nextDeck);
      setSelectedUids(nextSelected);

      if (nextSelected.length < 2) return;

      setMoves((m) => m + 1);
      setLocked(true);

      const [firstUid, secondUid] = nextSelected;
      const firstCard = nextDeck.find((c) => c.uid === firstUid);
      const secondCard = nextDeck.find((c) => c.uid === secondUid);

      if (firstCard && secondCard && firstCard.pairId === secondCard.pairId) {
        timeoutRef.current = window.setTimeout(() => {
          timeoutRef.current = null;
          if (phaseRef.current !== "play") return;

          const nextCombo = comboRef.current + 1;
          comboRef.current = nextCombo;
          const gained = 200 + (nextCombo - 1) * 75;
          scoreRef.current += gained;

          setCombo(nextCombo);
          setScore(scoreRef.current);

          setDeck((prev) => {
            const resolved = prev.map((c) =>
              c.uid === firstUid || c.uid === secondUid
                ? { ...c, matched: true }
                : c,
            );
            if (resolved.every((c) => c.matched)) {
              window.setTimeout(() => {
                if (phaseRef.current === "play") {
                  finishGame(timeLeftRef.current * 25);
                }
              }, 0);
            }
            return resolved;
          });

          setSelectedUids([]);
          setLocked(false);
        }, 220);
      } else {
        timeoutRef.current = window.setTimeout(() => {
          timeoutRef.current = null;
          if (phaseRef.current !== "play") return;

          comboRef.current = 0;
          setCombo(0);
          setDeck((prev) =>
            prev.map((c) =>
              c.uid === firstUid || c.uid === secondUid
                ? { ...c, flipped: false }
                : c,
            ),
          );
          setSelectedUids([]);
          setLocked(false);
        }, 650);
      }
    },
    [locked, deck, selectedUids, finishGame],
  );

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 overflow-hidden bg-black px-3 text-white select-none">
      <header className="flex h-[76px] w-full max-w-[440px] shrink-0 items-center justify-between rounded-2xl border border-slate-800 bg-slate-950 px-3.5 text-sm font-bold">
        <span className="text-cyan-300">⏱ {timeLeft}s</span>
        <span className="font-mono text-amber-300">{score}점</span>
        <span className="text-[#FF7AB8]">
          {matchedPairs}/{PAIRS.length}쌍
        </span>
        <span className="font-mono text-xs text-slate-300">
          최고 {Math.max(best, score)}
        </span>
      </header>

      <div className="relative w-full max-w-[440px] rounded-3xl border border-slate-800 bg-slate-950 p-3">
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
          {deck.map((card) => {
            const revealed = card.flipped || card.matched;
            return (
              <button
                key={card.uid}
                type="button"
                disabled={phase !== "play" || revealed || locked}
                onClick={() => handleFlip(card.uid)}
                className={[
                  "flex aspect-square flex-col items-center justify-center rounded-2xl border text-center transition",
                  card.matched
                    ? "border-emerald-400/70 bg-emerald-500/15 text-white"
                    : revealed
                      ? "border-[#FF3D9A] bg-[#FF3D9A]/20 text-white"
                      : "border-slate-800 bg-slate-900 text-[#C4B2FF] hover:border-[#6D3DF5]",
                ].join(" ")}
              >
                <span className="text-2xl">
                  {revealed ? card.symbol : "🐱"}
                </span>
                <span className="mt-1 text-[10px] font-bold text-slate-300">
                  {revealed ? card.label : "뒤집기"}
                </span>
              </button>
            );
          })}
        </div>

        {phase !== "play" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-3xl bg-black/82 p-5 text-center backdrop-blur-xs">
            <div className="text-xl font-black">
              {phase === "title" ? "냥냥 메모리" : "라운드 종료!"}
            </div>
            <p className="max-w-xs text-xs text-slate-300">
              {phase === "title"
                ? "제한 시간 안에 같은 간식·냥이 카드 6쌍을 모두 맞춰보세요."
                : `${matchedPairs}/${PAIRS.length}쌍 · ${moves}회 시도 · 최종 ${score}점`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-[#6D3DF5] px-6 py-3 text-sm font-black text-white hover:bg-[#5b2ee0]"
            >
              {phase === "title" ? "▶ 시작하기" : "↻ 다시 도전"}
            </button>
          </div>
        )}
      </div>

      <div className="flex w-full max-w-[440px] items-center justify-between text-xs text-slate-400">
        <span>콤보 {combo > 0 ? `x${combo}` : "-"}</span>
        <span>시도 {moves}회</span>
      </div>
    </div>
  );
}
