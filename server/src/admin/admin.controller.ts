import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { AnalyticsService } from '../analytics/analytics.service.js';
import type { AuthUser } from '../auth/auth.types.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AdminGuard } from './admin.guard.js';

const KST = 9 * 3600_000;
const DAY = 86_400_000;
/** 한국 시간 기준 n일 전 0시 */
const kstDayStart = (daysAgo: number) =>
  new Date((Math.floor((Date.now() + KST) / DAY) - daysAgo) * DAY - KST);
const kstKey = (d: Date) =>
  new Date(d.getTime() + KST).toISOString().slice(0, 10);

@Controller('admin')
@UseGuards(AdminGuard)
export class AdminController {
  constructor(
    private readonly analytics: AnalyticsService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('me')
  me(@Req() req: { admin?: AuthUser }) {
    return { nickname: req.admin?.nickname ?? '' };
  }

  @Get('overview')
  async overview() {
    const series = await this.series(7);
    return {
      live: this.analytics.live(),
      today: series[series.length - 1],
      series,
    };
  }

  /** 최근 n일(한국 시간 기준)의 방문자, 끝난 판, 신규 가입 수 */
  private async series(days: number) {
    const since = kstDayStart(days - 1);
    const [visits, matches, users] = await Promise.all([
      this.prisma.appEvent.findMany({
        where: { type: 'visit', createdAt: { gte: since } },
        select: { userId: true, createdAt: true },
      }),
      this.prisma.gameMatch.findMany({
        where: { endedAt: { gte: since } },
        select: { endedAt: true },
      }),
      this.prisma.user.findMany({
        where: { createdAt: { gte: since } },
        select: { createdAt: true },
      }),
    ]);

    const rows = new Map<
      string,
      { visitors: Set<string>; matches: number; newUsers: number }
    >();
    for (let i = days - 1; i >= 0; i--) {
      rows.set(kstKey(kstDayStart(i)), {
        visitors: new Set(),
        matches: 0,
        newUsers: 0,
      });
    }
    for (const v of visits)
      if (v.userId) rows.get(kstKey(v.createdAt))?.visitors.add(v.userId);
    for (const m of matches) {
      const r = rows.get(kstKey(m.endedAt));
      if (r) r.matches++;
    }
    for (const u of users) {
      const r = rows.get(kstKey(u.createdAt));
      if (r) r.newUsers++;
    }
    return [...rows].map(([date, r]) => ({
      date,
      visitors: r.visitors.size,
      matches: r.matches,
      newUsers: r.newUsers,
    }));
  }
}
