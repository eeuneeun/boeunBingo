import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥냥 츄르 21 | bingo.io.kr 미니게임",
  description:
    "초보자 10초 룰과 실시간 힌트를 갖춘 네온 블랙잭 미니게임. 히트·스탠드·더블다운으로 21을 노리고 연승 칩 기록에 도전하세요.",
  keywords: [
    "냥냥 츄르 21",
    "bingo.io.kr",
    "미니게임",
    "블랙잭",
    "카드 게임",
    "웹게임",
  ],
  openGraph: {
    title: "냥냥 츄르 21 | bingo.io.kr",
    description:
      "히트·스탠드·더블다운 + 연승 보너스 + 초보자 가이드. 딜러를 넘기고 최고 칩을 모으세요.",
    type: "website",
    url: "https://bingo.io.kr/cat-blackjack",
    siteName: "bingo.io.kr",
  },
  twitter: {
    card: "summary_large_image",
    title: "냥냥 츄르 21 | bingo.io.kr",
    description: "누구나 쉽게 즐기는 네온 블랙잭 카드 미니게임.",
  },
};

export default function BingoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <HomeHeader />
      <main className="mx-auto max-w-md p-3 h-[calc(100dvh-100px)]">
        {children}
      </main>
    </>
  );
}
