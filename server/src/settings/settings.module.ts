import { Module } from '@nestjs/common';
import { SettingsService } from '../analytics/platform.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  providers: [SettingsService],
  exports: [SettingsService], // 이 줄이 핵심
})
export class SettingsModule {}
