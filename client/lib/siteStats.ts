// 브라우저에서 방문자 수·동시 접속자 수를 서버와 주고받는 모듈.
// 앱 전체에서 딱 한 번만 시작되고(startPresence), 숫자는 subscribe로 받아 볼 수 있어요.

export interface SiteStats {
  online: number;
  today: number;
  total: number;
}

export interface StatsState {
  stats: SiteStats | null;
  failed: boolean;
}

const PING_MS = 25_000; // 서버는 60초 안에 신호가 오면 "접속 중"으로 셈
const SID_KEY = "boeun-sid"; // 탭마다 다른 무작위 번호 (개인정보 아님)
const VISIT_KEY = "boeun-visit-day"; // 오늘 이미 방문으로 셌는지

let started = false;
let fallbackSid = "";
let state: StatsState = { stats: null, failed: false };
const listeners = new Set<(s: StatsState) => void>();

const emit = () => listeners.forEach((l) => l(state));

const makeSid = () => {
  const a = new Uint8Array(12);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => (b % 36).toString(36)).join("");
};

/** 한국 시간 기준 날짜 (서버와 같은 기준) */
const today = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });

function getSid(): string {
  try {
    let v = sessionStorage.getItem(SID_KEY);
    if (!v || !/^[a-z0-9]{8,40}$/.test(v)) {
      v = makeSid();
      sessionStorage.setItem(SID_KEY, v);
    }
    return v;
  } catch {
    return fallbackSid || (fallbackSid = makeSid());
  }
}

async function ping() {
  if (document.hidden) return; // 숨겨진 탭은 신호를 보내지 않음 (60초 뒤 자동으로 빠짐)

  let visit = false;
  try {
    visit = localStorage.getItem(VISIT_KEY) !== today();
  } catch {
    /* 저장소를 못 쓰면 방문은 세지 않음 */
  }

  try {
    const res = await fetch("/api/stats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sid: getSid(), visit }),
      cache: "no-store",
    });
    if (!res.ok) throw new Error("bad status");
    const data = (await res.json()) as SiteStats;
    if (visit) {
      try {
        localStorage.setItem(VISIT_KEY, today());
      } catch {
        /* 무시 */
      }
    }
    state = { stats: data, failed: false };
  } catch {
    // 이미 숫자를 받아 둔 적이 있으면 그 숫자를 계속 보여줌
    state = { stats: state.stats, failed: state.stats === null };
  }
  emit();
}

export function startPresence() {
  if (started || typeof window === "undefined") return;
  started = true;

  ping();
  window.setInterval(ping, PING_MS);

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) ping();
  });

  // 탭을 닫으면 바로 접속 중에서 빠지게 알림
  window.addEventListener("pagehide", () => {
    try {
      navigator.sendBeacon(
        "/api/stats",
        new Blob([JSON.stringify({ sid: getSid(), leave: true })], {
          type: "application/json",
        }),
      );
    } catch {
      /* 무시 */
    }
  });
}

export function subscribe(fn: (s: StatsState) => void): () => void {
  listeners.add(fn);
  fn(state);
  return () => {
    listeners.delete(fn);
  };
}
