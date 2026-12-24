"use client";

import { useEffect, useMemo, useState } from "react";
import GameCard, { SoonCard } from "@/components/home/GameCard";
import type { GameInfo } from "@/lib/games";

const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";

/** 한글 글자를 초성으로 바꾼다 (한글이 아니면 그대로) */
const toChosung = (s: string) =>
  [...s]
    .map((ch) => {
      const c = ch.charCodeAt(0) - 0xac00;
      return c >= 0 && c <= 11171 ? CHO[Math.floor(c / 588)] : ch;
    })
    .join("");

const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, "");

function matchesQuery(game: GameInfo, raw: string) {
  const q = normalize(raw);
  if (!q) return true;
  const name = normalize(game.name);
  // ㄱ-ㅎ 초성만 입력한 경우 게임 이름의 초성과만 비교한다
  if (/^[ㄱ-ㅎ]+$/.test(q)) {
    return toChosung(name).includes(q);
  }
  return name.includes(q);
}

export default function GameBrowser({ games }: { games: GameInfo[] }) {
  const liveCount = games.filter((g) => g.status === "live").length;
  const soonCount = games.filter((g) => g.status === "soon").length;

  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  // 태그 목록: 게임이 많은 태그가 앞에 오도록
  const allTags = useMemo(() => {
    const count = new Map<string, number>();
    for (const g of games)
      for (const t of g.tags) count.set(t, (count.get(t) ?? 0) + 1);
    return [...count.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ko"))
      .map(([t]) => t);
  }, [games]);

  // 처음 열 때 주소의 검색어와 태그를 불러온다
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setQuery(p.get("q") ?? "");
    setSelected(p.getAll("tag").filter((t) => allTags.includes(t)));
    setReady(true);
  }, [allTags]);

  // 바뀐 필터를 주소에 반영한다 (새로고침하거나 링크를 보내도 유지돼요)
  useEffect(() => {
    if (!ready) return;
    const p = new URLSearchParams();
    if (query.trim()) p.set("q", query.trim());
    for (const t of selected) p.append("tag", t);
    const qs = p.toString();
    window.history.replaceState(
      null,
      "",
      qs ? `?${qs}` : window.location.pathname,
    );
  }, [query, selected, ready]);

  // 검색어에 맞는 게임, 그 위에 태그까지 적용한 게임
  const byQuery = useMemo(
    () => games.filter((g) => matchesQuery(g, query)),
    [games, query],
  );
  const filtered = useMemo(
    () => byQuery.filter((g) => selected.every((t) => g.tags.includes(t))),
    [byQuery, selected],
  );
  // 지금 검색어 기준으로 태그마다 몇 개의 게임이 있는지
  const tagCount = useMemo(() => {
    const m = new Map<string, number>();
    for (const g of byQuery)
      for (const t of g.tags) m.set(t, (m.get(t) ?? 0) + 1);
    return m;
  }, [byQuery]);

  const hasFilter = query.trim() !== "" || selected.length > 0;
  const toggle = (tag: string) =>
    setSelected((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  const reset = () => {
    setQuery("");
    setSelected([]);
  };

  return (
    <section aria-labelledby="games" className="mt-12">
      <div className="mb-4 flex items-end justify-between gap-3">
        <h2 id="games" className="text-sm font-medium text-muted">
          게임
        </h2>
        <p aria-live="polite" className="text-xs text-muted">
          {hasFilter ? `${filtered.length}개의 게임` : `전체 ${games.length}개`}
        </p>
      </div>

      <div role="search" className="mb-6 space-y-3">
        <div className="relative">
          <label htmlFor="game-search" className="sr-only">
            게임 이름 검색
          </label>
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            id="game-search"
            type="text"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            placeholder="게임 이름 검색 (초성도 돼요)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setQuery("");
            }}
            className="h-12 w-full rounded-xl border border-[#d9d2f5] bg-white pl-11 pr-11 outline-none focus:border-brand-purple"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="검색어 지우기"
              className="absolute right-1.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:text-ink"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        <div
          role="group"
          aria-label="태그로 거르기"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            aria-pressed={selected.length === 0}
            onClick={() => setSelected([])}
            className={`min-h-10 rounded-full border px-3.5 text-sm ${
              selected.length === 0
                ? "border-brand-purple bg-tint font-medium text-brand-purple"
                : "border-line bg-white text-muted hover:border-brand-purple/50"
            }`}
          >
            전체
          </button>
          {allTags.map((tag) => {
            const on = selected.includes(tag);
            const n = tagCount.get(tag) ?? 0;
            const empty = n === 0 && !on;
            return (
              <button
                key={tag}
                type="button"
                aria-pressed={on}
                disabled={empty}
                onClick={() => toggle(tag)}
                className={`min-h-10 rounded-full border px-3.5 text-sm disabled:cursor-not-allowed disabled:opacity-40 ${
                  on
                    ? "border-brand-purple bg-tint font-medium text-brand-purple"
                    : "border-line bg-white text-muted hover:border-brand-purple/50"
                }`}
              >
                {tag} <span className="text-xs opacity-70">{n}</span>
              </button>
            );
          })}
          {hasFilter && (
            <button
              type="button"
              onClick={reset}
              className="min-h-10 px-2 text-sm text-muted underline"
            >
              필터 지우기
            </button>
          )}
        </div>
      </div>

      {filtered.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((g) => (
            <GameCard key={g.id} game={g} />
          ))}
          {!hasFilter && <SoonCard />}
        </div>
      ) : (
        <div className="card-brand px-6 py-10 text-center">
          <p className="font-medium">맞는 게임이 없어요</p>
          <p className="mt-1 text-sm text-muted">
            검색어를 바꾸거나 태그를 줄여 보세요.
          </p>
          <button
            type="button"
            onClick={reset}
            className="btn-primary mt-5 px-6"
          >
            필터 지우기
          </button>
        </div>
      )}
    </section>
  );
}
