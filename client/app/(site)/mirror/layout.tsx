import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "레이저 거울배틀 - 관악구의 보은",
  description:
    "격자 보드 위 거울 타일을 회전시켜 레이저 빔을 반사하고 목표를 타격하는 무료 아케이드 보드 배틀 게임.",
  alternates: { canonical: "https://bingo.io.kr/mirror" },
};

export default function BingoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <HomeHeader />
      <main className="h-[calc(100dvh-77px)] w-full overflow-hidden bg-black">
        {children}
      </main>
    </>
  );
}
