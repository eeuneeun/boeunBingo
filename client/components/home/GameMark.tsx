import { useId } from "react";
import type { GameMarkId } from "@/lib/games";
import YarnWeaveMark from "../cat-yarn-weave/YarnWeaveMark";
import SpoolStationMark from "../cat-spool/SpoolStationMark";

const FROM: Record<GameMarkId, [string, string]> = {
  bingo: ["#2F7BFF", "#6D3DF5"],
  relay: ["#6D3DF5", "#FF3D9A"],
  runner: ["#DCE6FF", "#FFD9EE"], // 고양이 털(라벤더)이 묻히지 않도록 밝은 하늘색
  merge: ["#FFE9C7", "#FFB95C"], // 치즈냥 느낌의 따뜻한 색
  whack: ["#C8F5E1", "#7CCBF2"], // 민트에서 하늘색으로 이어지는 상쾌한 색
  snake: ["#E6D8FF", "#FFB8D9"], // 라벤더에서 핑크로 이어지는 부드러운 색
  match: ["#FFD3B8", "#FF9EC4"], // 복숭아에서 핑크로 이어지는 따뜻한 색
  typing: ["#CFE8FF", "#A9B8FF"], // 하늘색에서 연보라로 이어지는 시원한 색
  baseball: ["#CFE8FF", "#A9B8FF"], // 하늘색에서 연보라로 이어지는 시원한 색
  climb: ["#FFD6BA", "#FFF3E2"],
  fish: ["#B8F2FF", "#6EB5FF"], // 시원한 바다 하늘색 그라디언트
  defense: ["#FFE2C4", "#FF9EB5"], // 따뜻한 복숭아-핑크 그라디언트
  jump: ["#E0F2FE", "#FBCFE8"], // 파스텔 하늘-핑크 그라디언트
  stack: ["#FDE68A", "#FBCFE8"], // 따뜻한 버터-핑크 그라디언트
  rhythm: ["#E9D5FF", "#F9A8D4"], // 보라-핑크 네온 파스텔 그라디언트
  simon: ["#DDD6FE", "#FDE68A"], // 연보라-버터 파스텔 그라디언트
  mine: ["#D1FAE5", "#FDE68A"], // 민트-버터 파스텔 그라디언트
  slide: ["#BAE6FD", "#DDD6FE"], // 하늘-연보라 파스텔 그라디언트
  brick: ["#FFEDD5", "#FBCFE8"], // 따뜻한 살구-핑크 그라디언트
  timing: ["#FEF08A", "#BAE6FD"], // 햇살 노랑-하늘 파스텔 그라디언트
  pinball: ["#C7D2FE", "#FBCFE8"], // 인디고-핑크 파스텔 그라디언트
  bubble: ["#E0F2FE", "#FCE7F3"], // 소라-핑크 파스텔 그라디언트
  sudoku: ["#E9D5FF", "#FEF08A"], // 연보라-햇살 노랑 파스텔 그라디언트
  shuffle: ["#FEF3C7", "#E0E7FF"],
  latte: ["#FEF3C7", "#FDE68A"],
  wall: ["#FEF3C7", "#BAE6FD"],
  breakout: ["#9da0ff", "#9fddff"],
  chosung: ["#B8F0E6", "#6DB8F5"], // 청록에서 하늘색으로 이어지는 시원한 색
  hideseek: ["#FEF3C7", "#DDD6FE"],
  cashier: ["#FEF3C7", "#A7F3D0"],
  sort: ["#DBEAFE", "#FDE68A"],
  pipe: ["#D1FAE5", "#FEF3C7"],
  bungeoppang: ["#FEF3C7", "#FED7AA"],
  tug: ["#E0F2FE", "#FEF08A"],
  suika: ["#FEF3C7", "#FECDD3"],
  firework: ["#ff00bb", "#00d5ff"],
  flip: ["#ff4b87", "#8de4ff"],
  mirror: ["#4bffd2", "#601c9b"],
  claw: ["#b4ffec", "#fddd9f"],
  punch: ["#ffb889", "#ff86c1"],
  toss: ["#90fffb", "#fcba8a"],
  reel: ["#bbff90", "#8afcef"],
  elevator: ["#98d4ff", "#8abbfc"],
  sweep: ["#fff3bd", "#ffb700"],
  marquee: ["#8ff4de", "#ffcf9e"],
  laser: ["#6a7b9c", "#ff9eda"],
  memory: ["#846397", "#5b9fc2"],
  cafedefense: ["#636597", "#5b9fc2"],
  shake: ["#c770c7", "#748a67"],
  laserreel: ["#cfffbc", "#8cb6ff"],
  bento: ["#f5d0b2", "#ffa564"],
  blackjack: ["#df89ff", "#64f5ff"],
  onecard: ["#caffaf", "#ffb5b5"],
  ballbreak: ["#ffeeaf", "#774545"],
  cranedrop: ["#6D3DF5", "#FF3D9A"],
  donutslice: ["#aa8dfb", "#651039"],
  dominochain: ["#a697cf", "#e7d2a1"],
  patrol: ["#8effd4", "#ffedc4"],
  echo: ["#f4bbbb", "#e4c4ff"],
  slingshot: ["#ebff50", "#ca88ff"],
  detective: ["#c1ffb9", "#714d8f"],
  railswitch: ["#fff8a9", "#cfff9c"],
  figurecafe: ["#ecabe8", "#80f798"],
  balance: ["#927390", "#f8caa7"],
  climbshare: ["#fff9b3", "#93c6ff"],
  floorlift: ["#b3ffb4", "#9a93ff"],
  churusort: ["#d0b5ff", "#e293ff"],
  yarnweave: ["#75ccdf", "#fcbeab"],
  spoolstation: ["#bdbcfb", "#f7abfc"],
  martrush: ["#75df85", "#bb77ff"],
  gomoku: ["#538fa0", "#39cafa"],
  janggi: ["#c9ffc2", "#ffa7ff"],
  laundry: ["#ecffd5", "#c5bff6"],
  recycle: ["#bce8fb", "#bd8bf7"],
  nonogram: ["#ffd6b6", "#9effb5"],
  warehouse: ["#a4d3ff", "#ffdca8"],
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
  [1, 6],
  [2, 6],
  [3, 6],
  [4, 6],
  [5, 6],
  [5, 5],
  [5, 4],
  [4, 4],
  [3, 4],
  [2, 4],
  [2, 3],
  [2, 2],
  [3, 2],
  [4, 2],
];

// 합치기 아이콘: 2·4·8 칸이 고양이로 진화하는 모습
const MERGE_TILES: { x: number; y: number; label: string; opacity: number }[] =
  [
    { x: 8, y: 8, label: "2", opacity: 0.55 },
    { x: 34, y: 8, label: "4", opacity: 0.75 },
    { x: 8, y: 34, label: "8", opacity: 0.9 },
  ];

const DEFAULT_FROM: [string, string] = ["#CFE8FF", "#A9B8FF"];

