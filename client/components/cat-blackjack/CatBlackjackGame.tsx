"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

type Suit = "spade" | "heart" | "diamond" | "club";
type RoundPhase = "betting" | "player" | "dealer" | "settled" | "over";

interface Card {
  id: string;
  suit: Suit;
  rank: string;
  value: number;
}

const SUITS: { suit: Suit; symbol: string; color: string }[] = [
  { suit: "spade", symbol: "♠", color: "text-cyan-300" },
  { suit: "heart", symbol: "♥", color: "text-[#FF7AB8]" },
  { suit: "diamond", symbol: "♦", color: "text-amber-300" },
  { suit: "club", symbol: "♣", color: "text-[#C4B2FF]" },
];

const RANKS: { rank: string; value: number }[] = [
  { rank: "A", value: 11 },
  { rank: "2", value: 2 },
  { rank: "3", value: 3 },
  { rank: "4", value: 4 },
  { rank: "5", value: 5 },
  { rank: "6", value: 6 },
  { rank: "7", value: 7 },
  { rank: "8", value: 8 },
  { rank: "9", value: 9 },
  { rank: "10", value: 10 },
  { rank: "J", value: 10 },
  { rank: "Q", value: 10 },
  { rank: "K", value: 10 },
];

const INITIAL_CHIPS = 500;
const BEST_STORAGE_KEY = "cat_blackjack_best_v1";
const GUIDE_STORAGE_KEY = "cat_blackjack_hide_guide_v1";

