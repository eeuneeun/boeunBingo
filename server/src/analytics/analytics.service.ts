import { Injectable } from '@nestjs/common';
import { countLines, sizeOf, winLines } from '../game/bingo.logic.js';
import type { Room } from '../game/game.types.js';
import { marksOf } from '../game/items.js';
import { PrismaService } from '../prisma/prisma.service.js'; // 기존 경로 유지

const VISIT_GAP_MS = 30 * 60 * 1000; // 30분 안의 재접속은 같은 방문으로 본다

@Injectable()
export class AnalyticsService {
  private readonly sockets = new Map<string, Set<string>>(); // 사용자 id -> 소켓 id들
  private readonly lastVisit = new Map<string, number>();
  private liveProvider: () => Record<string, number> = () => ({});

  constructor(private readonly prisma: PrismaService) {}

  setLiveProvider(fn: () => Record<string, number>) {
    this.liveProvider = fn;
  }

  live() {
    return { onlineUsers: this.sockets.size, ...this.liveProvider() };
  }

  connect(userId: string, socketId: string) {
    let set = this.sockets.get(userId);
    if (!set) this.sockets.set(userId, (set = new Set()));
    set.add(socketId);
    const now = Date.now();
    if (now - (this.lastVisit.get(userId) ?? 0) > VISIT_GAP_MS) {
      this.lastVisit.set(userId, now);
      this.event('visit', userId);
    }
  }

  disconnect(userId: string, socketId: string) {
    const set = this.sockets.get(userId);
    if (!set) return;
    set.delete(socketId);
    if (set.size === 0) this.sockets.delete(userId);
  }

  /** 기록이 실패해도 게임이 멈추지 않도록 기다리지 않고 저장한다. */
  event(type: string, userId?: string, props?: Record<string, unknown>) {
    this.prisma.appEvent
      .create({
        data: {
          type,
          userId: userId ?? null,
          props: JSON.parse(JSON.stringify(props ?? {})),
        },
      })
      .catch((e: unknown) => console.error('[analytics] event', e));
  }

  /** 게임이 끝났을 때 한 번만 저장한다 (여러 번 불려도 안전). */
  async matchFinished(room: Room) {
    if (room.recorded) return;
    room.recorded = true;
    try {
      const linesOf = (p: Room['players'][number]) =>
        p.board ? countLines(p.board, marksOf(room, p)) : 0;
      const reached = room.players.some(
        (p) => p.board && linesOf(p) >= winLines(sizeOf(p.board.length)),
      );
      const endReason = !reached
        ? 'LEAVE'
        : room.winnerIds.length > 1
          ? 'DRAW'
          : 'WIN';
      await this.prisma.gameMatch.create({
        data: {
          roomCode: room.id,
          mode: room.mode,
          visibility: room.visibility,
          playerCount: room.players.length,
          startedAt: new Date(room.startedAt ?? Date.now()),
          endedAt: new Date(),
          endReason,
          totalPicks: room.marked.length,
          players: {
            create: room.players.map((p) => ({
              userId: p.id,
              won: room.winnerIds.includes(p.id),
              lines: linesOf(p),
              usedItem: p.gotItem && p.item === null,
            })),
          },
        },
      });
    } catch (e) {
      console.error('[analytics] match', e);
    }
  }
}
