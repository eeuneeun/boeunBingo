import { numberPool, countLines, isValidBoard, CELLS } from './bingo.logic.js';
import type { PoolItem } from './game.types.js';
import { RoomService } from './room.service.js';

const ids = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => String(from + i));

const champPool = (): PoolItem[] =>
  Array.from({ length: 35 }, (_, i) => ({ id: `C${i + 1}`, label: `챔피언${i + 1}`, image: `x${i}.png` }));

function startGame(service: RoomService, boardA: string[], boardB: string[]) {
  const room = service.create('a', 'A', 'numbers', numberPool());
  service.join(room.id, 'b', 'B');
  service.ready('a', boardA);
  service.ready('b', boardB);
  return room;
}

describe('bingo.logic', () => {
  it('숫자 후보는 1~35, 35개다', () => {
    const pool = numberPool();
    expect(pool).toHaveLength(35);
    expect(pool[0].id).toBe('1');
    expect(pool[34].id).toBe('35');
  });

  it('보드는 후보 안의 서로 다른 25개여야 한다', () => {
    const pool = new Set(numberPool().map((p) => p.id));
    expect(isValidBoard(ids(1, 25), pool)).toBe(true);
    expect(isValidBoard(ids(11, 35), pool)).toBe(true); // 여분 10개를 바꿔 넣은 보드
    expect(isValidBoard(ids(1, 24), pool)).toBe(false); // 24칸
    expect(isValidBoard([...ids(1, 24), '1'], pool)).toBe(false); // 중복
    expect(isValidBoard([...ids(1, 24), '36'], pool)).toBe(false); // 후보 밖
  });

  it('가로 한 줄이 완성되면 1줄이다', () => {
    const board = ids(1, 25);
    expect(countLines(board, new Set(ids(1, 5)))).toBe(1);
    expect(countLines(board, new Set(ids(1, 4)))).toBe(0);
  });
});

describe('RoomService (숫자 모드)', () => {
  it('두 사람이 준비하면 시작하고, 5줄을 먼저 만든 쪽이 이긴다', () => {
    const service = new RoomService();
    const room = startGame(service, ids(1, 25), ids(11, 35));
    expect(room.phase).toBe('playing');

    // 두 보드에 모두 있는 숫자(11~25)를 번갈아 고르고, 막히면 자기 보드의 숫자를 고른다.
    let guard = 0;
    while (room.phase === 'playing' && guard++ < 100) {
      const player = room.players[room.turnIndex];
      const next = player.board!.find((id) => !room.marked.includes(id))!;
      service.pick(player.id, next);
    }
    expect(room.phase).toBe('finished');
    expect(['a', 'b', 'draw']).toContain(room.winnerId);
  });

  it('내 보드에 없는 숫자는 고를 수 없다', () => {
    const service = new RoomService();
    const room = startGame(service, ids(1, 25), ids(11, 35));
    const current = room.players[room.turnIndex];
    const notMine = current.id === 'a' ? '30' : '1';
    expect(() => service.pick(current.id, notMine)).toThrow('내 보드에 없는 항목');
  });

  it('내 차례가 아니면 고를 수 없다', () => {
    const service = new RoomService();
    const room = startGame(service, ids(1, 25), ids(1, 25));
    const other = room.players[1 - room.turnIndex];
    expect(() => service.pick(other.id, '1')).toThrow('내 차례가 아닙니다');
  });

  it('이미 고른 숫자는 다시 고를 수 없다', () => {
    const service = new RoomService();
    const room = startGame(service, ids(1, 25), ids(1, 25));
    const first = room.players[room.turnIndex];
    service.pick(first.id, '1');
    const second = room.players[room.turnIndex];
    expect(() => service.pick(second.id, '1')).toThrow('이미 선택된 항목');
  });

  it('잘못된 보드로는 준비할 수 없다', () => {
    const service = new RoomService();
    const room = service.create('a', 'A', 'numbers', numberPool());
    expect(() => service.ready('a', ids(1, 24))).toThrow('올바르지 않은 보드');
    expect(() => service.ready('a', [...ids(1, 24), '99'])).toThrow('올바르지 않은 보드');
    expect(room.players[0].ready).toBe(false);
  });

  it('숫자 모드에서는 후보 챔피언을 바꿀 수 없다', () => {
    const service = new RoomService();
    service.create('a', 'A', 'numbers', numberPool());
    expect(() => service.replacePoolItem('a', '1', { id: 'Ahri', label: '아리' })).toThrow(
      '챔피언 모드에서만',
    );
  });
});

