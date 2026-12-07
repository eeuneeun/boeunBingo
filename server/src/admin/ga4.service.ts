import { Injectable } from '@nestjs/common';
import { createSign } from 'node:crypto';

export interface Ga4Row {
  key: string;
  activeUsers: number;
  sessions: number;
  pageViews: number;
}

@Injectable()
export class Ga4Service {
  private token: { value: string; exp: number } | null = null;
  private readonly cache = new Map<string, { at: number; data: Ga4Row[] }>();

  get configured() {
    return !!process.env.GA4_PROPERTY_ID && !!process.env.GA4_SERVICE_ACCOUNT;
  }

  private async accessToken() {
    if (this.token && this.token.exp > Date.now() + 60_000)
      return this.token.value;
    const k = JSON.parse(
      Buffer.from(process.env.GA4_SERVICE_ACCOUNT!, 'base64').toString('utf8'),
    ) as {
      client_email: string;
      private_key: string;
    };
    const now = Math.floor(Date.now() / 1000);
    const b64 = (o: object) =>
      Buffer.from(JSON.stringify(o)).toString('base64url');
    const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
      iss: k.client_email,
      scope: 'https://www.googleapis.com/auth/analytics.readonly',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })}`;
    const sig = createSign('RSA-SHA256')
      .update(unsigned)
      .sign(k.private_key)
      .toString('base64url');
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: `${unsigned}.${sig}`,
      }),
    });
    const json = (await res.json()) as {
      access_token?: string;
      expires_in?: number;
      error_description?: string;
    };
    if (!json.access_token)
      throw new Error(`GA4 인증 실패: ${json.error_description ?? res.status}`);
    this.token = {
      value: json.access_token,
      exp: Date.now() + (json.expires_in ?? 3600) * 1000,
    };
    return this.token.value;
  }

  async report(dimension: string, days: number, limit = 10): Promise<Ga4Row[]> {
    const cacheKey = `${dimension}:${days}:${limit}`;
    const hit = this.cache.get(cacheKey);
    if (hit && Date.now() - hit.at < 10 * 60_000) return hit.data;

    const res = await fetch(
      `https://analyticsdata.googleapis.com/v1beta/properties/${process.env.GA4_PROPERTY_ID}:runReport`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${await this.accessToken()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          dateRanges: [{ startDate: `${days - 1}daysAgo`, endDate: 'today' }],
          dimensions: [{ name: dimension }],
          metrics: [
            { name: 'activeUsers' },
            { name: 'sessions' },
            { name: 'screenPageViews' },
          ],
          limit,
          orderBys:
            dimension === 'date'
              ? [{ dimension: { dimensionName: 'date' } }]
              : [{ metric: { metricName: 'sessions' }, desc: true }],
        }),
      },
    );
    const json = (await res.json()) as {
      rows?: {
        dimensionValues: { value: string }[];
        metricValues: { value: string }[];
      }[];
      error?: { message: string };
    };
    if (!res.ok)
      throw new Error(json.error?.message ?? `GA4 요청 실패 (${res.status})`);
    const data = (json.rows ?? []).map((r) => {
      let key = r.dimensionValues[0].value;
      if (dimension === 'date')
        key = `${key.slice(0, 4)}-${key.slice(4, 6)}-${key.slice(6, 8)}`;
      return {
        key,
        activeUsers: Number(r.metricValues[0].value),
        sessions: Number(r.metricValues[1].value),
        pageViews: Number(r.metricValues[2].value),
      };
    });
    this.cache.set(cacheKey, { at: Date.now(), data });
    return data;
  }
}
