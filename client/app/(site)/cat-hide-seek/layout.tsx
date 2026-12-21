import HomeHeader from "@/components/home/HomeHeader";
import { BrandLockup } from "@/components/Logo";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 숨은그림찾기 - 관악구의 보은",
  description:
    "45초 동안 어지러운 고양이 밭에서 목표 간식과 숨은 고양이를 찾아내는 무료 관찰력 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-hide-seek" },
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
