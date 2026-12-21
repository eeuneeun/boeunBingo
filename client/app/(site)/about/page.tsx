import type { Metadata } from "next";
import Link from "next/link";

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-12 leading-relaxed text-ink">
      <h1 className="text-3xl font-bold tracking-tight">관악구의 보은 소개</h1>
      <p className="mt-4 text-muted">
        관악구의 보은(bingo.io.kr)은 앱 설치나 회원가입 부담 없이 웹
        브라우저에서 링크 하나로 친구와 함께 즐길 수 있는 무료 캐주얼 웹 게임
        공간입니다.
      </p>

      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold">어떤 게임을 즐길 수 있나요?</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>실시간 멀티플레이</strong>: 최대 5명이 함께 즐기는 보은
            빙고(5×5~25×25, 아이템·숫자·챔피언 모드), 한 문장씩 이어 쓰는 릴레이
            이야기
          </li>
          <li>
            <strong>아케이드 &amp; 액션</strong>: 달려라 고양이, 올라간다 냥, 냥
            방어 대작전, 냥 리듬 파티, 냥 핀볼 랜드, 냥 벽돌 깨기 등
          </li>
          <li>
            <strong>퍼즐 &amp; 두뇌 게임</strong>: 고양이 합치기(2048), 냥
            스도쿠, 냥 오이 찾기, 냥 숫자야구, 냥 타자 레이스 등 총 27종의 무료
            웹 게임
          </li>
        </ul>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold">문의 및 제휴</h2>
        <p>
          게임 오류 제보, 새로운 게임 아이디어 제안, 이벤트·협업 문의는 아래
          이메일로 언제든 보내주세요.
        </p>
        <p className="font-medium">이메일: boeun.game@gmail.com</p>
      </section>

      <div className="mt-10 flex gap-4 text-sm underline">
        <Link href="/">홈으로 돌아가기</Link>
        <Link href="/privacy">개인정보처리방침</Link>
      </div>
    </main>
  );
}
