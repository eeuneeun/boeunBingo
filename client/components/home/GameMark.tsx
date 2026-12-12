import { useId } from "react";
import type { GameMarkId } from "@/lib/games";

const FROM: Record<GameMarkId, [string, string]> = {
  bingo: ["#2F7BFF", "#6D3DF5"],
  relay: ["#6D3DF5", "#FF3D9A"],
  runner: ["#DCE6FF", "#FFD9EE"], // 고양이 털(라벤더)이 묻히지 않도록 밝은 하늘색
  merge: ["#FFE9C7", "#FFB95C"], // 치즈냥 느낌의 따뜻한 색
  whack: ["#C8F5E1", "#7CCBF2"], // 민트에서 하늘색으로 이어지는 상쾌한 색
  snake: ["#E6D8FF", "#FFB8D9"], // 라벤더에서 핑크로 이어지는 부드러운 색
  match: ["#FFD3B8", "#FF9EC4"], // 복숭아에서 핑크로 이어지는 따뜻한 색
  typing: ["#CFE8FF", "#A9B8FF"], // 하늘색에서 연보라로 이어지는 시원한 색
};

// 16×16 도트 고양이 (K 윤곽, L 털, W 눈빛, P 몸, R 목도리)
const CAT = [
  "................",
  "..KK........KK..",
  ".KLLK......KLLK.",
  ".KLLLKKKKKKLLLK.",
  "KLLLLLLLLLLLLLLK",
  "KLLLLLLLLLLLLLLK",
  "KLLWKLLLLLLWKLLK",
  "KLLKKLLLLLLKKLLK",
  "KLLLLLLRRLLLLLLK",
  "KLLLLLKLLKLLLLLK",
  "KLLLLLLKKLLLLLLK",
  ".KLLLLLLLLLLLLK.",
  "..KKKKKKKKKKKK..",
  "..KRRRRRRRRRRK..",
  "...KPPPPPPPPK...",
  "....KKKKKKKK....",
];
const CAT_COLOR: Record<string, string> = {
  K: "#1A1240",
  L: "#C9B8FF",
  W: "#FFFFFF",
  P: "#6D3DF5",
  R: "#FF3D9A",
};

/** 도트 고양이를 (x, y) 위치에 unit 크기 픽셀로 그림 */
function CatPixels({ x, y, unit }: { x: number; y: number; unit: number }) {
  return (
    <g shapeRendering="crispEdges">
      {CAT.flatMap((row, r) =>
        [...row].map((ch, c) =>
          ch === "." ? null : (
            <rect
              key={`${c}-${r}`}
              x={x + c * unit}
              y={y + r * unit}
              width={unit}
              height={unit}
              fill={CAT_COLOR[ch]}
            />
          ),
        ),
      )}
    </g>
  );
}

// 두더지 잡기 아이콘: 구멍에서 고양이 귀만 빼꼼 (K 윤곽, L 털, P 귀 안쪽)
const EARS = [
  "..K......K..",
  ".KLK....KLK.",
  "KLPLK..KLPLK",
  "KLLLLKKLLLLK",
  ".KLLLLLLLLK.",
  "..KKKKKKKK..",
];
const EAR_COLOR: Record<string, string> = {
  K: "#1A1240",
  L: "#C9B8FF",
  P: "#FF8FC4",
};

// 스네이크 아이콘: 꼬리가 구불구불 이어져 츄르로 향하는 모습
const CHURU = [
  "................",
  "......KKKK......",
  "......KYYK......",
  ".....KKKKKK.....",
  "....KRRRRRRK....",
  "....KRWWWWRK....",
  "....KRWWWWRK....",
  "....KRWWWWRK....",
  "....KRRRRRRK....",
  "....KRRRRRRK....",
  "....KRRRRRRK....",
  "....KKKKKKKK....",
  ".....KYYYYK.....",
  ".....KKKKKK.....",
  "................",
  "................",
];
const CHURU_COLOR: Record<string, string> = {
  K: "#1A1240",
  Y: "#FFC83D",
  R: "#FF5C8A",
  W: "#FFFFFF",
};

