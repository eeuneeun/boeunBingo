import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async log(
    admin: AuthUser,
    action: string,
    target?: string,
    payload: Record<string, unknown> = {},
  ) {
    try {
      await this.prisma.auditLog.create({
        data: {
          adminId: admin.id,
          adminName: admin.nickname,
          action,
          target: target ?? null,
          payload: JSON.parse(JSON.stringify(payload)),
        },
      });
    } catch (e) {
      console.error('[audit]', e);
    }
  }
}
