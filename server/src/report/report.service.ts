import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateReportDto } from './report.dto.js';

@Injectable()
export class ReportService {
  constructor(private readonly prisma: PrismaService) {}

  async create(reporterId: string, dto: CreateReportDto) {
    if (dto.targetId === reporterId)
      throw new BadRequestException('자기 자신은 신고할 수 없어요.');

    const target = await this.prisma.user.findUnique({
      where: { id: dto.targetId },
      select: { id: true },
    });
    if (!target) throw new NotFoundException('대상을 찾을 수 없어요.');

    const dup = await this.prisma.report.findFirst({
      where: { reporterId, targetId: dto.targetId, status: 'OPEN' },
      select: { id: true },
    });
    if (dup) throw new BadRequestException('이미 접수된 신고가 있습니다.');

    const since = new Date(Date.now() - 24 * 3600_000);
    const count = await this.prisma.report.count({
      where: { reporterId, createdAt: { gte: since } },
    });
    if (count >= 10)
      throw new BadRequestException('오늘은 더 신고할 수 없어요.');

    await this.prisma.report.create({
      data: {
        reporterId,
        targetId: dto.targetId,
        kind: dto.kind,
        detail: dto.detail?.slice(0, 200) ?? null,
        roomCode: dto.roomCode ?? null,
      },
    });
    return { ok: true };
  }
}
