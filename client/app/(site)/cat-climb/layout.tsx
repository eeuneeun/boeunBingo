import HomeHeader from "@/components/home/HomeHeader";
import { BrandLockup } from "@/components/Logo";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "올라간다 냥 - 관악구의 보은",
  description:
    "방향만 맞춰 탁탁! 통통 튀는 아기 고양이와 무한 계단을 오르는 무료 도트 아케이드 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-climb" },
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
