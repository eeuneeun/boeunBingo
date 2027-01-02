import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥냥 츄르 창고 | bingo.io.kr 미니게임",
  description:
    "상자를 당길 수 없는 소코반 규칙으로 모든 츄르 상자를 시안색 발판 위에 밀어 올리는 SVG 논리 퍼즐 게임.",
  keywords: [
    "냥냥 츄르 창고",
    "bingo.io.kr",
    "소코반",
    "상자 밀기",
    "고양이 게임",
    "논리 퍼즐",
  ],
  alternates: { canonical: "https://bingo.io.kr/cat-warehouse" },
  openGraph: {
    title: "냥냥 츄르 창고 | bingo.io.kr",
    description:
      "한 번에 1개씩 밀어 발판 위에 올리는 고양이 소코반 퍼즐. 되돌리기(Z)와 초기화(R) 지원.",
    type: "website",
    url: "https://bingo.io.kr/cat-warehouse",
    siteName: "bingo.io.kr",
  },
  twitter: {
    card: "summary_large_image",
    title: "냥냥 츄르 창고 | bingo.io.kr",
    description:
      "코너에 몰아넣지 않도록 동선을 설계해 츄르 상자를 모두 정리하세요. SVG 소코반 퍼즐.",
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
