import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "관악 냥이 도트 셰어하우스 | bingo.io.kr 미니게임",
  description:
    "올라간다 냥 도트 고양이들의 선호 방(햇살 창가·츄르 주방·캣닢 다락)을 맞춰 입주시키는 룸메이트 매칭 미니게임.",
  keywords: [
    "관악 냥이 도트 셰어하우스",
    "bingo.io.kr",
    "미니게임",
    "도트 고양이",
    "매칭 게임",
    "올라간다 냥",
    "웹게임",
  ],
  openGraph: {
    title: "관악 냥이 도트 셰어하우스 | bingo.io.kr",
    description:
      "도트 고양이들의 취향에 맞는 방으로 배정해 콤보 기록에 도전하세요.",
    type: "website",
    url: "https://bingo.io.kr/cat-climb-share",
    siteName: "bingo.io.kr",
  },
  twitter: {
    card: "summary_large_image",
    title: "관악 냥이 도트 셰어하우스 | bingo.io.kr",
    description:
      "올라간다 냥 도트 스프라이트 고양이들을 희망 방에 배정하는 하우스 매칭 게임.",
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
      <main className="mx-auto max-w-md p-3">{children}</main>
    </>
  );
}
