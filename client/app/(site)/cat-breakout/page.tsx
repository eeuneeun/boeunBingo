import type { Metadata } from "next";
import NyangBreakout from "@/components/cat-breakout/NyangBreakout";

export const metadata: Metadata = {
  title: "냥 벽돌깨기 - 관악구의 보은",
  description:
    "털실 공을 튕겨 벽돌을 깨는 도트 벽돌깨기. 폭탄, 선물 상자, 아이템을 모아 최고 점수에 도전해요.",
  alternates: { canonical: "https://bingo.io.kr/breakout" },
};

export default function BreakoutPage() {
  return <NyangBreakout />;
}
