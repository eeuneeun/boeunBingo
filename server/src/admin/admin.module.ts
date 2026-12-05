import { Injectable, Module, OnModuleInit } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { config } from '../config.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AdminController } from './admin.controller.js';
import { AdminGuard } from './admin.guard.js';
import { AnalyticsModule } from '../analytics/analytics.module.js';

/** 서버가 시작될 때 ADMIN_EMAILS 에 있는 가입자를 관리자로 지정한다. */
@Injectable()
class AdminBootstrap implements OnModuleInit {
  constructor(private readonly prisma: PrismaService) {}
  async onModuleInit() {
    console.log('[admin] adminEmails =', config.adminEmails);
    if (config.adminEmails.length === 0) {
      console.log('[admin] ADMIN_EMAILS 비어 있음');
      return;
    }
    const r = await this.prisma.user.updateMany({
      where: { email: { in: config.adminEmails } },
      data: { role: 'ADMIN' },
    });
    if (r.count > 0) console.log(`[admin] 관리자 ${r.count}명 지정`);
  }
}

@Module({
  imports: [AuthModule, PrismaModule, AnalyticsModule],
  controllers: [AdminController],
  providers: [AdminGuard, AdminBootstrap],
})
export class AdminModule {}
