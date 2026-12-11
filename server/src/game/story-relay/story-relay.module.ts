import { Module } from '@nestjs/common';
import { StoryRelayGateway } from './story-relay.gateway.js';
import { JudgeService } from './judge.service.js';
import { AuthModule } from '../../auth/auth.module.js';

@Module({
  providers: [StoryRelayGateway, JudgeService],
  imports: [AuthModule],
  exports: [StoryRelayGateway],
})
export class StoryRelayModule {}
