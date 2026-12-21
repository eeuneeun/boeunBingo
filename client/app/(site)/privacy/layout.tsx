// app/(site)/bingo/layout.tsx
import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "개인정보처리방침 - 관악구의 보은",
  description:
    "관악구의 보은 웹 게임 서비스의 개인정보처리방침 및 쿠키·광고 안내입니다.",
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