export default function GameMark({
  id,
  size = 56,
}: {
  id: GameMarkId;
  size?: number;
}) {
  const uid = useId().replace(/:/g, "");
  const bgId = `lr-bg-${uid}`;
  const beamId = `lr-beam-${uid}`;
  const glowId = `lr-glow-${uid}`;

  const bentoUid = useId().replace(/:/g, "");
  const bentoBgId = `bn-bg-${bentoUid}`;
  const bentoBoxId = `bn-box-${bentoUid}`;
  const bentoLidId = `bn-lid-${bentoUid}`;
  const bentoSheenId = `bn-sheen-${bentoUid}`;

  const gid = `gm-${useId().replace(/:/g, "")}`;

  const pair = FROM[id];
  if (!pair && process.env.NODE_ENV !== "production") {
    console.warn("[GameMark] 알 수 없는 id:", id);
  }
  const [a, b] = pair ?? DEFAULT_FROM;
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
            <rect
              x="-2.4"
              y="-21"
              width="4.8"
              height="19"
              rx="2.4"
              fill="#F5B34F"
            />
            <rect
              x="-13"
              y="-7.5"
              width="26"
              height="15"
              rx="5"
              fill="#FF5C8A"
            />
            <rect
              x="-13"
              y="-7.5"
              width="7"
              height="15"
              rx="3.5"
              fill="#FFD84D"
            />
            <rect
              x="6"
              y="-7.5"
              width="7"
              height="15"
              rx="3.5"
              fill="#FFD84D"
            />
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
              <rect
                x={c * 8 + 0.5}
                y={r * 8 + 0.5}
                width="7"
                height="7"
                fill="#1A1240"
              />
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
          <g
            stroke="#fff"
            strokeWidth="2"
            strokeLinecap="round"
            strokeOpacity=".85"
          >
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
      {id === "baseball" && (
        <>
          {/* 야구장 잔디/다이아몬드 느낌의 하단 그라운드 */}
          <path
            d="M0 46Q32 39 64 46V48A16 16 0 0 1 48 64H16A16 16 0 0 1 0 48Z"
            fill="#7AD39E"
            fillOpacity="0.65"
          />

          {/* 타격 궤적 */}
          <path
            d="M22 24A16 16 0 0 1 39 14"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeDasharray="3 3"
          />

          {/* 도트 고양이 */}
          <CatPixels x={36} y={7} unit={1.35} />

          {/* 나무 배트 */}
          <g
            transform="translate(33 38) rotate(-38)"
            stroke="#1A1240"
            strokeWidth="1.6"
            strokeLinejoin="round"
          >
            {/* 손잡이 및 그립 */}
            <rect
              x="-2.2"
              y="2"
              width="4.4"
              height="16"
              rx="2"
              fill="#D9824B"
            />
            <rect
              x="-2.5"
              y="14"
              width="5"
              height="5"
              rx="1.8"
              fill="#FF3D9A"
            />
            {/* 배트 몸통 */}
            <path d="M -4.2 -15 H 4.2 L 2.4 2 H -2.4 Z" fill="#F5B34F" />
          </g>

          {/* 야구공 + 실밥 */}
          <g transform="translate(17 45)">
            <circle
              cx="0"
              cy="0"
              r="9"
              fill="#FFFFFF"
              stroke="#1A1240"
              strokeWidth="1.6"
            />
            <path
              d="M -6.2 -5.8 A 8.5 8.5 0 0 1 -5.8 6.2"
              fill="none"
              stroke="#FF3D9A"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeDasharray="2 2"
            />
            <path
              d="M 6.2 -5.8 A 8.5 8.5 0 0 0 5.8 6.2"
              fill="none"
              stroke="#FF3D9A"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeDasharray="2 2"
            />
          </g>
        </>
      )}
      {id === "climb" && (
        <>
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <rect
                x={6 + i * 17}
                y={46 - i * 11}
                width="20"
                height={58 - (46 - i * 11)}
                rx="2"
                fill="#1A1240"
              />
              <rect
                x={8 + i * 17}
                y={48 - i * 11}
                width="16"
                height="5"
                fill={["#F4A261", "#FF9F6B", "#FFD166"][i]}
              />
            </g>
          ))}
          <CatPixels x={36} y={0} unit={1.5} />
        </>
      )}
      {id === "fish" && (
        <>
          {/* 물결 */}
          <path
            d="M0 44Q16 39 32 44T64 44V48A16 16 0 0 1 48 64H16A16 16 0 0 1 0 48Z"
            fill="#3B82F6"
            fillOpacity="0.65"
          />
          {/* 낚싯대와 낚싯줄 */}
          <path
            d="M28 24L50 10"
            stroke="#1A1240"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M50 10V36"
            stroke="#FFFFFF"
            strokeWidth="1.5"
            strokeDasharray="2 2"
          />
          {/* 도트 고양이 */}
          <CatPixels x={8} y={14} unit={1.5} />
          {/* 황금 물고기 */}
          <g transform="translate(45 45)">
            <ellipse
              cx="0"
              cy="0"
              rx="8"
              ry="5"
              fill="#FFC83D"
              stroke="#1A1240"
              strokeWidth="1.5"
            />
            <path
              d="M7 0L12 -4V4Z"
              fill="#FF8A3D"
              stroke="#1A1240"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <circle cx="-3.5" cy="-1" r="1.2" fill="#1A1240" />
          </g>
        </>
      )}
      {id === "defense" && (
        <>
          {/* 레인 가이드 라인 */}
          <line
            x1="10"
            y1="22"
            x2="54"
            y2="22"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeOpacity="0.6"
          />
          <line
            x1="10"
            y1="34"
            x2="54"
            y2="34"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeOpacity="0.6"
          />
          <line
            x1="10"
            y1="46"
            x2="54"
            y2="46"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeOpacity="0.6"
          />

          {/* 도트 고양이 */}
          <CatPixels x={8} y={14} unit={1.3} />

          {/* 생선 탄환 */}
          <ellipse
            cx="36"
            cy="34"
            rx="5"
            ry="2.6"
            fill="#38BDF8"
            stroke="#1A1240"
            strokeWidth="1.3"
          />

          {/* 오이 적 */}
          <rect
            x="45"
            y="27"
            width="10"
            height="14"
            rx="5"
            fill="#4ADE80"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
        </>
      )}
      {id === "jump" && (
        <>
          {/* 위에서 아래로 내려가는 발판들 */}
          <rect
            x="10"
            y="16"
            width="22"
            height="6"
            rx="3"
            fill="#FFFFFF"
            stroke="#1A1240"
            strokeWidth="1.4"
          />
          <rect
            x="32"
            y="34"
            width="22"
            height="6"
            rx="3"
            fill="#FDE047"
            stroke="#1A1240"
            strokeWidth="1.4"
          />
          <rect
            x="14"
            y="50"
            width="24"
            height="6"
            rx="3"
            fill="#A78BFA"
            stroke="#1A1240"
            strokeWidth="1.4"
          />

          {/* 도트 고양이 */}
          <CatPixels x={36} y={6} unit={1.3} />
        </>
      )}
      {id === "stack" && (
        <>
          {/* 차곡차곡 쌓인 블록 탑 */}
          <rect
            x="16"
            y="46"
            width="32"
            height="8"
            rx="3"
            fill="#FFFFFF"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
          <rect
            x="20"
            y="36"
            width="24"
            height="8"
            rx="3"
            fill="#FDE047"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
          <rect
            x="24"
            y="26"
            width="16"
            height="8"
            rx="3"
            fill="#FF8FC4"
            stroke="#1A1240"
            strokeWidth="1.5"
          />

          {/* 탑 꼭대기의 도트 고양이 */}
          <CatPixels x={24} y={6} unit={1.0} />
        </>
      )}
      {id === "rhythm" && (
        <>
          {/* 3개 리듬 레인 라인 */}
          <line
            x1="20"
            y1="12"
            x2="20"
            y2="54"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeOpacity="0.7"
          />
          <line
            x1="32"
            y1="12"
            x2="32"
            y2="54"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeOpacity="0.7"
          />
          <line
            x1="44"
            y1="12"
            x2="44"
            y2="54"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeOpacity="0.7"
          />

          {/* 하단 판정 라인 */}
          <line
            x1="14"
            y1="48"
            x2="50"
            y2="48"
            stroke="#1A1240"
            strokeWidth="2.4"
            strokeLinecap="round"
          />

          {/* 리듬 노트 */}
          <circle
            cx="20"
            cy="24"
            r="5"
            fill="#FFC83D"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
          <circle
            cx="32"
            cy="36"
            r="5"
            fill="#FF5C8A"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
          <circle
            cx="44"
            cy="48"
            r="5"
            fill="#38BDF8"
            stroke="#1A1240"
            strokeWidth="1.5"
          />

          {/* 도트 고양이 */}
          <CatPixels x={38} y={4} unit={1.1} />
        </>
      )}
      {id === "simon" && (
        <>
          {/* 2x2 메모리 패드 */}
          <rect
            x="10"
            y="10"
            width="19"
            height="19"
            rx="5"
            fill="#FF5C8A"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
          <rect
            x="35"
            y="10"
            width="19"
            height="19"
            rx="5"
            fill="#FFC83D"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
          <rect
            x="10"
            y="35"
            width="19"
            height="19"
            rx="5"
            fill="#38BDF8"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
          <rect
            x="35"
            y="35"
            width="19"
            height="19"
            rx="5"
            fill="#A78BFA"
            stroke="#1A1240"
            strokeWidth="1.5"
          />

          {/* 중앙 포인트 */}
          <circle
            cx="32"
            cy="32"
            r="5"
            fill="#FFFFFF"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
        </>
      )}
      {id === "mine" && (
        <>
          {/* 2x2 미니 퍼즐 타일 */}
          <rect
            x="10"
            y="10"
            width="20"
            height="20"
            rx="4"
            fill="#FFFFFF"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
          <rect
            x="34"
            y="10"
            width="20"
            height="20"
            rx="4"
            fill="#E2E8F0"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
          <rect
            x="10"
            y="34"
            width="20"
            height="20"
            rx="4"
            fill="#E2E8F0"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
          <rect
            x="34"
            y="34"
            width="20"
            height="20"
            rx="4"
            fill="#FFFFFF"
            stroke="#1A1240"
            strokeWidth="1.5"
          />

          {/* 깃발과 오이 포인트 */}
          <path
            d="M20 15V26M20 15L26 18L20 21"
            fill="#FF3D9A"
            stroke="#1A1240"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <rect
            x="40"
            y="38"
            width="8"
            height="12"
            rx="4"
            fill="#4ADE80"
            stroke="#1A1240"
            strokeWidth="1.4"
          />
        </>
      )}
      {id === "slide" && (
        <>
          {/* 3x3 슬라이드 타일 그리드 */}
          {[0, 1, 2].map((r) =>
            [0, 1, 2].map((c) => {
              const idx = r * 3 + c;
              const isBlank = idx === 8;
              return (
                <rect
                  key={`${r}-${c}`}
                  x={10 + c * 15}
                  y={10 + r * 15}
                  width="12"
                  height="12"
                  rx="3"
                  fill={isBlank ? "#FFFFFF" : "#6D3DF5"}
                  fillOpacity={isBlank ? 0.35 : 0.9}
                  stroke="#1A1240"
                  strokeWidth="1.2"
                />
              );
            }),
          )}
        </>
      )}
      {id === "brick" && (
        <>
          {/* 상단 벽돌 2줄 */}
          <rect
            x="10"
            y="12"
            width="13"
            height="7"
            rx="2"
            fill="#FF5C8A"
            stroke="#1A1240"
            strokeWidth="1.3"
          />
          <rect
            x="25.5"
            y="12"
            width="13"
            height="7"
            rx="2"
            fill="#FFC83D"
            stroke="#1A1240"
            strokeWidth="1.3"
          />
          <rect
            x="41"
            y="12"
            width="13"
            height="7"
            rx="2"
            fill="#38BDF8"
            stroke="#1A1240"
            strokeWidth="1.3"
          />
          <rect
            x="18"
            y="22"
            width="13"
            height="7"
            rx="2"
            fill="#A78BFA"
            stroke="#1A1240"
            strokeWidth="1.3"
          />
          <rect
            x="33.5"
            y="22"
            width="13"
            height="7"
            rx="2"
            fill="#4ADE80"
            stroke="#1A1240"
            strokeWidth="1.3"
          />

          {/* 털실 공 */}
          <circle
            cx="38"
            cy="39"
            r="4.5"
            fill="#FFFFFF"
            stroke="#1A1240"
            strokeWidth="1.4"
          />

          {/* 하단 패들 */}
          <rect
            x="18"
            y="49"
            width="28"
            height="6"
            rx="3"
            fill="#6D3DF5"
            stroke="#1A1240"
            strokeWidth="1.4"
          />
        </>
      )}
      {id === "timing" && (
        <>
          {/* 세로 타이밍 레일 */}
          <rect
            x="26"
            y="10"
            width="12"
            height="44"
            rx="6"
            fill="#FFFFFF"
            stroke="#1A1240"
            strokeWidth="1.5"
          />

          {/* 중앙 타겟 존 */}
          <rect
            x="22"
            y="26"
            width="20"
            height="12"
            rx="4"
            fill="#FFC83D"
            stroke="#1A1240"
            strokeWidth="1.4"
          />

          {/* 커서 포인트 */}
          <circle
            cx="32"
            cy="32"
            r="4.5"
            fill="#FF3D9A"
            stroke="#1A1240"
            strokeWidth="1.4"
          />
        </>
      )}
      {id === "pinball" && (
        <>
          {/* 상단 범퍼 3개 */}
          <circle
            cx="20"
            cy="20"
            r="6"
            fill="#FF5C8A"
            stroke="#1A1240"
            strokeWidth="1.4"
          />
          <circle
            cx="44"
            cy="20"
            r="6"
            fill="#FFC83D"
            stroke="#1A1240"
            strokeWidth="1.4"
          />
          <circle
            cx="32"
            cy="32"
            r="6.5"
            fill="#38BDF8"
            stroke="#1A1240"
            strokeWidth="1.4"
          />

          {/* 핀볼 볼 */}
          <circle
            cx="38"
            cy="43"
            r="4"
            fill="#FFFFFF"
            stroke="#1A1240"
            strokeWidth="1.3"
          />

          {/* 하단 좌우 플리퍼 */}
          <line
            x1="12"
            y1="52"
            x2="27"
            y2="48"
            stroke="#1A1240"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <line
            x1="52"
            y1="52"
            x2="37"
            y2="48"
            stroke="#1A1240"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </>
      )}
      {id === "bubble" && (
        <>
          {/* 상단 버블 군집 */}
          <circle
            cx="20"
            cy="18"
            r="6.5"
            fill="#FF5C8A"
            stroke="#1A1240"
            strokeWidth="1.4"
          />
          <circle
            cx="32"
            cy="18"
            r="6.5"
            fill="#FFC83D"
            stroke="#1A1240"
            strokeWidth="1.4"
          />
          <circle
            cx="44"
            cy="18"
            r="6.5"
            fill="#38BDF8"
            stroke="#1A1240"
            strokeWidth="1.4"
          />
          <circle
            cx="26"
            cy="29"
            r="6.5"
            fill="#FFC83D"
            stroke="#1A1240"
            strokeWidth="1.4"
          />
          <circle
            cx="38"
            cy="29"
            r="6.5"
            fill="#A78BFA"
            stroke="#1A1240"
            strokeWidth="1.4"
          />

          {/* 발사 버블 */}
          <circle
            cx="32"
            cy="48"
            r="7"
            fill="#FFC83D"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
        </>
      )}
      {id === "sudoku" && (
        <>
          {/* 4x4 스도쿠 외곽 프레임 */}
          <rect
            x="11"
            y="11"
            width="42"
            height="42"
            rx="6"
            fill="#FFFFFF"
            stroke="#1A1240"
            strokeWidth="1.6"
          />

          {/* 중앙 2x2 구획 구분선 */}
          <line
            x1="32"
            y1="11"
            x2="32"
            y2="53"
            stroke="#1A1240"
            strokeWidth="2"
          />
          <line
            x1="11"
            y1="32"
            x2="53"
            y2="32"
            stroke="#1A1240"
            strokeWidth="2"
          />

          {/* 포인트 채움 셀 */}
          <rect x="14" y="14" width="15" height="15" rx="3" fill="#DDD6FE" />
          <rect x="35" y="35" width="15" height="15" rx="3" fill="#FDE68A" />

          {/* 미니 숫자 도트 */}
          <circle cx="21.5" cy="21.5" r="3.2" fill="#6D3DF5" />
          <circle cx="42.5" cy="42.5" r="3.2" fill="#EC4899" />
        </>
      )}
      {id === "shuffle" && (
        <>
          <path
            d="M15 44 L21 22 H31 L37 44 Z"
            fill="#FFC83D"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
          <path
            d="M33 44 L39 22 H49 L55 44 Z"
            fill="#A78BFA"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
          <path
            d="M22 15 Q32 9 42 15"
            fill="none"
            stroke="#FF5C8A"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </>
      )}
      {id === "latte" && (
        <>
          <ellipse
            cx="32"
            cy="36"
            rx="18"
            ry="14"
            fill="#FFFFFF"
            stroke="#1A1240"
            strokeWidth="1.6"
          />
          <ellipse
            cx="32"
            cy="36"
            rx="12"
            ry="9"
            fill="#C48B5A"
            stroke="#1A1240"
            strokeWidth="1.2"
          />
          <path
            d="M50 31 Q57 31 57 37 Q57 43 50 43"
            fill="none"
            stroke="#1A1240"
            strokeWidth="2.2"
          />
          <circle cx="29" cy="35" r="1.5" fill="#1A1240" />
          <circle cx="35" cy="35" r="1.5" fill="#1A1240" />
        </>
      )}
      {id === "wall" && (
        <>
          {/* 담벼락 블록 */}
          <rect
            x="10"
            y="38"
            width="44"
            height="16"
            rx="4"
            fill="#D97706"
            stroke="#1A1240"
            strokeWidth="1.6"
          />
          <line
            x1="24"
            y1="38"
            x2="24"
            y2="54"
            stroke="#1A1240"
            strokeWidth="1.3"
          />
          <line
            x1="40"
            y1="38"
            x2="40"
            y2="54"
            stroke="#1A1240"
            strokeWidth="1.3"
          />
          {/* 강아지 실루엣 포인트 */}
          <circle
            cx="28"
            cy="27"
            r="8"
            fill="#FFC83D"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
          <circle cx="25.5" cy="26" r="1.3" fill="#1A1240" />
          <circle cx="30.5" cy="26" r="1.3" fill="#1A1240" />
          <circle cx="47" cy="22" r="4" fill="#FF5C8A" />
        </>
      )}
      {id === "breakout" && (
        <>
          {/* 상단 벽돌 2줄 (1줄은 깨짐·반짝이 표현) */}
          <rect
            x="10"
            y="12"
            width="13"
            height="7"
            rx="2"
            fill="#FF5C8A"
            stroke="#1A1240"
            strokeWidth="1.3"
          />
          <rect
            x="25.5"
            y="12"
            width="13"
            height="7"
            rx="2"
            fill="#FFC83D"
            stroke="#1A1240"
            strokeWidth="1.3"
          />
          <rect
            x="41"
            y="12"
            width="13"
            height="7"
            rx="2"
            fill="#38BDF8"
            stroke="#1A1240"
            strokeWidth="1.3"
          />
          <rect
            x="16"
            y="22"
            width="14"
            height="7"
            rx="2"
            fill="#A78BFA"
            stroke="#1A1240"
            strokeWidth="1.3"
          />
          {/* 깨진 벽돌 파편 + 반짝임 */}
          <path
            d="M36 23l4 2-2 4-4-1z"
            fill="#FFC83D"
            stroke="#1A1240"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <path
            d="M47 23l1.3 2.7 2.7 1.3-2.7 1.3L47 31l-1.3-2.7-2.7-1.3 2.7-1.3z"
            fill="#FFFFFF"
          />

          {/* 털실 공 이동 궤적 + 공 */}
          <path
            d="M28 46L39 33"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="2.5 3"
          />
          <circle
            cx="40"
            cy="32"
            r="5"
            fill="#FFFFFF"
            stroke="#1A1240"
            strokeWidth="1.4"
          />
          <path
            d="M37.5 30.5c1.5 2 3 2.5 5 1.5"
            fill="none"
            stroke="#FF3D9A"
            strokeWidth="1.2"
            strokeLinecap="round"
          />

          {/* 고양이 귀가 달린 쿠션 패들 */}
          <path
            d="M19 48l3-5 3 5zM39 48l3-5 3 5z"
            fill="#FF8FC4"
            stroke="#1A1240"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <rect
            x="15"
            y="47"
            width="34"
            height="8"
            rx="4"
            fill="#6D3DF5"
            stroke="#1A1240"
            strokeWidth="1.4"
          />
          <circle cx="32" cy="51" r="1.6" fill="#FFE4D6" />
        </>
      )}
      {id === "chosung" && (
        <>
          <rect x="8" y="8" width="48" height="26" rx="8" fill="#fff" />
          <text
            x="32"
            y="28"
            textAnchor="middle"
            fontSize="20"
            fontWeight="800"
            fill="#6D3DF5"
          >
            ㅊㄹ
          </text>
          <CatPixels x={8} y={37} unit={1.5} />
          <path
            d="M36 42a5 5 0 0 1 5-5h10a5 5 0 0 1 5 5v6a5 5 0 0 1-5 5H41a5 5 0 0 1-5-5z"
            fill="#FFE27A"
          />
          <path d="M37 50l-5 5 1-7z" fill="#FFE27A" />
          <text
            x="46"
            y="49"
            textAnchor="middle"
            fontSize="9"
            fontWeight="800"
            fill="#1A1240"
          >
            츄르!
          </text>
        </>
      )}
      {id === "hideseek" && (
        <>
          {/* 배경 점선 탐색 링 */}
          <circle
            cx="32"
            cy="32"
            r="21"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeDasharray="3 3"
            strokeOpacity="0.85"
          />

          {/* 고양이 귀 포인트 */}
          <path
            d="M17 24l3-9 6 6zM47 24l-3-9-6 6z"
            fill="#FFC83D"
            stroke="#1A1240"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />

          {/* 돋보기 렌즈 */}
          <circle
            cx="29"
            cy="29"
            r="11.5"
            fill="#FFFFFF"
            fillOpacity="0.92"
            stroke="#1A1240"
            strokeWidth="2.2"
          />

          {/* 렌즈 속 숨은 별/간식 포인트 */}
          <path
            d="M29 22.5l2 4.2 4.5.7-3.3 3.2.8 4.6-4-2.2-4 2.2.8-4.6-3.3-3.2 4.5-.7z"
            fill="#FF5C8A"
            stroke="#1A1240"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />

          {/* 돋보기 손잡이 */}
          <line
            x1="37.5"
            y1="37.5"
            x2="49"
            y2="49"
            stroke="#1A1240"
            strokeWidth="5.2"
            strokeLinecap="round"
          />
          <line
            x1="37.5"
            y1="37.5"
            x2="49"
            y2="49"
            stroke="#6D3DF5"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </>
      )}
      {id === "cashier" && (
        <>
          {/* 계산대 본체 */}
          <rect
            x="12"
            y="26"
            width="40"
            height="26"
            rx="6"
            fill="#FFFFFF"
            stroke="#1A1240"
            strokeWidth="1.8"
          />
          {/* 영수증 슬롯 및 상단 화면 */}
          <rect x="18" y="12" width="28" height="14" rx="4" fill="#1A1240" />
          <rect x="21" y="15" width="16" height="8" rx="2" fill="#4ADE80" />
          <circle cx="41" cy="19" r="2.2" fill="#FFC83D" />
          {/* 버튼 패드 */}
          {[20, 29, 38].map((x) => (
            <rect
              key={x}
              x={x}
              y="33"
              width="6"
              height="5"
              rx="1.5"
              fill="#6D3DF5"
            />
          ))}
          {[20, 29, 38].map((x) => (
            <rect
              key={`b-${x}`}
              x={x}
              y="41"
              width="6"
              height="5"
              rx="1.5"
              fill="#FF5C8A"
            />
          ))}
        </>
      )}
      {id === "sort" && (
        <>
          {/* 컨베이어 벨트 바디 */}
          <rect x="10" y="40" width="44" height="12" rx="6" fill="#1A1240" />
          <circle cx="16" cy="46" r="3" fill="#CBD5E1" />
          <circle cx="32" cy="46" r="3" fill="#CBD5E1" />
          <circle cx="48" cy="46" r="3" fill="#CBD5E1" />
          {/* 택배 상자 */}
          <rect
            x="21"
            y="18"
            width="22"
            height="18"
            rx="4"
            fill="#FFC83D"
            stroke="#1A1240"
            strokeWidth="1.6"
          />
          <line
            x1="32"
            y1="18"
            x2="32"
            y2="36"
            stroke="#1A1240"
            strokeWidth="1.4"
          />
          {/* 좌우 분류 화살표 */}
          <path
            d="M16 27l-5-4v8z"
            fill="#38BDF8"
            stroke="#1A1240"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M48 27l5-4v8z"
            fill="#FF5C8A"
            stroke="#1A1240"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </>
      )}
      {id === "pipe" && (
        <>
          <path
            d="M14 22h18v22h18"
            fill="none"
            stroke="#10B981"
            strokeWidth="9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle
            cx="14"
            cy="22"
            r="6"
            fill="#FFC83D"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
          <circle
            cx="50"
            cy="44"
            r="6"
            fill="#FF5C8A"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
        </>
      )}
      {id === "bungeoppang" && (
        <>
          <ellipse
            cx="32"
            cy="34"
            rx="20"
            ry="13"
            fill="#F59E0B"
            stroke="#1A1240"
            strokeWidth="1.8"
          />
          <path
            d="M50 34l9-7v14z"
            fill="#FBBF24"
            stroke="#1A1240"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <circle cx="22" cy="31" r="2.2" fill="#1A1240" />
          <path
            d="M27 38c3 2 7 2 10 0"
            fill="none"
            stroke="#1A1240"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </>
      )}
      {id === "tug" && (
        <>
          <line
            x1="10"
            y1="36"
            x2="54"
            y2="36"
            stroke="#B45309"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <circle
            cx="32"
            cy="36"
            r="7"
            fill="#FF5C8A"
            stroke="#1A1240"
            strokeWidth="1.8"
          />
          <circle
            cx="16"
            cy="24"
            r="5"
            fill="#FFC83D"
            stroke="#1A1240"
            strokeWidth="1.4"
          />
          <circle
            cx="48"
            cy="24"
            r="5"
            fill="#6D3DF5"
            stroke="#1A1240"
            strokeWidth="1.4"
          />
        </>
      )}
      {id === "suika" && (
        <>
          <g shapeRendering="crispEdges">
            {CAT.flatMap((row, r) =>
              [...row].map((ch, c) =>
                ch === "." ? null : (
                  <rect
                    key={`sm-${c}-${r}`}
                    x={6 + c * 1.5}
                    y={24 + r * 1.5}
                    width={1.5}
                    height={1.5}
                    fill={CAT_COLOR[ch]}
                  />
                ),
              ),
            )}
            {CAT.flatMap((row, r) =>
              [...row].map((ch, c) =>
                ch === "." ? null : (
                  <rect
                    key={`lg-${c}-${r}`}
                    x={30 + c * 2}
                    y={14 + r * 2}
                    width={2}
                    height={2}
                    fill={
                      ch === "L"
                        ? "#FF8FA3"
                        : ch === "P"
                          ? "#FB7185"
                          : ch === "R"
                            ? "#FFC83D"
                            : CAT_COLOR[ch]
                    }
                  />
                ),
              ),
            )}
          </g>
          <circle
            cx="28"
            cy="18"
            r="5"
            fill="#FFC83D"
            stroke="#1A1240"
            strokeWidth="1.4"
          />
          <path
            d="M28 15.5v5M25.5 18h5"
            stroke="#1A1240"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </>
      )}
      {id === "firework" && (
        <g>
          {/* 미니멀 레인 가이드 */}
          <line
            x1="22"
            y1="11"
            x2="22"
            y2="43"
            stroke="#fff"
            strokeOpacity="0.28"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <line
            x1="42"
            y1="11"
            x2="42"
            y2="43"
            stroke="#fff"
            strokeOpacity="0.28"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* 블링블링 스파클 (4각 별 + 작은 점) */}
          <g
            fill="#FFFFFF"
            stroke="#120826"
            strokeWidth="1.2"
            strokeLinejoin="round"
          >
            {/* 좌상단 메인 별 */}
            <path d="M10 6.5 L11.4 9.6 L14.5 11 L11.4 12.4 L10 15.5 L8.6 12.4 L5.5 11 L8.6 9.6 Z" />
            {/* 우상단 서브 별 */}
            <path
              d="M52 11 L52.9 13.1 L55 14 L52.9 14.9 L52 17 L51.1 14.9 L49 14 L51.1 13.1 Z"
              fill="#FFF700"
            />
            {/* 판정선 우측 미니 스파클 */}
            <path
              d="M54 35 L54.6 36.4 L56 37 L54.6 37.6 L54 39 L53.4 37.6 L52 37 L53.4 36.4 Z"
              fill="#FF4ECD"
            />
          </g>
          <circle cx="29" cy="9" r="1.6" fill="#FFFFFF" opacity="0.95" />
          <circle cx="8" cy="33" r="1.4" fill="#00F5FF" opacity="0.95" />

          {/* 고양이 1 (좌측 상단) */}
          <g transform="translate(12 12)">
            <path
              d="M2 10L1 2.5L7.5 6.5H14.5L21 2.5L20 10C21.2 12 21.5 14.5 21 16.8C20.2 20.5 16.2 22.5 11 22.5S1.8 20.5 1 16.8C0.5 14.5 0.8 12 2 10Z"
              fill="#FFFFFF"
              stroke="#120826"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <circle cx="7.5" cy="14.5" r="1.7" fill="#120826" />
            <circle cx="14.5" cy="14.5" r="1.7" fill="#120826" />
          </g>

          {/* 고양이 2 (우측 하단) */}
          <g transform="translate(31 23)">
            <path
              d="M2 10L1 2.5L7.5 6.5H14.5L21 2.5L20 10C21.2 12 21.5 14.5 21 16.8C20.2 20.5 16.2 22.5 11 22.5S1.8 20.5 1 16.8C0.5 14.5 0.8 12 2 10Z"
              fill="#00F5FF"
              stroke="#120826"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <circle cx="7.5" cy="14.5" r="1.7" fill="#120826" />
            <circle cx="14.5" cy="14.5" r="1.7" fill="#120826" />
          </g>

          {/* 판정 라인 */}
          <rect
            x="8"
            y="45"
            width="48"
            height="6"
            rx="3"
            fill="#120826"
            opacity="0.85"
          />
          <rect
            x="10"
            y="46.4"
            width="44"
            height="3.2"
            rx="1.6"
            fill="#FFFFFF"
          />
        </g>
      )}
      {id === "flip" && (
        <g>
          {/* 보드 격자 가이드 */}
          <g stroke="#fff" strokeOpacity="0.22" strokeWidth="1.5">
            <line x1="23" y1="11" x2="23" y2="53" />
            <line x1="41" y1="11" x2="41" y2="53" />
            <line x1="11" y1="23" x2="53" y2="23" />
            <line x1="11" y1="41" x2="53" y2="41" />
          </g>

          {/* 좌상단 디스크 */}
          <circle
            cx="21"
            cy="21"
            r="8.5"
            fill="#FFFFFF"
            stroke="#120826"
            strokeWidth="2.4"
          />

          {/* 우하단 디스크 */}
          <circle
            cx="43"
            cy="43"
            r="8.5"
            fill="#120826"
            stroke="#FFFFFF"
            strokeWidth="2.2"
          />

          {/* 중앙 반전 중인 디스크 */}
          <ellipse
            cx="32"
            cy="32"
            rx="5.5"
            ry="11.5"
            fill="#00F5FF"
            stroke="#120826"
            strokeWidth="2.4"
          />
          <line
            x1="32"
            y1="21.5"
            x2="32"
            y2="42.5"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.9"
          />

          {/* 연쇄 반전 힌트 */}
          <path
            d="M41 16.5a8.5 8.5 0 0 1 6.5 6.5"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M23 47.5a8.5 8.5 0 0 1-6.5-6.5"
            fill="none"
            stroke="#FFF700"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>
      )}{" "}
      {id === "mirror" && (
        <g>
          {/* 보드 격자 가이드 */}
          <g stroke="#fff" strokeOpacity="0.2" strokeWidth="1.4">
            <line x1="22" y1="12" x2="22" y2="52" />
            <line x1="42" y1="12" x2="42" y2="52" />
            <line x1="12" y1="22" x2="52" y2="22" />
            <line x1="12" y1="42" x2="52" y2="42" />
          </g>

          {/* 레이저 빔 궤적 (좌상단 발사 -> 중앙 반사 -> 우측 타겟) */}
          <polyline
            points="11,22 32,22 32,42 53,42"
            fill="none"
            stroke="#120826"
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points="11,22 32,22 32,42 53,42"
            fill="none"
            stroke="#00F5FF"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* 중앙 회전 거울 타일 */}
          <line
            x1="25"
            y1="15"
            x2="39"
            y2="29"
            stroke="#120826"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <line
            x1="25"
            y1="15"
            x2="39"
            y2="29"
            stroke="#FFFFFF"
            strokeWidth="3"
            strokeLinecap="round"
          />

          {/* 하단 보조 반사 거울 */}
          <line
            x1="25"
            y1="49"
            x2="39"
            y2="35"
            stroke="#120826"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          <line
            x1="25"
            y1="49"
            x2="39"
            y2="35"
            stroke="#FF4ECD"
            strokeWidth="2.8"
            strokeLinecap="round"
          />

          {/* 타겟 노드 */}
          <circle
            cx="52"
            cy="42"
            r="5"
            fill="#FFF700"
            stroke="#120826"
            strokeWidth="2.2"
          />
        </g>
      )}
      {id === "claw" && (
        <>
          <line
            x1="32"
            y1="8"
            x2="32"
            y2="26"
            stroke="#1A1240"
            strokeWidth="3"
          />
          <rect
            x="22"
            y="22"
            width="20"
            height="10"
            rx="3"
            fill="#6D3DF5"
            stroke="#1A1240"
            strokeWidth="1.6"
          />
          <path
            d="M24 32 L16 48 M40 32 L48 48"
            stroke="#1A1240"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle
            cx="32"
            cy="50"
            r="7"
            fill="#FDE047"
            stroke="#1A1240"
            strokeWidth="1.6"
          />
        </>
      )}
      {id === "punch" && (
        <>
          {/* 왼쪽에서 날아오는 펄스/생선 궤적 */}
          <line
            x1="8"
            y1="34"
            x2="20"
            y2="34"
            stroke="#38F2FF"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle
            cx="24"
            cy="34"
            r="4.5"
            fill="#38F2FF"
            stroke="#1A1240"
            strokeWidth="1.6"
          />

          {/* 고양이 귀 & 얼굴 */}
          <path
            d="M32 22 L37 10 L46 19 Z"
            fill="#6D3DF5"
            stroke="#1A1240"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M54 22 L49 10 L40 19 Z"
            fill="#6D3DF5"
            stroke="#1A1240"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle
            cx="43"
            cy="31"
            r="14"
            fill="#6D3DF5"
            stroke="#1A1240"
            strokeWidth="2.2"
          />
          <circle cx="38.5" cy="30" r="2" fill="#FFFFFF" />
          <circle cx="47.5" cy="30" r="2" fill="#FFFFFF" />

          {/* 냥냥펀치 앞발(노랑 패드 + 핑크 젤리 포인트) */}
          <ellipse
            cx="27"
            cy="46"
            rx="11"
            ry="8.5"
            fill="#FDE047"
            stroke="#1A1240"
            strokeWidth="2.2"
          />
          <circle cx="27" cy="47.5" r="3.4" fill="#FF3D9A" />
          <circle cx="22.5" cy="43.5" r="1.6" fill="#FF3D9A" />
          <circle cx="27" cy="42.2" r="1.6" fill="#FF3D9A" />
          <circle cx="31.5" cy="43.5" r="1.6" fill="#FF3D9A" />
        </>
      )}
      {id === "toss" && (
        <>
          <path
            d="M14 48 Q32 10 52 34"
            fill="none"
            stroke="#1A1240"
            strokeWidth="2.5"
            strokeDasharray="4 3"
          />
          <circle
            cx="16"
            cy="44"
            r="7"
            fill="#FB7185"
            stroke="#1A1240"
            strokeWidth="1.6"
          />
          <path
            d="M38 34 h18 l-3 12 h-12 z"
            fill="#FDBA74"
            stroke="#1A1240"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </>
      )}
      {id === "reel" && (
        <>
          <path
            d="M12 42h40l-4 10H16z"
            fill="#B45309"
            stroke="#1A1240"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M22 42L44 12"
            stroke="#1A1240"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d="M44 12v22"
            stroke="#FFFFFF"
            strokeWidth="1.6"
            strokeDasharray="3 2"
          />
          <ellipse
            cx="44"
            cy="39"
            rx="9"
            ry="5"
            fill="#FDE047"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
        </>
      )}
      {id === "elevator" && (
        <>
          <rect
            x="14"
            y="10"
            width="36"
            height="44"
            rx="5"
            fill="#E0E7FF"
            stroke="#1A1240"
            strokeWidth="2"
          />
          <line
            x1="32"
            y1="10"
            x2="32"
            y2="54"
            stroke="#1A1240"
            strokeWidth="1.6"
          />
          <polygon points="23,26 19,33 27,33" fill="#6D3DF5" />
          <polygon points="41,38 37,31 45,31" fill="#FF3D9A" />
        </>
      )}
      {id === "sweep" && (
        <>
          <line
            x1="18"
            y1="12"
            x2="40"
            y2="42"
            stroke="#92400E"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M32 36 L48 34 L54 50 L36 52 Z"
            fill="#FDE047"
            stroke="#1A1240"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle
            cx="20"
            cy="46"
            r="5"
            fill="#CBD5E1"
            stroke="#1A1240"
            strokeWidth="1.4"
          />
          <circle
            cx="14"
            cy="36"
            r="3.5"
            fill="#FB923C"
            stroke="#1A1240"
            strokeWidth="1.2"
          />
        </>
      )}
      {id === "marquee" && (
        <>
          <rect
            x="10"
            y="16"
            width="44"
            height="32"
            rx="6"
            fill="#11183A"
            stroke="#1A1240"
            strokeWidth="2"
          />
          <line
            x1="32"
            y1="12"
            x2="32"
            y2="52"
            stroke="#FDE047"
            strokeWidth="2.4"
            strokeDasharray="4 3"
          />
          <circle cx="20" cy="32" r="5" fill="#FB7185" />
          <circle cx="44" cy="32" r="5" fill="#F59E0B" />
        </>
      )}
      {id === "laser" && (
        <>
          <line
            x1="32"
            y1="8"
            x2="32"
            y2="56"
            stroke="#FF3D9A"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <line
            x1="10"
            y1="22"
            x2="54"
            y2="22"
            stroke="#FDE047"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
          <circle
            cx="18"
            cy="42"
            r="9.5"
            fill="#6D3DF5"
            stroke="#1A1240"
            strokeWidth="1.8"
          />
          <circle cx="15.5" cy="41" r="1.6" fill="#FFFFFF" />
          <circle cx="20.5" cy="41" r="1.6" fill="#FFFFFF" />
        </>
      )}
      {id === "memory" && (
        <>
          <rect
            x="11"
            y="14"
            width="22"
            height="30"
            rx="4"
            transform="rotate(-10 22 29)"
            fill="#6D3DF5"
            stroke="#1A1240"
            strokeWidth="1.8"
          />
          <rect
            x="30"
            y="18"
            width="22"
            height="30"
            rx="4"
            transform="rotate(10 41 33)"
            fill="#FF3D9A"
            stroke="#1A1240"
            strokeWidth="1.8"
          />
          <circle
            cx="41"
            cy="33"
            r="5"
            fill="#FDE047"
            stroke="#1A1240"
            strokeWidth="1.4"
          />
        </>
      )}
      {id === "cafedefense" && (
        <>
          <rect
            x="10"
            y="18"
            width="24"
            height="24"
            rx="5"
            fill="#6D3DF5"
            stroke="#1A1240"
            strokeWidth="1.8"
          />
          <circle
            cx="22"
            cy="30"
            r="7"
            fill="#FFE37A"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
          <path
            d="M36 22 L54 30 L36 38 Z"
            fill="#FF3D9A"
            stroke="#1A1240"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle
            cx="48"
            cy="14"
            r="4.5"
            fill="#67E8F9"
            stroke="#1A1240"
            strokeWidth="1.4"
          />
          <line
            x1="12"
            y1="49"
            x2="52"
            y2="49"
            stroke="#FDE047"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </>
      )}
      {id === "shake" && (
        <>
          <path
            d="M20 18h24l-3 32H23z"
            fill="#FFFBEB"
            stroke="#1A1240"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M22 34h20v16H23z" fill="#F59E0B" />
          <rect
            x="18"
            y="13"
            width="28"
            height="7"
            rx="3"
            fill="#FDBA74"
            stroke="#1A1240"
            strokeWidth="1.8"
          />
        </>
      )}
      {id === "laserreel" && (
        <svg
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id={bgId}
              x1="0"
              y1="0"
              x2="64"
              y2="64"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#120826" />
              <stop offset="55%" stopColor="#1E1B4B" />
              <stop offset="100%" stopColor="#0C4A6E" />
            </linearGradient>

            <linearGradient
              id={beamId}
              x1="18"
              y1="34"
              x2="58"
              y2="20"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#7DF9FF" />
              <stop offset="60%" stopColor="#FFE37A" />
              <stop offset="100%" stopColor="#FF3D9A" />
            </linearGradient>

            <filter id={glowId} x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="2.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <rect width="64" height="64" rx="16" fill={`url(#${bgId})`} />

          <line
            x1="14"
            y1="20"
            x2="54"
            y2="20"
            stroke="#334155"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
          <line
            x1="14"
            y1="34"
            x2="54"
            y2="34"
            stroke="#7DF9FF"
            strokeWidth="1.5"
            strokeOpacity="0.4"
          />
          <line
            x1="14"
            y1="48"
            x2="54"
            y2="48"
            stroke="#334155"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />

          <rect
            x="8"
            y="14"
            width="10"
            height="36"
            rx="4"
            fill="#6D3DF5"
            stroke="#C4B2FF"
            strokeWidth="1.8"
          />
          <circle cx="13" cy="24" r="2" fill="#FDE047" />
          <circle cx="13" cy="34" r="2.2" fill="#7DF9FF" />
          <circle cx="13" cy="44" r="2" fill="#FF7AB8" />

          <line
            x1="18"
            y1="34"
            x2="49"
            y2="21"
            stroke={`url(#${beamId})`}
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.45"
            filter={`url(#${glowId})`}
          />
          <line
            x1="18"
            y1="34"
            x2="49"
            y2="21"
            stroke={`url(#${beamId})`}
            strokeWidth="2.4"
            strokeLinecap="round"
          />

          <circle
            cx="48"
            cy="21"
            r="8"
            stroke="#FDE047"
            strokeWidth="1.6"
            strokeDasharray="3 2"
          />
          <circle cx="48" cy="21" r="3.5" fill="#FFE37A" />
          <path d="M51 21 L56 17 L55 21 L56 25 Z" fill="#FB7185" />

          <circle
            cx="32"
            cy="47"
            r="7.5"
            fill="#0F172A"
            stroke="#38BDF8"
            strokeWidth="2.2"
          />
          <circle cx="32" cy="47" r="2.6" fill="#FDE047" />
          <path
            d="M26 42 L28 37 L31 41 Z"
            fill="#FDBA74"
            stroke="#7C2D12"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M38 42 L36 37 L33 41 Z"
            fill="#FDBA74"
            stroke="#7C2D12"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </svg>
      )}
      {id === "bento" && (
        <svg
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id={bentoBgId}
              x1="0"
              y1="0"
              x2="64"
              y2="64"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#FEF3C7" />
              <stop offset="55%" stopColor="#FDE68A" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>

            <linearGradient
              id={bentoBoxId}
              x1="12"
              y1="20"
              x2="52"
              y2="52"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#FFFBEB" />
              <stop offset="100%" stopColor="#FDE68A" />
            </linearGradient>

            <linearGradient
              id={bentoLidId}
              x1="10"
              y1="14"
              x2="54"
              y2="24"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#9A3412" />
              <stop offset="100%" stopColor="#7C2D12" />
            </linearGradient>

            <linearGradient
              id={bentoSheenId}
              x1="16"
              y1="24"
              x2="48"
              y2="46"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* 배경 라운드 타일 */}
          <rect width="64" height="64" rx="16" fill={`url(#${bentoBgId})`} />

          {/* 도시락 하단 트레이 */}
          <rect
            x="11"
            y="22"
            width="42"
            height="30"
            rx="7"
            fill={`url(#${bentoBoxId})`}
            stroke="#7C2D12"
            strokeWidth="2.2"
          />

          {/* 2단 칸막이 (좌: 밥/츄르, 우: 고등어/황금붕어) */}
          <line
            x1="33"
            y1="24"
            x2="33"
            y2="50"
            stroke="#B45309"
            strokeWidth="1.6"
            strokeDasharray="3 2"
          />
          <line
            x1="13"
            y1="38"
            x2="51"
            y2="38"
            stroke="#B45309"
            strokeWidth="1.4"
            opacity="0.45"
          />

          {/* 좌측 상단: 고양이 주먹밥/츄르 */}
          <ellipse
            cx="22"
            cy="31"
            rx="7.5"
            ry="5.5"
            fill="#FFFFFF"
            stroke="#78350F"
            strokeWidth="1.5"
          />
          <path
            d="M17 27 L18 23 L21 26 Z"
            fill="#FFFFFF"
            stroke="#78350F"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M27 27 L26 23 L23 26 Z"
            fill="#FFFFFF"
            stroke="#78350F"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <circle cx="20" cy="31" r="1" fill="#1E1B4B" />
          <circle cx="24" cy="31" r="1" fill="#1E1B4B" />

          {/* 좌측 하단: 보은 츄르 캔 */}
          <rect
            x="16"
            y="41"
            width="12"
            height="8"
            rx="2.5"
            fill="#FB7185"
            stroke="#881337"
            strokeWidth="1.4"
          />
          <line
            x1="18"
            y1="45"
            x2="26"
            y2="45"
            stroke="#FFF1F2"
            strokeWidth="1.3"
          />

          {/* 우측 상단: 황금붕어/고등어 */}
          <ellipse
            cx="42.5"
            cy="30.5"
            rx="6.5"
            ry="4"
            fill="#38BDF8"
            stroke="#0C4A6E"
            strokeWidth="1.4"
          />
          <path d="M48.5 30.5 L52 27.5 L51.2 30.5 L52 33.5 Z" fill="#0284C7" />
          <circle cx="39.5" cy="30" r="1" fill="#0F172A" />

          {/* 우측 하단: 골드 코인 & 계란말이 */}
          <rect
            x="36"
            y="41.5"
            width="9"
            height="7"
            rx="2"
            fill="#FDE047"
            stroke="#92400E"
            strokeWidth="1.3"
          />
          <circle
            cx="49"
            cy="45"
            r="3.4"
            fill="#FBBF24"
            stroke="#92400E"
            strokeWidth="1.2"
          />

          {/* 상단 뚜껑 포인트 & 띠지 */}
          <rect
            x="9"
            y="13"
            width="46"
            height="9"
            rx="4.5"
            fill={`url(#${bentoLidId})`}
            stroke="#451A03"
            strokeWidth="1.8"
          />
          <rect
            x="27"
            y="13"
            width="10"
            height="39"
            rx="2"
            fill="#FF3D9A"
            opacity="0.88"
          />
          <circle cx="32" cy="17.5" r="2.2" fill="#FFE37A" />

          {/* 은은한 광택 */}
          <rect
            x="11"
            y="22"
            width="42"
            height="30"
            rx="7"
            fill={`url(#${bentoSheenId})`}
            pointerEvents="none"
          />
        </svg>
      )}
      {id === "blackjack" && (
        <>
          <rect
            x="12"
            y="12"
            width="24"
            height="34"
            rx="4"
            transform="rotate(-8 24 29)"
            fill="#6D3DF5"
            stroke="#1A1240"
            strokeWidth="1.8"
          />
          <rect
            x="28"
            y="16"
            width="24"
            height="34"
            rx="4"
            transform="rotate(8 40 33)"
            fill="#FF3D9A"
            stroke="#1A1240"
            strokeWidth="1.8"
          />
          <circle
            cx="40"
            cy="33"
            r="5.5"
            fill="#FDE047"
            stroke="#1A1240"
            strokeWidth="1.4"
          />
        </>
      )}
      {id === "onecard" && (
        <>
          {/* 뒤쪽 겹친 카드 2장 (원카드 손패/부채꼴 느낌) */}
          <rect
            x="8"
            y="18"
            width="24"
            height="34"
            rx="4.5"
            transform="rotate(-18 20 35)"
            fill="#4C28B8"
            stroke="#1A1240"
            strokeWidth="1.8"
          />
          <rect
            x="32"
            y="16"
            width="24"
            height="34"
            rx="4.5"
            transform="rotate(18 44 33)"
            fill="#FF3D9A"
            stroke="#1A1240"
            strokeWidth="1.8"
          />

          {/* 중앙 메인 카드 (마지막 1장 강조) */}
          <rect
            x="18"
            y="10"
            width="28"
            height="42"
            rx="5"
            fill="#FFFBEB"
            stroke="#1A1240"
            strokeWidth="2"
          />

          {/* 상단 코너 1 + 하트 */}
          <text x="22.5" y="22.5" fontSize="10" fontWeight="900" fill="#6D3DF5">
            1
          </text>
          <path
            d="M41.5 17.2 C41.5 15.5, 39.2 15.5, 39.2 17.6 C39.2 19.3, 41.5 21, 41.5 21 C41.5 21, 43.8 19.3, 43.8 17.6 C43.8 15.5, 41.5 15.5, 41.5 17.2 Z"
            fill="#FF3D9A"
          />

          {/* 중앙 원카드 링 배지 */}
          <circle
            cx="32"
            cy="32"
            r="9.5"
            fill="#6D3DF5"
            stroke="#1A1240"
            strokeWidth="1.6"
          />
          <text
            x="32"
            y="35.8"
            textAnchor="middle"
            fontSize="11.5"
            fontWeight="900"
            fill="#FDE047"
          >
            1
          </text>

          {/* 우측 상단 공격(+2) 뱃지 */}
          <rect
            x="41"
            y="6"
            width="17"
            height="12"
            rx="4"
            fill="#FDE047"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
          <text
            x="49.5"
            y="15"
            textAnchor="middle"
            fontSize="8.2"
            fontWeight="900"
            fill="#1A1240"
          >
            +2
          </text>
        </>
      )}
      {id === "ballbreak" && (
        <>
          <circle
            cx="20"
            cy="20"
            r="6.5"
            fill="#FF3D9A"
            stroke="#1A1240"
            strokeWidth="1.6"
          />
          <circle
            cx="44"
            cy="20"
            r="6.5"
            fill="#FF3D9A"
            stroke="#1A1240"
            strokeWidth="1.6"
          />
          <circle
            cx="32"
            cy="30"
            r="7"
            fill="#FDE047"
            stroke="#1A1240"
            strokeWidth="1.6"
          />
          <circle
            cx="22"
            cy="36"
            r="5"
            fill="#6D3DF5"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
          <circle
            cx="42"
            cy="36"
            r="5"
            fill="#6D3DF5"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
          <circle
            cx="32"
            cy="52"
            r="4.5"
            fill="#67E8F9"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
        </>
      )}
      {id === "cranedrop" && (
        <>
          <line
            x1="32"
            y1="10"
            x2="32"
            y2="24"
            stroke="#C4B2FF"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <rect
            x="20"
            y="22"
            width="24"
            height="10"
            rx="4"
            fill="#6D3DF5"
            stroke="#1A1240"
            strokeWidth="1.6"
          />
          <path
            d="M24 32 L18 40 M40 32 L46 40"
            stroke="#FF7AB8"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle
            cx="32"
            cy="43"
            r="6"
            fill="#FDE047"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
          <rect
            x="14"
            y="52"
            width="36"
            height="6"
            rx="3"
            fill="#FF3D9A"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
        </>
      )}
      {id === "donutslice" && (
        <>
          <circle
            cx="32"
            cy="32"
            r="18"
            fill="#FF3D9A"
            stroke="#1A1240"
            strokeWidth="2"
          />
          <circle cx="32" cy="32" r="7" fill="#1A1240" />
          <line
            x1="10"
            y1="48"
            x2="54"
            y2="16"
            stroke="#FDE047"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle cx="48" cy="18" r="4" fill="#67E8F9" />
        </>
      )}
      {id === "dominochain" && (
        <>
          <rect
            x="12"
            y="18"
            width="11"
            height="28"
            rx="3"
            transform="rotate(-12 17 32)"
            fill="#6D3DF5"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
          <rect
            x="27"
            y="16"
            width="11"
            height="30"
            rx="3"
            fill="#FF3D9A"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
          <rect
            x="42"
            y="20"
            width="11"
            height="26"
            rx="3"
            transform="rotate(14 47 33)"
            fill="#FDE047"
            stroke="#1A1240"
            strokeWidth="1.5"
          />
          <circle cx="32" cy="11" r="4" fill="#67E8F9" />
        </>
      )}
      {id === "patrol" && (
        <>
          <rect x="8" y="8" width="48" height="48" rx="12" fill="#0F172A" />
          <path d="M18 18 L52 34 L34 52 Z" fill="#FDE047" fillOpacity="0.28" />
          <g stroke="#334155" strokeWidth="1.2" opacity="0.7">
            <line x1="24" y1="12" x2="24" y2="52" />
            <line x1="40" y1="12" x2="40" y2="52" />
            <line x1="12" y1="24" x2="52" y2="24" />
            <line x1="12" y1="40" x2="52" y2="40" />
          </g>
          <rect
            x="41"
            y="41"
            width="11"
            height="11"
            rx="2.5"
            fill="#064E3B"
            stroke="#34D399"
            strokeWidth="1.5"
          />
          <path d="M44 49 V46 L46.5 44 L49 46 V49 Z" fill="#A7F3D0" />
          <circle cx="46.5" cy="18" r="3.2" fill="#FDE047" />
          <circle cx="18" cy="46.5" r="2.6" fill="#38BDF8" />
          <circle
            cx="18"
            cy="18"
            r="7"
            fill="#6D3DF5"
            stroke="#C4B5FD"
            strokeWidth="1.6"
          />
          <path d="M13 14.5 L14.5 9.5 L17 13 Z" fill="#C4B5FD" />
          <path d="M23 14.5 L21.5 9.5 L19 13 Z" fill="#C4B5FD" />
          <circle cx="15.8" cy="18" r="1.2" fill="#7DF9FF" />
          <circle cx="20.2" cy="18" r="1.2" fill="#7DF9FF" />
          <circle
            cx="32"
            cy="32"
            r="5"
            fill="#FF3D9A"
            fillOpacity="0.3"
            stroke="#FF3D9A"
            strokeWidth="1.5"
          />
          <circle cx="32" cy="32" r="2" fill="#FDE047" />
        </>
      )}
      {id === "echo" && (
        <>
          <rect x="8" y="8" width="48" height="48" rx="12" fill="#0F172A" />
          <rect x="14" y="14" width="16" height="16" rx="5" fill="#FB7185" />
          <rect x="34" y="14" width="16" height="16" rx="5" fill="#FDE047" />
          <rect x="14" y="34" width="16" height="16" rx="5" fill="#34D399" />
          <rect x="34" y="34" width="16" height="16" rx="5" fill="#38BDF8" />
          <circle
            cx="32"
            cy="32"
            r="8"
            fill="#0F172A"
            stroke="#FFFFFF"
            strokeWidth="1.6"
          />
          <path
            d="M30 35 V28 L35.5 26.5 V33.5"
            stroke="#FFE37A"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="28.5" cy="35" r="1.8" fill="#FFE37A" />
          <circle cx="34" cy="33.5" r="1.8" fill="#FFE37A" />
        </>
      )}
      {id === "slingshot" && (
        <>
          <rect x="8" y="8" width="48" height="48" rx="12" fill="#0C4A6E" />
          <path
            d="M14 44 Q30 12 49 36"
            stroke="#FDE047"
            strokeWidth="2.2"
            strokeDasharray="4 3"
            strokeLinecap="round"
            fill="none"
          />
          <rect x="10" y="44" width="16" height="8" rx="2.5" fill="#475569" />
          <rect
            x="40"
            y="38"
            width="14"
            height="10"
            rx="3"
            fill="#92400E"
            stroke="#FDE047"
            strokeWidth="1.4"
          />
          <circle
            cx="28"
            cy="24"
            r="5.5"
            fill="#FB7185"
            stroke="#FFF1F2"
            strokeWidth="1.6"
          />
          <circle cx="49" cy="18" r="3" fill="#7DF9FF" opacity="0.85" />
        </>
      )}
      {id === "detective" && (
        <>
          <rect x="8" y="8" width="48" height="48" rx="12" fill="#0F172A" />
          <ellipse
            cx="28"
            cy="35"
            rx="11"
            ry="10"
            fill="#FEF3C7"
            stroke="#92400E"
            strokeWidth="1.6"
          />
          <path d="M19 28 L20 19 L26 26 Z" fill="#F59E0B" />
          <path d="M37 28 L36 19 L30 26 Z" fill="#F59E0B" />
          <circle cx="24" cy="34" r="1.5" fill="#1E293B" />
          <circle cx="32" cy="34" r="1.5" fill="#1E293B" />
          <circle
            cx="39"
            cy="27"
            r="8.5"
            fill="#38BDF8"
            fillOpacity="0.28"
            stroke="#FDE047"
            strokeWidth="2.4"
          />
          <line
            x1="45"
            y1="33"
            x2="51"
            y2="41"
            stroke="#B45309"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </>
      )}
      {id === "railswitch" && (
        <>
          <rect x="8" y="8" width="48" height="48" rx="12" fill="#0F172A" />
          <line
            x1="14"
            y1="22"
            x2="50"
            y2="22"
            stroke="#FBBF24"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <line
            x1="14"
            y1="32"
            x2="50"
            y2="32"
            stroke="#34D399"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <line
            x1="14"
            y1="42"
            x2="50"
            y2="42"
            stroke="#38BDF8"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle
            cx="32"
            cy="32"
            r="7"
            fill="#0F172A"
            stroke="#FDE047"
            strokeWidth="2.2"
          />
          <circle cx="32" cy="32" r="2.5" fill="#FDE047" />
        </>
      )}
      {id === "figurecafe" && (
        <>
          <rect x="8" y="8" width="48" height="48" rx="14" fill="#2A174B" />
          <path d="M16 24 L14 14 L24 20 Z" fill="#FBBF24" />
          <path d="M48 24 L50 14 L40 20 Z" fill="#F472B6" />
          <ellipse
            cx="32"
            cy="34"
            rx="15"
            ry="12"
            fill="#FFF7ED"
            stroke="#F472B6"
            strokeWidth="2"
          />
          <circle cx="27" cy="33" r="2.2" fill="#1E1B4B" />
          <circle cx="37" cy="33" r="2.2" fill="#1E1B4B" />
          <circle cx="23" cy="36" r="2.5" fill="#FB7185" opacity="0.7" />
          <circle cx="41" cy="36" r="2.5" fill="#FB7185" opacity="0.7" />
        </>
      )}
      {id === "balance" && (
        <>
          <rect x="8" y="8" width="48" height="48" rx="12" fill="#1E1B4B" />
          <polygon points="32,36 22,50 42,50" fill="#F59E0B" />
          <line
            x1="12"
            y1="31"
            x2="52"
            y2="39"
            stroke="#E2E8F0"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle
            cx="19"
            cy="23"
            r="6"
            fill="#FFF7ED"
            stroke="#7C2D12"
            strokeWidth="1.6"
          />
          <circle
            cx="44"
            cy="28"
            r="7.5"
            fill="#FDE68A"
            stroke="#92400E"
            strokeWidth="1.6"
          />
        </>
      )}
      {id === "climbshare" && (
        <>
          <rect x="8" y="8" width="48" height="48" rx="12" fill="#0F172A" />
          <rect x="18" y="20" width="8" height="8" fill="#F59E0B" />
          <rect x="38" y="20" width="8" height="8" fill="#F59E0B" />
          <rect x="18" y="28" width="28" height="16" rx="3" fill="#FDE68A" />
          <rect x="24" y="33" width="4" height="4" fill="#0F172A" />
          <rect x="36" y="33" width="4" height="4" fill="#0F172A" />
        </>
      )}
      {id === "floorlift" && (
        <>
          <rect x="8" y="8" width="48" height="48" rx="12" fill="#0F172A" />
          <rect
            x="24"
            y="14"
            width="16"
            height="36"
            rx="4"
            fill="#1E293B"
            stroke="#FBBF24"
            strokeWidth="2"
          />
          <rect x="27" y="25" width="10" height="12" rx="2" fill="#FDE68A" />
          <path d="M16 24 L20 18 L24 24 Z" fill="#38BDF8" />
          <path d="M40 40 L44 46 L48 40 Z" fill="#FB7185" />
        </>
      )}
      {id === "churusort" && (
        <>
          {[
            {
              x: 8,
              y: 22,
              layers: ["#FF6B9A", "#FF6B9A", "#FF6B9A", "#FF6B9A"],
              done: true,
            },
            {
              x: 25,
              y: 12,
              layers: ["#FFD84D", "#4FB7F5", "#FFA23A", "#FFA23A"],
              done: false,
            },
            {
              x: 42,
              y: 22,
              layers: ["#FFA23A", "#FFA23A", "#4FB7F5", "#FFD84D"],
              done: false,
            },
          ].map((c, n) => (
            <g key={n}>
              <clipPath id={`${gid}-c${n}`}>
                <rect x={c.x + 1} y={c.y + 1} width="12" height="32" rx="5" />
              </clipPath>
              <path
                d={`M${c.x + 1} ${c.y - 6}L${c.x + 4.5} ${c.y}H${c.x + 1}ZM${c.x + 13} ${c.y - 6}L${c.x + 9.5} ${c.y}H${c.x + 13}Z`}
                fill={c.done ? "#22B35E" : "#6B58C8"}
              />
              <rect
                x={c.x}
                y={c.y}
                width="14"
                height="34"
                rx="6"
                fill="#fff"
                fillOpacity=".6"
                stroke={c.done ? "#22B35E" : "#6B58C8"}
                strokeWidth="2"
              />
              <g clipPath={`url(#${gid}-c${n})`}>
                {c.layers.map((color, k) => (
                  <rect
                    key={k}
                    x={c.x + 1}
                    y={c.y + 33 - 8 * (k + 1)}
                    width="12"
                    height="7"
                    fill={color}
                  />
                ))}
              </g>
            </g>
          ))}
        </>
      )}
      {id === "yarnweave" && <YarnWeaveMark />}
      {id === "spoolstation" && <SpoolStationMark />}
      {id === "martrush" && (
        <svg
          viewBox="0 0 64 64"
          fill="none"
          className="h-10 w-10"
          role="img"
          aria-label="냥이 편의점 바코드 러시 아이콘"
        >
          <rect width="64" height="64" rx="16" fill="#0F172A" />
          {/* 상단 편의점 컬러 띠 */}
          <path d="M12 14h13v5H12z" fill="#34D399" />
          <path d="M25 14h14v5H25z" fill="#F8FAFC" />
          <path d="M39 14h13v5H39z" fill="#FB923C" />
          {/* 바코드 카드 */}
          <rect x="12" y="24" width="40" height="24" rx="5" fill="#F8FAFC" />
          <rect x="16" y="28" width="2.5" height="16" fill="#0F172A" />
          <rect x="21" y="28" width="4" height="16" fill="#0F172A" />
          <rect x="28" y="28" width="2" height="16" fill="#0F172A" />
          <rect x="33" y="28" width="4.5" height="16" fill="#0F172A" />
          <rect x="41" y="28" width="2.5" height="16" fill="#0F172A" />
          <rect x="46" y="28" width="2" height="16" fill="#0F172A" />
          {/* 골든 스캔 존 + 레이저 */}
          <rect
            x="29"
            y="25"
            width="6"
            height="22"
            rx="1.5"
            fill="#4ADE80"
            opacity="0.45"
          />
          <line
            x1="32"
            y1="21"
            x2="32"
            y2="51"
            stroke="#EF4444"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          {/* 1+1 배지 */}
          <rect
            x="38"
            y="42"
            width="18"
            height="12"
            rx="4"
            fill="#F59E0B"
            stroke="#0F172A"
            strokeWidth="1.5"
          />
          <text
            x="47"
            y="50.5"
            textAnchor="middle"
            fill="#0F172A"
            fontSize="7.5"
            fontWeight="900"
          >
            1+1
          </text>
        </svg>
      )}
      {id === "gomoku" && (
        <>
          <svg
            viewBox="0 0 64 64"
            fill="none"
            role="img"
            aria-label="냥이 오목 아이콘"
          >
            <rect width="64" height="64" rx="16" fill="#5C3A21" />
            <rect x="8" y="8" width="48" height="48" rx="12" fill="#E3B56E" />
            {/* 바둑판 격자 */}
            <path
              d="M20 14v36M32 14v36M44 14v36M14 20h36M14 32h36M14 44h36"
              stroke="#4A2E1B"
              strokeWidth="2"
            />
            {/* 흑냥이 바둑돌 */}
            <circle
              cx="20"
              cy="44"
              r="9.5"
              fill="#0F172A"
              stroke="#475569"
              strokeWidth="1.5"
            />
            <path d="M14 38l3 4h6l3-4-1 7H15l-1-7Z" fill="#1E293B" />
            <circle cx="18" cy="41.5" r="1.3" fill="#FDE047" />
            <circle cx="22" cy="41.5" r="1.3" fill="#FDE047" />
            {/* 백냥이 바둑돌 */}
            <circle
              cx="44"
              cy="20"
              r="9.5"
              fill="#FFFBEB"
              stroke="#92400E"
              strokeWidth="1.5"
            />
            <path d="M38 14l3 4h6l3-4-1 7H39l-1-7Z" fill="#FEF3C7" />
            <circle cx="42" cy="17.5" r="1.3" fill="#1E1B4B" />
            <circle cx="46" cy="17.5" r="1.3" fill="#1E1B4B" />
            {/* 승리 포인트 링 */}
            <circle
              cx="32"
              cy="32"
              r="4.5"
              stroke="#10B981"
              strokeWidth="2.5"
            />
          </svg>
        </>
      )}
      {id === "janggi" && (
        <>
          <svg
            viewBox="0 0 64 64"
            fill="none"
            role="img"
            aria-label="고양이 장기 아이콘"
          >
            <rect width="64" height="64" rx="16" fill="#4A2E1B" />
            <rect x="8" y="8" width="48" height="48" rx="12" fill="#E6BE8A" />
            <path
              d="M16 16h32v32H16zM32 16v32M16 32h32M22 16l20 16M42 16L22 32M22 48l20-16M42 48L22 32"
              stroke="#5C3A21"
              strokeWidth="1.6"
            />
            <circle
              cx="32"
              cy="32"
              r="14"
              fill="#FFFBEB"
              stroke="#DC2626"
              strokeWidth="2.5"
            />
            <path d="M24 25l3 4h10l3-4-1.5 8h-13L24 25Z" fill="#F59E0B" />
            <circle cx="29" cy="30" r="1.6" fill="#0F172A" />
            <circle cx="35" cy="30" r="1.6" fill="#0F172A" />
          </svg>
        </>
      )}
      {id === "laundry" && (
        <>
          <svg
            viewBox="0 0 64 64"
            fill="none"
            role="img"
            aria-label="냥이 옥상 빨래 걷기 아이콘"
          >
            <rect width="64" height="64" rx="16" fill="#0F172A" />
            {/* 노을 하늘 & 옥상 난간 */}
            <rect x="6" y="8" width="52" height="34" rx="10" fill="#1E293B" />
            <rect x="6" y="42" width="52" height="16" fill="#334155" />
            {/* 빨랫줄 */}
            <path
              d="M8 20 Q32 28 56 20"
              stroke="#CBD5E1"
              strokeWidth="2"
              strokeDasharray="3 2"
            />
            {/* 픽셀 티셔츠 */}
            <path
              d="M14 23h4v3h6v-3h4v12H14V23Z"
              fill="#38BDF8"
              stroke="#0F172A"
              strokeWidth="1.5"
            />
            {/* 픽셀 양말 */}
            <path
              d="M36 23h6v9l5 3-3 5-8-4V23Z"
              fill="#FDE047"
              stroke="#0F172A"
              strokeWidth="1.5"
            />
            {/* 픽셀 냥이 귀 실루엣 */}
            <path
              d="M22 54v-6l3-3 2 2h10l2-2 3 3v6H22Z"
              fill="#FDBA74"
              stroke="#0F172A"
              strokeWidth="1.5"
            />
            <circle cx="29" cy="49" r="1.4" fill="#0F172A" />
            <circle cx="35" cy="49" r="1.4" fill="#0F172A" />
          </svg>
        </>
      )}
      {id === "recycle" && (
        <svg
          viewBox="0 0 64 64"
          fill="none"
          role="img"
          aria-label="냥이 분리수거 슈터 아이콘"
        >
          <rect width="64" height="64" rx="16" fill="#09131C" />
          {/* 조준선 & 순환 링 */}
          <circle
            cx="32"
            cy="30"
            r="18"
            stroke="#34D399"
            strokeWidth="2.5"
            strokeDasharray="6 4"
          />
          <path
            d="M32 7v7M32 46v7M9 30h7M48 30h7"
            stroke="#38BDF8"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          {/* 픽셀 냥이 사수 */}
          <path
            d="M19 36v-8l4-5 3 4h12l3-4 4 5v8l-4 7H23l-4-7Z"
            fill="#FDE68A"
            stroke="#0F172A"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="27" cy="33" r="2" fill="#0F172A" />
          <circle cx="37" cy="33" r="2" fill="#0F172A" />
          {/* 4종 수거함 컬러 바 */}
          <rect x="12" y="50" width="9" height="6" rx="1.5" fill="#38BDF8" />
          <rect x="22.5" y="50" width="9" height="6" rx="1.5" fill="#34D399" />
          <rect x="33" y="50" width="9" height="6" rx="1.5" fill="#FBBF24" />
          <rect x="43.5" y="50" width="9" height="6" rx="1.5" fill="#FB7185" />
        </svg>
      )}
      {id === "nonogram" && (
        <svg
          viewBox="0 0 64 64"
          fill="none"
          role="img"
          aria-label="냥이 네모로직 공방 아이콘"
        >
          <rect width="64" height="64" rx="16" fill="#0F172A" />
          {/* 4x4 픽셀 네모로직 그리드 */}
          <rect
            x="12"
            y="12"
            width="40"
            height="40"
            rx="6"
            fill="#1E293B"
            stroke="#38BDF8"
            strokeWidth="2.2"
          />
          {/* 고양이 귀 & 얼굴 픽셀 채움 */}
          <rect x="16" y="16" width="8" height="8" rx="1.5" fill="#FBBF24" />
          <rect x="40" y="16" width="8" height="8" rx="1.5" fill="#FBBF24" />
          <rect x="16" y="26" width="8" height="8" rx="1.5" fill="#FDE68A" />
          <rect x="26" y="26" width="12" height="8" rx="1.5" fill="#FDE68A" />
          <rect x="40" y="26" width="8" height="8" rx="1.5" fill="#FDE68A" />
          <rect x="16" y="36" width="32" height="8" rx="1.5" fill="#F59E0B" />
          {/* X 표시 칸 */}
          <path
            d="M29 17l6 6m0-6l-6 6"
            stroke="#64748B"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      )}
      {id === "warehouse" && (
        <>
          <svg
            viewBox="0 0 64 64"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-label="냥냥 츄르 창고 마크"
          >
            {/* 배경 라운드 스퀘어 */}
            <rect
              x="4"
              y="4"
              width="56"
              height="56"
              rx="16"
              fill="#140A2E"
              stroke="#6D3DF5"
              strokeWidth="3"
            />

            {/* 시안색 목표 발판 (하단 다이아몬드) */}
            <polygon
              points="32,46 50,51 32,56 14,51"
              fill="#083344"
              stroke="#22D3EE"
              strokeWidth="2"
              strokeDasharray="4 2"
            />

            {/* 고양이 귀 실루엣 (상단 포인트) */}
            <path
              d="M21 21 L24 10 L30 18 Z"
              fill="#FF3D9A"
              stroke="#FDE047"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M43 21 L40 10 L34 18 Z"
              fill="#FF3D9A"
              stroke="#FDE047"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />

            {/* 중앙 츄르 상자 */}
            <rect
              x="17"
              y="20"
              width="30"
              height="28"
              rx="6"
              fill="#F59E0B"
              stroke="#FEF08A"
              strokeWidth="2.6"
            />

            {/* 상자 X자 보강 선 */}
            <line
              x1="22"
              y1="25"
              x2="42"
              y2="43"
              stroke="#78350F"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <line
              x1="42"
              y1="25"
              x2="22"
              y2="43"
              stroke="#78350F"
              strokeWidth="2.6"
              strokeLinecap="round"
            />

            {/* 중앙 완료 포인트 */}
            <circle
              cx="32"
              cy="34"
              r="4"
              fill="#10B981"
              stroke="#ECFDF5"
              strokeWidth="1.5"
            />
          </svg>
        </>
      )}
    </svg>
  );
}
