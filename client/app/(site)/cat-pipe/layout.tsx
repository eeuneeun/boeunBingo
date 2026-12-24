import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 야시장 전광판 - 관악구의 보은",
  description:
    "3개 레인으로 흐르는 고양이 야시장 간판을 중앙 게이트에 맞춰 컷하는 무료 타이밍 아케이드.",
  alternates: { canonical: "https://bingo.io.kr/cat-marquee" },
};

export default function BingoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <HomeHeader />
      <main className="mx-auto max-w-md p-3 h-[calc(100dvh-80px)] bg-slate-950">
        {children}
      </main>
    </>
  );
}
