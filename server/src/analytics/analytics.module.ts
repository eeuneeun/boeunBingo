// src/analytics/analytics.module.ts
import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AnalyticsService } from './analytics.service.js';

@Module({
  imports: [PrismaModule],
  providers: [AnalyticsService],
  exports: [AnalyticsService], // 이 줄이 핵심
})
export class AnalyticsModule {}
