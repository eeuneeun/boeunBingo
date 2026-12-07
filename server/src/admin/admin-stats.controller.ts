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

@Controller('admin/stats')
@UseGuards(AdminGuard)
export class AdminStatsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async stats(@Query('days') daysQ?: string) {
    const days = clampDays(daysQ);
    const since = kstDayStart(days - 1);
    const [matches, events] = await Promise.all([
      this.prisma.gameMatch.findMany({
        where: { endedAt: { gte: since } },
        select: {
          startedAt: true,
          endedAt: true,
          mode: true,
          visibility: true,
          endReason: true,
          totalPicks: true,
        },
      }),
      this.prisma.appEvent.findMany({
        where: {
          type: { in: ['room_created', 'room_joined', 'item_used'] },
          createdAt: { gte: since },
        },
        orderBy: { createdAt: 'asc' },
        select: { type: true, props: true, createdAt: true },
      }),
    ]);

    const count = (m: Record<string, number>, k: string) => {
      m[k] = (m[k] ?? 0) + 1;
    };
    const keys = dayKeys(days);
    const byDay = new Map(keys.map((k) => [k, { matches: 0, seconds: 0 }]));
    const hours = Array<number>(24).fill(0);
    const mode: Record<string, number> = {};
    const reason: Record<string, number> = {};
    const visibility: Record<string, number> = {};
    let totalSec = 0;
    let totalPicks = 0;
    for (const m of matches) {
      const sec = Math.max(
        0,
        (m.endedAt.getTime() - m.startedAt.getTime()) / 1000,
      );
      const row = byDay.get(kstKey(m.endedAt));
      if (row) {
        row.matches++;
        row.seconds += sec;
      }
      hours[kstHour(m.endedAt)]++;
      count(mode, m.mode);
      count(reason, m.endReason);
      count(visibility, m.visibility);
      totalSec += sec;
      totalPicks += m.totalPicks;
    }

    const items: Record<string, number> = {};
    const created = new Map<string, { at: Date; visibility: string }>();
    const joined = new Map<string, Date>();
    for (const e of events) {
      const p = (e.props ?? {}) as Record<string, unknown>;
      if (e.type === 'item_used') count(items, String(p.item ?? 'unknown'));
      else if (e.type === 'room_created')
        created.set(String(p.roomId), {
          at: e.createdAt,
          visibility: String(p.visibility),
        });
      else if (e.type === 'room_joined' && !joined.has(String(p.roomId)))
        joined.set(String(p.roomId), e.createdAt);
    }
    let pubTotal = 0;
    let pubMatched = 0;
    let waitSum = 0;
    for (const [id, c] of created) {
      if (c.visibility !== 'public') continue;
      pubTotal++;
      const j = joined.get(id);
      if (j) {
        pubMatched++;
        waitSum += (j.getTime() - c.at.getTime()) / 1000;
      }
    }

    const n = matches.length;
    return {
      days,
      totalMatches: n,
      avgSeconds: n ? Math.round(totalSec / n) : 0,
      avgPicks: n ? Math.round(totalPicks / n) : 0,
      completionRate: n
        ? Math.round((((reason.WIN ?? 0) + (reason.DRAW ?? 0)) / n) * 100)
        : 0,
      daily: keys.map((k) => {
        const r = byDay.get(k)!;
        return {
          date: k,
          matches: r.matches,
          avgSeconds: r.matches ? Math.round(r.seconds / r.matches) : 0,
        };
      }),
      hours,
      mode,
      reason,
      visibility,
      items,
      matching: {
        publicRooms: pubTotal,
        matched: pubMatched,
        successRate: pubTotal ? Math.round((pubMatched / pubTotal) * 100) : 0,
        avgWaitSeconds: pubMatched ? Math.round(waitSum / pubMatched) : 0,
      },
    };
  }
}
