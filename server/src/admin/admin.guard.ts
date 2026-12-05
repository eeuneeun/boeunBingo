import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService } from '../auth/auth.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** 로그인했고 DB의 role 이 ADMIN 인 사용자만 통과시킨다. (매 요청마다 DB 기준으로 확인) */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(
    private readonly auth: AuthService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    const user = this.auth.userFromCookieHeader(req.headers.cookie);
    if (!user) throw new UnauthorizedException('로그인이 필요합니다.');
    const row = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: { role: true },
    });
    if (row?.role !== 'ADMIN') {
      throw new ForbiddenException('관리자만 접근할 수 있습니다.');
    }
    req.admin = user;
    return true;
  }
}
