import HomeHeader from "@/components/home/HomeHeader";
import { BrandLockup } from "@/components/Logo";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 오이 찾기 - 관악구의 보은",
  description:
    "숫자 힌트로 오이를 추리해 피하며 6×6 안전 칸을 모두 여는 무료 고양이 퍼즐 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-mine" },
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
