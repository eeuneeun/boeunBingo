import type { ItemType, Skin } from "./types";

export const CAT_SKINS: Skin[] = [
  {
    id: "cheese",
    name: "치즈냥",
    price: 0,
    colors: { O: "#2D2424", B: "#FFB347", S: "#FF8C42", W: "#FFFDF7", P: "#FF8FA3", E: "#2D2424" },
  },
  {
    id: "tuxedo",
    name: "턱시도냥",
    price: 30,
    colors: { O: "#1E1A1A", B: "#3D3838", S: "#2A2626", W: "#FFFFFF", P: "#FF8FA3", E: "#FFD166" },
  },
  {
    id: "calico",
    name: "삼색냥",
    price: 80,
    colors: { O: "#2D2424", B: "#FFFDF7", S: "#FF8C42", W: "#4A4040", P: "#FF8FA3", E: "#2D2424" },
  },
  {
    id: "cosmic",
    name: "우주냥",
    price: 150,
    colors: { O: "#241B35", B: "#9B7EDE", S: "#6C4AB6", W: "#FFE66D", P: "#FF7B9C", E: "#4ECDC4" },
  },
];

// 14×14 도트 고양이 (오른쪽을 바라보는 모습)
export const CAT_MATRIX_IDLE = [
  "..OO......OO..",
  ".OBBO....OBBO.",
  ".OBBBOOOOBBBO.",
  ".OBBBBBBBBBBO.",
  "OOBBBBBBBBBBOO",
  "OBBBEBBBBBEBBO",
  "OBBPBBWWWBBPBO",
  "OOBBWWWWWWWBOO",
  ".OOBBBBBBBBOO.",
  "..OBBWWWWBBO..",
  "..OBBWWWWBBO..",
  "..OOBBBBBBOO..",
  "...OO....OO...",
  "...OO....OO...",
];

export const CAT_MATRIX_JUMP = [
  "..OO......OO..",
  ".OBBO....OBBO.",
  ".OBBBOOOOBBBO.",
  "OOBBBBBBBBBBOO",
  "OBBBEBBBBBEBBO",
  "OBBPBBWWWBBPBO",
  "OOBBWWWWWWWBOO",
  ".OOBBBBBBBBOO.",
  "..OBBWWWWBBO..",
  ".OOBBWWWWBBOO.",
  "OOBBBBBBBBBBOO",
  "OO..OO..OO..OO",
  "..............",
  "..............",
];

// 10×10 아이템
export const ITEM_MATRICES: Record<ItemType, { palette: Record<string, string>; grid: string[] }> = {
  fish: {
    palette: { O: "#2D2424", Y: "#FFD166", G: "#F4A261", W: "#FFFDF7" },
    grid: [
      "....OOOO..",
      "..OOYYYYOO",
      "OOYYYYWYYO",
      "OYYYYYYYYO",
      "OOYYYYGYYO",
      "..OOYYYYOO",
      "....OOOO..",
      "..........",
      "..........",
      "..........",
    ],
  },
  shield: {
    palette: { O: "#2D2424", C: "#4ECDC4", L: "#A8F9FF", W: "#FFFFFF" },
    grid: [
      "...OOOO...",
      ".OOLLLLOO.",
      "OLWCCCCCLO",
      "OLCCCCCCLO",
      "OCCCCCCCCO",
      ".OCCCCCCOO",
      "..OOCCOO..",
      "....OO....",
      "..........",
      "..........",
    ],
  },
  magnet: {
    palette: { O: "#2D2424", R: "#FF595E", W: "#E0E0E0" },
    grid: [
      ".OO....OO.",
      "OWWO..OWWO",
      "ORRO..ORRO",
      "ORRO..ORRO",
      "ORRO..ORRO",
      ".ORRRRRRO.",
      "..OOOOOO..",
      "..........",
      "..........",
      "..........",
    ],
  },
  rocket: {
    palette: { O: "#2D2424", R: "#FF7B6B", W: "#FFFDF7", Y: "#FFD166" },
    grid: [
      "....OO....",
      "...ORRO...",
      "..OWWWWO..",
      "..OWOOWO..",
      ".OOWWWWOO.",
      "ORROWWORRO",
      "OO.OYYO.OO",
      "...OYYO...",
      "....OO....",
      "..........",
    ],
  },
  milk: {
    palette: { O: "#2D2424", W: "#FFFFFF", B: "#8ECAE6" },
    grid: [
      "...OOOO...",
      "..OBBBBO..",
      ".OOWWWWOO.",
      ".OWWWWWWO.",
      ".OWBBBBWO.",
      ".OWWWWWWO.",
      ".OWWWWWWO.",
      "..OOOOOO..",
      "..........",
      "..........",
    ],
  },
};

/** 도트 그림을 (x, y)를 가운데로 해서 그린다. flipX가 true면 왼쪽을 바라본다. */
export function drawPixelMatrix(
  ctx: CanvasRenderingContext2D,
  matrix: string[],
  palette: Record<string, string>,
  x: number,
  y: number,
  pixelSize: number,
  flipX = false,
) {
  const h = matrix.length;
  const w = matrix[0].length;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (flipX) ctx.scale(-1, 1);
  const offsetX = -(w * pixelSize) / 2;
  const offsetY = -(h * pixelSize) / 2;
  for (let r = 0; r < h; r++) {
    const row = matrix[r];
    for (let c = 0; c < w; c++) {
      const ch = row[c];
      if (ch !== "." && palette[ch]) {
        ctx.fillStyle = palette[ch];
        ctx.fillRect(
          Math.round(offsetX + c * pixelSize),
          Math.round(offsetY + r * pixelSize),
          pixelSize,
          pixelSize,
        );
      }
    }
  }
  ctx.restore();
}
