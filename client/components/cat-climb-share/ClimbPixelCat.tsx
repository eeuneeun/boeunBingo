"use client";

import { useEffect, useRef } from "react";
import { CAT_MATRIX_IDLE, drawPixelMatrix } from "@/lib/cat-climb/sprites";
import type { Skin } from "@/lib/cat-climb/types";

/** 스킨 미리보기용 도트 고양이. dizzy면 게임 오버 화면의 어질어질한 모습으로 그린다. */
export default function ClimbPixelCat({
  skin,
  dizzy = false,
}: {
  skin: Skin;
  dizzy?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (dizzy) {
      drawPixelMatrix(ctx, CAT_MATRIX_IDLE, skin.colors, 48, 54, 5);
      ctx.fillStyle = "#FFD166";
      ctx.fillRect(20, 14, 8, 8);
      ctx.fillRect(68, 18, 8, 8);
      ctx.fillStyle = "#FF7B6B";
      ctx.fillRect(44, 8, 8, 8);
    } else {
      drawPixelMatrix(ctx, CAT_MATRIX_IDLE, skin.colors, 24, 25, 3);
    }
  }, [skin, dizzy]);

  const size = dizzy ? 96 : 48;
  return (
    <canvas
      ref={ref}
      width={size}
      height={size}
      className={dizzy ? "cc-dizzy" : "cc-skinPreview"}
      role="img"
      aria-label={`${skin.name} 도트 고양이`}
    />
  );
}
