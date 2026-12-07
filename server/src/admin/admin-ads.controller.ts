import {
  Controller,
  Get,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import type { AuthUser } from '../auth/auth.types.js';
import { config } from '../config.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AdminGuard } from './admin.guard.js';
import { clampDays, kstDayStart, kstKey } from './admin.util.js';
import { AdsenseService, type AdBy } from './adsense.service.js';
import { AuditService } from './audit.service.js';

const BY: AdBy[] = [
  'DATE',
  'COUNTRY_NAME',
  'AD_UNIT_NAME',
  'PLATFORM_TYPE_NAME',
];

@Controller('admin/ads')
@UseGuards(AdminGuard)
export class AdminAdsController {
  constructor(
    private readonly ads: AdsenseService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get('status')
  status() {
    return this.ads.status();
  }

  @Get('connect')
  connect() {
    if (!this.ads.configured) return { url: '' };
    return { url: this.ads.authUrl() };
  }

  // 구글이 되돌려 보내는 주소. 브라우저 이동이라 JSON 대신 화면으로 돌려보낸다.
  @Get('callback')
  async callback(
    @Req() req: { admin: AuthUser },
    @Res() res: Response,
    @Query('code') code?: string,
    @Query('state') state?: string,
    @Query('error') error?: string,
  ) {
    try {
      if (error || !code || !state)
        throw new Error(error ?? '잘못된 요청입니다.');
      await this.ads.finish(code, state);
      await this.audit.log(req.admin, 'ads.connect');
      return res.redirect(`${config.clientUrl}/admin/ads?connected=1`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : '연결에 실패했습니다.';
      return res.redirect(
        `${config.clientUrl}/admin/ads?error=${encodeURIComponent(msg)}`,
      );
    }
  }

  @Post('disconnect')
  async disconnect(@Req() req: { admin: AuthUser }) {
    await this.ads.disconnect();
    await this.audit.log(req.admin, 'ads.disconnect');
    return { ok: true };
  }

  @Get('report')
  async report(@Query('by') byQ?: string, @Query('days') daysQ?: string) {
    const by = BY.includes(byQ as AdBy) ? (byQ as AdBy) : 'DATE';
    const days = clampDays(daysQ);
    const data = (await this.ads.report(by, days)) as {
      currency: string;
      rows: {
        key: string;
        earnings: number;
        impressions: number;
        clicks: number;
        pageViews: number;
      }[];
    };
    if (by !== 'DATE') return data;

    // 날짜별 보고서에는 우리 서버가 센 방문자 수를 붙여서 "방문자당 수익"을 계산할 수 있게 한다.
    const visits = await this.prisma.appEvent.findMany({
      where: {
        type: 'visit',
        userId: { not: null },
        createdAt: { gte: kstDayStart(days - 1) },
      },
      select: { userId: true, createdAt: true },
    });
    const per = new Map<string, Set<string>>();
    for (const v of visits) {
      const k = kstKey(v.createdAt);
      if (!per.has(k)) per.set(k, new Set());
      per.get(k)!.add(v.userId as string);
    }
    return {
      ...data,
      rows: data.rows.map((r) => ({
        ...r,
        visitors: per.get(r.key)?.size ?? 0,
      })),
    };
  }
}
