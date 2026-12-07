import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AdminGuard } from './admin.guard.js';
import {
  clampDays,
  dayKeys,
  kstDayStart,
  kstHour,
  kstKey,
} from './admin.util.js';
import { Ga4Service, type Ga4Row } from './ga4.service.js';

interface Ga4Response {
  configured: boolean;
  error?: string;
  daily?: Ga4Row[];
  channels?: Ga4Row[];
  devices?: Ga4Row[];
  countries?: Ga4Row[];
  pages?: Ga4Row[];
}

@Controller('admin/traffic')
@UseGuards(AdminGuard)
export class AdminTrafficController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ga4: Ga4Service,
  ) {}

  /** 우리 서버가 직접 센 방문 데이터 (로그인한 사용자 기준) */
  @Get('own')
  async own(@Query('days') daysQ?: string) {
    const days = clampDays(daysQ);
    const since = kstDayStart(days - 1);
    const visits = await this.prisma.appEvent.findMany({
      where: {
        type: 'visit',
        userId: { not: null },
        createdAt: { gte: since },
      },
      select: { userId: true, createdAt: true },
    });
    const ids = [...new Set(visits.map((v) => v.userId as string))];
    const users = await this.prisma.user.findMany({
      where: { id: { in: ids } },
      select: { id: true, createdAt: true },
    });
    const joinedDay = new Map(users.map((u) => [u.id, kstKey(u.createdAt)]));

    const keys = dayKeys(days);
    const daily = new Map(
      keys.map((k) => [
        k,
        { all: new Set<string>(), fresh: new Set<string>() },
      ]),
    );
    const hours = Array<number>(24).fill(0);
    for (const v of visits) {
      const k = kstKey(v.createdAt);
      const row = daily.get(k);
      if (row) {
        row.all.add(v.userId as string);
        if (joinedDay.get(v.userId as string) === k)
          row.fresh.add(v.userId as string);
      }
      hours[kstHour(v.createdAt)]++;
    }
    return {
      days,
      uniqueVisitors: ids.length,
      totalVisits: visits.length,
      daily: keys.map((k) => {
        const r = daily.get(k)!;
        return {
          date: k,
          visitors: r.all.size,
          newUsers: r.fresh.size,
          returning: r.all.size - r.fresh.size,
        };
      }),
      hours,
    };
  }

  @Get('ga4')
  async ga(@Query('days') daysQ?: string): Promise<Ga4Response> {
    if (!this.ga4.configured) return { configured: false };
    const days = clampDays(daysQ);
    try {
      const [daily, channels, devices, countries, pages] = await Promise.all([
        this.ga4.report('date', days, 100),
        this.ga4.report('sessionDefaultChannelGroup', days),
        this.ga4.report('deviceCategory', days),
        this.ga4.report('country', days),
        this.ga4.report('pagePath', days),
      ]);
      return { configured: true, daily, channels, devices, countries, pages };
    } catch (e) {
      return {
        configured: true,
        error: e instanceof Error ? e.message : 'GA4 조회에 실패했습니다.',
      };
    }
  }
}
