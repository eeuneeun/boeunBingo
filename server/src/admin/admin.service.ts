import { Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { SettingsService } from '../analytics/platform.js';
import { config } from '../config.js';
import { kstDayStart, kstKey } from './admin.util.js';
import { open, seal } from './crypto.util.js';

const SCOPE = 'https://www.googleapis.com/auth/adsense.readonly';
export type AdBy =
  'DATE' | 'COUNTRY_NAME' | 'AD_UNIT_NAME' | 'PLATFORM_TYPE_NAME';

interface TokenRes {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  error_description?: string;
}
interface AdReport {
  headers: { name: string; currencyCode?: string }[];
  rows?: { cells: { value: string }[] }[];
}

@Injectable()
export class AdsenseService {
  private readonly states = new Map<string, number>();
  private access: { value: string; exp: number } | null = null;
  private readonly cache = new Map<string, { at: number; data: unknown }>();

  constructor(private readonly settings: SettingsService) {}

  get configured() {
    return !!config.google.clientId && !!config.google.clientSecret;
  }
  get redirectUri() {
    return `${config.clientUrl}/api/admin/ads/callback`;
  }

  authUrl() {
    const state = randomBytes(16).toString('hex');
    this.states.set(state, Date.now() + 10 * 60_000);
    const q = new URLSearchParams({
      client_id: config.google.clientId,
      redirect_uri: this.redirectUri,
      response_type: 'code',
      scope: SCOPE,
      access_type: 'offline',
      prompt: 'consent',
      state,
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
  }

  private async tokenRequest(params: Record<string, string>) {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: config.google.clientId,
        client_secret: config.google.clientSecret,
        ...params,
      }),
    });
    const json = (await res.json()) as TokenRes;
    if (!res.ok || !json.access_token)
      throw new Error(
        json.error_description ?? `토큰 요청 실패 (${res.status})`,
      );
    return json;
  }

  async finish(code: string, state: string) {
    const exp = this.states.get(state);
    this.states.delete(state);
    if (!exp || exp < Date.now())
      throw new Error('연결 요청이 만료되었어요. 다시 시도해 주세요.');
    const t = await this.tokenRequest({
      grant_type: 'authorization_code',
      code,
      redirect_uri: this.redirectUri,
    });
    if (!t.refresh_token)
      throw new Error(
        '갱신 토큰을 받지 못했어요. 구글 계정의 앱 권한을 삭제한 뒤 다시 연결해 주세요.',
      );
    await this.settings.put('adsense.refresh', seal(t.refresh_token));
    this.access = {
      value: t.access_token,
      exp: Date.now() + t.expires_in * 1000,
    };
    const accounts = await this.get<{ accounts?: { name: string }[] }>(
      'https://adsense.googleapis.com/v2/accounts',
    );
    const name = accounts.accounts?.[0]?.name;
    if (!name) throw new Error('애드센스 계정을 찾을 수 없어요.');
    await this.settings.put('adsense.account', name);
    this.cache.clear();
  }

  async status() {
    const account = (await this.settings.raw('adsense.account')) || null;
    const refresh = await this.settings.raw('adsense.refresh');
    return {
      configured: this.configured,
      connected: !!account && !!refresh,
      account,
      redirectUri: this.redirectUri,
    };
  }

  async disconnect() {
    await this.settings.put('adsense.refresh', '');
    await this.settings.put('adsense.account', '');
    this.access = null;
    this.cache.clear();
  }

  private async bearer() {
    if (this.access && this.access.exp > Date.now() + 60_000)
      return this.access.value;
    const stored = await this.settings.raw('adsense.refresh');
    if (!stored) throw new Error('애드센스가 연결되지 않았어요.');
    const t = await this.tokenRequest({
      grant_type: 'refresh_token',
      refresh_token: open(stored),
    });
    this.access = {
      value: t.access_token,
      exp: Date.now() + t.expires_in * 1000,
    };
    return this.access.value;
  }

  private async get<T>(url: string): Promise<T> {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${await this.bearer()}` },
    });
    const json = (await res.json()) as T & { error?: { message?: string } };
    if (!res.ok)
      throw new Error(
        json.error?.message ?? `애드센스 요청 실패 (${res.status})`,
      );
    return json;
  }

  async report(by: AdBy, days: number) {
    const cacheKey = `${by}:${days}`;
    const hit = this.cache.get(cacheKey);
    if (hit && Date.now() - hit.at < 30 * 60_000)
      return hit.data as { currency: string; rows: unknown[] };

    const account = await this.settings.raw('adsense.account');
    if (!account) throw new Error('애드센스가 연결되지 않았어요.');
    const ymd = (d: Date) => kstKey(d).split('-').map(Number);
    const [sy, sm, sd] = ymd(kstDayStart(days - 1));
    const [ey, em, ed] = ymd(kstDayStart(0));
    const q = new URLSearchParams({
      dateRange: 'CUSTOM',
      'startDate.year': String(sy),
      'startDate.month': String(sm),
      'startDate.day': String(sd),
      'endDate.year': String(ey),
      'endDate.month': String(em),
      'endDate.day': String(ed),
      orderBy: by === 'DATE' ? '+DATE' : '-ESTIMATED_EARNINGS',
    });
    for (const m of [
      'ESTIMATED_EARNINGS',
      'IMPRESSIONS',
      'CLICKS',
      'PAGE_VIEWS',
    ])
      q.append('metrics', m);
    q.append('dimensions', by);

    const json = await this.get<AdReport>(
      `https://adsense.googleapis.com/v2/${account}/reports:generate?${q}`,
    );
    const names = json.headers.map((h) => h.name);
    const currency =
      json.headers.find((h) => h.currencyCode)?.currencyCode ?? '';
    const rows = (json.rows ?? []).map((r) => {
      const o: Record<string, string> = {};
      r.cells.forEach((c, i) => (o[names[i]] = c.value));
      return {
        key: o[by] ?? '',
        earnings: Number(o.ESTIMATED_EARNINGS ?? 0),
        impressions: Number(o.IMPRESSIONS ?? 0),
        clicks: Number(o.CLICKS ?? 0),
        pageViews: Number(o.PAGE_VIEWS ?? 0),
      };
    });
    const data = { currency, rows };
    this.cache.set(cacheKey, { at: Date.now(), data });
    return data;
  }
}
