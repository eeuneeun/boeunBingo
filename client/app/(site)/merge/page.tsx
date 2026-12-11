import type { Metadata } from "next";
import CatMerge from "@/components//merge/CatMerge";

export const metadata: Metadata = {
  title: "고양이 합치기 - 관악구의 보은",
  description:
    "같은 고양이 둘을 합쳐 진화시키는 2048 방식 퍼즐. 아기냥에서 전설냥까지 키워 보세요.",
};

export default function MergePage() {
  return <CatMerge />;
}
