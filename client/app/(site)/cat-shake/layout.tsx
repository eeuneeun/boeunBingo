import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥냥 라떼 셰이크 - 관악구의 보은",
  description:
    "거품 게이지를 넘치기 직전까지 채워 황금 라떼를 완성하는 무료 타이밍 아케이드.",
  alternates: { canonical: "https://bingo.io.kr/cat-shake" },
};

export default function BingoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <HomeHeader />
      <main className="mx-auto p-3 h-[calc(100dvh-80px)] bg-amber-50/75">
        {children}
      </main>
    </>
  );
}
