"use client";

import type { GameMode } from "@/store/gameStore";

export const SIZE_OPTIONS = [5, 7, 9, 11, 15, 19, 25];
/** 모드별 최대 크기. 서버의 상한과 같은 값으로 맞추세요 (챔피언은 챔피언 수에 묶여 있어요) */
export const MAX_SIZE: Record<GameMode, number> = {
  numbers: 25,
  champions: 10,
};

export default function SizePicker({
  mode,
  value,
  onChange,
}: {
  mode: GameMode;
  value: number;
  onChange: (n: number) => void;
}) {
  const max = MAX_SIZE[mode];
  const options = SIZE_OPTIONS.filter((n) => n <= max);
  if (!options.includes(max)) options.push(max);
  const v = Math.min(value, max);

  const hint =
    v >= 15
      ? "판이 아주 길어져요. 화면을 옆으로 밀어서 플레이해요."
      : v >= 11
        ? "화면보다 넓어서 옆으로 스크롤해요."
        : "한 화면에 들어가요.";

  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">보드 크기</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={v === n}
            onClick={() => onChange(n)}
            className={`rounded-full border px-3 py-1.5 text-sm ${
              v === n
                ? "border-brand-purple bg-tint font-medium text-brand-purple"
                : "border-[#d9d2f5] bg-white text-muted hover:border-brand-purple/50"
            }`}
          >
            {n}×{n}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted">
        {v * v}칸 · {hint}
      </p>
    </fieldset>
  );
}
