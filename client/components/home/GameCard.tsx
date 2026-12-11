import Link from "next/link";
import GameMark from "@/components/home/GameMark";
import type { GameInfo } from "@/lib/games";

export default function GameCard({ game }: { game: GameInfo }) {
  return (
    <Link
      href={game.href}
      className="card-brand group flex flex-col gap-4 p-5 transition hover:-translate-y-0.5 hover:border-brand-purple/50"
    >
      <div className="flex items-center gap-4">
        <GameMark id={game.mark} size={56} />
        <h3 className="text-xl font-bold tracking-tight">{game.name}</h3>
      </div>
      <p className="flex-1 text-[15px] leading-relaxed text-muted">
        {game.tagline}
      </p>
      <ul className="flex flex-wrap gap-1.5">
        {game.tags.map((t) => (
          <li
            key={t}
            className="rounded-full bg-tint px-2.5 py-1 text-xs text-brand-purple"
          >
            {t}
          </li>
        ))}
      </ul>
      <span className="font-medium text-brand-purple">
        플레이하기 <span aria-hidden="true">→</span>
      </span>
    </Link>
  );
}

export function SoonCard() {
  return (
    <div className="flex min-h-48 flex-col items-center justify-center gap-1 rounded-[20px] border border-dashed border-[#cfc6f2] p-5 text-center">
      <p className="font-medium text-ink">새 게임을 준비하고 있어요</p>
      <p className="text-sm text-muted">곧 만나요</p>
    </div>
  );
}
