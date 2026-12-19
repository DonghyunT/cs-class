import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Brand } from "@/components/visuals";
import styles from "./privacy-policy.module.css";

// Every sentence here states what the code and the school do today. Change the text in the same PR as the behavior it describes (docs/PRD.md §8).
export function PrivacyPolicy() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.container}>
          <Brand small />
          <Link className={styles.back} href="/">
            <ArrowLeft size={16} aria-hidden="true" /> 처음 화면으로
          </Link>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className={`${styles.container} ${styles.main}`}>
        <h1>개인정보 처리방침</h1>
        <p className={styles.effective}>시행일자: 2026년 12월 19일</p>

        <section aria-labelledby="privacy-1">
          <h2 id="privacy-1">제1조 (총칙)</h2>
          <p>
            CS Class는 정보 교사 안동현이 중학교 정보 수업과 수행평가를 위해 직접 만들어 운영하는 학습 사이트입니다.
            학생의 이름과 연락처 없이 학번과 닉네임만으로 이용하도록 하여 개인정보 수집을 최소화합니다.
            이 방침은 「개인정보 보호법」 제30조에 따라 공개합니다.
          </p>
        </section>

        <section aria-labelledby="privacy-2">
          <h2 id="privacy-2">제2조 (수집 항목 및 이용 목적)</h2>
          <div className={styles.tableWrap}>
            <table>
              <thead>
                <tr>
                  <th scope="col">구분</th>
                  <th scope="col">수집 항목</th>
                  <th scope="col">이용 목적</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">학생 계정</th>
                  <td>학번, 닉네임, 비밀번호(암호화하여 저장)</td>
                  <td>로그인 및 본인 확인</td>
                </tr>
                <tr>
                  <th scope="row">수업 기록</th>
                  <td>작품, 퀴즈 풀이 결과, 제출 기록, 진도, 확인 요청과 최근 교사 답변 한 건</td>
                  <td>수업 진행, 수행평가 근거</td>
                </tr>
                <tr>
                  <th scope="row">학급 활동</th>
                  <td>질문과 답변, 할 일, 도움 요청, AI 도움을 쓰는 수업에서 AI에 입력한 글</td>
                  <td>수업 중 소통과 학습 지원</td>
                </tr>
                <tr>
                  <th scope="row">수행평가</th>
                  <td>인정결석 처리 기록(교사가 입력)</td>
                  <td>수행평가 점수 산정</td>
                </tr>
                <tr>
                  <th scope="row">교사 계정</th>
                  <td>Google 계정의 이메일과 프로필 정보</td>
                  <td>교사 로그인</td>
                </tr>
                <tr>
                  <th scope="row">자동 수집</th>
                  <td>접속 시각, 로그인 시도 횟수, 접속 로그(IP 주소, 브라우저 정보)</td>
                  <td>계정 보호, 오류 확인</td>
                </tr>
              </tbody>
            </table>
          </div>
          <ul>
            <li>학생의 이름, 전화번호, 이메일, 주소, 사진은 요구하거나 수집하지 않습니다.</li>
            <li>닉네임과 글은 학생이 자유롭게 입력하며, 입력한 내용은 그대로 저장됩니다.</li>
            <li>쿠키는 로그인 유지에만 사용하며, 광고·방문 분석 도구는 사용하지 않습니다.</li>
          </ul>
        </section>

        <section aria-labelledby="privacy-3">
          <h2 id="privacy-3">제3조 (보유 기간 및 파기)</h2>
          <ul>
            <li>학생 계정과 수업·활동 기록: 해당 학년도 종료 후 1년(다음 학년도 2월 말)까지 보관한 뒤 삭제</li>
            <li>AI 응답 임시 기록: 마지막으로 쓰인 지 1일 후 만료되며, 만료 후 자동 삭제(통상 하루 이내)</li>
            <li>접속 로그: 클라우드 서비스 제공사가 단기간 보관한 뒤 삭제</li>
            <li>교사 계정 정보: 교사 권한이 유지되는 동안 보관</li>
          </ul>
          <p>보유 기간이 지난 정보는 복구할 수 없는 방법으로 삭제합니다.</p>
        </section>

        <section aria-labelledby="privacy-4">
          <h2 id="privacy-4">제4조 (제3자 제공 및 처리 위탁)</h2>
          <p>개인정보를 제3자에게 제공하지 않습니다. 사이트 운영을 위해 다음 클라우드 서비스에 저장과 처리를 맡깁니다.</p>
          <ul>
            <li>Google LLC(미국) Firebase: 데이터베이스(서울 리전에 저장), 로그인 인증(미국에서 처리)</li>
            <li>Vercel Inc.(미국): 웹 서버 운영(서버 기능은 서울 리전에서 실행)</li>
            <li>업스테이지(대한민국): AI 도움을 쓰는 수업의 AI 응답 생성. 학생이 입력한 글과 작품 내용만 전달하며 학번과 닉네임은 전달하지 않습니다.</li>
          </ul>
        </section>

        <section aria-labelledby="privacy-5">
          <h2 id="privacy-5">제5조 (만 14세 미만 아동의 개인정보)</h2>
          <p>
            만 14세 미만 학생의 개인정보는 학년 초 가정통신문으로 법정대리인의 개인정보 수집·이용 동의를 받아 처리합니다.
            인공지능 활용에 대한 동의도 함께 받습니다.
          </p>
        </section>

        <section aria-labelledby="privacy-6">
          <h2 id="privacy-6">제6조 (정보주체의 권리와 행사 방법)</h2>
          <p>
            학생과 법정대리인은 언제든지 개인정보의 열람, 정정, 삭제, 처리정지를 요구할 수 있습니다.
            닉네임과 비밀번호는 설정 화면에서 직접 바꿀 수 있고, 그 밖의 요구는 개인정보 보호책임자에게 하면 지체 없이 조치합니다.
          </p>
        </section>

        <section aria-labelledby="privacy-7">
          <h2 id="privacy-7">제7조 (안전성 확보 조치)</h2>
          <ul>
            <li>비밀번호 암호화 저장, 전 구간 암호화 통신(HTTPS)</li>
            <li>역할별 접근 제한: 학생은 본인 기록과 소속 반, 강사는 담당 반만 조회</li>
            <li>미사용 시 자동 로그아웃, 동시 접속 차단, 로그인 시도 횟수 제한</li>
          </ul>
        </section>

        <section aria-labelledby="privacy-8">
          <h2 id="privacy-8">제8조 (개인정보 보호책임자)</h2>
          <ul>
            <li>성명: 안동현(정보 교사)</li>
            <li>
              이메일: <a href="mailto:adh0626@sen.go.kr">adh0626@sen.go.kr</a>
            </li>
          </ul>
          <p>개인정보 침해에 대한 신고와 상담은 개인정보침해신고센터(국번 없이 118)에서 받을 수 있습니다.</p>
        </section>

        <section aria-labelledby="privacy-9">
          <h2 id="privacy-9">제9조 (방침의 변경)</h2>
          <p>이 방침의 내용이 바뀌면 이 페이지에 시행일자와 함께 알립니다.</p>
        </section>
      </main>
    </div>
  );
}
