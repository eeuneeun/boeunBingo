// app/(site)/bingo/layout.tsx
import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "달려라 고양이 - 관악구의 보은",
  description:
    "탭 한 번으로 점프하며 장애물을 넘어 최고 기록에 도전하는 무료 도트 고양이 러너 게임.",
  alternates: { canonical: "https://bingo.io.kr/runner" },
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
