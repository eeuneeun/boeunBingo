// app/(site)/bingo/layout.tsx
import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 탑 쌓기 대작전 - 관악구의 보은",
  description:
    "좌우로 움직이는 블록을 타이밍 맞춰 쌓아 하늘까지 올라가는 무료 탑 쌓기 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-stack" },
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
