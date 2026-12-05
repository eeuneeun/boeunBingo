export default function ComingSoon({
  title,
  items,
}: {
  title: string;
  items: string[];
}) {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{title}</h1>
      <div className="card-brand p-6">
        <p className="text-sm text-muted">
          준비 중이에요. 이 메뉴에는 아래 내용이 들어갈 예정이에요.
        </p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
          {items.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
