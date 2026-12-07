export const KST = 9 * 3600_000;
export const DAY = 86_400_000;
/** 한국 시간 기준 n일 전 0시 */
export const kstDayStart = (daysAgo: number) =>
  new Date((Math.floor((Date.now() + KST) / DAY) - daysAgo) * DAY - KST);
export const kstKey = (d: Date) =>
  new Date(d.getTime() + KST).toISOString().slice(0, 10);
export const kstHour = (d: Date) => new Date(d.getTime() + KST).getUTCHours();
export const clampDays = (v: unknown, def = 30) =>
  Math.min(90, Math.max(1, Number(v) || def));
export const dayKeys = (days: number) =>
  Array.from({ length: days }, (_, i) => kstKey(kstDayStart(days - 1 - i)));
