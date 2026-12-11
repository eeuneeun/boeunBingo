import { Test, TestingModule } from '@nestjs/testing';
import { StoryRelayGateway } from './story-relay.gateway.js';
import { AuthService } from '../../auth/auth.service.js';
import { JudgeService } from './judge.service.js';

describe('StoryRelayGateway', () => {
  let gateway: StoryRelayGateway;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [StoryRelayGateway, JudgeService, AuthService],
    }).compile();

    gateway = module.get<StoryRelayGateway>(StoryRelayGateway);
  });

  it('should be defined', () => {
    expect(gateway).toBeDefined();
  });
});
