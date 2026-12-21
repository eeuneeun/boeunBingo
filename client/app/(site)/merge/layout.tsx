// app/(site)/bingo/layout.tsx
import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "고양이 합치기 - 관악구의 보은",
  description:
    "같은 고양이 둘을 합쳐 아기냥에서 전설냥까지 진화시키는 무료 2048 방식 퍼즐 게임.",
  alternates: { canonical: "https://bingo.io.kr/merge" },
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
