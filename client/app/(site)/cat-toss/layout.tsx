import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 츄르 던지기 - 관악구의 보은",
  description:
    "포물선 각도와 파워를 조절해 움직이는 고양이 바구니에 츄르와 붕어빵을 넣는 무료 아케이드.",
  alternates: { canonical: "https://bingo.io.kr/cat-toss" },
};

export default function BingoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <HomeHeader />
      <main className="py-4 sm:py-6 bg-amber-50/60 h-[calc(100dvh-77px)]">
        {children}
      </main>
    </>
  );
}
