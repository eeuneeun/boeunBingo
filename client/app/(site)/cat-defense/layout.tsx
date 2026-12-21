import HomeHeader from "@/components/home/HomeHeader";
import { BrandLockup } from "@/components/Logo";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 방어 대작전 - 관악구의 보은",
  description:
    "45초 동안 몰려오는 오이 군단을 막아 츄르 창고를 지켜내는 무료 고양이 디펜스 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-defense" },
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
