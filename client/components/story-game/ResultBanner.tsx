interface Props {
  nickname: string;
  reason: string;
}

export default function ResultBanner({ nickname, reason }: Props) {
  return (
    <section className="space-y-1 rounded-2xl bg-slate-900 px-6 py-5 text-center text-white">
      <h2 className="text-xl font-bold">🎉 {nickname}님이 결말에 도착했어요</h2>
      <p className="text-sm text-slate-300">{reason}</p>
    </section>
  );
}
