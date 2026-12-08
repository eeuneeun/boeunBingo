// src/report/report.dto.ts
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { ReportKind } from '../generated/prisma/client.js';

export class CreateReportDto {
  @IsString()
  targetId!: string;

  @IsEnum(ReportKind)
  kind!: ReportKind;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  detail?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  roomCode?: string;
}
