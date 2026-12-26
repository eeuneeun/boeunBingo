import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";

// 방문자 수와 동시 접속자 수를 세는 API.
// - 동시 접속자: 브라우저가 25초마다 보내는 신호를 서버 메모리에 기록하고, 60초 안에 신호가 온 접속만 셉니다.
// - 방문 수: 브라우저가 하루에 한 번만 보내는 "방문" 신호를 세고, 파일에 저장해 서버를 껐다 켜도 유지합니다.
// 개인정보는 저장하지 않아요. 접속 구분용 무작위 번호는 메모리에만 있고, IP는 10분 동안 중복 집계를 막는 데만 메모리에서 씁니다.
// 주의: 서버가 한 개(프로세스 1개)일 때 정확해요. 여러 개로 늘리면 Redis 같은 공유 저장소가 필요합니다.

const DATA_DIR = path.join(process.cwd(), ".data");
const FILE = process.env.STATS_FILE || path.join(DATA_DIR, "stats.json");
const ONLINE_MS = 60_000; // 이 시간 안에 신호가 온 접속만 "접속 중"
const IP_WINDOW_MS = 10 * 60_000; // 같은 IP는 10분에 한 번만 방문으로 셈
const MAX_PRESENCE = 20_000;
const MAX_IPS = 20_000;
const SID_RE = /^[a-z0-9]{8,40}$/;

interface State {
  total: number;
  today: number;
  dayKey: string;
  presence: Map<string, number>;
  ips: Map<string, number>;
  ready: Promise<void>;
  saveTimer: ReturnType<typeof setTimeout> | null;
}

const g = globalThis as typeof globalThis & { __boeunStats?: State };

/** 한국 시간 기준 날짜 (예: 2026-12-26) */
const dayKey = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });

async function load(s: State) {
  try {
    const raw = JSON.parse(
      await fs.readFile(/* turbopackIgnore: true */ FILE, "utf8"),
    );
    if (typeof raw.total === "number") s.total = raw.total;
    if (raw.dayKey === s.dayKey && typeof raw.today === "number") {
      s.today = raw.today;
    }
  } catch {
    /* 파일이 아직 없으면 0부터 시작 */
  }
}

function getState(): State {
  if (!g.__boeunStats) {
    const s: State = {
      total: 0,
      today: 0,
      dayKey: dayKey(),
      presence: new Map(),
      ips: new Map(),
      ready: Promise.resolve(),
      saveTimer: null,
    };
    s.ready = load(s);
    g.__boeunStats = s;
  }
  return g.__boeunStats;
}

function scheduleSave(s: State) {
  if (s.saveTimer) return;
  s.saveTimer = setTimeout(async () => {
    s.saveTimer = null;
    try {
      await fs.mkdir(/* turbopackIgnore: true */ path.dirname(FILE), {
        recursive: true,
      });
      const tmp = `${FILE}.tmp`;
      await fs.writeFile(
        /* turbopackIgnore: true */ tmp,
        JSON.stringify({ total: s.total, today: s.today, dayKey: s.dayKey }),
      );
      await fs.rename(
        /* turbopackIgnore: true */ tmp,
        /* turbopackIgnore: true */ FILE,
      );
    } catch {
      /* 저장에 실패해도 서비스는 계속 */
    }
  }, 3000);
}

function snapshot(s: State) {
  const now = Date.now();
  const key = dayKey();
  if (s.dayKey !== key) {
    s.dayKey = key;
    s.today = 0;
    scheduleSave(s);
  }
  for (const [sid, t] of s.presence) {
    if (now - t > ONLINE_MS) s.presence.delete(sid);
  }
  return { online: s.presence.size, today: s.today, total: s.total };
}

function json(data: unknown) {
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}

export async function GET() {
  const s = getState();
  await s.ready;
  return json(snapshot(s));
}

export async function POST(req: Request) {
  const s = getState();
  await s.ready;

  let body: { sid?: unknown; visit?: unknown; leave?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    /* 본문이 없거나 잘못된 경우는 숫자만 돌려줌 */
  }

  const sid =
    typeof body.sid === "string" && SID_RE.test(body.sid) ? body.sid : null;
  const now = Date.now();

  snapshot(s); // 날짜가 바뀌었으면 오늘 방문 수 초기화

  if (sid) {
    if (body.leave === true) {
      s.presence.delete(sid);
    } else {
      if (s.presence.size < MAX_PRESENCE || s.presence.has(sid)) {
        s.presence.set(sid, now);
      }

      if (body.visit === true) {
        const ip =
          req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
        const prev = s.ips.get(ip);
        if (prev === undefined || now - prev > IP_WINDOW_MS) {
          if (s.ips.size >= MAX_IPS) {
            for (const [k, t] of s.ips) {
              if (now - t > IP_WINDOW_MS) s.ips.delete(k);
            }
          }
          if (s.ips.size < MAX_IPS) s.ips.set(ip, now);
          s.total += 1;
          s.today += 1;
          scheduleSave(s);
        }
      }
    }
  }

  return json(snapshot(s));
}
