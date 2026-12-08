// src/auth/kakao.service.ts
import { Injectable } from '@nestjs/common';
import { config } from '../config.js';

export interface KakaoProfile {
  id: string;
  email: string | null;
  nickname: string;
}

interface KakaoMe {
  id: number;
  kakao_account?: { email?: string; profile?: { nickname?: string } };
  properties?: { nickname?: string };
}

@Injectable()
export class KakaoService {
  get enabled() {
    return !!config.kakao.clientId && !!config.kakao.redirectUri;
  }

  authUrl(state: string) {
    const q = new URLSearchParams({
      client_id: config.kakao.clientId,
      redirect_uri: config.kakao.redirectUri,
      response_type: 'code',
      state,
    });
    return `https://kauth.kakao.com/oauth/authorize?${q}`;
  }

  async profileFromCode(code: string): Promise<KakaoProfile> {
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: config.kakao.clientId,
      redirect_uri: config.kakao.redirectUri,
      code,
    });
    if (config.kakao.clientSecret)
      body.set('client_secret', config.kakao.clientSecret);

    const tokenRes = await fetch('https://kauth.kakao.com/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    const token = (await tokenRes.json()) as {
      access_token?: string;
      error_description?: string;
    };
    if (!token.access_token)
      throw new Error(
        `카카오 토큰 발급 실패: ${token.error_description ?? tokenRes.status}`,
      );

    const meRes = await fetch('https://kapi.kakao.com/v2/user/me', {
      headers: { Authorization: `Bearer ${token.access_token}` },
    });
    if (!meRes.ok) throw new Error(`카카오 사용자 조회 실패 (${meRes.status})`);
    const me = (await meRes.json()) as KakaoMe;

    return {
      id: String(me.id),
      email: me.kakao_account?.email?.toLowerCase() ?? null,
      nickname:
        me.kakao_account?.profile?.nickname ??
        me.properties?.nickname ??
        '카카오 사용자',
    };
  }
}
