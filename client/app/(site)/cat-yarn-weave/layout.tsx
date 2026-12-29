import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥냥 털실 방적소 | bingo.io.kr 미니게임",
  description:
    "제한된 턴 안에 다이아몬드 스위치를 모두 활성화하고 가시 함정을 피해 털실 방적기에 도달하는 SVG 턴제 퍼즐 게임.",
  keywords: [
    "냥냥 털실 방적소",
    "bingo.io.kr",
    "미니게임",
    "턴제 퍼즐",
    "고양이 게임",
    "웹게임",
  ],
  alternates: { canonical: "https://bingo.io.kr/cat-yarn-weave" },
  openGraph: {
    title: "냥냥 털실 방적소 | bingo.io.kr",
    description:
      "스위치 활성화 + 가시 함정 회피 + 제한 턴 경로 계산. 깔끔한 SVG 그래픽으로 즐기는 네온 턴제 퍼즐.",
    type: "website",
    url: "https://bingo.io.kr/cat-yarn-weave",
    siteName: "bingo.io.kr",
  },
  twitter: {
    card: "summary_large_image",
    title: "냥냥 털실 방적소 | bingo.io.kr",
    description:
      "스위치를 모두 켜고 털실 방적기에 도달하세요. 고양이 SVG 턴제 퍼즐 미니게임.",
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
