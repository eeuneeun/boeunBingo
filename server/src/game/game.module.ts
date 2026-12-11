import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { ChampionsModule } from '../champions/champions.module.js';
import { GameGateway } from './game.gateway.js';
import { RoomService } from './room.service.js';
import { AnalyticsModule } from '../analytics/analytics.module.js';
import { StoryRelayModule } from './story-relay/story-relay.module.js';

@Module({
  imports: [AuthModule, ChampionsModule, AnalyticsModule, StoryRelayModule],
  providers: [GameGateway, RoomService],
})
export class GameModule {}
