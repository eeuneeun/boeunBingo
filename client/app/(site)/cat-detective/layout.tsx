import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "관악 냥이 탐정사무소 | bingo.io.kr 미니게임",
  description:
    "털 색깔·소품·목격 시간 단서를 조사해 4마리 용의자 고양이 중 황금 츄르 범인을 추리해 지목하는 미니게임.",
  keywords: [
    "관악 냥이 탐정사무소",
    "bingo.io.kr",
    "미니게임",
    "추리 게임",
    "고양이 게임",
    "웹게임",
  ],
  openGraph: {
    title: "관악 냥이 탐정사무소 | bingo.io.kr",
    description:
      "단서를 최소한으로 열어 황금 츄르 범인 냥이를 검거하고 최고 점수에 도전하세요.",
    type: "website",
    url: "https://bingo.io.kr/cat-detective",
    siteName: "bingo.io.kr",
  },
  twitter: {
    card: "summary_large_image",
    title: "관악 냥이 탐정사무소 | bingo.io.kr",
    description:
      "털·소품·목격 시간 단서로 범인 냥이를 지목하는 추리 보드 게임.",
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
      <main className="mx-auto max-w-md p-3 bg-slate-950">{children}</main>
    </>
  );
}