// 꼬리 칸 좌표 (8px 격자, 꼬리 끝 → 머리 쪽 순서)
const TAIL: [number, number][] = [
  [1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [5, 5], [5, 4],
  [4, 4], [3, 4], [2, 4], [2, 3], [2, 2], [3, 2], [4, 2],
];

// 합치기 아이콘: 2·4·8 칸이 고양이로 진화하는 모습
const MERGE_TILES: { x: number; y: number; label: string; opacity: number }[] =
  [
    { x: 8, y: 8, label: "2", opacity: 0.55 },
    { x: 34, y: 8, label: "4", opacity: 0.75 },
    { x: 8, y: 34, label: "8", opacity: 0.9 },
  ];

export default function GameMark({
  id,
  size = 56,
}: {
  id: GameMarkId;
  size?: number;
}) {
  const gid = `gm-${useId().replace(/:/g, "")}`;
  const [a, b] = FROM[id];
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${gid})`} />
      {id === "bingo" &&
        Array.from({ length: 25 }, (_, i) => {
          const r = Math.floor(i / 5);
          const c = i % 5;
          return (
            <rect
              key={i}
              x={6 + c * 11}
              y={6 + r * 11}
              width="8"
              height="8"
              rx="2"
              fill="#fff"
              fillOpacity={r === c ? 1 : 0.3}
            />
          );
        })}
      {id === "relay" && (
        <>
          <path
            d="M12 14a6 6 0 0 1 6-6h20a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6H26l-8 7v-7a6 6 0 0 1-6-6z"
            fill="#fff"
          />
          <path
            d="M24 36a6 6 0 0 1 6-6h18a6 6 0 0 1 6 6v8a6 6 0 0 1-6 6h-2v7l-8-7H30a6 6 0 0 1-6-6z"
            fill="#fff"
            fillOpacity=".6"
          />
        </>
      )}
      {id === "runner" && <CatPixels x={8} y={9} unit={3} />}
      {id === "whack" && (
        <>
          {/* 잔디 땅과 구멍 */}
          <path
            d="M0 44H64V48A16 16 0 0 1 48 64H16A16 16 0 0 1 0 48Z"
            fill="#5CC97E"
          />
          <ellipse cx="32" cy="51" rx="25" ry="9" fill="#3A2A4D" />
          {/* 구멍에서 빼꼼 나온 고양이 귀 */}
          <g shapeRendering="crispEdges">
            {EARS.flatMap((row, r) =>
              [...row].map((ch, c) =>
                ch === "." ? null : (
                  <rect
                    key={`${c}-${r}`}
                    x={14 + c * 3}
                    y={33 + r * 3}
                    width="3"
                    height="3"
                    fill={EAR_COLOR[ch]}
                  />
                ),
              ),
            )}
          </g>
          <path
            d="M7 51A25 9 0 0 0 57 51"
            fill="none"
            stroke="#9A6B4A"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {/* 뿅망치 */}
          <g
            transform="translate(28 17) rotate(32)"
            stroke="#1A1240"
            strokeWidth="1.6"
            strokeLinejoin="round"
          >
            <rect x="-2.4" y="-21" width="4.8" height="19" rx="2.4" fill="#F5B34F" />
            <rect x="-13" y="-7.5" width="26" height="15" rx="5" fill="#FF5C8A" />
            <rect x="-13" y="-7.5" width="7" height="15" rx="3.5" fill="#FFD84D" />
            <rect x="6" y="-7.5" width="7" height="15" rx="3.5" fill="#FFD84D" />
          </g>
          <rect
            x="-4"
            y="-5"
            width="8"
            height="2.2"
            rx="1.1"
            fill="#fff"
            fillOpacity=".6"
            transform="translate(28 17) rotate(32)"
          />
          {/* 반짝이 */}
          <g fill="#fff">
            <path d="M9 30l1.6 3.4L14 35l-3.4 1.6L9 40l-1.6-3.4L4 35l3.4-1.6z" />
            <path d="M55 26l1.1 2.4 2.4 1.1-2.4 1.1L55 33l-1.1-2.4-2.4-1.1 2.4-1.1z" />
          </g>
        </>
      )}
      {id === "snake" && (
        <>
          {TAIL.map(([c, r], i) => (
            <g key={`${c}-${r}`}>
              <rect x={c * 8 + 0.5} y={r * 8 + 0.5} width="7" height="7" fill="#1A1240" />
              <rect
                x={c * 8 + 1.5}
                y={r * 8 + 1.5}
                width="5"
                height="5"
                fill={i === 0 ? "#FF3D9A" : i % 2 === 0 ? "#8F73F2" : "#B79CFF"}
              />
            </g>
          ))}
          <g shapeRendering="crispEdges">
            {CHURU.flatMap((row, r) =>
              [...row].map((ch, c) =>
                ch === "." ? null : (
                  <rect
                    key={`${c}-${r}`}
                    x={49 + c * 0.75}
                    y={36 + r * 0.75}
                    width="0.75"
                    height="0.75"
                    fill={CHURU_COLOR[ch]}
                  />
                ),
              ),
            )}
          </g>
          <CatPixels x={39} y={8} unit={0.875} />
        </>
      )}
      {id === "match" && (
        <>
          {[
            { x: 9, y: 9, face: false },
            { x: 33, y: 9, face: true },
            { x: 9, y: 33, face: true },
            { x: 33, y: 33, face: false },
          ].map((c) => (
            <g key={`${c.x}-${c.y}`}>
              <rect
                x={c.x}
                y={c.y}
                width="22"
                height="22"
                rx="5"
                fill={c.face ? "#fff" : "#7B5CFF"}
              />
              {c.face ? (
                <CatPixels x={c.x + 1} y={c.y + 1} unit={1.25} />
              ) : (
                <g
                  fill="#fff"
                  fillOpacity=".9"
                  transform={`translate(${c.x + 5.5} ${c.y + 5.5}) scale(0.34)`}
                >
                  <ellipse cx="16" cy="21" rx="7.5" ry="6" />
                  <circle cx="6.5" cy="14.5" r="3.2" />
                  <circle cx="12" cy="8.5" r="3.2" />
                  <circle cx="20" cy="8.5" r="3.2" />
                  <circle cx="25.5" cy="14.5" r="3.2" />
                </g>
              )}
            </g>
          ))}
        </>
      )}
      {id === "typing" && (
        <>
          {/* 결승선 */}
          <rect x="47" y="8" width="2" height="22" rx="1" fill="#1A1240" />
          {[0, 1, 2, 3].map((i) => (
            <rect
              key={i}
              x={49 + (i % 2) * 4}
              y={8 + Math.floor(i / 2) * 4}
              width="4"
              height="4"
              fill={(i + Math.floor(i / 2)) % 2 === 0 ? "#1A1240" : "#fff"}
            />
          ))}
          {/* 달리는 고양이와 속도선 */}
          <g stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeOpacity=".85">
            <path d="M6 14h7" />
            <path d="M4 20h9" />
            <path d="M7 26h6" />
          </g>
          <CatPixels x={16} y={6} unit={1.6} />
          {/* 키보드 */}
          {[9, 26, 43].map((x) => (
            <g key={x}>
              <rect x={x} y="37" width="12" height="11" rx="3" fill="#7B5CFF" />
              <rect x={x} y="36" width="12" height="10" rx="3" fill="#fff" />
            </g>
          ))}
          <rect x="15" y="51" width="34" height="9" rx="3" fill="#7B5CFF" />
          <rect x="15" y="50" width="34" height="8" rx="3" fill="#fff" />
        </>
      )}
      {id === "merge" && (
        <>
          {MERGE_TILES.map((t) => (
            <g key={t.label}>
              <rect
                x={t.x}
                y={t.y}
                width="22"
                height="22"
                rx="5"
                fill="#fff"
                fillOpacity={t.opacity}
              />
              <text
                x={t.x + 11}
                y={t.y + 16}
                textAnchor="middle"
                fontSize="12"
                fontWeight="800"
                fill="#6D3DF5"
              >
                {t.label}
              </text>
            </g>
          ))}
          <rect x="34" y="34" width="22" height="22" rx="5" fill="#fff" />
          <CatPixels x={35} y={35} unit={1.25} />
        </>
      )}
    </svg>
  );
}
