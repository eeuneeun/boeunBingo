import type { Metadata } from "next";
import CatBaseball from "@/components/ads/cat-baseball/CatBaseball";

export const metadata: Metadata = {
  title: "냥 숫자야구 - 관악구의 보은",
  description:
    "고양이가 숨긴 숫자를 스트라이크와 볼 힌트로 추리하는 숫자야구 게임.",
};

export default function BaseballPage() {
  return <CatBaseball />;
}
