import type { Metadata } from "next";
import GameCard, { SoonCard } from "@/components/home/GameCard";
import HomeHeader from "@/components/home/HomeHeader";
import { GAMES } from "@/lib/games";
import Link from "next/link";

export const metadata: Metadata = {
  title: "관악구의 보은 - 친구와 함께하는 웹 게임",
  description:
    "설치 없이 바로 즐기는 무료 웹 게임 모음. 친구들과 함께하는 보은 빙고와 릴레이 이야기를 만나 보세요.",
  alternates: { canonical: "https://bingo.io.kr" },
};

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col">
      <HomeHeader />

      <main className="mx-auto w-full max-w-5xl flex-1 px-5 pb-16 pt-12 md:pt-16">
        <section className="max-w-2xl">
          <p className="text-sm tracking-[0.12em] text-muted">관악구의 보은</p>
          <h1 className="text-brand-gradient mt-3 text-4xl font-bold leading-tight tracking-tight md:text-5xl">
            오늘은 어떤 게임을
            <br />
            함께 할까요?
          </h1>
          <p className="mt-4 text-[17px] leading-relaxed text-muted">
            설치도 결제도 없이 링크 하나로 친구를 불러서 바로 시작해요.
          </p>
        </section>

        <section aria-labelledby="games" className="mt-12">
          <h2 id="games" className="mb-4 text-sm font-medium text-muted">
            게임
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {GAMES.filter((g) => g.status === "live").map((g) => (
              <GameCard key={g.id} game={g} />
            ))}
            <SoonCard />
          </div>
        </section>

        <section aria-labelledby="about" className="mt-16 max-w-2xl">
          <h2 id="about" className="text-sm font-medium text-muted">
            관악구의 보은은
          </h2>
          <p className="mt-2 leading-relaxed">
            친구들과 가볍게 즐길 수 있는 웹 게임을 하나씩 만들어 가는
            공간이에요. 새 게임이 나올 때마다 이 화면에 카드가 늘어나요.
          </p>
        </section>
      </main>

      <footer className="border-t border-line px-5 py-5 text-center text-sm text-muted">
        <ul>
          <li>&copy;관악구의 보은. All rights reserved.</li>
          <li>
            <Link href="/about">사이트 소개</Link>
          </li>
          <li>
            <Link href="/privacy">개인정보 처리 방침</Link>
          </li>
        </ul>
      </footer>
    </div>
  );
}
