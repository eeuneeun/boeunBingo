import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { PoolItem } from '../game/game.types.js';

const DDRAGON = 'https://ddragon.leagueoflegends.com';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6시간
const SEARCH_LIMIT = 30;

interface ChampionJson {
  data: Record<string, { id: string; name: string; image: { full: string } }>;
}

/** 라이엇 공식 Data Dragon 에서 챔피언 목록(한국어 이름, 아이콘 주소)을 받아 메모리에 캐시한다. */
@Injectable()
export class ChampionsService {
  private cache: { at: number; list: PoolItem[] } | null = null;
  private loading: Promise<PoolItem[]> | null = null;

  async all(): Promise<PoolItem[]> {
    if (this.cache && Date.now() - this.cache.at < CACHE_TTL_MS)
      return this.cache.list;

    if (!this.loading) {
      this.loading = this.fetchAll()
        .then((list) => {
          this.cache = { at: Date.now(), list };
          return list;
        })
        .finally(() => {
          this.loading = null;
        });
    }

    try {
      return await this.loading;
    } catch {
      if (this.cache) return this.cache.list; // 새로 못 받아도 기존 목록이 있으면 계속 쓴다.
      throw new ServiceUnavailableException(
        '챔피언 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.',
      );
    }
  }

  async search(query: string): Promise<PoolItem[]> {
    const q = query.trim().toLowerCase().slice(0, 30);
    const list = await this.all();
    const matched = q
      ? list.filter(
          (c) =>
            c.label.toLowerCase().includes(q) || c.id.toLowerCase().includes(q),
        )
      : list;
    return matched.slice(0, SEARCH_LIMIT);
  }

  async find(id: string): Promise<PoolItem | null> {
    const list = await this.all();
    return list.find((c) => c.id === id) ?? null;
  }

  async randomPool(count: number): Promise<PoolItem[]> {
    const list = [...(await this.all())];
    if (list.length < count) {
      throw new ServiceUnavailableException('챔피언 수가 부족합니다.');
    }
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list.slice(0, count);
  }

  private async fetchAll(): Promise<PoolItem[]> {
    const versions = await this.getJson<string[]>(
      `${DDRAGON}/api/versions.json`,
    );
    const version = versions[0];
    const json = await this.getJson<ChampionJson>(
      `${DDRAGON}/cdn/${version}/data/ko_KR/champion.json`,
    );
    return Object.values(json.data)
      .map((c) => ({
        id: c.id,
        label: c.name,
        image: `${DDRAGON}/cdn/${version}/img/champion/${c.image.full}`,
      }))
      .sort((a, b) => a.label.localeCompare(b.label, 'ko'));
  }

  private async getJson<T>(url: string): Promise<T> {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`${url} -> ${res.status}`);
    return (await res.json()) as T;
  }
}
