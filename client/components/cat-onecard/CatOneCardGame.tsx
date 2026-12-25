"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

type Suit = "spade" | "heart" | "diamond" | "club";
type GamePhase = "title" | "play" | "over";
type TurnOwner = "player" | "ai";

interface Card {
  id: string;
  suit: Suit;
  rank: string;
}

const SUITS: { suit: Suit; symbol: string; label: string; color: string }[] = [
  { suit: "spade", symbol: "♠", label: "스페이드", color: "text-cyan-300" },
  { suit: "heart", symbol: "♥", label: "하트", color: "text-[#FF7AB8]" },
  { suit: "diamond", symbol: "♦", label: "다이아", color: "text-amber-300" },
  { suit: "club", symbol: "♣", label: "클로버", color: "text-[#C4B2FF]" },
];

const RANKS = [
  "A",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "J",
  "Q",
  "K",
];

const BEST_STORAGE_KEY = "cat_onecard_best_wins_v1";
const GUIDE_STORAGE_KEY = "cat_onecard_hide_guide_v1";

function getSuitMeta(suit: Suit) {
  return SUITS.find((s) => s.suit === suit) ?? SUITS[0];
}

function createShuffledDeck(): Card[] {
  const deck: Card[] = [];
  let seq = 1;
  for (const s of SUITS) {
    for (const rank of RANKS) {
      deck.push({ id: `${s.suit}-${rank}-${seq++}`, suit: s.suit, rank });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function canPlayCard(
  card: Card,
  topCard: Card,
  activeSuit: Suit,
  attackStack: number,
): boolean {
  if (attackStack > 0) {
    return card.rank === "2" || card.rank === "A";
  }
  return card.suit === activeSuit || card.rank === topCard.rank;
}

function getSpecialHint(rank: string): string {
  if (rank === "2") return "공격 +2";
  if (rank === "A") return "공격 +3";
  if (rank === "7") return "무늬변경";
  if (rank === "J") return "점프";
  if (rank === "Q" || rank === "K") return "한번더";
  return "";
}

export default function CatOneCardGame() {
  const [phase, setPhase] = useState<GamePhase>("title");
  const [turn, setTurn] = useState<TurnOwner>("player");
  const [deck, setDeck] = useState<Card[]>([]);
  const [discard, setDiscard] = useState<Card[]>([]);
  const [activeSuit, setActiveSuit] = useState<Suit>("spade");
  const [playerHand, setPlayerHand] = useState<Card[]>([]);
  const [aiHand, setAiHand] = useState<Card[]>([]);
  const [attackStack, setAttackStack] = useState(0);
  const [choosingSuit, setChoosingSuit] = useState(false);
  const [winner, setWinner] = useState<"player" | "ai" | null>(null);
  const [wins, setWins] = useState(0);
  const [bestWins, setBestWins] = useState(0);
  const [banner, setBanner] = useState(
    "같은 무늬나 숫자를 내서 손패를 먼저 비우세요!",
  );

  const [showGuide, setShowGuide] = useState(false);
  const [hideGuideAgain, setHideGuideAgain] = useState(false);
  const [pausedByGuide, setPausedByGuide] = useState(false);

  const aiTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const saved = Number(
        window.localStorage.getItem(BEST_STORAGE_KEY) ?? "0",
      );
      if (Number.isFinite(saved) && saved > 0) setBestWins(saved);
      if (window.localStorage.getItem(GUIDE_STORAGE_KEY) !== "1") {
        setShowGuide(true);
      }
    } catch {
      setShowGuide(true);
    }
    return () => {
      if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    };
  }, []);

  const drawCards = useCallback(
    (
      count: number,
      currentDeck: Card[],
      currentDiscard: Card[],
    ): { drawn: Card[]; nextDeck: Card[]; nextDiscard: Card[] } => {
      let pool = [...currentDeck];
      let pile = [...currentDiscard];

      if (pool.length < count && pile.length > 1) {
        const top = pile[pile.length - 1];
        const recycled = pile.slice(0, -1);
        for (let i = recycled.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [recycled[i], recycled[j]] = [recycled[j], recycled[i]];
        }
        pool = [...pool, ...recycled];
        pile = [top];
      }

      const drawn = pool.slice(0, count);
      const nextDeck = pool.slice(count);
      return { drawn, nextDeck, nextDiscard: pile };
    },
    [],
  );

  const startGame = useCallback(() => {
    if (aiTimerRef.current !== null) {
      window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
    const fresh = createShuffledDeck();
    const pHand = fresh.slice(0, 7);
    const aHand = fresh.slice(7, 14);
    const firstTop = fresh[14];
    const rest = fresh.slice(15);

    setDeck(rest);
    setDiscard([firstTop]);
    setActiveSuit(firstTop.suit);
    setPlayerHand(pHand);
    setAiHand(aHand);
    setAttackStack(0);
    setChoosingSuit(false);
    setWinner(null);
    setTurn("player");
    setPausedByGuide(false);
    setBanner(
      `시작 카드: ${getSuitMeta(firstTop.suit).symbol} ${firstTop.rank} · 내 차례!`,
    );
    setPhase("play");
  }, []);

  const recordWin = useCallback(() => {
    setWins((prev) => {
      const next = prev + 1;
      setBestWins((b) => {
        const updated = Math.max(b, next);
        try {
          window.localStorage.setItem(BEST_STORAGE_KEY, String(updated));
        } catch {
          // ignore
        }
        return updated;
      });
      return next;
    });
  }, []);

  const finishMatch = useCallback(
    (who: "player" | "ai") => {
      if (aiTimerRef.current !== null) {
        window.clearTimeout(aiTimerRef.current);
        aiTimerRef.current = null;
      }
      setWinner(who);
      setPhase("over");
      if (who === "player") {
        recordWin();
        setBanner("원카드 승리! 손패를 모두 비웠어요 🎉");
      } else {
        setWins(0);
        setBanner("AI 냥이가 먼저 손패를 비웠어요.");
      }
    },
    [recordWin],
  );

  const topCard = discard[discard.length - 1] ?? null;

  const handlePlayerPlay = useCallback(
    (card: Card) => {
      if (
        phase !== "play" ||
        turn !== "player" ||
        choosingSuit ||
        pausedByGuide ||
        !topCard
      ) {
        return;
      }
      if (!canPlayCard(card, topCard, activeSuit, attackStack)) return;

      const nextHand = playerHand.filter((c) => c.id !== card.id);
      const nextDiscard = [...discard, card];
      setPlayerHand(nextHand);
      setDiscard(nextDiscard);

      if (nextHand.length === 0) {
        finishMatch("player");
        return;
      }

      if (card.rank === "2") {
        const nextStack = attackStack + 2;
        setAttackStack(nextStack);
        setActiveSuit(card.suit);
        setTurn("ai");
        setBanner(`2 공격! AI에게 +${nextStack}장 누적`);
        return;
      }

      if (card.rank === "A") {
        const nextStack = attackStack + 3;
        setAttackStack(nextStack);
        setActiveSuit(card.suit);
        setTurn("ai");
        setBanner(`A 공격! AI에게 +${nextStack}장 누적`);
        return;
      }

      if (card.rank === "7") {
        setChoosingSuit(true);
        setBanner("바꿀 무늬를 선택하세요!");
        return;
      }

      setActiveSuit(card.suit);
      if (card.rank === "J" || card.rank === "Q" || card.rank === "K") {
        setBanner(
          nextHand.length === 1
            ? "원카드! 한 번 더 낼 수 있어요."
            : `${card.rank} 효과! 내 차례 한 번 더!`,
        );
        return;
      }

      setTurn("ai");
      setBanner(
        nextHand.length === 1
          ? "원카드! AI 냥이 차례..."
          : "AI 냥이 생각 중...",
      );
    },
    [
      phase,
      turn,
      choosingSuit,
      pausedByGuide,
      topCard,
      activeSuit,
      attackStack,
      playerHand,
      discard,
      finishMatch,
    ],
  );

  const handleSelectSuit = useCallback((suit: Suit) => {
    setActiveSuit(suit);
    setChoosingSuit(false);
    setTurn("ai");
    const meta = getSuitMeta(suit);
    setBanner(`무늬를 ${meta.symbol}(${meta.label})로 변경! AI 차례...`);
  }, []);

  const handlePlayerDraw = useCallback(() => {
    if (phase !== "play" || turn !== "player" || choosingSuit || pausedByGuide)
      return;
    const drawCount = attackStack > 0 ? attackStack : 1;
    const { drawn, nextDeck, nextDiscard } = drawCards(
      drawCount,
      deck,
      discard,
    );

    setDeck(nextDeck);
    setDiscard(nextDiscard);
    setPlayerHand((prev) => [...prev, ...drawn]);
    setAttackStack(0);
    setTurn("ai");
    setBanner(
      drawCount > 1
        ? `공격을 받아 ${drawCount}장을 뽑았어요. AI 차례...`
        : "카드를 1장 뽑았어요. AI 차례...",
    );
  }, [
    phase,
    turn,
    choosingSuit,
    pausedByGuide,
    attackStack,
    deck,
    discard,
    drawCards,
  ]);

  // AI 턴 자동 진행
  useEffect(() => {
    if (phase !== "play" || turn !== "ai" || pausedByGuide || !topCard) return;

    aiTimerRef.current = window.setTimeout(() => {
      const playable = aiHand.filter((c) =>
        canPlayCard(c, topCard, activeSuit, attackStack),
      );

      if (playable.length === 0) {
        const drawCount = attackStack > 0 ? attackStack : 1;
        const { drawn, nextDeck, nextDiscard } = drawCards(
          drawCount,
          deck,
          discard,
        );
        setDeck(nextDeck);
        setDiscard(nextDiscard);
        setAiHand((prev) => [...prev, ...drawn]);
        setAttackStack(0);
        setTurn("player");
        setBanner(
          drawCount > 1
            ? `AI가 공격을 받아 ${drawCount}장을 뽑았어요! 내 차례!`
            : "AI가 1장 뽑고 턴을 넘겼어요. 내 차례!",
        );
        return;
      }

      const chosen =
        playable.find((c) => c.rank === "2" || c.rank === "A") ??
        playable.find(
          (c) =>
            c.rank === "7" ||
            c.rank === "J" ||
            c.rank === "Q" ||
            c.rank === "K",
        ) ??
        playable[0];

      const nextAiHand = aiHand.filter((c) => c.id !== chosen.id);
      const nextDiscard = [...discard, chosen];
      setAiHand(nextAiHand);
      setDiscard(nextDiscard);

      if (nextAiHand.length === 0) {
        finishMatch("ai");
        return;
      }

      if (chosen.rank === "2") {
        const nextStack = attackStack + 2;
        setAttackStack(nextStack);
        setActiveSuit(chosen.suit);
        setTurn("player");
        setBanner(`AI가 2 공격! 2·A로 막거나 ${nextStack}장 뽑기`);
        return;
      }

      if (chosen.rank === "A") {
        const nextStack = attackStack + 3;
        setAttackStack(nextStack);
        setActiveSuit(chosen.suit);
        setTurn("player");
        setBanner(`AI가 A 공격! 2·A로 막거나 ${nextStack}장 뽑기`);
        return;
      }

      if (chosen.rank === "7") {
        const counts: Record<Suit, number> = {
          spade: 0,
          heart: 0,
          diamond: 0,
          club: 0,
        };
        for (const c of nextAiHand) counts[c.suit] += 1;
        const bestSuit = (Object.keys(counts) as Suit[]).sort(
          (a, b) => counts[b] - counts[a],
        )[0];
        setActiveSuit(bestSuit);
        setTurn("player");
        const meta = getSuitMeta(bestSuit);
        setBanner(`AI가 7로 무늬를 ${meta.symbol}(${meta.label})로 바꿨어요!`);
        return;
      }

      setActiveSuit(chosen.suit);
      if (chosen.rank === "J" || chosen.rank === "Q" || chosen.rank === "K") {
        setBanner(`AI가 ${chosen.rank}로 한 번 더 냅니다!`);
        setTurn("player");
        return;
      }

      setTurn("player");
      setBanner(
        nextAiHand.length === 1
          ? "주의! AI가 원카드(1장 남음)입니다!"
          : `내 차례! (${getSuitMeta(chosen.suit).symbol} ${chosen.rank})`,
      );
    }, 680);

    return () => {
      if (aiTimerRef.current !== null) {
        window.clearTimeout(aiTimerRef.current);
        aiTimerRef.current = null;
      }
    };
  }, [
    phase,
    turn,
    pausedByGuide,
    topCard,
    aiHand,
    activeSuit,
    attackStack,
    deck,
    discard,
    drawCards,
    finishMatch,
  ]);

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

  const activeSuitMeta = useMemo(() => getSuitMeta(activeSuit), [activeSuit]);
  const hasPlayable = useMemo(() => {
    if (!topCard) return false;
    return playerHand.some((c) =>
      canPlayCard(c, topCard, activeSuit, attackStack),
    );
  }, [playerHand, topCard, activeSuit, attackStack]);

  return (
    <div className="flex min-h-dvh w-full flex-col overflow-y-auto bg-black px-3 py-2 text-white select-none">
      <header className="mx-auto flex min-h-[60px] w-full max-w-2xl shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs font-bold sm:h-[76px] sm:flex-nowrap sm:px-3.5 sm:text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-[#6D3DF5]/25 px-2.5 py-0.5 text-[#C4B2FF]">
            냥냥 원카드
          </span>
          <span className="font-mono text-emerald-300">{wins}연승</span>
          <span className="hidden font-mono text-xs text-amber-300 sm:inline">
            BEST {bestWins}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {attackStack > 0 && (
            <span className="rounded-lg bg-rose-600 px-2 py-1 font-mono text-xs font-black text-white">
              공격 +{attackStack}
            </span>
          )}
          <button
            type="button"
            onClick={openGuide}
            className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-bold text-slate-200 hover:bg-slate-800"
          >
            룰
          </button>
          <button
            type="button"
            onClick={startGame}
            className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-bold text-slate-200 hover:bg-slate-800"
          >
            새게임
          </button>
        </div>
      </header>

      <main className="mx-auto mt-2 flex w-full max-w-2xl flex-1 flex-col justify-between gap-3 rounded-3xl border border-slate-800 bg-slate-950 p-3 sm:mt-2.5 sm:p-4">
        {/* AI 냥이 */}
        <section className="flex items-center justify-between rounded-2xl border border-slate-800/80 bg-slate-900/50 px-3 py-2.5">
          <div className="flex items-center gap-2">
            <span className="text-lg">🐱</span>
            <span className="text-xs font-bold text-slate-200">AI 냥이</span>
            {aiHand.length === 1 && (
              <span className="rounded bg-[#FF3D9A] px-1.5 py-0.5 text-[10px] font-black text-white">
                원카드!
              </span>
            )}
          </div>
          <span className="font-mono text-xs text-cyan-300">
            남은 패 {aiHand.length}장
          </span>
        </section>

        {/* 가운데 덱 & 버림 더미 */}
        <section className="flex items-center justify-center gap-5 py-2 sm:gap-8">
          <button
            type="button"
            disabled={
              phase !== "play" ||
              turn !== "player" ||
              choosingSuit ||
              pausedByGuide
            }
            onClick={handlePlayerDraw}
            className={[
              "flex h-24 w-16 flex-col items-center justify-center rounded-2xl border-2 text-center transition sm:h-28 sm:w-20",
              !hasPlayable && turn === "player" && phase === "play"
                ? "animate-pulse border-amber-300 bg-[#6D3DF5] text-white"
                : "border-[#C4B2FF]/50 bg-slate-900 text-[#C4B2FF] hover:border-[#6D3DF5]",
              "disabled:opacity-50",
            ].join(" ")}
          >
            <span className="text-xs font-black">
              {attackStack > 0 ? `+${attackStack} 받기` : "1장 뽑기"}
            </span>
            <span className="mt-1 font-mono text-[10px] text-slate-300">
              {deck.length}장
            </span>
          </button>

          {topCard && (
            <div className="flex flex-col items-center gap-1.5">
              <div className="flex h-24 w-16 flex-col justify-between rounded-2xl border-2 border-[#FF3D9A] bg-slate-900 p-2 shadow-[0_0_20px_rgba(255,61,154,0.3)] sm:h-28 sm:w-20">
                <div className="flex items-center justify-between text-xs font-black">
                  <span className={getSuitMeta(topCard.suit).color}>
                    {topCard.rank}
                  </span>
                  <span className={getSuitMeta(topCard.suit).color}>
                    {getSuitMeta(topCard.suit).symbol}
                  </span>
                </div>
                <div
                  className={`text-center text-2xl font-black ${activeSuitMeta.color}`}
                >
                  {activeSuitMeta.symbol}
                </div>
                <div className="text-right text-[9px] font-bold text-slate-400">
                  {getSpecialHint(topCard.rank) || "일반"}
                </div>
              </div>
              <span className="text-[11px] font-bold text-slate-300">
                현재 무늬:{" "}
                <span className={activeSuitMeta.color}>
                  {activeSuitMeta.symbol}
                </span>
              </span>
            </div>
          )}
        </section>

        {/* 안내 배너 */}
        <div className="rounded-2xl border border-[#6D3DF5]/40 bg-[#6D3DF5]/10 px-3 py-2 text-center text-xs font-extrabold text-[#E5DCFF] sm:text-sm">
          {pausedByGuide ? "룰 확인 중 (일시정지)" : banner}
        </div>

        {/* 7 무늬 선택 바 */}
        {choosingSuit && (
          <div className="grid grid-cols-4 gap-2">
            {SUITS.map((s) => (
              <button
                key={s.suit}
                type="button"
                onClick={() => handleSelectSuit(s.suit)}
                className="flex flex-col items-center justify-center rounded-xl border border-slate-700 bg-slate-900 py-2 hover:border-[#FF3D9A]"
              >
                <span className={`text-xl font-black ${s.color}`}>
                  {s.symbol}
                </span>
                <span className="text-[10px] text-slate-300">{s.label}</span>
              </button>
            ))}
          </div>
        )}

        {/* 내 손패 */}
        <section>
          <div className="mb-1.5 flex items-center justify-between text-xs text-slate-400">
            <span>내 손패 ({playerHand.length}장)</span>
            {playerHand.length === 1 && (
              <span className="rounded bg-[#FF3D9A] px-2 py-0.5 text-[10px] font-black text-white">
                원카드!
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {playerHand.map((card) => {
              const playable =
                phase === "play" &&
                turn === "player" &&
                !choosingSuit &&
                topCard !== null &&
                canPlayCard(card, topCard, activeSuit, attackStack);
              const meta = getSuitMeta(card.suit);
              const hint = getSpecialHint(card.rank);
              return (
                <button
                  key={card.id}
                  type="button"
                  disabled={!playable}
                  onClick={() => handlePlayerPlay(card)}
                  className={[
                    "flex h-20 w-14 flex-col justify-between rounded-xl border p-1.5 text-left transition sm:h-24 sm:w-16",
                    playable
                      ? "-translate-y-1 border-[#FF3D9A] bg-slate-900 shadow-lg hover:bg-slate-800"
                      : "border-slate-800 bg-slate-950 opacity-45",
                  ].join(" ")}
                >
                  <div className="flex items-center justify-between text-[11px] font-black sm:text-xs">
                    <span className={meta.color}>{card.rank}</span>
                    <span className={meta.color}>{meta.symbol}</span>
                  </div>
                  <div
                    className={`text-center text-lg font-black ${meta.color}`}
                  >
                    {meta.symbol}
                  </div>
                  <div className="truncate text-center text-[9px] font-bold text-slate-300">
                    {hint || " "}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </main>

      {(phase === "title" || phase === "over") && !showGuide && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
          <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-slate-700 bg-slate-950 p-5 text-center text-white shadow-2xl">
            <div className="text-xl font-black">
              {phase === "title"
                ? "냥냥 원카드"
                : winner === "player"
                  ? "승리! 원카드 마스터"
                  : "아쉽게 패배!"}
            </div>
            <p className="mt-2 text-xs text-slate-300">
              {phase === "title"
                ? "같은 무늬·숫자를 내서 AI 냥이보다 먼저 손패를 비우세요."
                : `현재 ${wins}연승 · 최고 기록 ${bestWins}연승`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-4 w-full rounded-xl bg-[#6D3DF5] py-3 text-sm font-black text-white hover:bg-[#5b2ee0]"
            >
              {phase === "title" ? "▶ 카드 게임 시작" : "↻ 다음 판 도전"}
            </button>
          </div>
        </div>
      )}

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="onecard-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-700 bg-slate-950 p-5 text-white shadow-2xl">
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

            <h2 id="onecard-guide-title" className="mt-2.5 text-xl font-black">
              냥냥 원카드
            </h2>

            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
              <li>
                <strong className="text-white">기본 규칙:</strong> 가운데 카드와{" "}
                <span className="text-cyan-300">같은 무늬</span> 또는{" "}
                <span className="text-amber-300">같은 숫자</span>를 내세요. 낼
                게 없으면 <span className="text-white">1장 뽑기</span>를
                누릅니다.
              </li>
              <li>
                <strong className="text-[#FF7AB8]">공격 카드 (2, A):</strong>{" "}
                `2`는 +2장, `A`는 +3장 공격! 상대가 공격했을 땐 `2`나 `A`로만
                받아칠 수 있어요.
              </li>
              <li>
                <strong className="text-[#C4B2FF]">
                  특수 카드 (7, J, Q, K):
                </strong>{" "}
                `7`은 원하는 무늬로 변경, `J/Q/K`는 내 차례 한 번 더!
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
              {pausedByGuide ? "이어서 플레이" : "알겠어요, 시작!"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
