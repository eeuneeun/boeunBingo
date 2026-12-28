import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "관악 지붕 새총 택배 | bingo.io.kr 미니게임",
  description:
    "각도·세기·바람과 장애물 반사를 계산해 츄르 캡슐을 지붕 너머 길냥이 쉼터 바구니에 골인시키는 물리 퍼즐 미니게임.",
  keywords: [
    "관악 지붕 새총 택배",
    "bingo.io.kr",
    "미니게임",
    "물리 퍼즐",
    "새총 게임",
    "각도 조절 게임",
    "웹게임",
  ],
  openGraph: {
    title: "관악 지붕 새총 택배 | bingo.io.kr",
    description:
      "바람과 벽 반사를 계산해 츄르 캡슐을 골인시키고 연속 배달 콤보 최고 기록에 도전하세요.",
    type: "website",
    url: "https://bingo.io.kr/cat-slingshot",
    siteName: "bingo.io.kr",
  },
  twitter: {
    card: "summary_large_image",
    title: "관악 지붕 새총 택배 | bingo.io.kr",
    description:
      "각도·세기·바람 계산으로 지붕 너머 바구니에 츄르 캡슐을 배달하는 물리 퍼즐 미니게임.",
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
