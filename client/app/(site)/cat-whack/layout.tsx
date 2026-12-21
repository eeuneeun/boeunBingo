// app/(site)/bingo/layout.tsx
import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 두더지 잡기 - 관악구의 보은",
  description:
    "30초 동안 구멍에서 튀어나오는 고양이를 톡톡! 오이는 피하며 즐기는 무료 반응속도 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-whack" },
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
