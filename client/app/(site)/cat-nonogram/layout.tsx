import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

const PAGE_TITLE = "냥이 네모로직 공방 | 관악 미니게임";
const PAGE_DESCRIPTION =
  "행·열 숫자 힌트를 조합해 숨어 있는 픽셀 고양이와 간식 도안을 완성하는 노-이모지 SVG 네모로직 퍼즐.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: "/cat-nonogram",
  },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: "/cat-nonogram",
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
      <main className="mx-auto max-w-md p-3 bg-slate-950">{children}</main>
    </>
  );
}
