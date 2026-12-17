import type { Metadata } from "next";
import CatClimb from "@/components/cat-climb/ClimbCat";

export const metadata: Metadata = {
  title: "올라간다 냥 - 관악구의 보은",
  description:
    "방향을 맞춰 계단을 오르는 무한 계단 게임. 통통 튀는 아기 고양이와 함께 최고 층수에 도전해요.",
  alternates: { canonical: "https://bingo.io.kr/climb" },
};

export default function ClimbPage() {
  return <CatClimb />;
}
