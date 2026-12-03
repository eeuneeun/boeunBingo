import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { ChampionsService } from './champions.service.js';

@Controller('champions')
@UseGuards(JwtAuthGuard)
export class ChampionsController {
  constructor(private readonly champions: ChampionsService) {}

  @Get()
  search(@Query('q') q?: string) {
    return this.champions.search(q ?? '');
  }
}
