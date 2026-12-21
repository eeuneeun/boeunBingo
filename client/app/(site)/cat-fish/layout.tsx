import HomeHeader from "@/components/home/HomeHeader";
import { BrandLockup } from "@/components/Logo";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 낚시 대작전 - 관악구의 보은",
  description:
    "타이밍에 맞춰 찌를 당겨 전설의 황금 물고기를 낚고 도감을 채우는 무료 낚시 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-fish" },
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
