// src/analytics/analytics.module.ts
import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AnalyticsService } from './analytics.service.js';
import { AdminBridge, BanService, SettingsService } from './platform.js';

@Module({
  imports: [PrismaModule],
  providers: [AnalyticsService, AdminBridge, SettingsService, BanService],
  exports: [AnalyticsService, AdminBridge, SettingsService, BanService],
})
export class AnalyticsModule {}
