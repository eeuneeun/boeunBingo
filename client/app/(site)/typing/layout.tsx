// app/(site)/bingo/layout.tsx
import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 타자 레이스 - 관악구의 보은",
  description:
    "한글 문장을 빠르게 쳐서 치즈냥과 깜냥이를 이기는 무료 고양이 타자 레이스 게임.",
  alternates: { canonical: "https://bingo.io.kr/typing" },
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
