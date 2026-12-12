import type { Metadata } from "next";
import CatWhack from "@/components/cat-whack/CatWhack";

export const metadata: Metadata = {
  title: "냥 두더지 잡기 - 관악구의 보은",
  description:
    "구멍에서 튀어나오는 고양이를 30초 동안 잡는 반응속도 게임. 오이는 건드리지 마세요!",
};

export default function WhackPage() {
  return <CatWhack />;
}
