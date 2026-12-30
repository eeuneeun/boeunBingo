import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

const PAGE_TITLE = "냥이 오목 | 관악 미니게임";
const PAGE_DESCRIPTION =
  "흑냥이와 백냥이 바둑돌로 15x15 원목 바둑판에서 AI 대국과 2인 대국을 즐기는 노-이모지 SVG 오목 게임.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: "/cat-gomoku",
  },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: "/cat-gomoku",
    type: "website",
    locale: "ko_KR",
    siteName: "관악 냥이 아케이드",
  },
  twitter: {
    card: "summary_large_image",
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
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
