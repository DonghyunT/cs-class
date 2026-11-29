# 햄스터S 말판 수업(hamster-board) 구현 계획

> 실행 방식: 한 세션에서 직접 구현(ponytail 기준의 가장 작은 변경)한 뒤, Codex 검토자 3명의 QA를 문제가 없을 때까지 반복합니다. 단계는 체크 상자로 표시합니다.

**목표:** 4×4 말판 위에서 햄스터S를 한 칸·한 번씩 움직이며 알고리즘·반복·디버깅을 배우는 정규 엔트리 수업 `hamster-board`와, 수업 때 띄울 인터랙티브 슬라이드를 만듭니다.

**구조:** 기존 `hamster-robot`과 같은 엔트리 수업 틀(개념 5 + 퀴즈 5 + 기본 미션 3 + 자유 탐구 1)을 씁니다. 새로 짜는 것은 말판 계산기(블록 줄을 따라가 도착 칸을 구함), 그 결과로 채점하는 규칙, 미션·개념 화면의 말판 그림 하나입니다. 저장·작업실·연결은 그대로 씁니다.

**기술:** Next.js·TypeScript, EntryJS 4.0.23 작업실(`public/entryjs`), Playwright(로직 검사 포함). 새 패키지 없음.

**기획:** [햄스터봇 신규 수업 3종 기획서](https://claude.ai/artifact/R87X5tvXC3R6tGbXTBdB2Z)의 수업 1.

## 진행 상황 (2026-11-29)

- 과제 1~6 완료. 검증: `npm run check`(단위 155), `npm run build`, 관련 E2E 26개 파일(212 통과·8 건너뜀·1 실패는 목록 갱신 뒤 재실행 통과), 이후 수정마다 `hamster-board`·`hamster-robot`·`lesson-ui-consistency` 재실행. 전체 E2E는 미실행(승인 필요).
- QA: 코드·학생·교사 검토자 3명. 1~4차는 Codex(`gpt-6.2-sol`), Codex 사용 한도 뒤 5차부터는 사용자 결정으로 Claude 검토자. 1~4차는 모두 NOT_SATISFIED, 5~7차는 일부만 SATISFIED였고 지적은 모두 반영했습니다(채점 허점·글·그림·슬라이드·README·화면 폭별 배치). 8차에서 세 명 모두 SATISFIED라 반복을 마쳤고, 그 뒤 사소한 지적 일부와 출력용 말판(`board-print.html`, 사용자 요청)을 더했습니다(이 둘은 QA 회차 밖, PDF 출력·테스트로만 확인). 검토 안내문·회차별 변경 요약은 작업 PC의 임시 폴더에만 있습니다.
- 남은 일: 사용자 검사 → 병합(사용자 승인) → 공개 후 확인 → 이 계획을 보관 스냅샷으로 옮기기. 학교 로봇으로 말판 이동·돌기·연주와 미션별 실행 시간을 확인하는 일은 첫 수업 전에 필요합니다([슬라이드 README](../../teaching-materials/hamster-board/README.md)).

## 공통 제약

- 수업 ID `hamster-board`, 미션 ID `board-path`·`board-avoid`·`board-music`·`board-free`, 개념 ID `mc0`~`mc4`, 퀴즈 ID `mq1`~`mq5`(다른 수업과 겹치지 않음).
- 말판은 교차점 4×4. 열 A~D(왼쪽→오른쪽), 행 1~4(아래→위). 모든 미션은 A1에서 위(북쪽)를 보고 출발합니다.
- 학생에게 보이는 글은 해요체 한국어. 정답(`correct`·`retry`·`explanation`·`why`)은 서버 `lesson-answers.ts`에만 둡니다.
- 실행 15초 제한은 바꾸지 않습니다. 그래서 기본 미션의 정답 경로는 로봇 동작 8개 이하로 짭니다(실기기 시간 미확인).
- 자동 저장 타이머 신설 금지, 새 패키지 금지, 테스트는 `demo-cs-class` 에뮬레이터만.
- 전체 E2E는 사용자 승인 전에는 돌리지 않습니다(선별 E2E만).

## 검토 초점

1. 돌기 블록의 방향 값이 비어 있으면(`null`) 엔트리 기본값인 왼쪽으로, 모르는 값이면 안내 문구로 실패해야 합니다.
2. 반복 횟수가 숫자가 아니거나 음수·소수·20 초과면 멈추지 않고 이유를 알려야 합니다.
3. 한 오브젝트에 시작하기 줄이 둘 이상 있고 둘 다 로봇 블록을 쓰면, 로봇은 한 줄만 따를 수 없으므로 한 줄로 이으라고 알려야 합니다.
4. 중간에 말판 밖으로 나갔다가 돌아와 도착 칸에 서도 통과시키면 안 됩니다(나가는 순간 실패).
5. 기존 `hamster-robot` 미션 채점과 저장된 작품은 그대로여야 합니다(기존 `tests/hamster-robot.spec.ts` 통과).

---

### 과제 1: 말판 계산기와 미션 채점

**파일:**
- 만들기: `src/lib/classroom/hamster-board.ts`
- 고치기: `src/lib/classroom/programming-entry.ts`(미션 4개, `LESSON_MISSIONS`, `FREE_MISSIONS`, `board` 필드), `src/lib/classroom/entry-palette.ts`(`MISSION_BLOCKS`·`UNLISTED`), `src/lib/server/programming-grader.ts`
- 검사: `tests/hamster-board.test.ts`(로직 테스트), `tests/entry-palette.test.ts`(조립 순서 정답 목록)

**인터페이스:**
- 만듦(실제 구현): `type BoardLayout = { start: string; goal?: string; blocked?: readonly string[]; notes?: Record<string, string> }`(칸 이름 문자열, 시작 방향은 항상 위), `spotName(col, row)`, `spotAt(name)`, `simulateBoard(line, layout): BoardRun`
- `BoardRun = { end; moves; notes: { note; at; moves }[]; repeatedMove; adjacentMoves; beepAtEnd; problem? }` — 메시지 문구는 `tests/hamster-board.test.ts`가 기준입니다(처음 계획한 문구에서 QA 중 바뀜).
- `ProgrammingMission`에 `board?: BoardLayout`

- [x] 실패하는 로직 테스트 작성: `board-path`(목표 C3) 통과 2가지 경로, 말판 밖으로 나가면 `"…말판 밖이에요"`, 끝 칸이 다르면 `"햄스터가 B3에서 멈춰요. 도착 칸은 C3이에요."`, 돌기 값 `null`은 왼쪽, 반복 25번은 `"반복 횟수는 20번까지만 확인해요."`, 시작 줄 두 개는 `"한 줄로"` 포함. `board-avoid`(목표 C3, 장애물 A3·B2): 반복 없이 같은 경로면 반복 안내, 장애물을 밟으면 `"B2는 장애물 칸이에요"`, 도착 뒤 삐가 없으면 삐 안내. `board-music`: A1~A4에서 도(4)·레(6)·미(8)·파(9)를 차례로 연주하면 통과, 음이 틀리면 `"A3에서는 미 음을 연주해요."`. `board-free`: 시작 블록 아래 하드웨어 블록 하나면 통과.
- [x] `npx playwright test --config=playwright.logic.config.ts tests/hamster-board.test.ts -g "말판 계산"`이 실패하는지 확인.
- [x] 계산기·미션·허용 블록·채점 구현. 허용 블록: 시작·반복(`repeat_basic`)·`hamsterlite_move_forward_once`·`hamsterlite_turn_once`·`hamsterlite_beep`, 연주 미션만 `hamsterlite_play_note_for` 추가. 탐구는 `robot-free`와 같은 규칙(`explore`+`robot` 미션 공통).
- [x] 같은 명령 통과 확인, `tests/entry-palette.test.ts`에 네 미션 조립 순서 정답 추가 후 `npx playwright test --config=playwright.logic.config.ts` 통과(로직 테스트는 `tests/hamster-board.test.ts`).

### 과제 2: 수업 데이터·정답·목록 등록

**파일:**
- 만들기: `src/lib/classroom/hamster-board-data.ts`, `src/lib/classroom/hamster-board-lesson.ts`
- 고치기: `src/lib/server/lesson-answers.ts`, `src/lib/classroom/catalog.ts`(`LESSONS`·`RELEASED_LESSONS`에서 `hamster-robot` 뒤), `scripts/seed-emulator.mjs`
- 검사: `tests/lesson-feedback.test.ts`, `tests/lesson-navigation.test.ts`, `tests/lesson-answers.test.ts`

- [x] 개념 5개(한 칸·알고리즘·돌기는 방향만·반복으로 줄이기·손으로 디버깅)와 퀴즈 5개를 기획서대로 쓰고, 보기 순서는 `hamster-robot-lesson.ts`의 `SHOWN` 방식으로 섞습니다.
- [x] 목록 순서 테스트를 새 순서로 고치고 `npm run check`의 단위 검사 통과.

### 과제 3: 말판 그림

**파일:**
- 만들기: `src/components/student/board-map.tsx`, `src/components/student/board-map.module.css`
- 고치기: `src/components/student/programming-lesson.tsx`(미션 목표 아래 `mission.board`), `src/components/student/concept-visual.tsx`(`mc0`~`mc4`)

- [x] `BoardMap({ layout, paths?, at?, facing?, caption? })`: SVG 4×4 격자, 출발(햄스터·방향 화살표)·도착 깃발·장애물·음 이름·경로 선. SVG는 `aria-hidden`이고, 미션에서는 `figcaption` 글(출발·도착·장애물·음 칸), 개념 그림에서는 바깥 `figure`의 `aria-label`이 설명합니다. 320px에서 가로로 넘치지 않음.

### 과제 4: 화면 검사와 선별 검증 등록

**파일:**
- 고치기: `tests/hamster-board.spec.ts`(화면 검사), `tests/lesson-smoke.spec.ts`, `scripts/e2e-scope.mjs`, `tests/e2e-scope.test.mjs`

- [x] 개념 그림 5개 표시·넘침 없음, 미션 목표 아래 말판 그림과 설명, `board-path` 정답 검증·제출 저장, 틀린 작품의 끝 칸 안내를 검사합니다.
- [x] `ALL_LESSON_IDS`와 저장·새로고침 복원 블록, `LESSON_MAPPINGS["hamster-board"]`(수업 파일·`board-map.*`·`teaching-materials/hamster-board/**`)을 등록합니다.

### 과제 5: 수업용 인터랙티브 슬라이드

**파일:**
- 만들기: `teaching-materials/hamster-board/slides.html`, `teaching-materials/hamster-board/README.md`

- [x] 한 파일로 열리는 HTML 슬라이드(인터넷 없이 동작): 도입·개념 5·퀴즈(도착 칸 맞히기)·미션 안내·짝 활동·정리. 블록 버튼으로 명령을 쌓아 말판 위 햄스터를 움직이는 체험판, 방향키·클릭 이동, 전체 화면.
- [x] Playwright 스크립트(스크래치)로 모든 슬라이드 스크린샷과 체험판 동작을 확인합니다.

### 과제 6: 문서

- [x] PRD(수업 표·§4.1.7), DEVELOPMENT(미션 목록), README(수업 목록·자료 폴더), HANDOFF(최근 반영·다음 작업: 실기기 확인)를 고칩니다. 끝나면 이 계획을 보관 스냅샷으로 옮깁니다.

### 과제 7: 검증·QA·PR

- [x] `npm run check`, `npm run test:e2e:scope`(에뮬레이터), `npm run build`.
- [ ] Codex(`gpt-6.2-sol`) 검토자 3명(코드·학생·교사)을 읽기 전용으로 돌리고, 모두 SATISFIED가 될 때까지 고치고 다시 검토합니다.
- [x] `feat/hamster-board`를 push하고 PR을 만든 뒤, 병합하지 않고 사용자 검사를 받습니다.
