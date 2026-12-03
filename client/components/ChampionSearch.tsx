"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { PoolItem } from "@/store/gameStore";
import DragSlot from "@/components/DragSlot";

interface Props {
  /** 이미 후보에 들어 있는 챔피언 id (다시 고를 수 없게 표시한다) */
  exclude: Set<string>;
  onPick: (champion: PoolItem) => void;
}

/** 전체 챔피언 목록에서 이름으로 검색해 고르는 패널. */
export default function ChampionSearch({ exclude, onPick }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PoolItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      const res = await api<PoolItem[]>(
        `/champions?q=${encodeURIComponent(query)}`,
      );
      if (cancelled) return;
      setLoading(false);
      if (res.ok) {
        setResults(res.data);
        setError(null);
      } else {
        setError(res.error);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  return (
    <div className="space-y-2 rounded-lg border border-gray-200 p-3">
      <input
        className="w-full rounded-lg border border-gray-300 p-2 text-sm outline-none focus:border-blue-500"
        placeholder="챔피언 이름 검색 (예: 아리)"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        autoFocus
      />

      {error && <p className="text-sm text-red-600">{error}</p>}
      {loading && !error && (
        <p className="text-sm text-gray-400">불러오는 중...</p>
      )}
      {!loading && !error && results.length === 0 && (
        <p className="text-sm text-gray-400">검색 결과가 없습니다.</p>
      )}

      <div className="grid max-h-56 grid-cols-4 gap-1.5 overflow-y-auto">
        {results.map((champion) => {
          const used = exclude.has(champion.id);
          return (
            <DragSlot
              key={champion.id}
              id={`search:${champion.id}`}
              slot={{ kind: "search" }}
              item={champion}
              disabled={used}
            >
              <button
                type="button"
                disabled={used}
                onClick={() => onPick(champion)}
                title={
                  used ? `${champion.label} (이미 후보에 있음)` : champion.label
                }
                className="relative aspect-square w-full overflow-hidden rounded-lg border border-gray-300 disabled:opacity-40"
              >
                {champion.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={champion.image}
                    alt={champion.label}
                    loading="lazy"
                    draggable={false}
                    className="h-full w-full object-cover"
                  />
                )}
                <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-0.5 text-center text-[10px] leading-4 text-white">
                  {champion.label}
                </span>
              </button>
            </DragSlot>
          );
        })}
      </div>
    </div>
  );
}
