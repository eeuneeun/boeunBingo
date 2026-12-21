// app/(site)/bingo/layout.tsx
import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "담벼락 멍멍이 - 관악구의 보은",
  description:
    "기울어지는 담벼락 위에서 균형을 잡고 장애물을 뛰어넘는 무료 강아지 밸런스 러너 게임.",
  alternates: { canonical: "https://bingo.io.kr/dog-wall" },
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
