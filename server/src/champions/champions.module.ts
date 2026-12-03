import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { ChampionsController } from './champions.controller.js';
import { ChampionsService } from './champions.service.js';

@Module({
  imports: [AuthModule],
  controllers: [ChampionsController],
  providers: [ChampionsService],
  exports: [ChampionsService],
})
export class ChampionsModule {}
