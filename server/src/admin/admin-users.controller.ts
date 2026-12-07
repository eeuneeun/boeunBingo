import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { BanService } from '../analytics/platform.js';
import type { AuthUser } from '../auth/auth.types.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AdminGuard } from './admin.guard.js';
import { dayKeys, kstDayStart, kstKey } from './admin.util.js';
import { AuditService } from './audit.service.js';

@Controller('admin/users')
@UseGuards(AdminGuard)
export class AdminUsersController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly ban: BanService,
  ) {}

  @Get('summary')
  async summary() {
    const d1 = kstDayStart(0);
    const d7 = kstDayStart(6);
    const d30 = kstDayStart(29);
    const [total, banned, new7, visits, signups] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { status: 'BANNED' } }),
      this.prisma.user.count({ where: { createdAt: { gte: d7 } } }),
      this.prisma.appEvent.findMany({
        where: {
          type: 'visit',
          userId: { not: null },
          createdAt: { gte: d30 },
        },
        select: { userId: true, createdAt: true },
      }),
      this.prisma.user.findMany({
        where: { createdAt: { gte: d30 } },
        select: { createdAt: true },
      }),
    ]);
    const uniq = (since: Date) =>
      new Set(visits.filter((v) => v.createdAt >= since).map((v) => v.userId))
        .size;
    const keys = dayKeys(30);
    const map = new Map(keys.map((k) => [k, 0]));
    for (const u of signups) {
      const k = kstKey(u.createdAt);
      map.set(k, (map.get(k) ?? 0) + 1);
    }
    return {
      total,
      banned,
      new7,
      dau: uniq(d1),
      wau: uniq(d7),
      mau: uniq(d30),
      signups: keys.map((k) => ({ date: k, count: map.get(k) ?? 0 })),
    };
  }

  @Get()
  async list(@Query('q') q = '', @Query('page') pageQ = '1') {
    const page = Math.max(1, Number(pageQ) || 1);
    const take = 20;
    const s = q.trim();
    const where = s
      ? {
          OR: [
            { email: { contains: s, mode: 'insensitive' as const } },
            { nickname: { contains: s, mode: 'insensitive' as const } },
          ],
        }
      : {};
    const [total, rows] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * take,
        take,
        select: {
          id: true,
          email: true,
          nickname: true,
          role: true,
          status: true,
          createdAt: true,
        },
      }),
    ]);
    const counts = await this.prisma.matchPlayer.groupBy({
      by: ['userId'],
      where: { userId: { in: rows.map((r) => r.id) } },
      _count: { _all: true },
    });
    const cm = new Map(counts.map((c) => [c.userId, c._count._all]));
    return {
      total,
      page,
      pages: Math.max(1, Math.ceil(total / take)),
      items: rows.map((r) => ({ ...r, matches: cm.get(r.id) ?? 0 })),
    };
  }

  @Get(':id')
  async detail(@Param('id') id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        nickname: true,
        role: true,
        status: true,
        createdAt: true,
      },
    });
    if (!user) throw new NotFoundException('사용자를 찾을 수 없습니다.');
    const [total, wins, rows, logs] = await Promise.all([
      this.prisma.matchPlayer.count({ where: { userId: id } }),
      this.prisma.matchPlayer.count({ where: { userId: id, won: true } }),
      this.prisma.matchPlayer.findMany({
        where: { userId: id },
        orderBy: { match: { endedAt: 'desc' } },
        take: 10,
        include: {
          match: {
            select: {
              mode: true,
              endedAt: true,
              endReason: true,
              playerCount: true,
            },
          },
        },
      }),
      this.prisma.auditLog.findMany({
        where: { target: id },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    ]);
    return {
      user,
      total,
      wins,
      recent: rows.map((r) => ({
        won: r.won,
        lines: r.lines,
        mode: r.match.mode,
        endedAt: r.match.endedAt,
        endReason: r.match.endReason,
        players: r.match.playerCount,
      })),
      logs: logs.map((l) => ({
        action: l.action,
        admin: l.adminName,
        at: l.createdAt,
        payload: l.payload,
      })),
    };
  }

  @Patch(':id/status')
  async setStatus(
    @Req() req: { admin: AuthUser },
    @Param('id') id: string,
    @Body() body: { status?: string; reason?: string },
  ) {
    const status = body?.status === 'BANNED' ? 'BANNED' : 'ACTIVE';
    if (id === req.admin.id)
      throw new BadRequestException('본인 계정은 변경할 수 없습니다.');
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { role: true, nickname: true },
    });
    if (!user) throw new NotFoundException('사용자를 찾을 수 없습니다.');
    if (user.role === 'ADMIN')
      throw new BadRequestException('관리자 계정은 정지할 수 없습니다.');
    await this.prisma.user.update({ where: { id }, data: { status } });
    this.ban.set(id, status === 'BANNED');
    await this.audit.log(
      req.admin,
      status === 'BANNED' ? 'user.ban' : 'user.unban',
      id,
      {
        reason: (body?.reason ?? '').slice(0, 200),
        nickname: user.nickname,
      },
    );
    return { ok: true };
  }
}
