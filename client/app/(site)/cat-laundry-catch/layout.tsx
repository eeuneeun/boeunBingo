import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

const PAGE_TITLE = "냥이 옥상 빨래 걷기 | 관악 미니게임";
const PAGE_DESCRIPTION =
  "20x20 고밀도 픽셀 고양이 5종, 건조도·소나기 방수포·세트 조합 보너스가 있는 옥상 빨래 전략 게임.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: "/cat-laundry-catch",
  },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: "/cat-laundry-catch",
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
