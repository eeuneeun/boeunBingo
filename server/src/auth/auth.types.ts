import type { Request } from 'express';

export interface JwtPayload {
  sub: string;
  nickname: string;
}

export interface AuthUser {
  id: string;
  nickname: string;
}

export interface AuthedRequest extends Request {
  user?: AuthUser;
}

export interface GoogleProfile {
  sub: string;
  email?: string;
  emailVerified: boolean;
  name?: string;
}

export interface KakaoProfile {
  /** 카카오 회원번호 (숫자여도 문자열로 통일) */
  id: string;
  email?: string | null;
  emailVerified?: boolean;
  nickname?: string | null;
}
