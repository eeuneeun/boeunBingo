"use client";

import { useEffect, useRef } from "react";
import type { StoryItem } from "../../lib/story-game";
import { toneFor } from "../../lib/story-game-tone";

interface Props {
  story: StoryItem[];
  /** 색 배정 순서 (플레이어 입장 순서) */
  playerOrder: string[];
}

/** 문장 안에서 사용한 단어에 형광펜 효과를 줌 */
function Highlighted({
  text,
  word,
  markClass,
}: {
  text: string;
  word: string;
  markClass: string;
}) {
  const i = word ? text.indexOf(word) : -1;
  if (i < 0) return <>{text}</>;

  return (
    <>
      {text.slice(0, i)}
      <mark className={`rounded px-0.5 text-inherit ${markClass}`}>{word}</mark>
      {text.slice(i + word.length)}
    </>
  );
}

export default function StoryBoard({ story, playerOrder }: Props) {
  const endRef = useRef<HTMLLIElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [story.length]);

  return (
    <section className="min-h-[240px] rounded-3xl bg-white p-6 shadow-[0_8px_30px_-12px_rgba(27,35,64,0.2)]">
      <h3 className="mb-5 text-sm font-semibold text-slate-500">
        지금까지 이어진 이야기
      </h3>

      {story.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-400">
          아직 쓰인 문장이 없어요. 첫 번째 주자가 이야기를 열어주세요.
        </p>
      ) : (
        <ol>
          {story.map((item, idx) => {
            const tone = toneFor(item.author, playerOrder);
            const isLast = idx === story.length - 1;

            return (
              <li
                key={idx}
                ref={isLast ? endRef : undefined}
                className="relative pb-6 pl-8 last:pb-0"
              >
                {!isLast && (
                  <span
                    aria-hidden
                    className="absolute left-[7px] top-4 h-full w-px bg-slate-200"
                  />
                )}
                <span
                  aria-hidden
                  className={`absolute left-0 top-2 h-[15px] w-[15px] rounded-full ring-4 ring-white ${tone.dot}`}
                />

                <p className={`text-xs font-semibold ${tone.name}`}>
                  {item.author}
                </p>
                <p
                  className="mt-0.5 text-[17px] leading-8 text-slate-800"
                  style={{
                    fontFamily: "var(--font-story), 'Noto Serif KR', serif",
                  }}
                >
                  <Highlighted
                    text={item.text}
                    word={item.usedWord}
                    markClass={tone.mark}
                  />
                </p>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
