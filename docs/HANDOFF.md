# 이어갈 작업

갱신: 2026-12-01(Asia/Seoul). [작성 기준](DEVELOPMENT.md#문서-작성-기준)·[주제별 문서](../AGENTS.md).

## 현재 작업 상태

- **운영:** 설정·배포 게이트 상태는 [운영 환경 현황](FIREBASE_SETUP.md#운영-환경-현황)을 봅니다.
- **실제 학생 계정:** 등록 현황과 입장 방식은 [운영 환경 현황](FIREBASE_SETUP.md#운영-환경-현황)에 있습니다. 명부 CSV·등록 직후 백업은 등록 PC의 Git 제외 `private/`에만 있습니다.

## 최근 반영

- **#140 안 쓰는 코드 정리** (12/1): 어디서도 연결되지 않던 초기 데모 화면 `/explore/[id]`(4파일)와 `scripts/measure-public-home.mjs`, 엔트리 파서의 `gradeKey`를 지웠습니다. `src/lib/utils.ts`는 `components.json`이 가리키는 자리라 남겼습니다. 검증: `check`(단위 156), `build`, 지정 E2E 6파일 55 통과, PR CI. 전체 E2E 미실행.
- **#138 복습 수업 작은 버그 4건** (12/1): 순서도 퍼즐 제출이 대기 중인 자유 작품 확인 요청을 취소하지 않고, 순서도 실행기가 글자 500자에서 멈추며, 샌드위치 규칙 해석이 `치즈를 식빵 위에 올려`·`칼에 딸기잼을 발라`·띄어 쓴 `식빵 2`를 한 동작으로 읽고, AI 요청의 부가 기록 실패가 응답을 덮지 않습니다. 검증: `check`(단위 156), 지정 E2E 6파일 57 통과, PR CI. 전체 E2E 미실행. AI 부가 기록 실패 경로는 자동 검사가 없습니다.
- **#137 햄스터S 퀴즈·`mc1` 가독성·경보기 버저 끄기 허용** (11/30): `hamster-robot`·`hamster-board` 퀴즈 10문항에 캡처 6종(`public/concepts/`)·`QuizVisual`을 붙여 코드·그림을 질문과 나누고(`hq5`·`mq5`는 글만, `hq4`는 시작 블록 제외), `mc1`을 비교 상자로 분리했으며 `robot-sensor`에 `버저 끄기` 비노출 허용을 더했습니다. 검증: QA 2회(35건), `check`, `hamster-robot` 8·이전 커밋 `build`·E2E 5파일 37 통과, PR CI 17파일 144 통과·공개 후 확인 완료. 미확인: 전체 E2E·실기기.
- **#136 문서 재편** (11/30): 엔트리 구현을 [ENTRY](ENTRY.md)로, 명부·첫 수업을 [FIREBASE_SETUP](FIREBASE_SETUP.md#실제-학생-명부와-첫-수업)으로, 데이터 구조를 [DEVELOPMENT §4.5](DEVELOPMENT.md#데이터-구조)로 옮기고 [PRD](PRD.md#엔트리-수업-공통) 수업 표를 정리([원문](archive/cs-class/2026-11-30-before-docs-restructure/README.md)·[계획](archive/cs-class/2026-11-30-completed-plans/2026-11-30-docs-restructure.md)). 검증: `check-docs`, 링크·보존 49문장 확인. 전체 E2E 미실행(문서만 변경).
- **#135 문서 중복·낡은 내용 정리** (11/30): 전수조사(11/29)로 DESIGN·PRD·DEVELOPMENT·FIREBASE_SETUP의 중복·어긋남을 정리하고 `private/` 경로 통일, 축제 인계 문서 흡수, 끝난 기록 `docs/reference/` 이동을 마쳤습니다([원문](archive/cs-class/2026-11-30-before-docs-dedupe/README.md)). 검증: `check`(단위 53·155, 축제 61), 문서 검토, PR CI. 전체 E2E 미실행.

## 다음에 이어갈 작업

1. **햄스터S 수업(#122·#133):** 교사 PC Chrome 연결과 `robot-go`는 11/27 확인했습니다. 남은 확인: 학생 PC·Edge·웨일, 센서/LED/소리, 새 블록 24종(집게·포트는 부품 필요), `robot-sensor` 15초 제한 체감, 말판 수업의 [수업 전 실기기 확인](../teaching-materials/hamster-board/README.md#수업-전-실기기-확인).
2. **수행평가 운영:** 세 번째 수행평가 전에 반마다 `수행평가` CSV를 내려받아 보관합니다(앱 미저장). 2단계는 필요할 때만([보관 계획](archive/cs-class/2026-10-30-assessment-plan/assessment-portfolio.md) 5절).
3. **함수 수업 미룬 항목:** 11개째 함수 안내, 머리글 블록 수에 함수 안 블록 포함.
4. **저장 응답 유실 뒤 충돌 안내(11/6):** 사용자가 수정을 미룸(미착수). [진단·수정안](reference/2026-11-06-save-conflict.md).
5. **2027학년도 전환(10/27):** [검토 기록](reference/2026-10-27-school-year-reuse.md) 참고(미구현, 연말 예정).
6. **저장소 점검 남은 항목(11/24):** 교사 PC 시계 의존(첫 입장 남은 시간·활동 인원), 교사 작품 실행 화면의 안 쓰는 코드·중복, `main` 검사 범위 조회에 실패하면 스모크만 도는 설계([DEVELOPMENT §3.2](DEVELOPMENT.md#검증)) 재검토.
7. **문서 점검(11/29) 뒤 남긴 일:** 축제 `assets/`의 PNG 약 63MB(옛 시안과 현재 그림의 원본으로 [이미지 기록](reference/2026-11-23-festival-image-notes.md)이 가리키며, 지울지는 사용자 결정), 강사 안내 PDF와 #131 이후 화면 대조·재생성, CI E2E 병렬화(PR CI 약 20분), 화면 포커스 색 통일(공통 기본 `#83A9F5`가 흰 바탕에서 약 2.3:1로 3:1 미달, [DESIGN §3](DESIGN.md#3-공통-컴포넌트-명세-global-components)).
8. 터치·화면 읽기·200% 확대·프린터처럼 미사용 항목은 쓸 때 [첫 수업 확인](FIREBASE_SETUP.md#첫-실제-수업-확인-순서)으로 봅니다.

## 남은 한계와 다음 결정

- **전체 E2E:** GitHub 마지막 성공은 11/16 #121 브랜치 `9c9e079`(501 통과·14 건너뜀), `main`은 10/18 `7264de7`입니다. 11/24 #127 브랜치 `609ee96`은 510 통과·14 건너뜀·실패 1(#122부터 낡은 배지 검사, 같은 PR에서 고치고 그 검사만 재실행)입니다. Firebase 5xx·차단 응답 E2E는 없습니다(#44).
- **검사 불안정:** `main` CI의 `programming-classroom`·`conditionals` 10초 대기, 로컬의 `programming-classroom`·`flowchart-auto-completion`·`review-flowchart` 빈 기호·`guest-login`·`student-ui` 첫 화면·`manual-save-entry`가 재실행에서 통과한 적이 있습니다(원인 미확정, 반복 시 [대기 기준](DEVELOPMENT.md#34-디버깅-및-flaky-방지-원칙) 점검).
- **로그인 제한(#117):** 한도 안의 쓰기 비용과 공용 IP 잠김은 남았습니다(방화벽 미적용). `csRateLimits`·`csGoogleExchanges`의 보관 기간·정리 작업은 아직 없습니다.
- **의존성:** 11/24 `npm audit` 42건(critical 0, 운영 의존성 12건). 운영 쪽 high는 `@grpc/grpc-js`(GHSA-m9gg-hp2v-232j, 서버 `firebase-admin`만 Firestore를 써서 해당 없음)뿐입니다.
- **Firestore 무료 한도:** 10/21 실제 두 반(엔트리)은 읽기 약 3만·쓰기 약 1.4만이었고 저장·채점만 반당 쓰기 약 1천 회라, 일일 무료 읽기 5만 회 안을 보장하지 않습니다.
- **Vercel 무료 한도:** 30일 합계 CDN 요청·함수 호출 각 1M, Active CPU 4h이며 11/2에는 그 94%까지 써서 조회 간격을 늘렸습니다(#101). 11/30에는 연결 도구로 30일 합계를 얻지 못했으니 대시보드 Usage에서 보고, 부족하면 Pro(10M 단계 월 $20, [정액 CDN](https://vercel.com/docs/pricing/flat-rate-cdn))를 검토합니다. `/_next/static`은 다른 곳에 옮기지 않습니다(두 곳 버전이 어긋나면 전체 중단). [Hobby 안내](https://vercel.com/docs/plans/hobby)는 한도 초과 시 30일 뒤 복구만 적고 정지 여부는 미기재입니다.
- **수행평가 조회:** `진행률 불러오기` 1회에 학생×수업 수만큼 읽습니다(30명×30수업≈900건, 미실측). 작품 복제는 못 잡고, 학업성적관리규정·Firefox CSV는 미확인입니다.
- **수업 누적:** 대시보드 응답에 엔트리 원문이 담겨 수업이 수십 개면 수 MB가 될 수 있으니 그때 진도 판정 필드만 남깁니다.
- **학생 UX 보류(#131):** 배지 기준·저장 버튼 모양은 선생님 결정으로 보류했고, #131의 로그인 뒤 화면은 확인하지 않았습니다.
- **복습 확인 결정(#46):** 학생 화면은 저장·재접속 전까지 교사 결정을 받지 않고, 그 전 재요청은 결정 메시지를 덮습니다.
- **손들기:** 일시 중지 상태입니다. 재개는 [PRD §5.5](PRD.md#설정과-손들기)·[인덱스 배포](FIREBASE_SETUP.md#firestore-규칙인덱스ttl-배포)를 따르고, 재개 전 오래된 대기 요청 처리 기준을 정합니다.
- **엔트리 작업실:** 저작권 가이드 PDF는 미독이며 공개 요약(CC BY-NC 2.0·학교 수업 허용·출처 표시)만 확인했습니다(#58).
- **화면:** 821px 부근에서 헤더 저장 문구 줄바꿈 시 헤더가 약 100px이 됩니다. 320px에서 무대 아래 버튼 우측 여백 일부가 가려지며 실기기 미확인(#43).
- **학습 경험 후속:** 조건 수업 개념 흐름은 다듬지 않기로 했습니다(10/28 사용자). 제외 항목·5단계·복습 정답 위치(사용자 결정)는 [계획 §14](archive/cs-class/2026-10-24-completed-plans/learning-experience.md#14-제외와-이유).
- **학교 시간표:** 컴시간이 11월에 형식을 두 번 바꿨고(#115·#119) 실패가 일정 화면에만 보이므로 실패 원인 기록과 교사 대시보드 알림을 검토합니다(미착수). 나이스 API는 학교 미갱신으로 미사용(11/13 사용자).
- **학교 식별 정보:** 현행 문서만 일반화했고(#91) 학교명은 코드·시간표 카드·Git 기록에 남습니다([계획 §7](archive/cs-class/2026-10-27-completed-plans/generalize-school-identity.md#7-남는-위험)).
- **엔트리 학생 변수(#88):** 변수 사용 뒤 이전 버전 복원 시 작품을 읽지 못하므로(원문 보존) 수정 반영으로 고칩니다.

## 과거 기록

과거 릴리스·검증·운영 세부는 [HANDOFF 압축 전 원문(10/18)](archive/cs-class/2026-10-18-before-handoff-compact/HANDOFF.md)과 [보관함 목록](archive/README.md)에 있습니다. 보관 원문의 '현재'·'승인'·'다음 행동'은 당시 문맥입니다.
