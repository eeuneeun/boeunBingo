import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 츄르 정렬 - 관악구의 보은",
  description:
    "컵에서 컵으로 츄르를 부어 같은 색끼리 모으는 정렬 퍼즐. 레벨이 오를수록 색이 늘어나요.",
};

export default function BingoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <HomeHeader />
      <main className="mx-auto max-w-md p-3 bg-slate-950">{children}</main>
    </>
  );
}
