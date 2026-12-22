import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 인형뽑기 - 관악구의 보은",
  description:
    "움직이는 크레인을 멈춰 츄르·붕어빵·황금코인을 낚아채는 무료 고양이 타이밍 아케이드.",
  alternates: { canonical: "https://bingo.io.kr/cat-claw" },
};

export default function BingoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <HomeHeader />
      <main className="h-[calc(100dvh-77px)] mx-auto max-w-md p-3 bg-amber-50/60">
        {children}
      </main>
    </>
  );
}
