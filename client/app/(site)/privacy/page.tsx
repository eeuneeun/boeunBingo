import type { Metadata } from "next";

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-12 leading-relaxed text-ink">
      <h1 className="text-3xl font-bold tracking-tight">개인정보처리방침</h1>
      <p className="mt-2 text-sm text-muted">최종 수정일: 2026년 12월 21일</p>

      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold">1. 수집하는 정보 및 이용 목적</h2>
        <p>
          관악구의 보은(https://bingo.io.kr, 이하 &quot;서비스&quot;)은 별도
          설치 없이 누구나 웹 브라우저에서 게임을 즐길 수 있도록 제공됩니다.
          로그인·멀티플레이 기능 이용 시 닉네임, 계정 식별 정보, 게임 기록 및
          서비스 안정성 유지를 위한 접속 로그가 처리될 수 있습니다.
        </p>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold">
          2. 쿠키 및 Google 애드센스·분석 도구 안내
        </h2>
        <p>
          본 서비스는 방문 통계 분석을 위해 Google 애널리틱스(GA4)를 사용하며,
          서비스 운영을 위해 Google 애드센스를 통한 맞춤형 광고를 게재할 수
          있습니다.
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Google을 포함한 제3자 공급업체는 쿠키를 사용하여 사용자의 본 사이트
            및 다른 웹사이트 과거 방문 기록을 기반으로 광고를 게재합니다.
          </li>
          <li>
            Google의 광고 쿠키 사용으로 인해 Google과 파트너는 사용자의 본
            사이트 및 인터넷상의 다른 사이트 방문 기록을 바탕으로 사용자에게
            적절한 광고를 제공할 수 있습니다.
          </li>
          <li>
            사용자는{" "}
            <a
              href="https://myadcenter.google.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              Google 광고 설정(My Ad Center)
            </a>
            을 방문하여 맞춤 광고를 거부할 수 있으며,{" "}
            <a
              href="https://www.aboutads.info/choices/"
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              www.aboutads.info
            </a>
            를 통해 제3자 공급업체의 맞춤 광고용 쿠키 사용을 차단할 수 있습니다.
          </li>
        </ul>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold">3. 개인정보 보유 및 파기</h2>
        <p>
          수집된 정보는 서비스 제공 및 법령상 의무 이행 기간 동안만 보관하며,
          이용자가 회원 탈퇴 또는 삭제를 요청하는 경우 지체 없이 파기합니다.
        </p>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold">4. 문의처</h2>
        <p>
          개인정보 보호 및 서비스 운영과 관련한 문의는 아래 이메일로 연락해
          주세요.
        </p>
        <p className="font-medium">이메일: boeun.game@gmail.com</p>
      </section>
    </main>
  );
}
