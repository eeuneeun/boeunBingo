import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { AnalyticsService } from '../analytics/analytics.service.js';
import {
  AdminBridge,
  BanService,
  SettingsService,
} from '../analytics/platform.js';
import { AuthService } from '../auth/auth.service.js';
import type { AuthUser } from '../auth/auth.types.js';
import { ReportKind, ReportStatus } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AdminGuard } from './admin.guard.js';
import { AuditService } from './audit.service.js';

type AdminReq = { admin: AuthUser };

/** 관리자가 '처리 완료'한 신고(서로 다른 신고자 기준)가 이 횟수에 이르면 자동 정지 */
const SUSPEND_THRESHOLD = 5;
/** 자동 정지 기간(일) */
const SUSPEND_DAYS = 3;
/** 관리자가 직접 정지할 때 허용하는 최대 기간(일) */
const MAX_MANUAL_DAYS = 30;

@Controller('admin')
@UseGuards(AdminGuard)
export class AdminOpsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly analytics: AnalyticsService,
    private readonly bridge: AdminBridge,
    private readonly ban: BanService,
    private readonly settings: SettingsService,
  ) {}

  // ---- 실시간 ----
  @Get('live')
  live() {
    return { ...this.analytics.live(), rooms: this.bridge.listRooms?.() ?? [] };
  }

  @Post('live/rooms/:id/close')
  async closeRoom(@Req() req: AdminReq, @Param('id') id: string) {
    const roomId = id.toUpperCase();
    if (!this.bridge.closeRoom?.(roomId))
      throw new NotFoundException('방을 찾을 수 없습니다.');
    await this.audit.log(req.admin, 'room.close', roomId);
    return { ok: true };
  }

  // ---- 신고 ----

  /** 메뉴 뱃지용: 처리 대기 신고 수 */
  @Get('reports/summary')
  async reportsSummary() {
    const open = await this.prisma.report.count({
      where: { status: ReportStatus.OPEN },
    });
    return { open };
  }

  @Get('reports')
  async reports(@Query('status') status = 'OPEN') {
    // 'ALL' 이거나 알 수 없는 값이면 전체 조회
    const where = (Object.values(ReportStatus) as string[]).includes(status)
      ? { status: status as ReportStatus }
      : {};
    const rows = await this.prisma.report.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    // 신고자·대상 사용자 정보
    const ids = [...new Set(rows.flatMap((r) => [r.reporterId, r.targetId]))];
    const users = await this.prisma.user.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        nickname: true,
        status: true,
        suspendedUntil: true,
        lastSuspendedAt: true,
      },
    });
    const u = new Map(users.map((x) => [x.id, x]));

    // 대상별 누적 신고 수 (목록에 보이는 100건이 아니라 DB 전체 기준)
    const targetIds = [...new Set(rows.map((r) => r.targetId))];
    const grouped = await this.prisma.report.groupBy({
      by: ['targetId', 'status'],
      where: { targetId: { in: targetIds } },
      _count: { _all: true },
    });
    const total = new Map<string, number>();
    const openCount = new Map<string, number>();
    for (const g of grouped) {
      total.set(g.targetId, (total.get(g.targetId) ?? 0) + g._count._all);
      if (g.status === ReportStatus.OPEN)
        openCount.set(g.targetId, g._count._all);
    }

    // 마지막 정지 이후 '처리 완료'된 신고자 수 (자동 정지 기준)
    const resolved = await this.prisma.report.findMany({
      where: { targetId: { in: targetIds }, status: ReportStatus.RESOLVED },
      select: { targetId: true, reporterId: true, handledAt: true },
    });
    const confirmed = new Map<string, Set<string>>();
    for (const r of resolved) {
      const since = u.get(r.targetId)?.lastSuspendedAt;
      if (since && (!r.handledAt || r.handledAt <= since)) continue;
      const set = confirmed.get(r.targetId) ?? new Set<string>();
      set.add(r.reporterId);
      confirmed.set(r.targetId, set);
    }

    return {
      threshold: SUSPEND_THRESHOLD,
      days: SUSPEND_DAYS,
      items: rows.map((r) => ({
        ...r,
        reporterName: u.get(r.reporterId)?.nickname ?? '(탈퇴)',
        targetName: u.get(r.targetId)?.nickname ?? '(탈퇴)',
        targetStatus: u.get(r.targetId)?.status ?? null,
        targetSuspendedUntil: u.get(r.targetId)?.suspendedUntil ?? null,
        targetTotal: total.get(r.targetId) ?? 0,
        targetOpen: openCount.get(r.targetId) ?? 0,
        targetConfirmed: confirmed.get(r.targetId)?.size ?? 0,
      })),
    };
  }

  /** 기간제 정지: 계정을 BANNED로 두고 풀리는 시각을 기록한다. (해제는 SuspensionService) */
  private async suspend(targetId: string, days: number) {
    const now = new Date();
    const until = new Date(now.getTime() + days * 86_400_000);
    await this.prisma.user.update({
      where: { id: targetId },
      data: { status: 'BANNED', suspendedUntil: until, lastSuspendedAt: now },
    });
    this.ban.set(targetId, true);
    return until;
  }

  @Patch('reports/:id')
  async handleReport(
    @Req() req: AdminReq,
    @Param('id') id: string,
    @Body()
    body: {
      status?: string;
      note?: string;
      ban?: boolean; // 영구 차단
      suspendDays?: number; // 관리자가 직접 지정하는 정지 기간
    },
  ) {
    const report = await this.prisma.report.findUnique({ where: { id } });
    if (!report) throw new NotFoundException('신고를 찾을 수 없습니다.');
    const status =
      body?.status === 'DISMISSED'
        ? ReportStatus.DISMISSED
        : ReportStatus.RESOLVED;

    // 먼저 신고 상태를 저장해야 아래 누적 집계에 이번 건이 포함된다.
    await this.prisma.report.update({
      where: { id },
      data: {
        status,
        note: (body?.note ?? '').slice(0, 300) || null,
        handledBy: req.admin.id,
        handledAt: new Date(),
      },
    });

    let action: 'ban' | 'suspend' | null = null;
    let until: Date | null = null;
    let auto = false;

    // 제재는 '처리 완료'일 때만, 관리자가 아닌 정상 계정에게만 적용한다.
    if (status === ReportStatus.RESOLVED) {
      const t = await this.prisma.user.findUnique({
        where: { id: report.targetId },
        select: { role: true, status: true, lastSuspendedAt: true },
      });
      if (t && t.role !== 'ADMIN' && t.status === 'ACTIVE') {
        const manualDays = Math.floor(Number(body?.suspendDays ?? 0));
        if (body?.ban) {
          await this.prisma.user.update({
            where: { id: report.targetId },
            data: { status: 'BANNED', suspendedUntil: null },
          });
          this.ban.set(report.targetId, true);
          action = 'ban';
          await this.audit.log(req.admin, 'user.ban', report.targetId, {
            reportId: id,
          });
        } else if (manualDays > 0) {
          const days = Math.min(manualDays, MAX_MANUAL_DAYS);
          until = await this.suspend(report.targetId, days);
          action = 'suspend';
          await this.audit.log(req.admin, 'user.suspend', report.targetId, {
            reportId: id,
            days,
            auto: false,
            until: until.toISOString(),
          });
        } else {
          // 자동 정지: 마지막 정지 이후 처리 완료된 신고(서로 다른 신고자)가 기준 이상이면
          const confirmed = await this.prisma.report.findMany({
            where: {
              targetId: report.targetId,
              status: ReportStatus.RESOLVED,
              ...(t.lastSuspendedAt
                ? { handledAt: { gt: t.lastSuspendedAt } }
                : {}),
            },
            select: { reporterId: true },
            distinct: ['reporterId'],
          });
          if (confirmed.length >= SUSPEND_THRESHOLD) {
            until = await this.suspend(report.targetId, SUSPEND_DAYS);
            action = 'suspend';
            auto = true;
            await this.audit.log(req.admin, 'user.suspend', report.targetId, {
              reportId: id,
              days: SUSPEND_DAYS,
              auto: true,
              until: until.toISOString(),
            });
          }
        }
      }
    }

    await this.audit.log(req.admin, `report.${status.toLowerCase()}`, id, {
      action,
    });
    return {
      ok: true,
      action,
      auto,
      suspendedUntil: until ? until.toISOString() : null,
    };
  }

  // ---- 설정 ----
  @Get('settings')
  getSettings() {
    return {
      maintenance: this.settings.maintenance,
      announcement: this.settings.announcement,
    };
  }

  @Put('settings')
  async saveSettings(
    @Req() req: AdminReq,
    @Body()
    body: {
      maintenance?: boolean;
      announcement?: { enabled?: boolean; text?: string };
    },
  ) {
    if (typeof body?.maintenance === 'boolean') {
      await this.settings.setMaintenance(body.maintenance);
      await this.audit.log(req.admin, 'settings.maintenance', undefined, {
        value: body.maintenance,
      });
    }
    if (body?.announcement) {
      const a = {
        enabled: !!body.announcement.enabled,
        text: String(body.announcement.text ?? '').slice(0, 200),
      };
      await this.settings.setAnnouncement(a);
      await this.audit.log(req.admin, 'settings.announcement', undefined, a);
    }
    return { ok: true };
  }

  // ---- 감사 로그 ----
  @Get('audit')
  async auditLogs() {
    const rows = await this.prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return { items: rows };
  }
}

