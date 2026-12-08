// src/report/report.controller.ts
import {
  Body,
  Controller,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthedRequest } from '../auth/auth.types.js';
import { CreateReportDto } from './report.dto.js';
import { ReportService } from './report.service.js';

@Controller('reports')
@UseGuards(JwtAuthGuard)
export class ReportController {
  constructor(private readonly reports: ReportService) {}

  @Post()
  @HttpCode(200)
  create(@Req() req: AuthedRequest, @Body() dto: CreateReportDto) {
    return this.reports.create(req.user!.id, dto);
  }
}
