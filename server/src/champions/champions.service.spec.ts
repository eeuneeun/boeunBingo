import { ChampionsService } from './champions.service.js';

const sample = {
  data: {
    Ahri: { id: 'Ahri', name: '아리', image: { full: 'Ahri.png' } },
    Garen: { id: 'Garen', name: '가렌', image: { full: 'Garen.png' } },
    Zed: { id: 'Zed', name: '제드', image: { full: 'Zed.png' } },
  },
};

function mockFetch(handler: (url: string) => { ok: boolean; status?: number; body: unknown }) {
  const calls: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      calls.push(url);
      const r = handler(url);
      return { ok: r.ok, status: r.status ?? 200, json: async () => r.body };
    }),
  );
  return calls;
}

afterEach(() => vi.unstubAllGlobals());

describe('ChampionsService', () => {
  it('최신 버전의 한국어 챔피언 목록과 아이콘 주소를 만든다', async () => {
    const calls = mockFetch((url) =>
      url.endsWith('versions.json')
        ? { ok: true, body: ['16.9.1', '16.8.1'] }
        : { ok: true, body: sample },
    );
    const service = new ChampionsService();
    const list = await service.all();

    expect(calls[1]).toBe('https://ddragon.leagueoflegends.com/cdn/16.9.1/data/ko_KR/champion.json');
    expect(list.map((c) => c.label)).toEqual(['가렌', '아리', '제드']); // 한글 가나다순
    expect(list.find((c) => c.id === 'Ahri')?.image).toBe(
      'https://ddragon.leagueoflegends.com/cdn/16.9.1/img/champion/Ahri.png',
    );
  });

  it('두 번째 호출은 캐시를 쓴다', async () => {
    const calls = mockFetch((url) =>
      url.endsWith('versions.json') ? { ok: true, body: ['1.0.0'] } : { ok: true, body: sample },
    );
    const service = new ChampionsService();
    await service.all();
    await service.all();
    expect(calls).toHaveLength(2);
  });

  it('이름이나 id 로 검색한다', async () => {
    mockFetch((url) =>
      url.endsWith('versions.json') ? { ok: true, body: ['1.0.0'] } : { ok: true, body: sample },
    );
    const service = new ChampionsService();
    expect((await service.search('아리')).map((c) => c.id)).toEqual(['Ahri']);
    expect((await service.search('GAR')).map((c) => c.id)).toEqual(['Garen']);
    expect(await service.search('없는이름')).toEqual([]);
    expect(await service.search('')).toHaveLength(3);
  });

  it('목록을 못 받고 캐시도 없으면 오류를 낸다', async () => {
    mockFetch(() => ({ ok: false, status: 500, body: null }));
    const service = new ChampionsService();
    await expect(service.all()).rejects.toThrow('챔피언 목록을 불러오지 못했습니다');
  });

  it('필요한 수보다 챔피언이 적으면 랜덤 후보를 만들 수 없다', async () => {
    mockFetch((url) =>
      url.endsWith('versions.json') ? { ok: true, body: ['1.0.0'] } : { ok: true, body: sample },
    );
    const service = new ChampionsService();
    await expect(service.randomPool(35)).rejects.toThrow('챔피언 수가 부족');
    expect(await service.randomPool(2)).toHaveLength(2);
  });
});
