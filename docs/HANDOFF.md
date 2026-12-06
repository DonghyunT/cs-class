# 이어갈 작업

갱신: 2026-12-06(Asia/Seoul). [작성 기준](DEVELOPMENT.md#문서-작성-기준)·[주제별 문서](../AGENTS.md).

## 현재 작업 상태

- **운영·학생 계정:** 설정·배포 게이트·등록 현황·입장 방식은 [운영 환경 현황](FIREBASE_SETUP.md#운영-환경-현황)에 있습니다. 명부 CSV·등록 직후 백업은 등록 PC의 Git 제외 `private/`에만 있습니다.

## 최근 반영

- **#151·#152 햄스터S 반려 로봇(`hamster-pet`)** (12/6): 근접 센서 값을 재고(`pet-measure`) 좌우를 비교해 손을 따라오며(`pet-follow`) 다가오면 반기고 떠나면 멈추는(`pet-character`) 수업과 자유 탐구(`pet-free`), 개념·퀴즈 그림, 슬라이드 9장([`teaching-materials/hamster-pet/`](../teaching-materials/hamster-pet/README.md))을 더했습니다([PRD §4.1.9](PRD.md#419-정규-수업-햄스터s-나를-따라오는-반려-로봇)). 미션 3은 반기기·멈춤만 필수이고 `손 찾음?`도 인정하며 인쇄물은 없습니다(12/6 선생님 위임 결정). #152에서 미션 3의 ‘움직임·빛·소리 중 두 가지 이상’을 ‘LED 켜기·삐 소리·제자리 돌기 세 가지 모두’로 바꾸고 빠진 반응을 이름과 블록으로 짚어 안내합니다(12/6 선생님 결정, 색·소리·방향·시간은 자유). 검증: `check`(scope 56·로직 169, 새 검사 5), `build`, `hamster-pet.spec.ts` 5(개념·퀴즈 3은 로컬, 작업실 2는 PR CI), 슬라이드 Chromium 0오류, PR CI. #152: `check`(로직 169), `next build`, 슬라이드 Chromium 0오류, 작업실 화면 검사는 PR CI. 전체 E2E 미실행·실기기 미확인(센서 숫자·바퀴 값은 예시).
- **#150 함수 후속: 새 함수 취소·호출 수·저장 불가 2건** (12/6): 방금 만든 함수의 편집을 취소(버튼·Ctrl+Z)하면 그 함수를 지우고, 속성 탭 함수 목록 줄마다 `부르는 블록 N개`를 보여 줍니다. 한 번 누르면 작품을 읽지 못하게 하던 엔트리 ‘함수 속성’ 상자를 숨기고, 되돌리기로 11번째 함수가 되살아나면 그 단계를 무릅니다([ENTRY §6](ENTRY.md#entry-함수)). 검증: `functions.spec.ts` 24(새 3, 고치기 전 코드에서는 실패 확인), `check`(scope 56·로직 163, `festival-project` 1개는 그 작업 환경에서만 실패), 실제 엔트리 파일로는 PR CI, 병합 뒤 `main` 로컬 `check`(로직 169). 전체 E2E 미실행.
- **#148·#149 햄스터S 자율주행 실습 3 난이도 조정** (12/4): `line-diy`를 `선 따라가기`를 유지하는 중급 미션 ‘보물 3개 연속 찾기’(속도 1~8·2회 이상 반복·보물 정지·LED/소리·치움 대기·LED 끄기)로 개편하고 기존 바퀴 속도 풀이는 `gradeLineDiyLegacy`로 호환 유지, 직접 라인트레이서 도전은 자유 탐구(`line-free`)로 옮겼습니다([PRD §4.1.8](PRD.md#418-정규-수업-햄스터s-보물찾기-자율주행)). #149에서 `stop_repeat` 제외·알림 뒤 치움 대기·LED 끄기 순서 검증을 보강했습니다. 검증: `check`(scope 56·로직 164), `build`, 선별 E2E(`hamster-line.spec.ts` 5·`teacher-lesson-preview.spec.ts` 5), 슬라이드 Chromium 0오류, #148 main CI·공개 확인(`3406b07`), #149 PR CI(`90209fe`). 전체 E2E 미실행·실기기 미확인.
- **#147 학교 시간표 갱신 복구** (12/4): 컴시간이 POST 요청·암호문 숫자·무작위 함수/변수/항목 이름으로 바꿔 `TIMETABLE_PROTOCOL` 단계에서 멈추던 문제를 고쳤습니다. 이름 대신 화면 코드의 사용 자리에서 읽고, 같은 값이 다르게 읽히면 실패합니다([DEVELOPMENT §4.4](DEVELOPMENT.md#학교-시간표-연동)). 검증: `check`(로직 164, 새 검사 2), `timetable.spec.ts` 4 통과, 저장소 함수 실제 컴시간 실행(1회 GET 1·POST 3, 2주 11개 반 44건), 독립 검토·자동 리뷰 반영, PR CI. 전체 E2E 미실행·운영 예약 실행 미확인.
- **#146 햄스터S 자율주행(`hamster-line`)·로봇 120초** (12/2, 후속 `a065218`): 교차점 없는 트랙 4미션(`line-measure`·`line-treasure`·`line-diy`·`line-free`), 120초 제한, 개념·퀴즈(3·5번 시각화·5번 되먹임 제어 판독)·`.quizCodeGroup` 배치, 엔트리 4.0.23 색 힌트 칩(명암비 4.5:1), 창 맞춤 슬라이드·A4/A3 트랙([`teaching-materials/hamster-line/`](../teaching-materials/hamster-line/README.md))을 반영했고([PRD §4.1.8](PRD.md#418-정규-수업-햄스터s-보물찾기-자율주행)), `a065218`로 보물찾기 반복 검사·`params` 가드를 보완했습니다. 검증: `check`(scope 56·로직 162), `build`, 선별 E2E(`hamster-line.spec.ts` 5·`ui-workspace-refinement.spec.ts` 7 포함), 슬라이드·트랙 Chromium 0오류, PR/main CI. 전체 E2E 미실행·실기기 미확인.

## 다음에 이어갈 작업

1. **햄스터S(#122·#133·#146·#151):** 교사 PC Chrome·`robot-go` 11/27 확인. 미확인: 학생 PC·Edge·웨일, 센서/LED/소리, 새 블록 24종(집게·포트 부품 필요), 말판 [실기기 확인](../teaching-materials/hamster-board/README.md#수업-전-실기기-확인), 자율주행 [실기기 확인](../teaching-materials/hamster-line/README.md#수업-전-실기기-확인)(바닥 센서·15mm 트랙·보물 정지·속도 3~5·치움 대기·LED 끄기·120초). 반려 로봇 [실기기 확인](../teaching-materials/hamster-pet/README.md#수업-전-실기기-확인)(근접 센서 숫자·기준값 30·바퀴 10/40은 미실측 예시라 재서 문구 교체, 이 수업이 햄스터S 마지막인지와 정리 슬라이드 예고 문구 미정).
2. **수행평가 운영:** 3차 수행평가 전 반별 `수행평가` CSV 저장(앱 미저장). 2단계는 필요 시만([보관 계획](archive/cs-class/2026-10-30-assessment-plan/assessment-portfolio.md) 5절).
3. **함수 후속(#145·#150):** 학생 PC 키보드 ✕ 삭제 시 확인창 함수명, #150의 학생 PC·Edge·웨일 실기기 미확인.
4. **저장 응답 유실 충돌 안내(11/6):** 사용자 보류(미착수). [진단·수정안](reference/2026-11-06-save-conflict.md).
5. **2027학년도 전환(10/27):** [검토 기록](reference/2026-10-27-school-year-reuse.md)(미구현, 연말 예정).
6. **저장소 점검 잔여(11/24):** 교사 PC 시계 의존(첫 입장 남은 시간·활동 인원), 교사 실행 화면 미사용 코드·중복, `main` 범위 조회 실패 시 스모크 실행 설계([DEVELOPMENT §3.2](DEVELOPMENT.md#검증)) 재검토.
7. **문서 점검 후속(11/29):** 강사 안내 PDF와 #131 이후 화면 대조·재생성, 기본 포커스 색 통일(`#83A9F5` 흰 바탕 약 2.3:1→3:1 미달, [DESIGN §3](DESIGN.md#3-공통-컴포넌트-명세-global-components)).
8. 터치·화면 읽기·200% 확대·프린터 등 미사용 항목은 쓸 때 [첫 수업 확인](FIREBASE_SETUP.md#첫-실제-수업-확인-순서)으로 점검.

## 남은 한계와 다음 결정

- **전체 E2E:** GitHub 마지막 성공 12/1 #142 `96cd16d`(524 통과·14 건너뜀, 3묶음 첫 전체 실행), `main`은 10/18 `7264de7`. Firebase 5xx·차단 응답 E2E 없음(#44).
- **검사 불안정:** `main` CI `programming-classroom`·`conditionals` 10초 대기, 로컬 `programming-classroom`·`flowchart-auto-completion`·`review-flowchart` 빈 기호·`guest-login`·`student-ui` 첫 화면·`manual-save-entry` 재실행 통과 이력(원인 미확정, 반복 시 [대기 기준](DEVELOPMENT.md#34-디버깅-및-flaky-방지-원칙) 점검). #145가 거짓 미저장 한 원인을 고쳤으나 `manual-save-entry` 동일 원인 여부는 미확인.
- **로그인 제한(#117):** 한도 내 쓰기 비용·공용 IP 잠김 잔존(방화벽 미적용). `csRateLimits`·`csGoogleExchanges` 보관 기간·정리 작업 없음.
- **의존성:** 11/24 `npm audit` 42건(critical 0, 운영 12건). 운영 high는 `@grpc/grpc-js`(GHSA-m9gg-hp2v-232j, 서버 `firebase-admin`만 Firestore 사용해 해당 없음)뿐.
- **Firestore 무료 한도:** 10/21 두 반(엔트리) 읽기 약 3만·쓰기 약 1.4만(저장·채점만 반당 쓰기 약 1천)이라 일일 무료 읽기 5만 내 미보장.
- **Vercel 무료 한도:** 30일 CDN·함수 각 1M, Active CPU 4h(11/2 94% 도달로 조회 간격 연장, #101). 11/30 연결 도구로 합계 미조회→대시보드 Usage 확인, 부족 시 Pro(10M 월 $20, [정액 CDN](https://vercel.com/docs/pricing/flat-rate-cdn)) 검토. `/_next/static` 분리 금지(버전 어긋나면 전체 중단). [Hobby 안내](https://vercel.com/docs/plans/hobby)는 한도 초과 시 30일 뒤 복구만 적고 정지 여부 미기재.
- **수행평가 조회:** `진행률 불러오기` 1회 학생×수업 수 읽기(30명×30수업≈900건, 미실측). 작품 복제 미탐지, 학업성적관리규정·Firefox CSV 미확인.
- **수업 누적:** 대시보드 응답에 엔트리 원문이 실려 수업 수십 개 시 수 MB 가능→그때 진도 판정 필드만 축소.
- **학생 UX 보류(#131):** 배지 기준·저장 버튼 모양 선생님 결정 보류, #131 로그인 후 화면 미확인.
- **복습 확인 결정(#46):** 학생 화면은 저장·재접속 전까지 교사 결정을 못 받고, 그 전 재요청은 결정 메시지 덮어씀.
- **손들기:** 일시 중지. 재개는 [PRD §5.5](PRD.md#설정과-손들기)·[인덱스 배포](FIREBASE_SETUP.md#firestore-규칙인덱스ttl-배포), 재개 전 오래된 대기 요청 기준 확정.
- **엔트리 작업실:** 저작권 가이드 PDF 미독, 공개 요약(CC BY-NC 2.0·학교 수업 허용·출처 표시)만 확인(#58).
- **화면:** 821px 부근 헤더 저장 문구 줄바꿈 시 높이 약 100px. 320px 무대 아래 버튼 우측 여백 일부 가림, 실기기 미확인(#43).
- **학습 경험 후속:** 조건 수업 개념 흐름 미수정 결정(10/28 사용자). 제외 항목·5단계·복습 정답 위치(사용자 결정)는 [계획 §14](archive/cs-class/2026-10-24-completed-plans/learning-experience.md#14-제외와-이유).
- **학교 시간표:** 컴시간 11~12월 3회 변경(#115·#119·#147), 실패가 일정 화면에만 보이고 서버 실패 단계 미기록→실패 원인 기록·교사 대시보드 알림 검토(미착수). 로컬 합성 서버는 옛 평문 형식이라 현 요청 경로는 로직·실컴시간 1회로만 확인. 나이스 API 학교 미갱신으로 미사용(11/13 사용자).
- **학교 식별 정보:** 현행 문서만 일반화(#91), 학교명은 코드·시간표 카드·Git 기록 잔존([계획 §7](archive/cs-class/2026-10-27-completed-plans/generalize-school-identity.md#7-남는-위험)).
- **엔트리 학생 변수(#88):** 변수 사용 뒤 이전 버전 복원 시 작품 읽기 불가(원문 보존)→수정 반영으로 해결.

## 과거 기록

과거 릴리스·검증·운영 세부는 [HANDOFF 압축 전 원문(10/18)](archive/cs-class/2026-10-18-before-handoff-compact/HANDOFF.md)과 [보관함 목록](archive/README.md)에 있습니다(보관 원문의 '현재'·'승인'·'다음 행동'은 당시 문맥).
