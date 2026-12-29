import type { Metadata } from "next";
import CatChosung from "@/components/cat-climb/cat-chosung/CatChosung";

export const metadata: Metadata = {
  title: "냥 초성 퀴즈 대전 - 관악구의 보은",
  description:
    "초성을 보고 단어를 가장 먼저 맞히는 퀴즈 대전. 치즈냥, 깜냥이와 점수를 겨뤄 보세요.",
};

export default function ChosungPage() {
  return <CatChosung />;
}
