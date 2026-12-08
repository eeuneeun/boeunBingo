// src/report/report.module.ts
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ReportController } from './report.controller.js';
import { ReportService } from './report.service.js';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [ReportController],
  providers: [ReportService],
})
export class ReportModule {}
