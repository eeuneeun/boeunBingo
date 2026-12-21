// app/(site)/bingo/layout.tsx
import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "고양이 짝맞추기 - 관악구의 보은",
  description:
    "같은 고양이 카드를 찾아 뒤집으며 최소 시도로 클리어하는 무료 기억력 카드 게임.",
  alternates: { canonical: "https://bingo.io.kr/match" },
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
