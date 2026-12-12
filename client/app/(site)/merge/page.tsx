import type { Metadata } from "next";
import CatTyping from "@/components/typing/CatTyping";

export const metadata: Metadata = {
  title: "냥 타자 레이스 - 관악구의 보은",
  description:
    "한글 문장을 빨리 치면 고양이가 달려요. 치즈냥, 깜냥이와 타자 속도를 겨뤄 보세요.",
};

export default function TypingPage() {
  return <CatTyping />;
}
