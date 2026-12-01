<div align="center">

<img src="src/app/icon.svg" width="72" alt="">

# CS Class

**즐거운 정보 교실** · 설치 없이 브라우저로 시작하는 중학교 정보 수업<br>
A browser-based classroom for middle-school informatics: learn, check, then build with blocks.

[운영 사이트](https://cs-class-donghyunt.vercel.app) · [어떤 수업인가요](#어떤-수업인가요) · [직접 실행해 보기](#직접-실행해-보기) · [문서](#문서)

[![CI](https://github.com/DonghyunT/cs-class/actions/workflows/verify.yml/badge.svg?branch=main)](https://github.com/DonghyunT/cs-class/actions/workflows/verify.yml)
[![Node.js](https://img.shields.io/badge/Node.js-24-3c873a?style=flat-square)](package.json)

</div>

<p align="center">
  <img src="docs/readme/concept.png" width="32%" alt="개념 화면: 왼쪽에 개념 다섯 개의 목록, 오른쪽에 프로그래밍·프로그래밍 언어·프로그램의 뜻과 관찰 질문">
  <img src="docs/readme/quiz.png" width="32%" alt="퀴즈 화면: 개념을 확인하는 문항과 보기">
  <img src="docs/readme/practice.png" width="32%" alt="실습 화면: 미션 카드와 블록을 조립하는 엔트리 작업실">
</p>
<p align="center"><sub>모든 수업은 개념 → 퀴즈 → 실습 순서입니다. 화면은 로컬 데모의 가상 계정으로 찍었습니다.</sub></p>

> **In English.** CS Class is a web classroom for a Korean middle-school informatics course. Every lesson runs as concept → quiz → hands-on practice, where students assemble block programs in an in-browser [EntryJS](https://playentry.org/) workspace and a server grader checks the result. Teachers open lessons, follow each class's progress and review submitted work, with nothing to install on school PCs. The interface and the documents are in Korean.

## 어떤 수업인가요

프로그램을 설치하거나 환경을 맞추지 않고, 브라우저만 열면 학생은 스스로 문제를 풀고 교사는 수업을 운영할 수 있는 정보 교실입니다.

- **누가 쓰나요:** 중학교 정보 수업의 학생과 교사입니다.
- **어떻게 배우나요:** 모든 수업이 `개념 → 퀴즈 → 실습` 세 단계입니다. 차시 번호가 아니라 활동 주제로 수업을 엽니다.
- **학교 PC에 맞췄나요:** 공용 컴퓨터를 전제로 만들었습니다. 답안을 브라우저 저장소에 남겨 두지 않고, 저장은 자동이 아니라 학생이 저장 버튼을 누를 때 하며, 교사는 반별 진도를 한 화면에서 봅니다.

### 수업 종류

수업별 개념·퀴즈·미션과 완료 기준은 [PRD §4](docs/PRD.md#4-수업-카탈로그-명세), 화면별 기능·한도는 [PRD §5](docs/PRD.md#5-핵심-서비스-기능-요구사항)가 기준입니다. 여기에는 큰 그림만 둡니다.

- **정규 수업:** 브라우저 안 **EntryJS 4.0.23** 작업실에서 미션을 조립·실행하고, 서버 채점을 통과한 뒤 학생이 직접 제출합니다. 공개 수업 목록은 `src/lib/classroom/catalog.ts`의 `RELEASED_LESSONS`입니다. USB 로봇 수업([수업 표](docs/PRD.md#4-수업-카탈로그-명세)의 `추가 블록`이 하드웨어인 수업)은 USB 동글로 실제 로봇(햄스터S)을 연결합니다.
- **선택 복습(성적 미반영):** 문제 추상화·알고리즘 설계·순서도 연구소, 정보 1~3단원 축제 복습 게임. 일부 활동은 Upstage Solar AI와 연동됩니다.

### 학생 화면과 교사 화면

<table>
<tr>
<td width="50%" valign="top">

**학생**

<img src="docs/readme/student.png" alt="학생 대시보드: 전체 학습 진도 원형 그래프, 이번 수업 카드, 수업별 진도와 일정">

- 정규 수업 합산 진도와 수업별 남은 활동
- 완료 알림과 배지(`내 배지`), 내 할 일
- 시간표 자동 연동, 우리 반 질문
- 손들기 운영 여부는 [PRD §5.5](docs/PRD.md#설정과-손들기)를 따릅니다

</td>
<td width="50%" valign="top">

**교사**

<img src="docs/readme/teacher.png" alt="교사 대시보드: 담당 반 선택, 이번 수업 카드, 교사가 확인할 일과 다가오는 일정">

- 관리자·강사 권한 분리, 이번 수업 지정과 수업 열고 닫기
- 반 진도와 제출 작품 보기·인라인 실행
- 학생 계정 관리(임시 비밀번호·반 공통 첫 입장 코드·명단에서 빼기)
- 학생 기록에 쓰지 않는 실제 수업 미리보기

</td>
</tr>
</table>

## 직접 실행해 보기

### 사전 요구사항
* **Node.js:** `24.x` 중 24.12 이상
* **Java:** `JDK 21+`. 로컬 에뮬레이터(실제 서버 대신 이 PC에서 실행하는 연습용 Firebase)에 필요하며 설치 방법은 [개발 안내 §1.1](docs/DEVELOPMENT.md#11-시스템-요구사항)에 있습니다.

### 로컬 개발 환경 실행
```powershell
# 1. 앱이 쓰는 패키지(의존성) 설치와 엔트리 파일 준비
npm ci

# 2. 로컬 에뮬레이터(Auth 9099 / Firestore 8080)와 개발 서버 동시 실행
npm run dev:emulator
```

서버가 구동되면 브라우저에서 `http://localhost:3000`으로 접속합니다.
* 로그인 화면 하단의 **게스트 학생**(`21099`) 또는 **게스트 교사** 버튼을 누르면 별도 인증 설정 없이 주요 기능을 바로 체험할 수 있습니다(게스트 교사는 2학년 1~11반 담당).
* Windows PowerShell 환경에서 스크립트 실행이 차단되는 경우 `npm.cmd` 및 `npx.cmd`를 사용합니다.

## 만든 방식

`Next.js 16 (App Router)` · `React 19` · `TypeScript` · `Firebase Auth & Firestore` · `EntryJS 4.0` · `Upstage Solar AI`

1. **수동 저장 체계 (Manual Save):** 저장 버튼·`Ctrl+S`와 [PRD §3.2](docs/PRD.md#학생-수업의-수동-저장-정책)의 명시적 예외(채점·제출·AI 요청·손들기 등)에서만 서버에 보관하고 debounce 자동 저장을 두지 않으며, 미저장 이탈은 3선택 모달로 막습니다.
2. **학교 공용 PC 보안 및 세션 격리:**
   - 평문 학생 답안을 브라우저 로컬 스토리지에 영구 보관하지 않으며, 로그아웃·자동 로그아웃·계정 전환 시 메모리 초안을 지웁니다. 브라우저 세션 복원이 있어 공용 PC에서는 로그아웃해야 합니다.
   - 동일 계정의 다중 동시 접속을 전면 차단(단일 세션 강제)하며, 무활동 시 자동 로그아웃됩니다(시간은 [PRD §6.2](docs/PRD.md#62-세션-및-다중-접속-제어)).
3. **선별 검증 (Scoped CI):** 바꾼 수업의 E2E와 공통 스모크만 돌립니다([개발 안내 §3](docs/DEVELOPMENT.md#검증)).

<details>
<summary>저장 흐름 구조도</summary>

```mermaid
flowchart LR
    subgraph Client ["Client (Browser)"]
        Work["useWork (State Hook)"]
        Draft["Memory Draft (No plain localStorage)"]
        Guard["Navigation Guard (3 Options)"]
    end

    subgraph Server ["Server (Next.js & Firebase)"]
        API["/api/classroom/work (OCC Revision)"]
        Auth["Single Session & Auto Logout"]
        DB[(Firestore DB)]
    end

    Work -->|Save Button / Ctrl+S| API
    Work -.->|Unsaved Leave| Guard
    API -->|Optimistic Locking| DB
    Auth -->|Idle Timeout| DB
```

</details>

## 문서

한 주제는 한 문서에만 쓰고 다른 문서는 링크로 가리킵니다(주제별 위치는 [문서 작성 기준](docs/DEVELOPMENT.md#문서-작성-기준)).

| 문서 | 핵심 내용 및 담당 영역 | 대상 독자 |
| :--- | :--- | :--- |
| **[`AGENTS.md`](AGENTS.md)** | AI 에이전트 작업 지침, 핵심 실행 명령, 엄격한 가드레일 (절대 규칙) | 모든 AI 에이전트 |
| **[`docs/PRD.md`](docs/PRD.md)** | 확정 제품 요구사항, 수업 카탈로그 규약, 도메인 상태 머신, Non-Goals | 선생님(제품 결정)·에이전트 |
| **[`docs/DESIGN.md`](docs/DESIGN.md)** | 시각 디자인 기준, 시맨틱 색상 토큰, 반응형 기준(820px), LessonShell 명세 | 에이전트(화면 작업) |
| **[`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md)** | 로컬 에뮬레이터 설정, 반영 경로·검증, 신규 수업 추가 체크리스트, 데이터 구조, 문서 작성 기준 | 에이전트 |
| **[`docs/ENTRY.md`](docs/ENTRY.md)** | 엔트리 작업실·팔레트·실행 감시·채점기 구현과 내부 처리 한도 | 에이전트(엔트리 작업) |
| **[`docs/FIREBASE_SETUP.md`](docs/FIREBASE_SETUP.md)** | Vercel·Firebase 설정, 배포 게이트와 공개 후 확인, 명부·첫 수업 운영, 장애 복구, 운영 환경 현황 | 선생님(운영 승인·콘솔 작업)·에이전트 |
| **[`docs/HANDOFF.md`](docs/HANDOFF.md)** | 현재 작업 상태, 최근 반영과 검증, 다음 작업, 남은 한계 | 선생님·다음 에이전트 |

`docs/plans/`에는 진행 중인 작업 계획만 두고, 끝난 계획과 지난 원문은 [`docs/archive/`](docs/archive/README.md)에 보관합니다. `docs/reference/`는 보관 원문과 HANDOFF가 가리키는 근거 자료(화면 캡처·날짜 붙은 검토 보고서)입니다.

선생님이 직접 할 일은 [HANDOFF의 다음 작업·남은 한계](docs/HANDOFF.md#다음에-이어갈-작업), 수업 당일 순서는 [첫 실제 수업 확인 순서](docs/FIREBASE_SETUP.md#첫-실제-수업-확인-순서)에 있습니다. 교사 도입 수업(`/festival-lesson.html`)과 학생용 CS 복습 게임(`/festival-romance.html`, 수업 화면에서는 복습 `review-festival`) 자료는 [내일, 축제에서 만나](teaching-materials/festival-romance/README.md)를 참고하세요. 독립 HTML 완성본과 수정 소스가 함께 있습니다.

## 저장소 구조

```text
cs-class/
├─ README.md              # 프로젝트 소개 및 문서 색인 (대문)
├─ AGENTS.md              # 에이전트 작업 규칙·승인 범위·금지사항
├─ .github/workflows/     # CI 검사(verify.yml)와 main의 설치·빌드 캐시 저장(cache.yml)
├─ src/
│  ├─ app/                # Next.js App Router (페이지 및 서버 API)
│  ├─ components/         # 앱 전체 틀과 공용 조각은 바로 아래에 둠(복습 수업은 student/review/)
│  │  ├─ home/            # 공개 랜딩 페이지 및 수업 시연
│  │  ├─ ui/              # 버튼, 입력창 등 공통 디자인 컴포넌트 (Base UI)
│  │  ├─ dashboard/       # 공통 대시보드, 개인 할 일, 반 일정
│  │  ├─ student/         # 수업 전용 틀 (LessonShell), 학습 뷰어, 수동 저장 (useWork)
│  │  ├─ teacher/         # 교사 대시보드, 학생 관리, 수업 공개, 미리보기
│  │  ├─ community/       # 우리 반 질문(Q&A)
│  │  ├─ classroom/       # 손들기
│  │  └─ settings/        # 닉네임·비밀번호 설정
│  └─ lib/
│     ├─ classroom/       # 도메인 타입, 진도 측정, 수업 메타데이터
│     └─ server/          # 인증 장부, Firestore 서비스, Q&A 서버 로직
├─ tests/                 # Playwright E2E 검증 및 단위 테스트 스위트
├─ public/entryjs/        # EntryJS 4.0.23 편집기 및 브라우저 정적 자산 (sprites/library: 엔트리 공식 오브젝트 묶음)
├─ public/concepts/       # 개념·퀴즈 화면의 엔트리 블록 캡처와 햄스터S 개념 일러스트
├─ cloudflare/entry-cdn/  # 엔트리 작업실(라이브러리·브리지·그림)을 올리는 Cloudflare Workers 정적 CDN 설정(절차는 FIREBASE_SETUP)
├─ scripts/               # 에뮬레이터 시드, 선별 검증기, 문서 검사 스크립트, README 화면 캡처(capture-readme.mjs)
├─ teaching-materials/    # 독립 수업·복습·안내 자료 (로그인·DB 미사용)
│  ├─ hamster-board/      # 햄스터S 말판 수업의 개념 설명 슬라이드와 A4 출력용 말판(각 한 파일, 인터넷 불필요)
│  ├─ festival-romance/   # 학생용 CS 복습 게임(build.cjs가 public/festival-romance.html 빌드; public/festival-lesson.html은 원본 3차시 교사 자료 보존)
│  └─ instructor-guide/   # 강사님께 보내는 사이트 사용법 안내서(PDF와 원본 HTML, 캡처·PDF 다시 만들기 스크립트)
├─ docs/                  # PRD, DESIGN, DEVELOPMENT, ENTRY, FIREBASE_SETUP, HANDOFF 핵심 문서
│  ├─ readme/             # 이 README의 화면 캡처 (로컬 데모를 켜고 node scripts/capture-readme.mjs로 다시 찍음)
│  ├─ plans/              # 진행 중인 작업 계획 (필요할 때 만들고, 끝나면 보관)
│  ├─ archive/            # 지난 문서 원문 스냅샷 (수정 금지)
│  └─ reference/          # 보관 원문·HANDOFF가 가리키는 근거 자료
├─ outputs/design-review/ # 보관 원문이 가리키는 초기 화면 캡처 (수정 금지)
└─ archive/               # V1 최신 소스 참고본 (실행·배포 대상 아님, 수정 금지)
```

## 크레딧과 라이선스

* **타이포그래피:** 본 프로젝트의 한글 기본 서체는 [Pretendard](https://github.com/orioncactus/pretendard) (SIL Open Font License 1.1)를 로컬 패키징하여 사용합니다.
* **학습 도구 엔진:** 정규 프로그래밍 실습은 오픈소스 [EntryJS](https://playentry.org/) 4.0.23을 활용합니다.
* **라이선스:** 수업 운영 과정을 보여 주려고 공개해 둔 저장소이며, 오픈소스 라이선스를 두지 않았습니다. 이 저장소의 코드와 수업 자료를 가져다 쓰거나 다시 배포하려면 작성자의 허락이 필요합니다. 함께 들어 있는 서체·EntryJS 같은 외부 자료는 각자의 라이선스를 따릅니다.<br>
  No open-source license: all rights reserved. Bundled third-party materials keep their own licenses.
