"use client";

import { useEffect, useState } from "react";

export type ChampionInfo = { name: string; img: string };
type ChampionMap = Record<number, ChampionInfo>;

let cache: Promise<ChampionMap> | null = null;

function loadChampions(): Promise<ChampionMap> {
  if (!cache) {
    cache = (async () => {
      const versions: string[] = await (
        await fetch("https://ddragon.leagueoflegends.com/api/versions.json")
      ).json();
      const v = versions[0];
      const res = await (
        await fetch(
          `https://ddragon.leagueoflegends.com/cdn/${v}/data/ko_KR/champion.json`,
        )
      ).json();
      const map: ChampionMap = {};
      for (const c of Object.values<any>(res.data)) {
        map[Number(c.key)] = {
          name: c.name,
          img: `https://ddragon.leagueoflegends.com/cdn/${v}/img/champion/${c.image.full}`,
        };
      }
      return map;
    })().catch((e) => {
      cache = null; // 실패하면 다음에 다시 시도
      throw e;
    });
  }
  return cache;
}

export function useChampions(enabled: boolean) {
  const [map, setMap] = useState<ChampionMap | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    loadChampions()
      .then((m) => alive && setMap(m))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [enabled]);
  return map;
}
