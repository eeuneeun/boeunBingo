// app/(site)/bingo/layout.tsx
import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 스네이크 - 관악구의 보은",
  description:
    "츄르를 먹고 꼬리를 길게 키우며 벽과 내 꼬리를 피해 최고 기록에 도전하는 무료 스네이크 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-snake" },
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