/** 로그인 없이 쓰는 공개 API: 점검·공지 확인, 신고 접수 */
@Controller()
export class PublicController {
  constructor(
    private readonly settings: SettingsService,
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
  ) {}

  @Get('public/config')
  config() {
    const a = this.settings.announcement;
    return {
      maintenance: this.settings.maintenance,
      announcement: a.enabled ? a.text : '',
    };
  }

  @Post('reports')
  async report(
    @Req() req: { headers: { cookie?: string } },
    @Body() body: { targetId?: string; kind?: string; detail?: string },
  ) {
    const me = this.auth.userFromCookieHeader(req.headers.cookie);
    if (!me) throw new UnauthorizedException('로그인이 필요합니다.');
    const targetId = String(body?.targetId ?? '');
    if (!targetId || targetId === me.id)
      throw new BadRequestException('신고 대상이 올바르지 않습니다.');
    const target = await this.prisma.user.findUnique({
      where: { id: targetId },
      select: { id: true },
    });
    if (!target)
      throw new BadRequestException('신고 대상이 올바르지 않습니다.');

    // 같은 대상에게 처리 전 신고가 이미 있으면 중복 접수 막기
    const dup = await this.prisma.report.findFirst({
      where: { reporterId: me.id, targetId, status: ReportStatus.OPEN },
      select: { id: true },
    });
    if (dup) throw new BadRequestException('이미 접수된 신고가 있습니다.');

    // 1시간에 5건까지
    const recent = await this.prisma.report.count({
      where: {
        reporterId: me.id,
        createdAt: { gte: new Date(Date.now() - 3600_000) },
      },
    });
    if (recent >= 5)
      throw new BadRequestException('잠시 후 다시 신고해 주세요.');

    const kind: ReportKind = (Object.values(ReportKind) as string[]).includes(
      String(body?.kind),
    )
      ? (body.kind as ReportKind)
      : ReportKind.OTHER;

    await this.prisma.report.create({
      data: {
        reporterId: me.id,
        targetId,
        kind,
        detail: String(body?.detail ?? '').slice(0, 300),
      },
    });
    return { ok: true };
  }
}
