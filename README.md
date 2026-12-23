<div align="center">

<a href="https://cs-class-donghyunt.vercel.app"><img src="src/app/icon.svg" width="72" alt="CS Class 로고"></a>

# CS Class

**즐거운 정보 교실** · 설치 없이 브라우저로 시작하는 중학교 정보 수업<br>
A browser-based classroom for middle-school informatics: learn, check, then build with blocks.

[사이트 열기](https://cs-class-donghyunt.vercel.app) · [어떤 수업인가요](#어떤-수업인가요) · [직접 실행해 보기](#직접-실행해-보기) · [문서](#문서)

[![CI 검사 상태](https://github.com/DonghyunT/cs-class/actions/workflows/verify.yml/badge.svg?branch=main)](https://github.com/DonghyunT/cs-class/actions/workflows/verify.yml)

</div>

<p align="center">
  <img src="docs/readme/concept.png" width="31%" alt="개념 화면: 왼쪽에 개념 목록, 오른쪽에 관찰 질문과 프로그래밍·프로그래밍 언어의 뜻">
  <img src="docs/readme/quiz.png" width="31%" alt="퀴즈 화면: 엔트리 블록과 파이썬 코드를 나란히 보여 주고 무엇이 달라지는지 고르는 문항과 보기">
  <img src="docs/readme/practice.png" width="31%" alt="실습 화면: 엔트리 작업실의 무대와 블록 목록, 시작하기 블록 아래에 방향·이동 블록을 조립한 모습">
</p>
<p align="center"><sub>정규 수업은 모두 개념 → 퀴즈 → 실습 순서입니다. 화면은 내 컴퓨터에서 켠 연습용 데모의 가상 계정으로 찍었습니다.</sub></p>

> **In English.** CS Class is a web classroom for a Korean middle-school informatics course. Each regular lesson goes concept → quiz → hands-on practice: students assemble block programs in an in-browser [EntryJS](https://playentry.org/) workspace and a server grader checks the result. Teachers release lessons, follow each class's progress and review submitted work, with no software to install on school PCs (robot lessons also need the robot and its USB dongle). Accounts are issued by the teacher, so the live site shows only its public pages; to try it, [run it locally](#직접-실행해-보기) and use the guest buttons. Built with Next.js, Firebase and EntryJS. The interface and the documents are in Korean.

## 어떤 수업인가요

프로그램을 설치하지 않고 브라우저만 열면 되는 정보 교실입니다.

- **누가 쓰나요:** 한 학교의 정보 수업 학생과 교사입니다. 계정은 교사가 발급하고 일반 가입은 없어서, 운영 사이트에서는 로그인 전에 소개 화면과 독립 자료(복습 게임 등)만 볼 수 있습니다. 직접 눌러 보려면 [직접 실행해 보기](#직접-실행해-보기)의 게스트 계정을 쓰세요.
- **어떻게 배우나요:** 정규 수업은 모두 개념 → 퀴즈 → 실습 세 단계입니다(선택 복습은 활동마다 구성이 다릅니다). 차시 번호가 아니라 활동 주제로 수업을 엽니다.
- **학교 PC에 맞췄나요:** 공용 컴퓨터를 전제로 만들었습니다. 학생 답안은 브라우저에 영구 보관하지 않고, 학생이 저장 버튼을 누를 때와 채점·제출 같은 정해진 때에만 서버에 저장하며, 교사는 반별 진도를 확인합니다.

### 수업 종류

- **정규 수업:** 브라우저 안 EntryJS 작업실에서 미션을 블록으로 조립·실행하고, 서버 채점을 통과한 뒤 학생이 직접 제출합니다. 프로그래밍 기초와 조건·반복·함수부터 게임 만들기, 로봇 제어까지 다루며 수업은 계속 추가됩니다. 로봇 수업은 USB 동글로 실제 햄스터S 로봇을 연결합니다.
- **선택 복습(성적 미반영):** 문제 추상화·알고리즘 설계·순서도를 연습하는 활동과 정보 1~3단원 복습 게임입니다. 일부 활동은 Upstage Solar AI를 씁니다.
- **독립 자료:** 로그인 없이 바로 열리는 [축제 복습 게임](https://cs-class-donghyunt.vercel.app/festival-romance.html)과 [교사 도입 수업](https://cs-class-donghyunt.vercel.app/festival-lesson.html), 내려받아 쓰는 [햄스터S 말판 슬라이드와 A4 말판](teaching-materials/hamster-board/README.md)·[햄스터S 자율주행 슬라이드와 보물지도 트랙](teaching-materials/hamster-line/README.md)·[햄스터S 반려 로봇 슬라이드](teaching-materials/hamster-pet/README.md)가 있습니다. 원본과 만드는 방법은 [`teaching-materials/`](teaching-materials/festival-romance/README.md)에 있습니다.

수업별 개념·퀴즈·미션과 완료 기준은 [PRD §4](docs/PRD.md#4-수업-카탈로그-명세), 화면별 기능·한도는 [PRD §5](docs/PRD.md#5-핵심-서비스-기능-요구사항)가 기준입니다. 공개 수업 목록(정규·복습 모두)은 `src/lib/classroom/catalog.ts`의 `RELEASED_LESSONS`입니다.

### 학생 화면과 교사 화면

<table>
<tr>
<td width="50%" valign="top">

**학생**

<img src="docs/readme/student.png" alt="학생 대시보드: 전체 학습 진도 원형 그래프와 이번 수업 카드">

- 정규 수업 합산 진도와 수업별 남은 활동
- 완료 알림과 배지(내 배지), 내 할 일
- 시간표 자동 연동, 우리 반 질문

</td>
<td width="50%" valign="top">

**교사**

<img src="docs/readme/teacher.png" alt="교사 대시보드: 담당 반 선택과 이번 수업 카드, 수업 관리로 가는 버튼">

- 관리자·강사 권한 분리, 이번 수업 지정과 수업 열고 닫기
- 반 진도와 제출 작품 보기·인라인 실행
- 학생 계정 관리(임시 비밀번호·반 공통 첫 입장 코드·명단에서 빼기)
- 학생 기록에 쓰지 않는 실제 수업 미리보기

</td>
</tr>
</table>

## 직접 실행해 보기

### 사전 요구사항
- **Node.js:** 24.12 이상(24.x)
- **Java:** `JDK 21+`. 로컬 에뮬레이터(실제 서버 대신 이 PC에서 실행하는 연습용 Firebase)에 필요하며 설치 방법은 [개발 안내 §1.1](docs/DEVELOPMENT.md#11-시스템-요구사항)에 있습니다.

### 로컬 개발 환경 실행
```powershell
# 1. 내려받기
git clone https://github.com/DonghyunT/cs-class.git
cd cs-class

# 2. 패키지(의존성) 설치와 엔트리 파일 준비
npm ci

# 3. 에뮬레이터(Auth 9099 / Firestore 8080)와 개발 서버 함께 실행
npm run dev:emulator
```

서버가 구동되면 브라우저에서 `http://localhost:3000`으로 접속합니다.
- 로그인 화면 하단의 **게스트 학생**(`21099`) 또는 **게스트 교사** 버튼을 누르면 별도 인증 설정 없이 주요 기능을 바로 체험할 수 있습니다(게스트 교사는 2학년 1~11반 담당).
- Windows PowerShell 환경에서 스크립트 실행이 차단되는 경우 `npm.cmd` 및 `npx.cmd`를 사용합니다.

## 만든 방식

`Next.js 16 (App Router)` · `React 19` · `TypeScript` · `Firebase Auth & Firestore` · `EntryJS 4.0` · `Upstage Solar AI`

1. **저장은 정해진 때만:** 저장 버튼이나 `Ctrl+S`를 눌렀을 때, 그리고 채점·제출처럼 정해진 예외에서만 서버에 저장합니다([예외 목록](docs/PRD.md#학생-수업의-수동-저장-정책)). 자동 저장 타이머는 두지 않고, 저장하지 않고 나가려 하면 세 가지 선택지를 묻는 확인 창이 뜹니다.
2. **학교 공용 PC 보호:**
   - 학생 답안을 평문으로 브라우저 로컬 스토리지에 영구 보관하지 않으며, 로그아웃·자동 로그아웃·계정 전환 때 메모리에 있던 초안도 지웁니다. 브라우저 세션 복원이 있어 공용 PC에서는 로그아웃해야 합니다.
   - 같은 계정은 한 곳에서만 쓸 수 있어 새로 로그인하면 이전 화면은 로그아웃되고, 일정 시간 조작이 없으면 자동으로 로그아웃합니다(시간은 [PRD §6.2](docs/PRD.md#62-세션-및-다중-접속-제어)).
3. **바뀐 곳만 검사:** 바꾼 수업의 E2E와 공통 스모크만 돌립니다([개발 안내 §3](docs/DEVELOPMENT.md#검증)).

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

이 저장소는 AI 코딩 에이전트와 함께 개발해서, 문서 대부분이 에이전트용 작업 지침을 겸합니다. 운영 교사가 직접 보는 문서는 PRD·FIREBASE_SETUP·HANDOFF입니다. 한 주제는 한 문서에만 쓰고 다른 문서는 링크로 가리킵니다(주제별 위치는 [문서 작성 기준](docs/DEVELOPMENT.md#문서-작성-기준)).

| 문서 | 핵심 내용 및 담당 영역 |
| :--- | :--- |
| **[`AGENTS.md`](AGENTS.md)** | AI 에이전트 작업 지침, 핵심 실행 명령, 엄격한 가드레일 (절대 규칙) |
| **[`docs/PRD.md`](docs/PRD.md)** | 확정 제품 요구사항, 수업 카탈로그 규약, 도메인 상태 머신, Non-Goals |
| **[`docs/DESIGN.md`](docs/DESIGN.md)** | 시각 디자인 기준, 시맨틱 색상 토큰, 반응형 기준(820px), LessonShell 명세 |
| **[`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md)** | 로컬 에뮬레이터 설정, 반영 경로·검증, 신규 수업 추가 체크리스트, 데이터 구조, 문서 작성 기준 |
| **[`docs/ENTRY.md`](docs/ENTRY.md)** | 엔트리 작업실·팔레트·실행 감시·채점기 구현과 내부 처리 한도 |
| **[`docs/FIREBASE_SETUP.md`](docs/FIREBASE_SETUP.md)** | Vercel·Firebase 설정, 배포 게이트와 공개 후 확인, 명부·첫 수업 운영, 장애 복구, 운영 환경 현황 |
| **[`docs/HANDOFF.md`](docs/HANDOFF.md)** | 현재 작업 상태, 최근 반영과 검증, 다음 작업, 남은 한계 |

`docs/plans/`에는 진행 중인 작업 계획만 두고, 끝난 계획과 지난 원문은 [`docs/archive/`](docs/archive/README.md)에 보관합니다. `docs/reference/`는 보관 원문·HANDOFF·수업 자료 안내가 가리키는 근거 자료(화면 캡처·날짜 붙은 검토 보고서)입니다.

진행 상황과 남은 작업은 [HANDOFF](docs/HANDOFF.md#다음에-이어갈-작업), 수업 당일 확인 순서는 [첫 실제 수업 확인 순서](docs/FIREBASE_SETUP.md#첫-실제-수업-확인-순서)에 있습니다.

## 저장소 구조

EntryJS 본체는 저장소에 없고 `npm ci`가 `public/entryjs/vendor/`에 내려받습니다(Git 제외). README 화면 캡처는 로컬 데모를 새로 켠 뒤 `node scripts/capture-readme.mjs`를 한 번 실행해 다시 찍습니다.

<details>
<summary>폴더 구조 보기</summary>

```text
cs-class/
├─ README.md              # 프로젝트 소개 및 문서 색인 (대문)
├─ AGENTS.md              # 에이전트 작업 규칙·승인 범위·금지사항
├─ .github/workflows/     # CI 검사(verify.yml)와 main 캐시 저장(cache.yml)
├─ .claude/               # Claude Code 전용 설정
├─ firebase.json 등       # 에뮬레이터·Firestore 규칙·Vercel 배포 설정
├─ src/
│  ├─ app/                # Next.js App Router (페이지 및 서버 API)
│  ├─ components/         # 앱 전체 틀과 공용 조각(복습 수업은 student/review/)
│  │  ├─ home/            # 공개 랜딩 페이지 및 수업 시연
│  │  ├─ ui/              # 버튼, 입력창 등 공통 디자인 컴포넌트 (Base UI)
│  │  ├─ dashboard/       # 공통 대시보드, 개인 할 일, 반 일정
│  │  ├─ student/         # 수업 전용 틀 (LessonShell), 학습 뷰어, 수동 저장 (useWork)
│  │  ├─ teacher/         # 교사 대시보드, 학생 관리, 수업 공개, 미리보기
│  │  ├─ community/       # 우리 반 질문(Q&A)
│  │  ├─ classroom/       # 손들기
│  │  └─ settings/        # 닉네임·비밀번호 설정, 선생님의 학년도·강사 담당 반 관리
│  └─ lib/
│     ├─ classroom/       # 도메인 타입, 진도 측정, 수업 메타데이터, 학년도별 반·계정 ID 규칙
│     └─ server/          # 인증 장부, Firestore 서비스, Q&A 서버 로직
├─ tests/                 # Playwright E2E 검증 및 단위 테스트 스위트
├─ public/entryjs/        # 엔트리 작업실 연결 파일과 공식 오브젝트 그림
├─ public/concepts/       # 개념·퀴즈 화면의 블록 캡처와 햄스터S 일러스트
├─ cloudflare/entry-cdn/  # 엔트리 작업실용 정적 CDN 설정(Cloudflare Workers)
├─ scripts/               # 에뮬레이터 시드, 선별 검증기, 문서 검사, 명부·계정 도구, 엔트리 파일 준비, README 캡처
├─ teaching-materials/    # 독립 수업·복습·안내 자료 (로그인·DB 미사용)
│  ├─ hamster-board/      # 햄스터S 말판 수업 슬라이드와 A4 출력용 말판
│  ├─ hamster-line/       # 햄스터S 자율주행 수업 슬라이드와 출력용 보물지도 트랙
│  ├─ hamster-pet/        # 햄스터S 반려 로봇 수업 슬라이드
│  ├─ festival-romance/   # 학생용 CS 복습 게임과 교사 도입 수업 자료
│  └─ instructor-guide/   # 강사님께 보내는 사이트 사용법 안내서(PDF·HTML)
├─ docs/                  # PRD, DESIGN, DEVELOPMENT, ENTRY 등 핵심 문서
│  ├─ readme/             # 이 README의 화면 캡처
│  ├─ plans/              # 진행 중인 작업 계획 (있을 때만 생기며, 끝나면 보관)
│  ├─ archive/            # 지난 문서 원문 스냅샷 (수정 금지)
│  └─ reference/          # 보관 원문·HANDOFF·수업 자료 안내가 가리키는 근거 자료
├─ outputs/design-review/ # 보관 원문이 가리키는 초기 화면 캡처 (보관용)
└─ archive/               # V1 소스 참고본 (실행·배포 대상 아님, 수정 금지)
```

</details>

## 크레딧과 라이선스

- **타이포그래피:** 본 프로젝트의 한글 기본 서체는 [Pretendard](https://github.com/orioncactus/pretendard) (SIL Open Font License 1.1)를 로컬 패키징하여 사용합니다.
- **학습 도구 엔진:** 정규 프로그래밍 실습은 오픈소스 [EntryJS](https://playentry.org/) 4.0.23을 활용합니다.
- **그림 자료:** `public/entryjs/sprites/`의 엔트리 공식 오브젝트 그림(`library/` 전체와 나무·물뿌리개·흙)은 네이버 커넥트재단의 자료로, 저작자 표시·비영리(CC BY-NC 2.0) 조건에 따라 교육 목적으로만 씁니다(`library/`의 [출처 안내](public/entryjs/sprites/library/NOTICE.md)).
- **라이선스:** 수업 운영 과정을 보여 주려고 공개해 둔 저장소이며, 오픈소스 라이선스를 두지 않았습니다. 이 저장소의 코드와 수업 자료를 가져다 쓰거나 다시 배포하려면 작성자의 허락이 필요합니다. 함께 들어 있는 서체·그림 자료와 설치할 때 내려받는 EntryJS는 각자의 라이선스를 따릅니다.<br>
  No open-source license: all rights reserved. Bundled third-party materials (the Pretendard font, Entry object art) and the EntryJS package downloaded at install time keep their own licenses.
