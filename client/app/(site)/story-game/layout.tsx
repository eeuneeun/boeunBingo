// app/(site)/bingo/layout.tsx
import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "릴레이 이야기 - 관악구의 보은",
  description:
    "한 사람씩 문장을 이어 쓰며 함께 이야기를 만들어 가는 무료 릴레이 이야기 게임.",
  alternates: { canonical: "https://bingo.io.kr/story-game" },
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
