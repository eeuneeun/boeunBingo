"use client";

import { useMemo, useState } from "react";
import {
  CATEGORIES,
  PAIRS,
  SUPPLEMENTS,
  type Category,
  type Supplement,
} from "./supplements";

const MAX_SELECT = 3;

export default function SupplementCompare() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | "전체">("전체");
  const [selected, setSelected] = useState<string[]>([]);
  const [doses, setDoses] = useState<Record<string, number>>({});

  const list = useMemo(
    () =>
      SUPPLEMENTS.filter(
        (s) =>
          (category === "전체" || s.category === category) &&
          (s.name.includes(query.trim()) || s.benefit.includes(query.trim())),
      ),
    [query, category],
  );

  const picked = selected
    .map((id) => SUPPLEMENTS.find((s) => s.id === id))
    .filter((s): s is Supplement => !!s);

  const pairs = PAIRS.filter(
    (p) => selected.includes(p.a) && selected.includes(p.b),
  );

  const toggle = (id: string) =>
    setSelected((cur) =>
      cur.includes(id)
        ? cur.filter((x) => x !== id)
        : cur.length >= MAX_SELECT
          ? cur
          : [...cur, id],
    );

  const doseOf = (s: Supplement) => doses[s.id] ?? s.rec;
  const nameOf = (id: string) =>
    SUPPLEMENTS.find((s) => s.id === id)?.name ?? id;

  return (
    <div className="sc">
      <style>{CSS}</style>
      <h1 className="sc-title">영양제 성분 비교</h1>
      <p className="sc-sub">
        최대 {MAX_SELECT}개까지 골라 한눈에 비교해 보세요.
      </p>

      <div className="sc-tools">
        <input
          className="sc-input"
          placeholder="성분명 또는 효능 검색 (예: 눈, 뼈)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="sc-chips">
          {(["전체", ...CATEGORIES] as const).map((c) => (
            <button
              key={c}
              className={"sc-chip" + (category === c ? " on" : "")}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="sc-grid">
        {list.map((s) => {
          const on = selected.includes(s.id);
          const full = !on && selected.length >= MAX_SELECT;
          return (
            <button
              key={s.id}
              className={"sc-card" + (on ? " on" : "")}
              disabled={full}
              onClick={() => toggle(s.id)}
              aria-pressed={on}
            >
              <span className="sc-emoji">{s.emoji}</span>
              <strong>{s.name}</strong>
              <small>{s.category}</small>
            </button>
          );
        })}
        {list.length === 0 && <p className="sc-empty">검색 결과가 없어요.</p>}
      </div>

      {picked.length === 0 ? (
        <p className="sc-hint">위에서 성분을 선택하면 비교표가 나타나요.</p>
      ) : (
        <>
          {pairs.length > 0 && (
            <section className="sc-sec">
              <h2>함께 먹을 때</h2>
              {pairs.map((p) => (
                <div key={p.a + p.b} className={"sc-pair " + p.type}>
                  <b>{p.type === "good" ? "👍 궁합 좋음" : "⚠️ 간격 두기"}</b>{" "}
                  {nameOf(p.a)} + {nameOf(p.b)}
                  <span>{p.note}</span>
                </div>
              ))}
            </section>
          )}

          <section className="sc-sec">
            <h2>비교표</h2>
            <div className="sc-scroll">
              <table className="sc-table">
                <thead>
                  <tr>
                    <th />
                    {picked.map((s) => (
                      <th key={s.id}>
                        {s.emoji} {s.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <Row label="주요 효능" cells={picked.map((s) => s.benefit)} />
                  <Row
                    label="하루 섭취 기준"
                    cells={picked.map((s) => s.recText)}
                  />
                  <Row
                    label="하루 상한"
                    cells={picked.map((s) =>
                      s.upper
                        ? `${s.upper.toLocaleString()}${s.unit}`
                        : "공식 상한 없음",
                    )}
                  />
                  <Row label="먹는 방법" cells={picked.map((s) => s.timing)} />
                  <tr>
                    <th>주의사항</th>
                    {picked.map((s) => (
                      <td key={s.id}>
                        <ul>
                          {s.caution.map((c) => (
                            <li key={c}>{c}</li>
                          ))}
                        </ul>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="sc-sec">
            <h2>내 섭취량 체크</h2>
            <p className="sc-sub">
              제품 라벨의 1일 섭취량을 입력해 상한 대비 얼마나 되는지 확인해요.
            </p>
            {picked.map((s) => {
              const d = doseOf(s);
              const pct = s.upper ? Math.min((d / s.upper) * 100, 100) : 0;
              const over = !!s.upper && d > s.upper;
              return (
                <div key={s.id} className="sc-dose">
                  <label>
                    {s.emoji} {s.name}
                    <span className="sc-num">
                      <input
                        type="number"
                        min={0}
                        value={d}
                        onChange={(e) =>
                          setDoses({
                            ...doses,
                            [s.id]: Math.max(0, Number(e.target.value)),
                          })
                        }
                      />
                      {s.unit}
                    </span>
                  </label>
                  {s.upper ? (
                    <>
                      <div className="sc-bar">
                        <div
                          className={"sc-fill" + (over ? " over" : "")}
                          style={{ width: pct + "%" }}
                        />
                      </div>
                      <small className={over ? "over" : ""}>
                        {over
                          ? `상한(${s.upper}${s.unit})을 초과했어요. 섭취량을 확인하세요.`
                          : `상한의 ${Math.round(pct)}%`}
                      </small>
                    </>
                  ) : (
                    <small>공식 상한은 없지만 제품 표기량을 지켜 주세요.</small>
                  )}
                </div>
              );
            })}
          </section>
        </>
      )}

      <p className="sc-disclaimer">
        이 정보는 일반적인 참고용이며 의학적 조언이 아닙니다. 복용 중인 약이
        있거나 임신·수유 중, 만성질환이 있다면 의사·약사와 상담하세요.
        건강기능식품은 질병의 예방·치료를 위한 의약품이 아닙니다.
      </p>
    </div>
  );
}

function Row({ label, cells }: { label: string; cells: string[] }) {
  return (
    <tr>
      <th>{label}</th>
      {cells.map((c, i) => (
        <td key={i}>{c}</td>
      ))}
    </tr>
  );
}

const CSS = `
.sc{max-width:860px;margin:0 auto;padding:16px;color:var(--sc-fg,#222);font-size:15px;line-height:1.5}
.sc-title{margin:0 0 4px;font-size:22px}
.sc-sub{margin:0 0 12px;color:#777;font-size:13px}
.sc-input{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #ddd;border-radius:10px;font-size:15px}
.sc-chips{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}
.sc-chip{padding:6px 12px;border:1px solid #ddd;border-radius:999px;background:#fff;cursor:pointer;font-size:13px}
.sc-chip.on{background:#222;color:#fff;border-color:#222}
.sc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px;margin:12px 0}
.sc-card{display:flex;flex-direction:column;align-items:center;gap:2px;padding:12px 8px;border:1px solid #ddd;border-radius:12px;background:#fff;cursor:pointer;font:inherit}
.sc-card.on{border-color:#222;box-shadow:0 0 0 2px #222 inset}
.sc-card:disabled{opacity:.4;cursor:not-allowed}
.sc-card small{color:#888}
.sc-emoji{font-size:26px}
.sc-hint,.sc-empty{color:#888;text-align:center;padding:16px 0}
.sc-sec{margin-top:20px}
.sc-sec h2{font-size:17px;margin:0 0 8px}
.sc-pair{padding:10px 12px;border-radius:10px;margin-bottom:6px;font-size:14px}
.sc-pair span{display:block;color:#555;font-size:13px}
.sc-pair.good{background:#eef8ee}
.sc-pair.avoid{background:#fff4e5}
.sc-scroll{overflow-x:auto}
.sc-table{border-collapse:collapse;width:100%;min-width:480px;font-size:14px}
.sc-table th,.sc-table td{border:1px solid #e5e5e5;padding:8px 10px;vertical-align:top;text-align:left}
.sc-table thead th{background:#f6f6f6}
.sc-table tbody th{background:#fafafa;white-space:nowrap;width:1%}
.sc-table ul{margin:0;padding-left:16px}
.sc-dose{padding:10px 0;border-bottom:1px solid #eee}
.sc-dose label{display:flex;justify-content:space-between;align-items:center;gap:8px;font-weight:600}
.sc-num{display:flex;align-items:center;gap:4px;font-weight:400}
.sc-num input{width:90px;padding:6px 8px;border:1px solid #ddd;border-radius:8px;text-align:right}
.sc-bar{height:8px;background:#eee;border-radius:99px;margin:8px 0 4px;overflow:hidden}
.sc-fill{height:100%;background:#4caf50;border-radius:99px;transition:width .2s}
.sc-fill.over{background:#e53935}
.sc-dose small.over{color:#e53935}
.sc-disclaimer{margin-top:24px;padding:12px;background:#f6f6f6;border-radius:10px;font-size:12px;color:#777}
`;
