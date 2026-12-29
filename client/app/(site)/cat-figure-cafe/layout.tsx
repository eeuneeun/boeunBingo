import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "관악 냥이 피규어 카페 | bingo.io.kr 미니게임",
  description:
    "손님 고양이가 주문한 털 색깔·귀 모양·악세서리 파츠를 실시간으로 조립해 포장 판매하는 피규어 공방 미니게임.",
  keywords: [
    "관악 냥이 피규어 카페",
    "bingo.io.kr",
    "미니게임",
    "피규어 조립",
    "커스텀 게임",
    "고양이 게임",
    "웹게임",
  ],
  openGraph: {
    title: "관악 냥이 피규어 카페 | bingo.io.kr",
    description:
      "치즈·모카·라벤더·민트·크림 파츠와 귀·소품을 조합해 콤보 판매 기록에 도전하세요.",
    type: "website",
    url: "https://bingo.io.kr/cat-figure-cafe",
    siteName: "bingo.io.kr",
  },
  twitter: {
    card: "summary_large_image",
    title: "관악 냥이 피규어 카페 | bingo.io.kr",
    description:
      "색·귀·소품 3파츠를 맞춰 고양이 피규어를 조립하고 판매하는 포켓 공방 게임.",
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
