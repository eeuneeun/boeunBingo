import HomeHeader from "@/components/home/HomeHeader";
import { BrandLockup } from "@/components/Logo";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "소개 및 문의 - 관악구의 보은",
  description:
    "설치 없이 링크 하나로 친구와 함께 즐기는 웹 미니게임 공간, 관악구의 보은을 소개합니다.",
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
