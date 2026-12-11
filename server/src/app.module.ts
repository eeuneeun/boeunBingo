import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { ChampionsModule } from './champions/champions.module.js';
import { GameModule } from './game/game.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { AdminModule } from './admin/admin.module.js';
import { AnalyticsModule } from './analytics/analytics.module.js';
import { ReportModule } from './report/report.module.js';
import { StoryRelayModule } from './game/story-relay/story-relay.module.js';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    ChampionsModule,
    GameModule,
    AnalyticsModule,
    AdminModule,
    ReportModule,
    StoryRelayModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
