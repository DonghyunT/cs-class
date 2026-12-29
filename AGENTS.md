# CS Class — 프로젝트 지침

중학교 정보 수업에서 학생과 교사가 실제로 사용하는 Next.js·TypeScript·Firebase Auth·Firestore 기반 운영 서비스입니다. GitHub 저장소는 공개이며 `main`은 Vercel 운영 배포에 연결됩니다.

## 개발 및 검증

- 설치는 `npm ci`, 로컬 실행은 `npm run dev:emulator`입니다. 개발·테스트는 `demo-cs-class`와 에뮬레이터(Auth 9099, Firestore 8080)만 사용합니다. 요구 버전과 PC별 문제 해결은 [DEVELOPMENT §1](docs/DEVELOPMENT.md#다른-pc에서-시작)을 따릅니다.
- `npm run dev`는 개발·테스트에 쓰지 않습니다. 운영 연결이 설정된 PC에서는 로그인만 해도 실제 세션이 바뀌고 저장·제출하면 운영 기록이 바뀝니다([서버 설정](docs/FIREBASE_SETUP.md#다른-pc의-서버-설정)).
- 기본 검사는 `npm run check`, 빌드는 `npm run build`, 선별 E2E는 `npm run test:e2e:scope`(에뮬레이터 실행 중이면 `npm run test:e2e:scope:running`)입니다. 변경 경로별 검사 범위는 [DEVELOPMENT §3](docs/DEVELOPMENT.md#검증)을 따릅니다.
- 선별 도구가 `full`로 멈추고 전체 E2E 승인이 없으면 [검사 파일을 직접 고릅니다](docs/DEVELOPMENT.md#미분류-파일-로컬-검사).
- 전체 E2E는 `npm run test:e2e`, `--full`, 파일을 지정하지 않은 `npm test`·`npm run test:e2e:running`·`npx playwright test`, GitHub 전체 E2E 수동 실행을 말합니다. Playwright에 직접 전달되는 `--list` 조회(`npx playwright test --list` 등)와 `npm run test:review`는 제외합니다.
- 문서만 변경하면 `node scripts/check-docs.mjs`와 `git diff --check origin/main`만 실행합니다.

## 핵심 설계 원칙

- 학생 작업은 수동 저장이 원칙입니다. `LessonWorkspace`가 만든 [useWork](src/components/student/use-work.ts)의 `controller`를 받아 쓰고, 수업별 저장 로직이나 자동 저장 타이머를 추가하지 않습니다.
- 브라우저의 Firestore 직접 접근은 거부하며 서버 API가 학년도·역할·담당 반 권한을 강제합니다. 인증·조회·저장 변경 시 이 경계를 유지합니다.
- Firestore 규칙·인덱스는 Vercel 배포와 별도로 적용합니다. 새 복합 인덱스의 누락은 에뮬레이터에서 드러나지 않으므로 병합 전에 [배포 절차](docs/FIREBASE_SETUP.md#firestore-규칙인덱스ttl-배포)를 따릅니다.
- 신규 수업은 종류와 관계없이 [추가 체크리스트](docs/DEVELOPMENT.md#신규-수업-추가-및-선별-검증-연동-체크리스트)를 따릅니다.

## 검증 및 배포 규칙

[반영 경로](docs/DEVELOPMENT.md#위험도별-반영-경로)에 따라 PR 또는 `main` 직접 push를 선택합니다. 애매하면 PR 경로입니다.

**묻지 않고 하는 일**

- 요청 수행에 필요한 읽기 전용 확인: CI·PR·배포 상태, Vercel 프로젝트 설정(환경변수는 이름·대상 환경만), 운영 비로그인 화면·익명 API 응답, [운영 오류 조사](docs/FIREBASE_SETUP.md#운영-오류-조사읽기-전용)의 런타임 로그
- 요청받은 변경 작업에 필요한 로컬 개발·검증(전체 E2E 제외), 작업 브랜치의 커밋·push, 해당 PR 생성·설명 갱신. 로컬 작업만 요청받으면 원격에 반영하지 않습니다.

**먼저 묻는 일**

현재 대화에서 사용자가 대상과 범위를 명시적으로 요청하거나 승인한 경우에만 수행합니다.

- `main` 직접 커밋·push, PR 병합, 강제 push, 원격 브랜치 직접 삭제
- 전체 E2E
- 위 허용 범위 밖의 운영 조회, 운영 Firestore·Auth 접근(명부 스크립트 `plan` 포함), 명부 등록·학년도 전환 등 운영 데이터·계정 변경
- Firebase·Vercel 설정 변경, 규칙·인덱스 배포, 재배포·Promote·Rollback·배포 게이트 변경
- 유료 외부 API 실제 호출(Upstage Solar 등, 횟수·범위 지정)
- Preview 생성(먼저 제안하지 않고 사용자가 요청할 때만)

**승인 범위**

- 시작할 때 알 수 있는 승인 항목(`main` 반영 범위, [권하는 기준](docs/DEVELOPMENT.md#전체-e2e를-권하는-기준)에 해당하는 전체 E2E 등)은 함께 묻되, 답을 기다리며 멈추지 않고 허용 범위의 일을 계속합니다. 이미 승인한 범위는 다시 묻지 않습니다.
- `main` 반영 승인이 없으면 직접 push 대상도 작업 브랜치에 push하고 PR로 남깁니다(로컬 작업만 요청받은 경우 제외). 이전 대화·HANDOFF·보관 문서의 승인 기록은 새 승인이 아닙니다.
- 병합 승인에는 [공개 후 확인](docs/FIREBASE_SETUP.md#ci와-운영-공개)과 해당 PR 설명에 결과를 기록하는 일이 포함됩니다. 추가 `main` push와 운영 변경은 승인받은 범위에서만 수행합니다.
- `main`의 GitHub `app` 검사 성공이 운영 배포 조건입니다. `[skip ci]` 사용과 승인 없는 배포 게이트 변경·우회를 금지합니다.

## 절대 금지 사항 (Strict Guardrails)

- 실제 학생 정보·비밀값을 코드·테스트·로그·채팅·저장소 문서·커밋에 노출하지 않습니다. 공개 저장소이므로 push 전 변경 내용을 확인합니다. `private/`의 명부·발급·백업 자료는 요청받은 운영 업무에 필요한 범위에서만 처리합니다.
- 환경변수 값을 출력하거나 복호화하지 않습니다. 운영 로그는 [허용된 진단 필드](docs/DEVELOPMENT.md#실패-진단과-오류-번호)만 공유합니다.
- 운영 환경에서 테스트·검증은 조회만 합니다. 로그인·저장이 필요한 운영 확인은 사용자에게 절차를 안내합니다. 운영 DB에 테스트 시드·합성 데이터를 넣지 않으며, 서비스용 [운영 체험 계정](docs/PRD.md#운영-테스트-계정)은 별도 사용자 승인으로만 추가합니다.
- `archive/`의 V1 소스와 `docs/archive/`는 참고용이며 현재 기준이 아닙니다. 보관 원문을 변경하지 않습니다. 목록 파일(`docs/archive/README.md`, `docs/archive/manifest.json`)은 스냅샷 추가·갱신일 변경·깨진 경로 수정만 허용합니다.

## 작업별 참조 문서 (Index)

작업과 관련된 절부터 읽고 필요에 따라 범위를 넓힙니다.

| 주제 | 기준 문서 |
|---|---|
| 제품 정책·수업 구성·저장·접근 권한 | [PRD](docs/PRD.md) |
| 화면 구성·상호작용·접근성·반응형 | [DESIGN](docs/DESIGN.md) |
| 개발환경·반영 경로·검증·구현 계약 | [DEVELOPMENT](docs/DEVELOPMENT.md) |
| 엔트리 작업실·팔레트·실행·채점 | [ENTRY](docs/ENTRY.md) |
| Firebase·배포·운영·명부·복구 | [FIREBASE_SETUP](docs/FIREBASE_SETUP.md) |
| 저장소 구조·문서 목록 | [README](README.md) |
| 진행 상황·미완료 작업·남은 한계 | [HANDOFF](docs/HANDOFF.md) |

변경을 시작할 때는 HANDOFF와 `git status`·`git fetch`로 다른 PC·에이전트의 작업을 확인합니다. 단순 질문·조회는 필요한 범위만 확인합니다. 기준 문서와 HANDOFF 갱신은 [DEVELOPMENT §6](docs/DEVELOPMENT.md#문서-작성-기준)을 따릅니다.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
