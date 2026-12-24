import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 낚시 대작전 - 관악구의 보은",
  description:
    "텐션 게이지를 조절하며 황금붕어와 보은 코인을 끌어올리는 무료 고양이 낚시 아케이드.",
  alternates: { canonical: "https://bingo.io.kr/cat-reel" },
};

export default function BingoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <HomeHeader />
      <main className="mx-auto max-w-md p-3 h-[calc(100dvh-80px)]">
        {children}
      </main>
    </>
  );
}