describe('RoomService (챔피언 모드)', () => {
  const board = (pool: PoolItem[]) => pool.slice(0, CELLS).map((p) => p.id);

  it('방장은 상대가 입장하기 전까지 후보를 바꿀 수 있다', () => {
    const service = new RoomService();
    const pool = champPool();
    const room = service.create('a', 'A', 'champions', pool);
    service.ready('a', board(pool));
    expect(room.players[0].ready).toBe(true);

    service.replacePoolItem('a', 'C1', { id: 'Ahri', label: '아리', image: 'ahri.png' });
    expect(room.pool[0].id).toBe('Ahri');
    expect(room.players[0].ready).toBe(false); // 후보가 바뀌면 확정이 풀린다
    expect(service.viewFor(room, 'a').canEditPool).toBe(true);
  });

  it('이미 후보에 있는 챔피언이나 없는 후보는 바꿀 수 없다', () => {
    const service = new RoomService();
    service.create('a', 'A', 'champions', champPool());
    expect(() =>
      service.replacePoolItem('a', 'C1', { id: 'C2', label: '중복' }),
    ).toThrow('이미 후보에 있는');
    expect(() =>
      service.replacePoolItem('a', 'ZZZ', { id: 'Ahri', label: '아리' }),
    ).toThrow('후보에 없는');
  });

  it('상대가 입장하면 후보를 바꿀 수 없고, 상대는 방장이 아니다', () => {
    const service = new RoomService();
    const room = service.create('a', 'A', 'champions', champPool());
    service.join(room.id, 'b', 'B');
    expect(() => service.replacePoolItem('a', 'C1', { id: 'Ahri', label: '아리' })).toThrow(
      '상대가 입장한 뒤',
    );
    expect(() => service.replacePoolItem('b', 'C1', { id: 'Ahri', label: '아리' })).toThrow(
      '방을 만든 사람만',
    );
    expect(service.viewFor(room, 'a').canEditPool).toBe(false);
    expect(service.viewFor(room, 'b').canEditPool).toBe(false);
  });

  it('후보에 없는 챔피언이 든 보드는 거부하고, 여분을 바꿔 넣은 보드는 허용한다', () => {
    const service = new RoomService();
    const pool = champPool();
    const room = service.create('a', 'A', 'champions', pool);
    const withOutsider = [...board(pool).slice(0, 24), 'Ahri'];
    expect(() => service.ready('a', withOutsider)).toThrow('올바르지 않은 보드');

    const swapped = [...board(pool).slice(0, 24), 'C30']; // 여분(C26~C35) 중 하나를 사용
    service.ready('a', swapped);
    expect(room.players[0].ready).toBe(true);
  });

  it('챔피언 id 로도 끝까지 진행된다', () => {
    const service = new RoomService();
    const pool = champPool();
    const room = service.create('a', 'A', 'champions', pool);
    service.join(room.id, 'b', 'B');
    service.ready('a', board(pool));
    service.ready('b', pool.slice(10, 35).map((p) => p.id));

    let guard = 0;
    while (room.phase === 'playing' && guard++ < 100) {
      const player = room.players[room.turnIndex];
      service.pick(player.id, player.board!.find((id) => !room.marked.includes(id))!);
    }
    expect(room.phase).toBe('finished');
  });
});
