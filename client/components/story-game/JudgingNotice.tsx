export default function JudgingNotice() {
  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 rounded-2xl bg-amber-100 px-4 py-4 text-sm font-medium text-amber-900"
    >
      <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" />
      결말이 맞는지 판정하고 있어요…
    </div>
  );
}