function createDeck(): Card[] {
  const deck: Card[] = [];
  let seq = 1;
  for (let d = 0; d < 2; d++) {
    for (const s of SUITS) {
      for (const r of RANKS) {
        deck.push({
          id: `${d}-${s.suit}-${r.rank}-${seq++}`,
          suit: s.suit,
          rank: r.rank,
          value: r.value,
        });
      }
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function calcHandTotal(cards: Card[]): { total: number; isSoft: boolean } {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    total += c.value;
    if (c.rank === "A") aces += 1;
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return { total, isSoft: aces > 0 && total <= 21 };
}

function getSuitMeta(suit: Suit) {
  return SUITS.find((s) => s.suit === suit) ?? SUITS[0];
}

function getBeginnerHint(total: number): string {
  if (total <= 11)
    return `${total}점! 더 받아도 절대 21을 넘지 않아요. [히트] 추천!`;
  if (total <= 16)
    return `${total}점이네요. 1장 더 받거나(히트), 안전하게 멈출 수(스탠드) 있어요.`;
  if (total <= 20)
    return `${total}점! 아주 좋아요. 멈추고 딜러 결과를 보는 [스탠드]를 추천해요.`;
  return "21점! 최고의 점수입니다.";
}

export default function CatBlackjackGame() {
  const [deck, setDeck] = useState<Card[]>(() => createDeck());
  const [playerHand, setPlayerHand] = useState<Card[]>([]);
  const [dealerHand, setDealerHand] = useState<Card[]>([]);
  const [hideDealerHole, setHideDealerHole] = useState(true);

  const [chips, setChips] = useState(INITIAL_CHIPS);
  const [bestChips, setBestChips] = useState(INITIAL_CHIPS);
  const [bet, setBet] = useState(50);
  const [streak, setStreak] = useState(0);
  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState<RoundPhase>("betting");
  const [banner, setBanner] = useState(
    "칩을 고르고 [딜 시작]을 눌러 카드를 받아보세요.",
  );

  const [showGuide, setShowGuide] = useState(false);
  const [hideGuideAgain, setHideGuideAgain] = useState(false);
  const [pausedByGuide, setPausedByGuide] = useState(false);

  const chipsRef = useRef(INITIAL_CHIPS);

  useEffect(() => {
    try {
      const saved = Number(
        window.localStorage.getItem(BEST_STORAGE_KEY) ?? "0",
      );
      if (Number.isFinite(saved) && saved > INITIAL_CHIPS) {
        setBestChips(saved);
      }
      if (window.localStorage.getItem(GUIDE_STORAGE_KEY) !== "1") {
        setShowGuide(true);
      }
    } catch {
      setShowGuide(true);
    }
  }, []);

  const syncBestChips = useCallback((nextChips: number) => {
    chipsRef.current = nextChips;
    setBestChips((prev) => {
      const updated = Math.max(prev, nextChips);
      try {
        window.localStorage.setItem(BEST_STORAGE_KEY, String(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  }, []);

  const drawFromDeck = useCallback(
    (source: Card[], count: number): { drawn: Card[]; rest: Card[] } => {
      const pool =
        source.length >= count ? source : [...source, ...createDeck()];
      return {
        drawn: pool.slice(0, count),
        rest: pool.slice(count),
      };
    },
    [],
  );

  const settleRound = useCallback(
    (
      finalPlayer: Card[],
      finalDealer: Card[],
      activeBet: number,
      currentStreak: number,
    ) => {
      const pTotal = calcHandTotal(finalPlayer).total;
      const dTotal = calcHandTotal(finalDealer).total;

      let payout = 0;
      let nextStreak = 0;
      let msg = "";

      if (pTotal > 21) {
        msg = `21을 넘었어요 (${pTotal}점) — 버스트로 패배`;
      } else if (dTotal > 21) {
        nextStreak = currentStreak + 1;
        const streakBonus = Math.min(80, (nextStreak - 1) * 15);
        payout = activeBet * 2 + streakBonus;
        msg = `딜러가 21을 넘었어요! 승리 +${payout} 칩`;
      } else if (
        finalPlayer.length === 2 &&
        pTotal === 21 &&
        !(finalDealer.length === 2 && dTotal === 21)
      ) {
        nextStreak = currentStreak + 1;
        payout = Math.round(activeBet * 2.5);
        msg = `첫 2장으로 21점! 냥 블랙잭 +${payout} 칩`;
      } else if (pTotal > dTotal) {
        nextStreak = currentStreak + 1;
        const streakBonus = Math.min(60, (nextStreak - 1) * 15);
        payout = activeBet * 2 + streakBonus;
        msg = `21에 더 가까워 승리! (${pTotal} vs ${dTotal}) +${payout} 칩`;
      } else if (pTotal === dTotal) {
        payout = activeBet;
        nextStreak = currentStreak;
        msg = `동점! (${pTotal}점) — 걸었던 칩 반환`;
      } else {
        msg = `딜러가 21에 더 가까워 패배 (${pTotal} vs ${dTotal})`;
      }

      setHideDealerHole(false);
      setStreak(nextStreak);
      setBanner(msg);

      setChips((prev) => {
        const nextChips = prev + payout;
        syncBestChips(nextChips);
        if (nextChips <= 0) {
          setPhase("over");
        } else {
          setPhase("settled");
        }
        return nextChips;
      });
    },
    [syncBestChips],
  );

  const dealRound = useCallback(() => {
    if (pausedByGuide) return;
    const validBet = Math.max(10, Math.min(bet, chipsRef.current));
    if (chipsRef.current < validBet) {
      setPhase("over");
      return;
    }

    const { drawn, rest } = drawFromDeck(deck, 4);
    const pHand = [drawn[0], drawn[2]];
    const dHand = [drawn[1], drawn[3]];

    const nextChips = chipsRef.current - validBet;
    chipsRef.current = nextChips;
    setChips(nextChips);
    setBet(validBet);
    setDeck(rest);
    setPlayerHand(pHand);
    setDealerHand(dHand);
    setHideDealerHole(true);
    setRound((r) => r + 1);

    const pTotal = calcHandTotal(pHand).total;
    const dTotal = calcHandTotal(dHand).total;

    if (pTotal === 21 || dTotal === 21) {
      settleRound(pHand, dHand, validBet, streak);
    } else {
      setPhase("player");
      setBanner(getBeginnerHint(pTotal));
    }
  }, [pausedByGuide, bet, deck, drawFromDeck, settleRound, streak]);

  const runDealerTurn = useCallback(
    (currentDeck: Card[], pHand: Card[], dHand: Card[], activeBet: number) => {
      setPhase("dealer");
      setHideDealerHole(false);

      let pool = [...currentDeck];
      const nextDealer = [...dHand];

      while (calcHandTotal(nextDealer).total < 17) {
        const { drawn, rest } = drawFromDeck(pool, 1);
        nextDealer.push(drawn[0]);
        pool = rest;
      }

      setDeck(pool);
      setDealerHand(nextDealer);
      settleRound(pHand, nextDealer, activeBet, streak);
    },
    [drawFromDeck, settleRound, streak],
  );

  const handleHit = useCallback(() => {
    if (phase !== "player" || pausedByGuide) return;
    const { drawn, rest } = drawFromDeck(deck, 1);
    const nextPlayer = [...playerHand, drawn[0]];
    setDeck(rest);
    setPlayerHand(nextPlayer);

    const total = calcHandTotal(nextPlayer).total;
    if (total >= 21) {
      runDealerTurn(rest, nextPlayer, dealerHand, bet);
    } else {
      setBanner(getBeginnerHint(total));
    }
  }, [
    phase,
    pausedByGuide,
    drawFromDeck,
    deck,
    playerHand,
    dealerHand,
    bet,
    runDealerTurn,
  ]);

  const handleStand = useCallback(() => {
    if (phase !== "player" || pausedByGuide) return;
    runDealerTurn(deck, playerHand, dealerHand, bet);
  }, [phase, pausedByGuide, runDealerTurn, deck, playerHand, dealerHand, bet]);

  const handleDouble = useCallback(() => {
    if (
      phase !== "player" ||
      pausedByGuide ||
      playerHand.length !== 2 ||
      chips < bet
    )
      return;
    const nextChips = chips - bet;
    const doubledBet = bet * 2;
    chipsRef.current = nextChips;
    setChips(nextChips);
    setBet(doubledBet);

    const { drawn, rest } = drawFromDeck(deck, 1);
    const nextPlayer = [...playerHand, drawn[0]];
    setDeck(rest);
    setPlayerHand(nextPlayer);

    runDealerTurn(rest, nextPlayer, dealerHand, doubledBet);
  }, [
    phase,
    pausedByGuide,
    playerHand,
    chips,
    bet,
    drawFromDeck,
    deck,
    dealerHand,
    runDealerTurn,
  ]);

  const handleNextRound = useCallback(() => {
    if (pausedByGuide) return;
    if (chipsRef.current <= 0) {
      setPhase("over");
      return;
    }
    setBet((prev) => Math.min(prev, chipsRef.current));
    setPlayerHand([]);
    setDealerHand([]);
    setHideDealerHole(true);
    setPhase("betting");
    setBanner("다음 라운드! 칩을 고르고 [딜 시작]을 눌러주세요.");
  }, [pausedByGuide]);

  const resetAll = useCallback(() => {
    const freshDeck = createDeck();
    chipsRef.current = INITIAL_CHIPS;
    setDeck(freshDeck);
    setPlayerHand([]);
    setDealerHand([]);
    setHideDealerHole(true);
    setChips(INITIAL_CHIPS);
    setBet(50);
    setStreak(0);
    setRound(0);
    setPhase("betting");
    setBanner("새 덱으로 시작합니다. 칩을 고르고 딜을 눌러주세요.");
  }, []);

  const openGuide = useCallback(() => {
    if (phase === "player") setPausedByGuide(true);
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

  useEffect(() => {
    if (showGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (phase === "player") {
        if (key === "h") {
          e.preventDefault();
          handleHit();
        } else if (key === "s") {
          e.preventDefault();
          handleStand();
        } else if (key === "d") {
          e.preventDefault();
          handleDouble();
        }
      } else if (
        phase === "betting" &&
        (e.code === "Space" || e.key === "Enter")
      ) {
        e.preventDefault();
        dealRound();
      } else if (
        phase === "settled" &&
        (e.code === "Space" || e.key === "Enter")
      ) {
        e.preventDefault();
        handleNextRound();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    showGuide,
    phase,
    handleHit,
    handleStand,
    handleDouble,
    dealRound,
    handleNextRound,
  ]);

  const playerInfo = useMemo(() => calcHandTotal(playerHand), [playerHand]);
  const dealerInfo = useMemo(() => {
    if (hideDealerHole && dealerHand.length > 1) {
      return calcHandTotal([dealerHand[0]]);
    }
    return calcHandTotal(dealerHand);
  }, [dealerHand, hideDealerHole]);

  const renderCard = (card: Card, hidden = false) => {
    if (hidden) {
      return (
        <div
          key={card.id}
          className="flex h-20 w-14 shrink-0 items-center justify-center rounded-xl border border-[#C4B2FF]/50 bg-gradient-to-br from-[#6D3DF5] to-[#FF3D9A]/60 text-base font-black text-white shadow-lg sm:h-28 sm:w-20 sm:text-lg"
        >
          🐱
        </div>
      );
    }
    const suitMeta = getSuitMeta(card.suit);
    return (
      <div
        key={card.id}
        className="flex h-20 w-14 shrink-0 flex-col justify-between rounded-xl border border-slate-700 bg-slate-900 p-1.5 shadow-lg sm:h-28 sm:w-20 sm:p-2"
      >
        <div className="flex items-center justify-between text-[11px] font-black sm:text-xs">
          <span className={suitMeta.color}>{card.rank}</span>
          <span className={suitMeta.color}>{suitMeta.symbol}</span>
        </div>
        <div
          className={`text-center text-xl font-black sm:text-2xl ${suitMeta.color}`}
        >
          {suitMeta.symbol}
        </div>
        <div
          className={`text-right text-[9px] font-bold sm:text-[10px] ${suitMeta.color}`}
        >
          {card.rank}
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-dvh w-full flex-col overflow-y-auto bg-black px-3 py-2 text-white select-none">
      <header className="mx-auto flex min-h-[60px] w-full max-w-2xl shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs font-bold sm:h-[76px] sm:flex-nowrap sm:px-3.5 sm:text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-[#6D3DF5]/25 px-2.5 py-0.5 text-[#C4B2FF]">
            츄르 21
          </span>
          <span className="font-mono text-emerald-300">{chips} 칩</span>
          {streak > 0 && (
            <span className="rounded-md bg-[#FF3D9A]/20 px-2 py-0.5 text-[11px] text-[#FF7AB8]">
              {streak}연승
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="hidden rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-xs text-amber-300 sm:inline-block">
            BEST {bestChips}
          </span>
          <button
            type="button"
            onClick={openGuide}
            className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-bold text-slate-200 hover:bg-slate-800"
          >
            룰
          </button>
          <button
            type="button"
            onClick={resetAll}
            className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-bold text-slate-200 hover:bg-slate-800"
          >
            리셋
          </button>
        </div>
      </header>

      <main className="mx-auto mt-2 flex w-full max-w-2xl flex-1 flex-col justify-between gap-2.5 rounded-3xl border border-slate-800 bg-slate-950 p-3 sm:mt-2.5 sm:gap-3 sm:p-4">
        <section>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>딜러 냥이</span>
            <span className="font-mono text-cyan-300">
              합계 {dealerInfo.total}
              {hideDealerHole && dealerHand.length > 1 ? "+" : ""}
            </span>
          </div>
          <div className="mt-1.5 flex min-h-20 flex-wrap items-center gap-2 sm:mt-2 sm:min-h-28 sm:gap-2.5">
            {dealerHand.length > 0 ? (
              dealerHand.map((card, idx) =>
                renderCard(card, hideDealerHole && idx === 1),
              )
            ) : (
              <div className="flex h-20 w-full items-center justify-center rounded-2xl border border-dashed border-slate-800 text-xs text-slate-500 sm:h-24">
                R{round} 대기 중
              </div>
            )}
          </div>
        </section>

        <div className="rounded-2xl border border-[#6D3DF5]/40 bg-[#6D3DF5]/10 px-3 py-2 text-center text-xs font-extrabold text-[#E5DCFF] sm:px-4 sm:py-2.5 sm:text-sm">
          {pausedByGuide ? "룰 확인 중 (일시정지)" : banner}
        </div>

        <section>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>내 핸드 (배팅 {bet} 칩)</span>
            <span className="font-mono text-amber-300">
              합계 {playerInfo.total}
              {playerInfo.isSoft ? " (A=11 계산)" : ""}
            </span>
          </div>
          <div className="mt-1.5 flex min-h-20 flex-wrap items-center gap-2 sm:mt-2 sm:min-h-28 sm:gap-2.5">
            {playerHand.length > 0 ? (
              playerHand.map((card) => renderCard(card, false))
            ) : (
              <div className="flex h-20 w-full items-center justify-center rounded-2xl border border-dashed border-slate-800 text-xs text-slate-500 sm:h-24">
                칩을 고르고 딜을 시작하세요
              </div>
            )}
          </div>
        </section>

        <section className="flex flex-col gap-2">
          {phase === "betting" && (
            <>
              <div className="grid grid-cols-4 gap-2">
                {[25, 50, 100, 200].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    disabled={chips < amt}
                    onClick={() => setBet(amt)}
                    className={[
                      "rounded-xl border py-2 font-mono text-xs font-black transition disabled:opacity-35",
                      bet === amt
                        ? "border-[#FF3D9A] bg-[#FF3D9A]/25 text-white"
                        : "border-slate-800 bg-slate-900 text-slate-300 hover:border-[#6D3DF5]",
                    ].join(" ")}
                  >
                    {amt}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={dealRound}
                className="w-full rounded-2xl bg-[#6D3DF5] py-3 text-sm font-black text-white hover:bg-[#5b2ee0]"
              >
                딜 시작 ({bet} 칩 · Space)
              </button>
            </>
          )}

          {phase === "player" && (
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleHit}
                className="flex flex-col items-center justify-center rounded-2xl bg-[#6D3DF5] py-2.5 text-white hover:bg-[#5b2ee0]"
              >
                <span className="text-sm font-black">히트 (H)</span>
                <span className="text-[10px] text-[#E5DCFF]">1장 더 받기</span>
              </button>
              <button
                type="button"
                onClick={handleStand}
                className="flex flex-col items-center justify-center rounded-2xl bg-[#FF3D9A] py-2.5 text-white hover:bg-[#e52f88]"
              >
                <span className="text-sm font-black">스탠드 (S)</span>
                <span className="text-[10px] text-pink-100">그만 받기</span>
              </button>
              <button
                type="button"
                disabled={playerHand.length !== 2 || chips < bet}
                onClick={handleDouble}
                className="flex flex-col items-center justify-center rounded-2xl border border-amber-300/70 bg-amber-400/15 py-2.5 text-amber-200 hover:bg-amber-400/25 disabled:opacity-35"
              >
                <span className="text-sm font-black">더블 (D)</span>
                <span className="text-[10px] text-amber-100/90">
                  2배 · 1장만
                </span>
              </button>
            </div>
          )}

          {phase === "settled" && (
            <button
              type="button"
              onClick={handleNextRound}
              className="w-full rounded-2xl bg-[#6D3DF5] py-3 text-sm font-black text-white hover:bg-[#5b2ee0]"
            >
              다음 라운드 (Space)
            </button>
          )}
        </section>
      </main>

      {phase === "over" && !showGuide && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
          <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-slate-700 bg-slate-950 p-5 text-center text-white shadow-2xl">
            <div className="text-xl font-black">칩 소진!</div>
            <p className="mt-2 text-xs text-slate-300">
              총 {round}라운드 진행 · 최고 기록 {bestChips} 칩
            </p>
            <button
              type="button"
              onClick={resetAll}
              className="mt-4 w-full rounded-xl bg-[#6D3DF5] py-3 text-sm font-black text-white hover:bg-[#5b2ee0]"
            >
              ↻ 다시 시작 (500 칩)
            </button>
          </div>
        </div>
      )}

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="blackjack-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-700 bg-slate-950 p-5 text-white shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-[#6D3DF5]/25 px-2.5 py-0.5 text-[11px] font-bold text-[#C4B2FF]">
                초보자 10초 룰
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
              id="blackjack-guide-title"
              className="mt-2.5 text-xl font-black"
            >
              냥냥 츄르 21 (블랙잭)
            </h2>

            <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-300">
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5">
                <strong className="text-amber-300">한 줄 목표:</strong> 내 카드
                숫자 합을{" "}
                <strong className="text-white">21에 최대한 가깝게</strong>{" "}
                만드세요! 단,{" "}
                <strong className="text-rose-400">
                  22 이상이 되면 무조건 패배(버스트)
                </strong>
                합니다.
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5">
                <strong className="text-cyan-300">카드 숫자 세는 법:</strong>
                <ul className="mt-1 list-disc space-y-1 pl-3">
                  <li>
                    <span className="font-mono text-white">2 ~ 10</span> : 적힌
                    숫자 그대로
                  </li>
                  <li>
                    <span className="font-mono text-white">J, Q, K</span> : 모두{" "}
                    <strong className="text-white">10점</strong>
                  </li>
                  <li>
                    <span className="font-mono text-white">A (에이스)</span> :
                    상황에 따라 <strong className="text-white">1점</strong> 또는{" "}
                    <strong className="text-white">11점</strong> 중 유리한
                    쪽으로 자동 계산
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5">
                <strong className="text-[#FF7AB8]">버튼 3개만 알면 끝!</strong>
                <ul className="mt-1 list-disc space-y-1 pl-3">
                  <li>
                    <strong className="text-[#C4B2FF]">히트 (H):</strong> 카드{" "}
                    <strong className="text-white">1장 더 받기</strong> (점수가
                    낮을 때)
                  </li>
                  <li>
                    <strong className="text-[#FF7AB8]">스탠드 (S):</strong>{" "}
                    <strong className="text-white">그만 받고 결과 보기</strong>{" "}
                    (17~20점쯤일 때)
                  </li>
                  <li>
                    <strong className="text-amber-300">더블 (D):</strong> 자신
                    있을 때{" "}
                    <strong className="text-white">
                      배팅 2배로 올리고 딱 1장만
                    </strong>{" "}
                    더 받기
                  </li>
                </ul>
              </div>

              <p className="text-[11px] text-slate-400">
                ※ 딜러(상대)는 17점 미만이 되면 무조건 카드를 더 뽑습니다. 첫
                2장으로 21점을 만들면{" "}
                <strong className="text-emerald-300">블랙잭(2.5배)</strong>으로
                이겨요!
              </p>
            </div>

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
