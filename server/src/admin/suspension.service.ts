import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { BanService } from '../analytics/platform.js';
import { PrismaService } from '../prisma/prisma.service.js';

const CHECK_MS = 10 * 60_000; // 10분마다 만료된 정지를 푼다

/** 기간제 정지가 끝난 계정을 다시 ACTIVE로 되돌린다. 영구 차단(suspendedUntil 없음)은 건드리지 않는다. */
@Injectable()
export class SuspensionService implements OnModuleInit, OnModuleDestroy {
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly ban: BanService,
  ) {}

  onModuleInit() {
    void this.releaseDue(); // 서버가 꺼져 있던 사이 만료된 정지도 바로 푼다
    this.timer = setInterval(() => void this.releaseDue(), CHECK_MS);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async releaseDue() {
    try {
      const due = await this.prisma.user.findMany({
        where: {
          status: 'BANNED',
          suspendedUntil: { not: null, lte: new Date() },
        },
        select: { id: true },
      });
      if (due.length === 0) return;
      const ids = due.map((d) => d.id);
      await this.prisma.user.updateMany({
        where: { id: { in: ids } },
        data: { status: 'ACTIVE', suspendedUntil: null },
      });
      for (const id of ids) this.ban.set(id, false);
      console.log(`[suspension] 정지 해제 ${ids.length}명`);
    } catch (e) {
      console.error('[suspension] 해제 실패', e);
    }
  }
}
