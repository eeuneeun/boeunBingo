/** 플레이어(=이야기 작성자)별 고유 색. Tailwind가 스캔할 수 있도록 클래스를 전체 문자열로 적어둠. */
export interface Tone {
  dot: string;
  name: string;
  mark: string;
}

const TONES: Tone[] = [
  { dot: "bg-indigo-500", name: "text-indigo-700", mark: "bg-indigo-100" },
  { dot: "bg-teal-500", name: "text-teal-700", mark: "bg-teal-100" },
  { dot: "bg-rose-500", name: "text-rose-700", mark: "bg-rose-100" },
  { dot: "bg-sky-500", name: "text-sky-700", mark: "bg-sky-100" },
  { dot: "bg-lime-600", name: "text-lime-800", mark: "bg-lime-100" },
  { dot: "bg-fuchsia-500", name: "text-fuchsia-700", mark: "bg-fuchsia-100" },
];

/** 입장 순서(order)대로 색을 배정하고, 이미 나간 사람은 닉네임 해시로 색을 정함 */
export function toneFor(nickname: string, order: string[]): Tone {
  const idx = order.indexOf(nickname);
  if (idx >= 0) return TONES[idx % TONES.length];

  let h = 0;
  for (const ch of nickname) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TONES[h % TONES.length];
}
