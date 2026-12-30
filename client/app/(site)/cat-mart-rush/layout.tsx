import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

const PAGE_TITLE = "냥이 편의점 바코드 러시 | 관악 미니게임";
const PAGE_DESCRIPTION =
  "올라간다 냥이 손님들의 쇼핑바구니 상품을 레이저 타이밍에 맞춰 스캔하고 1+1·봉투 요청까지 처리하는 노-이모지 SVG 편의점 리듬 아케이드.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: "/cat-mart-rush",
  },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: "/cat-mart-rush",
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
