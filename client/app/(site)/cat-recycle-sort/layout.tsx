import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

const PAGE_TITLE = "냥이 분리수거 슈터 | 관악 미니게임";
const PAGE_DESCRIPTION =
  "20x20 픽셀 냥이와 함께 세척·위험물 격리·4종 수거함 조준을 즐기는 노-이모지 SVG 분리수거 슈터.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: "/cat-recycle-sort",
  },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: "/cat-recycle-sort",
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
