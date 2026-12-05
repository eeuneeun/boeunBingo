export default function MiniBars({
  title,
  data,
  color = "#6d3df5",
}: {
  title: string;
  data: { label: string; value: number }[];
  color?: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <section className="card-brand p-4">
      <h3 className="mb-3 text-sm font-medium">{title}</h3>
      <div
        className="flex h-32 items-end gap-2"
        role="img"
        aria-label={`${title}: ${data.map((d) => `${d.label} ${d.value}`).join(", ")}`}
      >
        {data.map((d) => (
          <div
            key={d.label}
            className="flex h-full flex-1 flex-col items-center justify-end gap-1"
          >
            <span className="text-[11px] text-muted">{d.value}</span>
            <div
              className="w-full rounded-t-md"
              style={{
                height: `${(d.value / max) * 80}%`,
                minHeight: d.value ? 4 : 2,
                background: color,
                opacity: d.value ? 1 : 0.2,
              }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-2">
        {data.map((d) => (
          <span
            key={d.label}
            className="flex-1 text-center text-[11px] text-muted"
          >
            {d.label}
          </span>
        ))}
      </div>
    </section>
  );
}
