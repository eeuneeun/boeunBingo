interface Props {
  words: string[];
  selected: string;
  onSelect: (word: string) => void;
}

export default function WordCardPicker({ words, selected, onSelect }: Props) {
  return (
    <section className="rounded-2xl bg-white p-5 ring-1 ring-slate-200">
      <p className="mb-3 text-sm font-semibold text-slate-600">
        🃏 이번에 쓸 단어
      </p>

      <div className="flex flex-wrap gap-2" role="radiogroup">
        {words.map((word) => {
          const active = selected === word;
          return (
            <button
              key={word}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onSelect(word)}
              className={`rounded-xl px-4 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-200 ${
                active
                  ? "-translate-y-0.5 bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {word}
            </button>
          );
        })}
      </div>
    </section>
  );
}
