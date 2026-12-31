# 개발 환경 및 엔지니어링 가이드 (Development Guide)

갱신: 2026-12-31(Asia/Seoul). 빠른 실행과 저장소 소개는 [README](../README.md), 에이전트 핵심 행동 지침은 [AGENTS](../AGENTS.md), 기능 요구사항은 [PRD](PRD.md), 엔트리 실습 구현은 [ENTRY](ENTRY.md), 화면 디자인 시스템은 [DESIGN](DESIGN.md), 인계 상태는 [HANDOFF](HANDOFF.md)를 따릅니다. 모든 명령어는 저장소 루트에서 실행합니다.

---

## 1. 빠른 시작 및 로컬 개발 환경 (Quick Start)
<a id="다른-pc에서-시작"></a>
<a id="제한된-windows-환경-검사"></a>

### 1.1 시스템 요구사항
- **Node.js:** `v26.x` (LTS). 프로젝트의 실행 버전과 타입 정의, GitHub Actions의 Node 버전과 캐시 키를 함께 맞춥니다.
- **npm:** `12.2.3`(`npm install -g npm@12.2.3`). 설치 스크립트 승인 정책을 일관되게 적용하기 위해 PC와 CI([CI 구성](#검증)), Vercel 빌드(`vercel.json`의 `installCommand`)를 같은 버전으로 맞춥니다. 버전을 올릴 때는 두 workflow의 `npm install -g npm@` 줄, `vercel.json`, 이 줄을 함께 고칩니다(앞의 둘이 어긋나면 `tests/ci-policy.test.mjs`가 실패). Vercel은 기본 설치와 같은 `install`을 써서 빌드 캐시의 `node_modules`를 그대로 씁니다. 잠금 파일을 다시 계산하는 명령(`npm install --package-lock-only`·`npm audit fix`)이 `EALLOWREMOTE`로 멈추면 `--allow-remote=all`을 붙입니다(`@tailwindcss/oxide-wasm32-wasi` 꾸러미를 받아 안에 묶인 의존성을 읽어야 해서 납니다).
- **Java:** `JDK 25+` (Firebase Auth/Firestore 에뮬레이터 구동용, `java -version` 확인). `firebase-tools` 16은 Java가 25보다 낮으면 에뮬레이터를 시작하지 않습니다. Windows는 PC마다 `winget install EclipseAdoptium.Temurin.25.JDK`로 설치한 뒤 터미널과 에이전트 앱을 다시 엽니다. JDK 21이 함께 깔려 있으면 `java -version`이 25를 가리키는지 확인합니다. Java 버전을 올릴 때는 이 줄, [README](../README.md)의 요구사항 줄, `verify.yml`의 `java-version`을 함께 고칩니다.
- **Chromium(E2E):** `npx playwright install --only-shell chromium`
- **Git & PowerShell / Bash**

### 1.2 저장소 복제 및 로컬 실행
```powershell
git clone --branch main https://github.com/DonghyunT/cs-class.git
cd cs-class
npm ci
npm run dev:emulator
```

> [!TIP]
> - Windows PowerShell에서 스크립트 실행 권한 차단 시 `npm.cmd` 및 `npx.cmd`를 사용합니다.
> - Windows 사용자 캐시에서 `EPERM` 접근 오류 발생 시 Git 제외 폴더 캐시를 지정합니다:
>   `npm.cmd ci --cache .\scratch\npm-cache --no-audit --no-fund`
> - 설치 없이 임시로 쓰는 JDK라면 그 `bin` 디렉터리를 터미널 PATH 앞에 추가합니다:
>   `$env:PATH = "C:\path\to\jdk-25\bin;$env:PATH"`
> - 암호화 통신을 검사하는 학교망에서는 Node가 `self-signed certificate in certificate chain`으로 연결을 거부할 수 있습니다. `firebase firestore:delete`는 이 원인을 숨기고 `Failed to fetch documents to delete >= 3 times`만 보여 줍니다. 그 터미널에서 Windows의 신뢰 목록을 쓰게 하고 다시 실행합니다. 인증서 검사를 끄는 `NODE_TLS_REJECT_UNAUTHORIZED=0`은 쓰지 않습니다:
>   `$env:NODE_USE_SYSTEM_CA = "1"`

### 1.3 로컬 게스트 계정 및 테스트 자격 증명
<a id="로컬-게스트-입장"></a>

- **접속 주소:** `http://localhost:3000`
- **에뮬레이터 포트:** Auth `9099`, Firestore `8080`, Web App `3000` (프로젝트 ID: `demo-cs-class`)
- **게스트 즉시 로그인:**
  - **학생 게스트:** 로그인 화면 아래 `빠르게 체험하기`의 `게스트 학생` (학번 `21099`, 2학년 10반). 99번 체험 계정이라 교사 화면 학생 목록에는 없습니다([PRD §5.6](PRD.md#교사-대시보드의-1차-범위)). 학생 목록 확인은 `21001` 등 시드 학생으로 합니다.
  - **교사 게스트:** 같은 곳의 `게스트 교사` (교사 권한, 2학년 1~11반 담당, 처음 화면은 1반)
  - **다른 학년도를 해 볼 때:** 게스트 교사의 `설정`에서 새 학년도를 준비하고 운영 학년도를 바꿀 수 있습니다. 시드는 2026학년도 계정만 만들므로, 운영 학년도가 2026이 아닌 동안에는 `게스트 학생`과 시드 학생이 `학번 또는 비밀번호를 확인해 주세요.`로 끝납니다(게스트 교사는 그 학년도의 반으로 들어감). 그 학년도의 학생은 `tests/school-year.spec.ts`처럼 명부 스크립트를 에뮬레이터 환경값으로 실행해 등록하고, 설정에서 운영 학년도를 2026으로 되돌리면 게스트 학생이 다시 됩니다.
- **그 밖의 합성 계정:** 학생 `20101`, 강사 `instructor` 등은 [scripts/seed-emulator.mjs](../scripts/seed-emulator.mjs)가 만듭니다.
- **합성 테스트 계정 초기 비밀번호:** [scripts/local-test-env.mjs](../scripts/local-test-env.mjs)에 정의되어 있으며 실제 비밀정보는 포함하지 않습니다.

### 1.4 에뮬레이터 데이터 보존 및 복원 (Export/Import)

<a id="기존-demo-기록을-복원해-보기"></a>
<a id="테스트-환경과-데이터-보호"></a>

에뮬레이터 종료(`Ctrl+C`) 시 로컬 데이터는 초기화됩니다. 작성 중인 작업실 작품이나 반 설정을 백업하고 이어보려면 Git 제외 scratch 경로로 내보내고 가져옵니다:

```powershell
# 현재 에뮬레이터 데이터 내보내기 (서버 종료 전 실행)
npx.cmd firebase emulators:export .\scratch\demo-backup --project demo-cs-class

# 백업 데이터 가져오며 에뮬레이터 시작
npx.cmd firebase emulators:start --only auth,firestore --project demo-cs-class --import .\scratch\demo-backup
```

`npm run dev:emulator`는 시작할 때마다 `scripts/seed-emulator.mjs`로 합성 계정·반 설정을 다시 씁니다. 가져온 기록을 그대로 앱에서 보려면, 위처럼 에뮬레이터를 `--import`로 띄운 뒤 두 번째 터미널에서 아래 명령으로 **시드 없이** 앱만 실행합니다. `testEnv`가 demo 프로젝트와 로컬 에뮬레이터(9099/8080)를 가리키므로 운영에 연결되지 않습니다.

```powershell
node --input-type=module -e "import { spawn } from 'node:child_process'; import { testEnv } from './scripts/local-test-env.mjs'; const app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', '--hostname', 'localhost', '--port', '3000'], { stdio: 'inherit', env: { ...process.env, ...testEnv } }); app.on('exit', code => process.exit(code ?? 1));"
```

이 방법은 합성 시간표 서버를 자동으로 띄우지 않습니다(필요하면 [학교 시간표 연동](#학교-시간표-연동) 참고). 종료 전에 새 export를 남기며, export는 개인 기록이므로 저장소에 넣지 않습니다.

### 1.5 다른 PC에서 진행 중 작업 이어가기
- HEAD·브랜치·기존 차이를 먼저 확인하고 기록을 보존합니다. 진행 중 작업은 [HANDOFF](HANDOFF.md#현재-작업-상태)에 적힌 브랜치로 `git fetch origin` → `git switch <브랜치>` → `npm ci` 순서로 이어 갑니다. HANDOFF 현재 작업 상태에 브랜치가 없으면 이어갈 브랜치는 없습니다. 원격에 다른 브랜치가 있어도 이어 쓰지 않습니다. 병합된 브랜치는 [자동으로 지워지므로](#병합한-브랜치-정리) 대개 병합하지 않은 것이며, squash 병합은 git 조상 관계로 보이지 않으니 병합 여부는 PR 상태로 확인합니다.
- 다른 PC·앱이 올린 커밋을 받은 뒤 검사 전에 `npm ls --depth=0`을 돌려 `invalid`가 있으면 `npm ci`를 다시 합니다.
- Git은 코드·검사·문서만 전달합니다. 비밀 설정(`.env.local`)·관리자 키·`private/`(명부·발급·백업 파일)·로컬 에뮬레이터 기록·`scratch/`는 비공개 경로로 따로 옮기고 기존 기록과 대조합니다. 운영 계정·명부는 [서버 안내](FIREBASE_SETUP.md#승인된-운영-테스트-계정)와 [명부 절차](FIREBASE_SETUP.md#명부-준비와-반별-발급)를 따릅니다.

---

## 2. 브랜치 전략 및 수업 개발 워크플로우 (Workflow & Checklist)

### 2.1 위험도별 반영 경로
<a id="위험도별-반영-경로"></a>

변경의 위험도에 따라 두 경로 중 하나로 `main`에 반영합니다. 애매하면 PR 경로를 고릅니다.

| 경로 | 대상 | 절차 |
| :--- | :--- | :--- |
| **PR 경로** | 표 아래 'PR 경로 대상'과, 직접 push 대상에 없는 모든 변경 | 작업 브랜치 → 로컬 검증(§3.2의 PR 경로 기준) → GitHub PR(자동 리뷰·CI) → squash 병합 → [공개 후 확인](FIREBASE_SETUP.md#ci와-운영-공개) |
| **직접 push 경로** | 아래 '직접 push 대상'의 작은 변경만 | 로컬 검증([§3.1](#31-계층형-검증-티어-tiered-verification)의 Tier 1~2) → `main`에 직접 push → `main` CI 결과 확인. CI는 `main`에서 한 번 실행됩니다 |

**PR 경로 대상:**
- 학생 데이터·인증·권한·작업 저장 흐름(`useWork`)·Firestore 규칙·로그에 남기는 정보의 범위
- 여러 화면이 함께 쓰는 공통 틀(`LessonShell`, `globals.css`)
- 신규 수업 추가(선별 검증기 등록 포함)
- 에이전트 규칙과 권한(`AGENTS.md`의 "검증 및 배포 규칙"·"절대 금지 사항", `.claude/` 설정)
- 배포와 검증 설정(`vercel.json`, `.vercelignore`, `firebase.json`, `firestore.indexes.json`, `.github/workflows/`, `playwright*.config.ts`, CI가 실행하는 `scripts/*.mjs`)
- 의존성 변경

**직접 push 대상:**
- 문서: CI가 문서로 보는 파일([`isDocument`](../scripts/ci-policy.mjs)). `README.md`·`AGENTS.md`·PR 템플릿, `docs/` 아래 글·보관 목록·그림(`.md`·`.json`·이미지·PDF), `teaching-materials/` 아래 `.md`, 앱이 쓰지 않는 `teaching-materials/hamster-board/`·`hamster-line/`·`hamster-pet/`·`instructor-guide/`의 HTML·그림·PDF입니다. 스크립트는 어디 있든 코드입니다. 단 위 PR 경로 대상의 에이전트 규칙 변경은 제외
- 이미 있는 한 수업·한 화면의 문구·스타일·표시용 화면 코드(서버 API 호출·저장·권한 처리를 바꾸지 않는 것)
- `tests/` 아래 파일만 바꾸는 변경(단 `tests/fixtures/entry-legacy-*.json` 제외)

**경로 공통 규칙:**

- **작업 브랜치 이름:** 기능은 `feat/<이름>`, 버그는 `fix/<이름>`, 문서·설정·정리는 `chore/<이름>`입니다.
- **커밋 메시지:** 영어 명령형 제목(예: `Limit student logins per account`)과, 무엇을 왜 바꿨는지 적는 본문으로 씁니다. 직접 push 경로에서는 로컬에서 돌린 검사 파일과 통과 개수를 본문에 적습니다. 로컬 결과는 GitHub에 남지 않기 때문입니다.
- **승인:** push와 병합은 [AGENTS의 승인 범위](../AGENTS.md#검증-및-배포-규칙) 안에서 합니다. 전체 E2E는 [권하는 기준](#전체-e2e를-권하는-기준)에 해당하는 PR만 작업을 시작할 때 실행 여부를 묻습니다.
- **PR을 연달아 병합할 때:** 여러 PR이 각각 HANDOFF 최근 반영에 줄을 더하면, 앞의 PR을 squash 병합한 뒤 다음 PR이 HANDOFF에서 충돌합니다. 그 브랜치에 `origin/main`을 병합해 HANDOFF만 손으로 합치고(두 기록을 모두 남김), 나머지 파일이 검사를 통과한 커밋과 같은지 `git diff <검사한 커밋> -- . ":(exclude)docs/HANDOFF.md"`로 확인한 뒤 CI를 다시 기다립니다.
- <a id="병합한-브랜치-정리"></a>**병합한 브랜치 정리:** PR을 병합하면 GitHub가 원격 브랜치를 자동으로 지우므로(저장소 설정 `Automatically delete head branches`) `git push --delete`를 실행하지 않습니다. 병합한 브랜치에 다시 push하면 원격에 또 생기므로, 이어지는 작업은 `origin/main`에서 새 브랜치로 시작합니다. 로컬 브랜치는 PC마다 남습니다. `git fetch --prune` 뒤 `git branch -vv`에 `gone`으로 표시되고, PR이 병합됐으며, 로컬 마지막 커밋이 그 PR의 마지막 커밋과 같을 때만 `git branch -D <브랜치>`로 지웁니다(squash 병합이라 `-d`는 거절됩니다).
- **직접 push 뒤 CI 실패:** 운영은 이전 버전 그대로입니다. 곧바로 고친 커밋을 올리거나 `git revert`로 되돌리며, 실패를 둔 채 다른 변경을 올리지 않습니다.
- **설치 스크립트 검토:** 의존성을 추가·업데이트하면 `npm approve-scripts --allow-scripts-pending`으로 설치 스크립트가 있는 패키지를 확인하고, 스크립트 내용을 읽은 뒤 `npm approve-scripts <패키지>`로 그 버전만 승인해 `package.json`의 `allowScripts`에 남깁니다. 검토 없이 `--all`로 한꺼번에 승인하지 않습니다. 이 프로젝트가 쓰지 않는 기능의 스크립트는 승인하지 않고 `npm install-scripts deny <패키지>`로 거절해 남깁니다(예: Firebase Hosting 에뮬레이터만 쓰는 `re2`).

### 2.2 신규 수업 추가 4단계 체크리스트
<a id="신규-수업-추가-및-선별-검증-연동-체크리스트"></a>

새로운 수업을 추가할 때 모든 개발자와 AI 에이전트는 아래 4단계를 순서대로 완료해야 합니다:

#### 1단계: 컴포넌트 분리 (`src/components/student/...`)
- **컴포넌트 위치:** `src/components/student/<수업ID>.tsx` 또는 전용 하위 폴더(`review/<수업ID>.tsx`)에 둡니다.
- **화면 연결:** 공통 헤더·진도율 바·저장 상태 배지는 [`LessonWorkspace`](../src/components/student/lesson-workspace.tsx)가 모든 수업에 붙이므로 새 컴포넌트에서 다시 감싸지 않습니다. 새 컴포넌트는 실습 부분만 만들고, [`LessonEditor`](../src/components/student/lesson-editor.tsx)가 `practice.type`에 따라 그리도록 연결합니다. 새 실습 종류면 기존 종류 이름(예: `"sandwich"`)을 `src`에서 검색해 필요한 자리에 함께 넣습니다(종류 선언, 저장 형식, 서버 검사, 교사 화면 등). `isReviewType`에는 작품을 `draft.reviewProject`에 저장하는 복습 연구소 종류만 넣습니다.
- **수업 정의 형식:** 복습 연구소 수업(AI 리뷰를 쓰는 수업)은 수업 정의에 `mode: "review"`를 둡니다. 학생·교사 화면에서 그 수업이 정규인지 선택 복습인지와 어느 강좌인지는 [교육과정 판](#교육과정-판과-강좌-진도)이 정하므로, 새 수업은 [`curriculum.ts`](../src/lib/classroom/curriculum.ts)의 판마다 강좌 하나의 `lessonIds`(가르치는 순서)나 `reviewIds`에 넣습니다(빠뜨리면 `tests/curriculum.test.ts`가 실패). 개념·퀴즈·실습 가운데 없는 단계는 `concepts: []`·`quiz: []`·`practice.type: "none"`으로 적으며 공통 틀이 있는 단계만 보여 줍니다([PRD §3.1](PRD.md#수업에-있는-단계), 표본은 `catalog.ts`의 `STAGE_SAMPLE_LESSONS`). 미션이 여러 개인 수업은 작업의 `missions[미션 ID]`에, 한 작품인 실습은 최상위 `submission`에 결과를 저장합니다([`types.ts`](../src/lib/classroom/types.ts)).
- <a id="활동지-수업"></a>**활동지 수업:** 새 컴포넌트 없이 `practice.type: "worksheet"`와 `practice.worksheet`(구역·문항·링크, 형식은 [`worksheet.ts`](../src/lib/classroom/worksheet.ts))를 적습니다. 표본은 `catalog.ts`의 `WORKSHEET_SAMPLE_LESSON`입니다. 정답이 없어도 `solutions.ts`에 개념·퀴즈 정답을 담은 항목이 있어야 합니다. 공개한 문항·보기의 ID는 바꾸거나 다시 쓰지 않습니다. 문항을 뺄 때는 지우지 않고 `retired: true`를 붙여야 학생이 쓴 글이 남습니다(지우면 다음 저장에서 사라짐). `maxChars` 합은 저장 요청 한도에 맞춰 `tests/worksheet.test.ts`가 확인합니다.
- **엔트리 수업:** 새 컴포넌트 없이 `practice.type: "programming"` 수업 정의(예: [`conditionals-lesson.ts`](../src/lib/classroom/conditionals-lesson.ts))를 만들면 공통 개념·퀴즈 화면과 엔트리 실습 화면을 씁니다. 아래 자리에 모두 등록하며, 빠뜨리지 않으려면 기존 엔트리 수업 ID(`loops`)를 저장소 전체에서 검색해 같은 자리에 넣습니다(`seed-emulator.mjs`, `tests/e2e-scope.test.mjs` 포함).
  1. 수업 정의: `catalog.ts`의 `LESSONS`(공개 시 `RELEASED_LESSONS`)에 가르치는 순서대로 정규 수업 맨 뒤(복습 앞)에 넣고, `curriculum.ts`에는 `2027` 판이 쓰는 `ENTRY`(햄스터 수업은 `HAMSTER`)와 `2026` 판 강좌의 `lessonIds`에 각각 같은 순서로 넣습니다(공개 수업은 두 판에 모두 있어야 `tests/curriculum.test.ts`가 통과). <a id="2027-전용-수업"></a>**2027학년도에만 쓸 정규 수업은 만들기 전에 사용자에게 묻습니다.** 지금 구조로 공개하면 고정해 둔 `2026` 판의 강좌와 수행평가에도 들어가므로, 판을 나눌지부터 정해야 합니다. `2026` 판의 정규 수업은 [`assessment-items.ts`](../src/lib/classroom/assessment-items.ts)의 `items2026`에도 평가 항목을 적습니다(없으면 수행평가 조회가 실패). 학생 목록의 '최신 수업 먼저'와 `만점 행진` 배지가 이 순서를 씁니다.
  2. 미션: `PROGRAMMING_MISSIONS`·`LESSON_MISSIONS`([ENTRY §5](ENTRY.md#entry-채점)의 수업별 미션), 미션별 허용 블록 `MISSION_BLOCKS`, 강아지 없는 미션 `FREE_MISSIONS`에 등록합니다.
  3. 채점 규칙: `programming-grader.ts`. 규칙이 없는 미션은 통과하지 않습니다.
  4. 개념·퀴즈 정답: 정답 번호(`correct`)·오답 되묻기(`retry`)·퀴즈 해설(`explanation`·`why`)은 서버 [`lesson-answers.ts`](../src/lib/server/lesson-answers.ts)에 문항 ID로 넣습니다(알고리즘 3개 수업은 [`review-answers.ts`](../src/lib/server/review-answers.ts)). 개념 확인을 맞히면 개념 설명이 나오므로, 문제가 다른 예를 쓰면 그 예의 정답 설명을 `explanation`에 따로 적습니다. 블록 조립형 개념 확인(벽돌 깨기)의 정답 순서는 [`brick-assembly.ts`](../src/lib/server/brick-assembly.ts)에 둡니다. 학생 브라우저가 내려받는 `*-data.ts`에는 문제·보기·힌트만 둡니다(`tests/lesson-answers.test.ts`가 확인). 공개한 문항을 지우거나 ID·보기를 바꾸면 저장돼 있던 그 답은 읽을 때 걸러져 학생이 다시 답합니다.
  5. 핵심 한 줄: 설명이 60자를 넘으면 개념에 `keyPoint`를 넣고 `*-lesson.ts`에서 함께 넘깁니다(`tests/lesson-feedback.test.ts`가 60자 이하를 확인). 확인 문제가 기대는 문장에서 ‘조건 → 결과’만 남기고, 원문의 낱말·블록 이름만 쓰며(새 용어·숫자·예시 없음) 뜻을 바꾸는 말(`만`·`모두`)은 유지합니다. 설명을 가려도 핵심 줄과 그림만으로 확인 문제를 풀 수 있어야 합니다([배경](archive/cs-class/2026-12-23-completed-plans/2026-11-08-concept-key-point.md)).
  6. 개념 그림: [`concept-visual.tsx`](../src/components/student/concept-visual.tsx)의 `CONCEPT_VISUALS`에 개념 ID로 등록합니다(없으면 그림 없이 표시). 개념을 활동 화면으로 나누려면 `*-steps.tsx`에 활동을 만들고 [`concept-steps.tsx`](../src/components/student/concept-steps.tsx)의 `LESSON_STEPS`에 수업 ID와 개념 ID별로 넣습니다. [`tests/concept-plays.ts`](../tests/concept-plays.ts)의 `PLAYS`에 활동을 눌러 보는 대본(틀린 시도 포함)을 넣고, `scripts/e2e-scope.mjs`의 그 수업에 `...CONCEPT_STEPS`와 `tests/concept-steps.spec.ts`를 연결합니다([한 걸음씩 개념 틀](DESIGN.md#한-걸음씩-개념-틀)).
  7. 첫 작품: 따로 등록하지 않습니다. `emptyWork`가 `missionStarter`로 만듭니다.
- **수업 내용 점검:** 개념·퀴즈·미션 문구와 피드백은 [PRD §3.1](PRD.md#31-수업-3단계-라이프사이클-및-진도-측정)·[§3.4](PRD.md#수업-내용-기준)와 [DESIGN §2.2·§5.1](DESIGN.md#22-타이포그래피-스케일-typography-rules)로 점검합니다.

#### 2단계: 저장 상태 연동 (`useWork`)
- 공통 훅 [`useWork`](../src/components/student/use-work.ts)는 [`LessonWorkspace`의 `StudentWorkEditor`](../src/components/student/lesson-workspace.tsx)가 이미 만들어 둡니다(교사 미리보기는 `usePreviewWork`). 새 수업 컴포넌트는 `LessonEditor`가 넘기는 `controller`를 받아 쓰고, 같은 작품에 `useWork`를 다시 만들지 않습니다:
  ```typescript
  const { draft, update, save, saveState } = controller;
  ```
- `StudentWorkEditor`는 `useWork(initial, uid, readEditorDraft, editorBusy, openStage)`로 부릅니다. `readEditorDraft`는 네이티브 작품을 읽는 함수로 엔트리 실습에만 넘기고, `editorBusy`는 함수 편집 중인지, `openStage`는 처음 열 단계입니다.
- **수동 저장 연동:** 상단 '저장' 버튼에는 `save`를 전달하며, 키보드 `Ctrl+S` / `Cmd+S`도 같은 `save()`를 호출합니다.
- **이탈 가드:** `useWork`가 `NavigationProvider`에 현재 작품의 가드를 등록합니다. 미저장 내용이 있으면 외부 이동 전에 `저장 후 나가기`, `저장하지 않고 나가기`, `취소`를 선택합니다.
- **금지:** 컴포넌트 내부에 독자적인 `debounce` 자동 저장 타이머를 신설하지 않습니다.

#### 3단계: E2E 테스트 작성 (`tests/<수업ID>.spec.ts`)
- 수업 입력칸에서 실제 내용을 편집한 뒤 단축키 또는 저장 버튼을 조작하고, 상단 `role="status"`의 `저장 완료`를 단언합니다. 버튼 이름은 저장 전후 모두 `저장`입니다:
  ```typescript
  await page.keyboard.press("Control+s");
  await expect(page.locator('[data-lesson-shell] header [role="status"]')).toHaveText("저장 완료");
  ```
- 저장 버튼으로 검사할 때는 기존 [`saveDraft(page)` 검사 도우미](../tests/emulator.ts)를 재사용할 수 있습니다.
- 변경 후 다른 화면 이동 시 이탈 가드 모달(`저장 후 나가기`, `저장하지 않고 나가기`, `취소`) 노출을 확인합니다.
- **엔트리 수업:** 힌트·조립 순서대로 만든 작품이 서버 검증을 통과하는지(`tests/entry-palette.test.ts`), 그린 선·말풍선이 실행 직후 무대에 남는지, 1,024px 가로에서 작업실 전체가 보이는지 확인합니다.

#### 4단계: 선별 검증기 등록 (`scripts/e2e-scope.mjs` & `tests/lesson-smoke.spec.ts`)
- [`scripts/e2e-scope.mjs`](../scripts/e2e-scope.mjs)의 `LESSON_MAPPINGS`에 수업 패턴과 테스트 파일을 등록합니다:
  ```javascript
  "<수업ID>": {
    lessonId: "<수업ID>",
    patterns: [/^src\/components\/student\/<수업ID>(?:\.tsx|\.module\.css)$/],
    tests: ["tests/<수업ID>.spec.ts"]
  }
  ```
- 엔트리 수업은 컴포넌트 파일이 없으므로 공통 묶음 `ENTRY_SHARED`와 수업 정의 파일 패턴으로 등록합니다(예: `conditionals`):
  ```javascript
  "<수업ID>": {
    lessonId: "<수업ID>",
    patterns: [...ENTRY_SHARED, /^src\/lib\/classroom\/<수업ID>-(?:lesson|data)\.ts$/, /^tests\/<수업ID>\.spec\.ts$/, CONCEPT_VISUAL, /^public\/concepts\/<수업ID>-[\w-]+\.png$/],
    tests: ["tests/<수업ID>.spec.ts", "tests/teacher-lesson-preview.spec.ts"]
  }
  ```
- 수업 전용 컴포넌트·보조 파일·고정 파일(예: `functions`의 `functions-steps.tsx`·`function-editing.ts`, `tests/fixtures/entry-function-export.json`)도 `patterns`에 넣습니다. 빠뜨리면 그 파일만 바꿔도 미분류로 보아 `full`이 나옵니다. 몇 수업만 함께 쓰는 파일(예: 복습 세 수업의 `review/shared.tsx`)은 그 수업들의 `patterns`에 모두 넣고, 모든 수업이 쓰는 파일(예: `lesson-editor.tsx`가 쓰는 `review/review.module.css`)은 넣지 않고 미분류로 둡니다.
- [`tests/lesson-smoke.spec.ts`](../tests/lesson-smoke.spec.ts)의 `ALL_LESSON_IDS`에 수업 ID를 넣고, 같은 파일에 그 수업의 저장·새로고침 복원 검사 블록을 추가합니다.
- `tests/lesson-ui-consistency.spec.ts`는 `RELEASED_LESSONS`를 읽으므로 수업을 따로 넣지 않습니다. 오답 문구 검사의 정답 표도 `lesson-answers.ts`에서 읽으므로 따로 더하지 않습니다.
- **로컬 E2E:** 새 수업은 매핑 없는 `catalog.ts`·`seed-emulator.mjs`를 바꾸므로 로컬 선별 도구가 늘 `full`을 냅니다. [미분류 파일 절차](#미분류-파일-로컬-검사)의 1단계 목록으로 새 수업의 `tests/<수업ID>.spec.ts`와 `lesson-smoke`·`student-progress`·`teacher-lesson-preview`·`lesson-ui-consistency`를 지정하고, 엔트리 공통 파일(`ENTRY_SHARED`: 미션·팔레트·채점기·정답 파일 등)을 바꿨으면 `programming-learning`을 더합니다. 다른 엔트리 수업의 검사는 PR CI가 돌립니다.

### 2.3 학생 수업 수동 저장 아키텍처 및 코드 계약
<a id="학생-수업-수동-저장-아키텍처-및-계약"></a>
<a id="수동-저장-전환의-코드-계약-a0-조사"></a>

학생 수업의 작업 저장은 자동 저장을 배제하고 명시적인 수동 저장(Manual Save) 아키텍처를 따릅니다. 제품 정책은 [PRD](PRD.md#학생-수업의-수동-저장-정책)를 따릅니다.

| 컴포넌트 / 훅 | 저장 책임 및 코드 계약 |
| :--- | :--- |
| [`useWork.update`](../src/components/student/use-work.ts) | 메모리 편집 및 내용 비교; 자동 네트워크 POST 없음 |
| `useWork.captureDraft` | 필요 시 네이티브 작품을 읽어 메모리 초안에 반영; 캡처 중 추가 편집도 보존 |
| `useWork.save` / `flush` | 사용자 명시 행동용; 단일 불변 스냅샷/단일 writer; 추가 편집은 dirty로 유지 |
| `useWork.perform` / `requestAi` | AI 요청 비교 기준은 확정된 서버 스냅샷이며 대기 중 추가 편집도 보존 |
| [`work-draft.ts`](../src/components/student/work-draft.ts) | `stage`·미션 위치 등 읽기 뷰는 내용 비교에서 제외; 실제 답안·배치·코드만 내용(Dirty)으로 판정 |
| [`work-recovery.ts`](../src/components/student/work-recovery.ts) | 서버 복구 기록의 형식·기본값 누락과 원래 요청의 수업·revision·작품 결과를 판별; 상태 변경·네트워크 전송은 `useWork`가 전담 |
| [`navigation-provider.tsx`](../src/components/navigation-provider.tsx) | `prepareLeave` / `save` / `discard` 3선택 이탈 가드. 외부 링크, 브라우저 뒤로가기, 로그아웃 보호 |
| [`HelpButton`](../src/components/classroom/help-button.tsx) | 손들기 요청 시 현재 작품의 exact 스냅샷을 먼저 서버에 저장 후 도움 요청 POST 전송 |
| [`LessonShell`](../src/components/student/lesson-shell.tsx) | 저장 버튼과 상태 배지 노출; `useWork`와 Entry 브리지가 창/iframe 단축키를 같은 `save`로 전달 |

공통 API 요청은 응답 본문 읽기까지 일반 65초(classroom 서버의 60초 실행 한도보다 길게), AI 50초로 제한합니다. 성공 응답의 본문을 읽지 못하면 빈 저장본으로 처리하지 않고 입력을 보존합니다. 시간 초과는 서버 미처리를 뜻하지 않으므로 자동 재전송하지 않습니다. 저장은 수동 재시도하고, 채점·제출은 기존 결과 확인·동일 revision 재전송 절차를 따릅니다.

저장 POST 결과가 불확실하면(네트워크 오류·시간 초과·5xx) 그때 보낸 초안을 수업 화면의 메모리에만 둡니다. 다음 수동 저장은 변경 없음 판정보다 먼저 같은 계정·수업의 작업을 한 번 읽습니다.

- 직전보다 `revision`이 1 크고 보낸 초안과 일치하면 그 기록을 기준으로 삼습니다. 객체의 키 순서만 무시하며 단계·미션·배열 순서까지 비교합니다.
- 직전 번호와 초안이 그대로면 첫 요청이 늦게 도착할 수 있습니다. 이때만 `supersedePending: true`로 같은 번호에 저장을 시도합니다. 원래 답으로 돌려놓은 경우에도 서버가 번호를 한 번 올려 늦은 요청의 덮어쓰기를 막습니다.
- 조회 실패·불완전한 응답은 입력과 미확인 상태를 유지합니다. 예상과 다른 기록이나 조회 뒤 다른 저장이 먼저 반영된 경우에는 기존 충돌 비교 절차를 따릅니다.

---

## 3. 검증 및 테스트 체계 (Verification & Testing Matrix)
<a id="검증"></a>
<a id="용어와-현재-자동화"></a>
<a id="변경-영향별-검사-기준"></a>
<a id="실행-방법"></a>
<a id="변경-영향별-선별-검증"></a>
<a id="ci-개선-후속-작업"></a>

### 3.1 계층형 검증 티어 (Tiered Verification)
빠른 개발 피드백을 위해 검증은 가벼운 순서대로 계층화되어 있습니다. **Tier 1~1.5는 `npm run check` 한 번으로 순차 실행**합니다(`test:scope` → lint → typecheck → `test:review` → `check-docs` → `git diff --check origin/main`). 실패하면 다음 단계로 넘어가지 않습니다. **문서만 바꾼 변경**(CI가 문서로 보는 파일, [`isDocument`](../scripts/ci-policy.mjs))은 `node scripts/check-docs.mjs`와 `git diff --check origin/main`만 실행합니다:

| 티어 | 검증 범위 | 실행 명령 | 실행 시점 |
| :--- | :--- | :--- | :--- |
| **Tier 1: 초경량 단위 검증** | 순수 로직, 문서, 정책 | `npm run test:scope`<br>`npm run test:review`<br>`node scripts/check-docs.mjs`<br>`git diff --check origin/main` | 커밋 전 |
| **Tier 1.5: 정적 검사** | 타입 안정성, 린트 | `npm run lint`<br>`npm run typecheck` | 커밋 전 필수 |
| **Tier 2: 선별 E2E (Scoped)** | 변경된 수업 + 공통 스모크 | `npm run test:e2e:scope:running` (서버 구동 중)<br>`npm run test:e2e:scope` (원스톱) | push 전(PR 경로는 §3.2 기준으로 줄임) |
| **Tier 3: 전체 E2E (Full Suite)** | 전체 회귀 검증 | `npm run test:e2e` | [권하는 기준](#전체-e2e를-권하는-기준) 참고 |

`test:scope`는 CI 정책·선별 범위·문서 검사기·엔트리 CDN의 Node 단위 검사를 포함합니다.

`test:review`는 기존 Node 리뷰 검사, 축제 게임 단위 검사(`teaching-materials/festival-romance/tests/*.test.cjs`)와 [`playwright.logic.config.ts`](../playwright.logic.config.ts)의 `tests/*.test.ts`를 실행합니다. 이 TypeScript 검사 경로는 브라우저 fixture를 쓰지 않으며 앱 서버·에뮬레이터를 시작하지 않습니다. 그런 검사는 `.test.ts`로 이름 짓습니다. `.spec.ts`는 E2E 목록에만 들어가 `check`와 CI의 `checks`에서 돌지 않습니다. `check`·`test:review`와 E2E는 기본 `test-results/`를 공유하므로 동시에 실행하지 않습니다. 병렬 실행이 필요하면 Playwright의 `--output`으로 산출물 경로를 나눕니다.

검사 개수는 `npx playwright test --list`로 현재 E2E 목록을 조회하고, 순수 TypeScript 목록은 `npx playwright test --config=playwright.logic.config.ts --list`로 확인합니다. 실행 시간은 검사 범위·PC/CI 환경·캐시·에뮬레이터 준비 상태에 따라 달라지므로 고정된 상한으로 안내하지 않습니다. <a id="검증-기록-위치"></a>검증 범위와 결과(실행 SHA, 로컬 실행인지 GitHub 실행인지 포함)는 직접 push는 커밋 본문, PR 경로는 PR 설명에 남기고, HANDOFF에는 [§6.2](#62-쓰기-규칙) 기준의 요약만 적습니다.

### 3.2 로컬 에이전트 vs 깃허브 CI 검증 매트릭스
로컬과 CI 모두 평시에는 **선별 검증 및 코어 스모크**를 기본으로 삼아 자원과 시간을 절약합니다:

| 구분 | 로컬 에이전트 실행 | 깃허브 CI 실행 (`.github/workflows/verify.yml`) |
| :--- | :--- | :--- |
| **직접 push 경로** | Tier 1~2를 통과시키고 결과를 커밋 본문에 적습니다. 등록 수업 변경은 선별 E2E(`test:e2e:scope:running`)를 돌리고, 미분류 파일이 섞이면 아래 안내대로 검사 파일을 직접 고릅니다 | `main` push에서 한 번 실행합니다. 마지막 성공 main CI 이후 변경을 누적 비교해 문서만이면 E2E를 생략하고, 등록 수업 변경이면 해당 E2E와 공통 스모크를, 미분류 파일이 있으면 아래 `smoke` 모드를 실행합니다 |
| **PR 경로** | Tier 1~1.5를 통과시키고, E2E는 바꾼 기능의 검사 파일만 지정해 돌립니다(`npm run test:e2e:running -- tests/<파일>.spec.ts`). 등록 수업의 나머지 선별 검사는 PR CI가 돌립니다. 미분류 파일은 아래 직접 선택 순서를 따릅니다. 결과는 PR 설명에 적습니다 | PR과 `main` push에서 각각 실행하며 같은 PR의 새 커밋, `main`의 새 push는 각각 앞선 실행을 취소합니다([공개 순서](FIREBASE_SETUP.md#ci와-운영-공개)). `main` 실행은 배포 게이트 신호이기도 합니다. **`verified`:** 문서를 뺀 지금 코드가 이미 통과한 PR 실행(PR은 같은 브랜치의 마지막 성공 실행, `main`은 최근 성공 PR 실행)의 코드와 같으면 그 결과를 재사용해 설치·lint·typecheck·리뷰 로직·빌드·E2E를 생략하고 정책·문서 검사만 돌립니다. 그 뒤 문서만 바뀌었으면 재사용하고, 코드·검사·workflow가 바뀌면 다시 검사합니다. 포크·기록 없음·조회 실패면 평소 검사를 돌립니다(세부는 [`ci-policy.mjs`](../scripts/ci-policy.mjs)) |
| **미분류 파일(서버·공통·설정·검사 파일)이 있을 때** | 아래 [직접 선택 순서](#미분류-파일-로컬-검사)를 따릅니다 | `smoke` 모드로 전체 등록 수업 스모크, 바꾼 파일 중 수업에 매핑된 파일의 검사, [`scripts/e2e-scope.mjs`](../scripts/e2e-scope.mjs)의 `SMOKE_RELATED`가 바꾼 파일에 정한 검사, 바꾼 검사 파일(`tests/*.spec.ts`) 자체를 실행합니다. 로컬 실행은 `SMOKE_RELATED`를 쓰지 않습니다. 비교 기준이 없거나 조회에 실패하면 전체 등록 수업 스모크만 돌리며 전체 검사로 올리지 않습니다 |
| **전체 E2E** | `npm run test:e2e`(아래 로컬 전체 실행) | `workflow_dispatch` 수동 실행에서만 돕니다. 자동 실행은 `full`로 올리지 않습니다 |

**CI 구성:** 자동 CI([`verify.yml`](../.github/workflows/verify.yml))는 네 작업으로 돕니다.
- `plan`: 범위를 정하고 정책·문서 검사를 합니다.
- `checks`(lint, typecheck, 단위 검사, 빌드)와 `e2e`(위 선별/스모크 검사): 비문서 변경일 때 함께 돕니다. 둘과 `cache.yml`은 `npm ci` 전에 [§1.1](#다른-pc에서-시작)의 npm 버전을 설치하며, 세 곳의 버전이 같은지 `tests/ci-policy.test.mjs`가 확인합니다. `verified`이면 앞선 PR 실행 결과로 대신해 둘 다 건너뜁니다. `e2e`는 검사 파일을 3개 작업이 나누어 돌며, 작업마다 가상 머신과 에뮬레이터가 따로입니다(한 작업 안은 `playwright.config.ts`의 `workers: 1`).
- `app`: 앞의 작업이 모두 성공했을 때만 성공합니다(판정은 [`ci-policy.mjs`](../scripts/ci-policy.mjs)의 `gatePassed`).
- 캐시: [`cache.yml`](../.github/workflows/cache.yml)이 `main` push마다(`docs/`와 `.md`만 바뀐 push 제외) 설치·빌드 캐시를 저장해, PR의 첫 실행도 캐시를 읽게 합니다. PR이 저장한 캐시는 그 PR만 읽을 수 있고, `verify.yml`의 `main` 실행은 대부분 `verified`라 설치·빌드를 건너뛰기 때문입니다. 두 파일의 캐시 단계가 다르면 오류 없이 빗나가므로 `tests/ci-policy.test.mjs`가 같음을 확인합니다.

**엔트리 CDN이 막힌 작업 환경:** 엔트리 작업실을 여는 E2E는 그 환경에서 돌지 않습니다. 작업실 화면이 바뀌는 변경은 PR 경로로 올려 작업실 검사를 PR CI 결과로 확인하고, 로컬에서는 나머지(개념·퀴즈 등)만 돌립니다. 로컬에서 돌리지 못한 검사는 PR 설명에 적습니다.

**PR CI 시간:**
- 엔트리 공통 파일(`ENTRY_SHARED`)을 바꾸면 모든 엔트리 수업의 검사가 돌아 PR CI가 push마다 약 10분 걸립니다(12/1 #141 측정. 공통 스모크 1파일만 돌면 약 3분).
- 새 push는 앞선 실행을 취소하므로, 고칠 것을 모아 한 번에 push합니다.
- 더 줄이려고 `workers`를 늘려 한 에뮬레이터에서 함께 돌리지 않습니다. 검사들이 같은 학생 계정(`student-20101`)·학급(`2-1`)·교사 계정을 매번 초기화하고 계정당 세션이 하나라 서로의 로그인을 끊습니다.

<a id="전체-e2e를-권하는-기준"></a>**전체 E2E를 권하는 기준:** 인증·권한(`src/lib/server/auth.ts`), 작업 저장 흐름(`useWork`·`work-recovery`), 공통 API 요청(`src/lib/classroom/client.ts`), `LessonShell`을 바꾸는 PR은 작업을 시작할 때 에이전트가 실행을 권하고 사용자에게 묻습니다. 그 밖에는 묻지 않고 돌리지 않습니다. 권하는 것은 승인이 아니므로 실행은 사용자가 정합니다.

**로컬 전체 실행:** 변경 범위와 관계없이 전체를 돌리는 명령은 `npm run test:e2e`입니다(`--full`은 선별 결과가 `full`일 때 실행을 허용할 뿐입니다). 앱과 에뮬레이터를 끄고 3000·8080·9099를 [비운](#포트-충돌) 뒤 실행합니다. 로컬은 `next dev`, CI는 빌드한 `next start`로 돌기 때문에 결과는 GitHub 실행과 구분해 [기록](#검증-기록-위치)합니다.

**축제 복습 게임:** 게임 원본(`teaching-materials/festival-romance/**`)과 번들(`public/festival-romance.html`)도 `review-festival` 수업으로 매핑되어 `review-festival`·`teacher-lesson-preview` 검사와 그 수업의 스모크를 돌립니다. 게임 단위 검사는 `test:review`로 `check`와 CI에서 돌고 브라우저 QA(`qa/*.cjs`)만 CI 밖이므로, 게임 파일을 바꾸면 [게임 README](../teaching-materials/festival-romance/README.md)의 명령으로 따로 돌립니다.

<a id="미분류-파일-로컬-검사"></a>**미분류 파일이 있을 때의 로컬 검사:** 로컬 선별 도구(`npm run test:e2e:scope`)는 수업에 매핑되지 않은 파일(서버·공통·설정·검사 파일 등)이 하나라도 있으면 `full`을 내고 멈춥니다. CI는 같은 경우 `smoke`로 낮춥니다. 이때는 전체 E2E를 돌리지 않고 아래 순서로 검사 파일을 직접 골라 돌립니다.

1. 먼저 [`scripts/e2e-scope.mjs`](../scripts/e2e-scope.mjs)의 `SMOKE_RELATED`에서 바꾼 파일을 찾아, 정해 둔 검사가 있으면 모두 고릅니다(예: `firestore.rules` → 직접 접근 거절을 확인하는 `classroom-api`·`dashboard-pilot`).
2. 이어서 바꾼 코드를 직접 쓰는 검사와, 바꾼 파일 이름·API 경로(예: `api/classroom/classes`)를 `git grep -l "<이름>" -- tests`로 찾아 나온 검사를 더합니다. 경로는 맨 앞 `/`를 빼고 찾습니다(Git Bash가 `/`로 시작하는 말을 폴더 경로로 바꿔 아무것도 나오지 않음). 공용 도우미 `tests/emulator.ts`가 나오면 그 함수 이름(`loginStudent` 등)으로 한 번 더 찾되, 준비 단계에서 지나가기만 하는 검사는 뺍니다. 예: `src/lib/server/auth.ts` → `auth-security`·`settings`·`guest-login`·`first-entry`·`roster-off-list`·`school-year`, 수업 설정 → `classroom-api`·`teacher-class-management`.
3. 에뮬레이터가 실행 중인 상태에서 `npm run test:e2e:running -- tests/<파일>.spec.ts tests/lesson-smoke.spec.ts`로 공통 스모크와 함께 돌립니다. **파일을 지정하지 않으면 전체 E2E가 실행되므로** 반드시 파일을 지정합니다.

`:running` 명령은 3000번에 떠 있는 앱을 그대로 씁니다. 로컬에서는 `:running`이 아니어도 3000번에 무엇이든 떠 있으면 Playwright가 그 서버를 재사용하므로, 다른 프로그램이 3000번을 쓰고 있으면 검사가 전부 실패합니다(먼저 [포트를 확인](#포트-충돌)). `npm run dev:emulator`로 띄운 앱은 `CS_TIMETABLE_FIXTURE` 없이 가짜 시간표 서버를 켜지 않아 `timetable` 검사가 실패하고 실제 시간표 사이트로 요청이 갈 수 있습니다. 직접 고른 검사에 `timetable`이 있으면 앱과 에뮬레이터를 모두 끄고(3000·8080·9099 비움) `npx.cmd firebase emulators:exec --only auth,firestore --project demo-cs-class "npx playwright test tests/<파일>.spec.ts"`로 돌립니다(Playwright가 가짜 시간표 서버와 함께 앱을 띄웁니다).

스모크 성공을 전체 회귀 검증 성공으로 해석하지 않습니다. PR 경로에서 GitHub 전체 검사를 돌리기로 정했으면([권하는 기준](#전체-e2e를-권하는-기준)) 병합 전에 PR 브랜치에서 `gh workflow run verify.yml --ref <브랜치>`로 실행합니다(`main`에서 돌리면 실패를 공개 뒤에 압니다). `main`에서 돌려야 하면 운영 반영을 확인한 뒤 실행합니다. `main` push의 `app` 성공은 Vercel 운영 반영의 조건이기도 하며, 그 규칙(`[skip ci]` 금지·검사 이름 변경 순서, 수동 실행이 배포 대기에 주는 영향 등)은 [서버 안내](FIREBASE_SETUP.md#ci와-운영-공개)가 단일 기준입니다.

[`run-selected-e2e.mjs`](../scripts/run-selected-e2e.mjs)는 자동 GitHub 실행에서 `full` 계획과 알 수 없는 모드를 거절하고, 로컬에서는 범위를 매번 새로 계산합니다(`--plan`이나 `CS_E2E_PLAN_PATH`를 명시하지 않으면 남은 `scratch/ci/e2e-plan.json`을 읽지 않음). 로컬 결과가 `full`인데 그대로 돌릴 때는 `--full`을 붙입니다(예: `npm run test:e2e:scope -- --full`, 실행 여부는 [권하는 기준](#전체-e2e를-권하는-기준)). `smoke` 모드는 수업 필터를 해제해 전체 등록 수업을 확인하고, 등록 수업만의 `affected` 모드는 해당 수업에 한정합니다. CI의 `e2e` 작업들은 `plan` 작업이 정한 계획을 그대로 받아 `CS_E2E_SHARD`(예: `2/3`)가 가리키는 몫만 돌립니다. 파일 단위로 나누므로 검사 파일이 셋보다 적으면 몫이 빈 작업은 검사 없이 성공합니다. 로컬 실행은 나누지 않습니다.

### 3.3 사용자 직접 브라우저 검증 및 대화형 디버깅
에이전트의 자동 단언 외에도, 개발자가 브라우저를 직접 띄워 눈으로 확인하고 상호작용할 수 있습니다:

```powershell
# 1. Playwright 대화형 UI 모드로 타깃 검사 실행 (시간 역행 디버깅, DOM 탐색)
npx playwright test tests/<대상>.spec.ts --ui

# 2. 브라우저 화면(Headed)을 띄운 상태로 E2E 실행
npm run test:e2e:running -- tests/<대상>.spec.ts --headed

# 3. 로컬 에뮬레이터 환경에서 직접 브라우저 수동 검증
# 브라우저에서 http://localhost:3000 접속 후 게스트 버튼으로 바로 조작
```

E2E는 검사 계정(학생 `student-20101`·학급 `2-1`·교사)을 매번 초기화하고 계정당 세션이 하나라 그 계정의 다른 로그인을 끊습니다. 같은 에뮬레이터에서 손으로 확인하는 중이면 확인을 끝낸 뒤 E2E를 돌립니다.

### 3.4 디버깅 및 Flaky 방지 원칙
- **임의 지연 금지:** `waitForTimeout`이나 임의의 `sleep`으로 타이밍 문제를 회피하지 않습니다.
- **기대 상태 대기:** 저장 배지의 `toHaveText()` 또는 `await expect(locator).toBeVisible()`처럼 자동 재시도하는 단언으로 준비 상태를 확인합니다. 필요한 경우 특정 요청의 응답을 기다린 뒤 화면 상태도 단언합니다. `networkidle`이나 클릭 직후 한 번의 `isVisible()` 조회를 준비 완료 기준으로 쓰지 않습니다. [Playwright 공식 권고](https://playwright.dev/docs/best-practices#use-web-first-assertions)를 따릅니다.
- **수동 저장 이탈 검사:** Entry 작업실은 현재 작품을 비동기로 캡처한 뒤 이탈 확인창을 엽니다. 미저장 입력을 명시한 시나리오는 `expect(dialog).toBeVisible()` 후 나가기 선택과 서버 기록 보존을 확인합니다. 클릭 직후 `isVisible()` 한 번으로 확인창을 건너뛰지 않습니다.
- **엔트리 작업실 대기:** 작업실이 켜지기를 기다리는 단언(첫 진입·새로고침·탭 복귀·다시 불러오기 뒤)에는 `{ timeout: 20000 }`을 줍니다. 화면이 불러오기 실패로 판정하는 시간과 같습니다. 로컬 `next dev`에서는 다시 켜지는 데만 3.7~5초가 걸려 기본 5초로는 PC가 조금 느려지면 실패합니다.
- **새로 켠 서버의 첫 테스트:** 로컬 `next dev`는 화면을 처음 열 때 컴파일하느라 최대 약 20초가 더 걸립니다. 평소 25초를 넘는 테스트는 `test.slow()`로 기본 제한 45초를 늘립니다.
- **한 번 쓰는 가로채기:** `page.route(..., { times: 1 })` 규칙이 끝나는 순간 Playwright는 가로채기를 끕니다. 앱이 그 응답을 받자마자 같은 주소로 다음 요청을 보내면 그 요청이 서버에 가지 않고 브라우저 안에서 멈출 수 있습니다(1.63, 로컬 약 2%). 이런 검사는 규칙을 남겨 두고 두 번째 요청부터 `route.fallback()`으로 넘깁니다(`manual-save.spec.ts`의 재확인 검사).
- **원인 분석:** 실패 시 `test-results/` 폴더의 스크린샷과 Playwright 트레이스 zip을 열어 실제 렌더링 상태를 확인합니다.
- **CI에서만 실패할 때:** 다시 돌리기 전에 `gh run view <실행> --job <작업> --log-failed`로 실패 로그를 읽습니다. 브라우저 설치 실패처럼 검사가 돌지 않은 실패는 `gh run rerun <실행> --failed`면 됩니다. 로컬에서 통과하는 검사가 CI에서만 실패하면 CPU를 느리게 해 재현합니다. 검사에서 CI와 같은 화면 크기를 정한 직후 `await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: 6 })`를 임시로 넣고 `--repeat-each=5`로 돌립니다. 이때 엔트리 작업실은 켜지는 데 약 25초가 걸리므로 그 대기도 임시로 늘립니다. #145의 거짓 미저장([ENTRY §3](ENTRY.md#entry-팔레트))이 이렇게 6번 중 6번 재현됐습니다. 감속 코드는 원인을 찾은 뒤 지웁니다.

---

## 4. 핵심 도메인 모듈 개발 가이드 (Core Modules Guide)

### 4.1 엔트리 실습 환경
<a id="41-entryjs-4023-실습-환경"></a>
<a id="entryjs-실습"></a>
<a id="운영-프로그래밍-수업"></a>
<a id="코드-위치와-역할"></a>

엔트리 실습 구현(작업실 파일·팔레트·실행 감시·채점기·학생 변수와 함수·햄스터S·개념 그림 캡처)은 [ENTRY](ENTRY.md)로 옮겼습니다. 이 자리는 옛 링크가 이어지도록 남긴 안내입니다.

### 4.2 알고리즘 복습 연구소
<a id="알고리즘-복습-수업"></a>

- **코드 구조:** `src/lib/classroom/review/`에 순수 엔진(샌드위치, 순서도 실행기, 추상화 데이터)을 두고, 화면 컴포넌트는 `src/components/student/review/`에 배치합니다.
- **순서도 (`flowchart.tsx`):** 퍼즐 실습(3열), 예시 공방(2열), 자유 공방(4열). 임의 JS 실행 없이 순수 표현식 인터프리터(`flow-runner.mjs`)로 동작합니다.
- **축제 복습 게임 (`festival.tsx`):** 게임 번들 `public/festival-romance.html`은 `teaching-materials/festival-romance/build.cjs`로 다시 빌드하고([게임 README](../teaching-materials/festival-romance/README.md)) 학생 화면은 그것을 iframe으로 엽니다. iframe 주소·sandbox는 [`festival-embed.ts`](../src/lib/classroom/review/festival-embed.ts)의 `festivalFrame`이 고릅니다. 운영 빌드에서 엔트리 작업실 호스트가 정해져 있으면 그 호스트(`allow-same-origin` 허용, 다른 사이트라 쿠키에 닿지 못함), 아니면 같은 주소의 `allow-scripts allow-forms`입니다. 교사 화면은 [`festival-report.ts`](../src/lib/classroom/review/festival-report.ts)가 게임의 장 정의에서 문항 이름을 읽습니다.
- **AI 엔드포인트 (`POST /api/classroom/ai`):** 샌드위치 명령 기록의 HMAC 서명 확인, 학생별 사용량 장부(`csAiUsage/{uid}`, 한도는 [PRD §4.3](PRD.md#43-선택-복습-수업-공통-정책)), 결과 TTL 캐시(24시간, 추상화 상담 답변 제외)를 적용합니다. 세 실습 가운데 어느 것이든 지시문이나 모델을 바꾸거나, 모델에 보내는 내용을 답이 달라질 만큼 바꾸면 `src/lib/server/review-ai.ts`의 `promptVersion`도 올려 옛 캐시를 쓰지 않게 합니다. 지시문이 있는 파일은 `review-ai.ts`의 `rolePrompt`에서 찾습니다.
- **실제 AI 품질 검사:** 유료 Solar 호출은 [AGENTS의 먼저 묻는 일](../AGENTS.md#검증-및-배포-규칙)을 따릅니다.

### 4.3 학년도·교육과정·수행평가·대시보드
<a id="43-대시보드-및-교사-미리보기"></a>
<a id="대시보드-파일럿"></a>
<a id="교실-입장대시보드-조회-성능"></a>
<a id="대시보드-및-화면-셸"></a>

#### 학년도와 담당 반
- **반 선택 세션:** `SessionProvider`의 `useTeacherClass`는 탭 단위 `sessionStorage`로 선택 반을 관리하며 URL 쿼리(`?classId=...`)와 연동됩니다. 화면이 보던 반이 세션 재확인으로 `classIds`에서 빠지면(다른 탭의 학년도 변경, 강사 담당 반 변경) 반을 고른 것처럼 세션이 가진 반으로 옮기고 주소도 바꿉니다. 처음부터 담당이 아닌 반을 적은 주소는 그대로 요청해 서버의 거절(403)을 보여 줍니다. 이 훅을 쓰는 화면은 반이 바뀌면 앞 반에서 읽은 기록을 화면에 남기지 않습니다(반을 `key`로 다시 만들거나, 응답의 반이 고른 반과 같을 때만 보이거나, 수행평가처럼 상태를 비움. `tests/school-year.spec.ts`의 `열어 둔` 검사 2개).
- **학년도와 보기 전용:** 정책은 [PRD §6.1](PRD.md#학년도)입니다. 서버 `auth.ts`의 `member`가 요청마다 계정의 담당 반 가운데 한 학년도의 반만 남기고(운영 학년도, 교사는 `viewYear`가 있으면 그 학년도), 세션 응답에 `schoolYear`(보는 학년도)와 `activeYear`(운영 학년도)를 싣습니다. 지난 학년도(`schoolYear < activeYear`)를 보는 교사가 쓰기 요청(`authorized`)을 보내면 담당 반을 비워 넘기므로 반에 묶인 변경은 각 함수의 담당 반 검사에서 막히고, `authorized`가 그 403을 `YEAR_READ_ONLY`로 바꿔 돌려줍니다. 담당 반 검사가 없는 쓰기(시간표 `지금 갱신`, 강사 담당 반, 강좌 배점)는 `requireWritableYear`를 직접 부릅니다. 반의 기록을 바꾸는 새 서버 함수는 이 둘 중 하나에 걸리게 만듭니다. 다음 학년도(`schoolYear > activeYear`)는 미리 준비하는 학년도라 담당 반을 그대로 넘기고, 학생이 로그인하는 데 쓰는 것을 만드는 함수(`updateFirstEntry`, `resetStudentPassword`)만 `requireOperatingYear`를 불러 운영 학년도가 아니면 `YEAR_NOT_OPERATING`(403)으로 거절합니다(명부 스크립트의 `issue` 모드도 같은 이유로 거절). 화면은 `useYearLock`의 `locked`(지난 학년도)와 `signInLocked`(운영 학년도가 아닌 모든 학년도)로 그 버튼을 끄고 `aria-describedby`로 `AppShell`의 알림(`school-year-notice`)을 가리킵니다. 반·학생 ID는 직접 조립하지 않고 `src/lib/classroom/school-year.mjs`의 함수로 만듭니다(서버·화면·운영 스크립트 공용).
- **강사 담당 반 배정:** 정책은 [PRD §5.5](PRD.md#강사-담당-반)입니다. `school-years.ts`의 `readInstructorClasses`·`saveInstructorClasses`가 `GET`·`POST /api/classroom/instructor-classes`를 처리합니다. 저장은 `csAccounts/instructor.classIds`에서 보는 학년도의 반 ID만 고른 반으로 바꾸고(`withYearClasses`) 다른 학년도 몫은 그대로 둡니다. 계정 문서에 revision이 없어 화면이 읽은 배정(`expected`)을 대신 확인하며, 확인 순서는 교사 여부(403 `TEACHER_ONLY`) → 지난 학년도(403 `YEAR_READ_ONLY`) → 보는 학년도가 요청과 다름(409 `YEAR_CHANGED`) → 그 학년도에 없는 반(400 `INVALID_CLASS`) → 강사 계정 없음(404 `INSTRUCTOR_NOT_FOUND`) → 결과가 저장된 값과 같으면 쓰지 않고 성공 → 읽은 배정과 다름(409 `REVISION_CONFLICT`)입니다. 화면(`settings/instructor-classes.tsx`)은 저장하지 않은 선택이 있으면 `SchoolYearsPanel`의 `hold`로 학년도 조작을 멈춥니다.

#### 교육과정과 수행평가
- **교육과정 판과 강좌 진도:** <a id="교육과정-판과-강좌-진도"></a>정책은 [PRD §4.5](PRD.md#학년도별-교육과정-판과-강좌)입니다. 판(강좌·선택 복습·진도율 공식·대시보드 모양, `2026` 판의 배점)은 `src/lib/classroom/curriculum.ts`에 코드로 있고 DB에 저장하지 않습니다. `2027` 판의 배점만 학년도별로 `csAssessmentScales`에 저장합니다. 언제나 반 ID의 학년도로 고릅니다(`curriculumOfClass(classId)`).
  - **수행평가 기준 보존:** 2026학년도는 `curriculum.ts`의 강좌·배점과 [평가 항목](../src/lib/classroom/assessment-items.ts)을 고정합니다. 이후 판에서 수업을 바꿀 때 과거 항목을 재생성하지 않습니다. 조회 목록·미션 제출 필드·집계는 같은 항목을 사용합니다. 2026학년도 수업 운영 중에는 평가 항목이 달라지는 개편을 별도 수업으로 준비합니다.
  - **수업 목록:** `catalog.ts`의 `lessonsFor(curriculum)`가 강좌 순서의 정규 수업과 선택 복습을 돌려줍니다. 수업 정의 객체는 고치지 않고, 판에서 구분이 달라지는 수업만 `mode`·`category`를 바꾼 복사본으로 줍니다(`2026` 판의 결과는 `RELEASED_LESSONS`의 객체 그대로). `lessonIn(curriculum, id)`는 판 목록의 수업을, 목록에 없는 수업(공개 전 수업)은 `findLesson`의 정의를 줍니다. 학생 대시보드·반 정보, 학생 수업 화면(`app/classroom/[id]/page.tsx`), 교사 대시보드·미리보기·수행평가·인정결석이 판을 거치고, 수업 내용만 쓰는 채점·저장·AI 리뷰는 `findLesson`을 그대로 씁니다. 화면에서 정규·복습을 가를 때는 전역 정의가 아니라 서버가 준 목록의 `mode`를 봅니다.
  - **응답:** 세션의 학년도는 늦을 수 있으므로 `GET /api/classroom/student`·`/student/class`·`/teacher`·`/assessment` 응답이 판 ID(`curriculum`)를 싣고 화면은 `curriculumById`로 판을 고릅니다. 학생 대시보드는 학기(`term`, 서버의 한국 날짜와 `termOn`)도 싣고, 학생 작업은 `studentDashboardFieldPaths`의 `fieldMask`로 읽은 요약(`StudentWorkSummary`, `studentWorkSummary`)만 돌려줘 작품 원문·답안·피드백을 뺍니다(`Work`와 진도·배지·도장·이어하기 동등성은 `tests/dashboard-summary.test.ts`가 확인).
  - **계산:** `lesson-mean`은 `lessonMeanPercent`(단계별 `완료 수/전체 수`만 받아 BigInt 분수로 계산하고 마지막에 한 번 내림), `stage-sum`은 지금의 `overallPercent`입니다. 학생 강좌 카드는 `course-progress.ts`의 `courseProgress`(강좌별 진도율·완료 수·이어갈 수업·지난 학기 여부)가 만들고 수행평가의 `courseResult`와 같은 계산을 씁니다. 반올림한 표시용 `percent`를 다시 평균하지 않습니다.
  - **단계:** `progress.ts`의 `stagesOf`·`hasPractice`·`nextStageOf`·`stageIn`이 있는 단계의 단일 기준입니다. 단계 탭·진도 고리·도장(`stampsOf`)·`남은 활동`은 이 함수들을 쓰고, 저장된 단계는 읽을 때(`dropStaleAnswers`)와 저장할 때(`validateDraft`) `stageIn`으로 바로잡습니다(읽기만으로 DB를 고쳐 쓰지 않음).
  - **검사:** `tests/curriculum.test.ts`(판 불변식, `2026` 판이 예전 목록·구분과 같음, 경계값, 단계, 강좌 카드)와 `tests/curriculum.spec.ts`(2027학년도 학생·교사 화면, 두 단계 표본 수업)입니다. E2E는 2027학년도를 준비·전환했다가 되돌립니다. 개발 서버는 페이지와 API가 학년도 설정 기억을 따로 가져 전환을 모르는 서버처럼 굴지만, 지금 운영 학년도의 학생은 거절 전에 설정을 다시 읽으므로([§4.5](#45-데이터-구조)) 따로 기다리지 않습니다(`tests/school-year.spec.ts`가 설정 문서를 직접 바꿔 이 경로를 확인).
- **수행평가 진행률 (`/teacher/assessment`):** 정책은 [PRD §5.6](PRD.md#수행평가-진행률)입니다. 서버 `teacherAssessment`는 세션·담당 반 확인 트랜잭션이 끝난 뒤, 트랜잭션 밖에서 명단 질의와 `getAll(..., { fieldMask })`로 진도 필드만 읽습니다(읽기·쓰기 트랜잭션이면 학생 저장과 잠금이 겹침). 평가 구분은 그 반 [교육과정 판](#교육과정-판과-강좌-진도)의 강좌이고(이름·수업·진도율 공식. 배점은 `2026` 판만 강좌에 있고 나머지는 응답의 `scales`), 인정결석을 뺀 학생별 결과(`courseResult`)·점수(`scoreOn`)·엑셀 시트 내용(`courseSheet`)은 `src/lib/classroom/assessment.ts`가 강좌의 공식과 배점으로 계산합니다(`stage-sum`은 진행률 고리와 같은 `overallPercent`, `lesson-mean`은 `lessonMeanPercent`). 배점이 없는 강좌는 점수가 `null`입니다. 시트 모양은 공식이 정하며, `lesson-mean`이면 단계별 합계 대신 수업별 진도율을 싣습니다. 2026학년도 기준인 `ASSESSMENT_PARTS`·`assessmentPart`·`assessmentResult`·`assessmentSheet`는 `2026` 판의 강좌와 같은 값으로 남아 있고(`tests/curriculum.test.ts`가 둘이 같은지 확인) 화면 안내 문구는 그 강좌에 적용되는 배점으로 만듭니다. 서버는 고른 수업(`lessons=`)과 인정결석으로 빼는 수업이 그 반의 판에서 정규 수업인지 확인하는데, 어느 수업이 정규인지가 반에 달려 있어 이 확인은 세션·담당 반 확인 뒤에 합니다(비로그인 401·남의 반 403이 `INVALID_LESSON` 400보다 먼저). 또 진도 필드 목록(`progressFieldPaths`)에 프로그래밍 미션과 순서도 미션 제출을 넣습니다(골라 읽은 진도가 문서 전체로 낸 진도와 같은지 단위 검사). 엑셀 파일은 패키지 없이 `src/lib/classroom/xlsx.ts`가 만듭니다(압축하지 않은 ZIP에 시트·정해 둔 서식 8가지를 담음). 이 파일의 XML을 바꾸면 검사가 구조만 확인하므로 만든 파일을 실제 엑셀에서 열어 복구 안내가 없는지 봅니다. 서버는 구분을 모르고 고른 수업을 한 번에 읽으며, 화면이 구분에 맞는 수업만 골라 계산합니다. 인정결석 저장은 `saveExcusedAbsences`(`POST /api/classroom/assessment/{반}/excused`, 바꿀 학생·수업 목록과 revision)이고, 화면은 저장 응답으로 표를 다시 계산할 뿐 학생 기록을 다시 읽지 않습니다. 이 기능의 파일(교사 화면 `teacher/assessment`·`teacher/assessment-scale`·`teacher/assessment-excused`·`teacher-toolbar`, `assessment.ts`·`assessment-items.ts`·`xlsx.ts`·`progress.ts`, 서버 `teacherAssessment`·`saveAssessmentScale`·`saveExcusedAbsences`)은 로컬 선별 도구에 매핑이 없으므로, 바꿀 때는 [미분류 파일 절차](#미분류-파일-로컬-검사)로 `tests/assessment.test.ts`·`tests/curriculum.test.ts`·`teacher-assessment`·`curriculum`과 진행률 고리 검사(`student-progress`·`classroom-connected-ui`)를 고릅니다.

#### 교사 화면
- **교사 수업 미리보기 (`/teacher/preview/[id]`):** `LessonPreview`와 `usePreviewWork`는 실제 `LessonShell`(`preview` 속성)과 `LessonEditor`(`mode="preview"`)로 렌더링하며, 학생 학습 컬렉션 쓰기를 엄격히 차단하고 컴포넌트 메모리에서만 동작합니다.
- **교사 제출 작품 열람 및 인라인 실행 (`SubmissionViewer` · `EntryProjectPreview`):** 화면·폭·`Escape` 순서는 [DESIGN §4.4](DESIGN.md#학생교사-대시보드)를 따르며, 파싱 실패 시에만 번호 목록으로 폴백합니다. E2E 검사에서는 iframe 언마운트 경합을 막기 위해 `무대 처음 위치로` 버튼이 활성화된 뒤 `Escape`를 입력합니다.

#### 조회와 읽기 횟수
- **조회 전용 서버 함수:** 읽기만 하는 요청은 `authorizedRead`(읽기 전용 트랜잭션)로 세션을 확인합니다. `authorized`의 읽기·쓰기 트랜잭션은 읽은 문서를 끝날 때까지 잠가, 교사의 반 전체 조회가 학생 저장을 기다리게 합니다. 읽기 전용 안에서 쓰면 오류가 나므로 쓰기가 있는 함수만 `authorized`를 씁니다.
- **읽기 최적화·손들기 중지 검사:** `tests/help-paused.spec.ts`는 손들기 중지·교사 수동 조회를, `tests/read-polling.spec.ts`는 [PRD §5.1 학생 화면 갱신](PRD.md#51-학생-대시보드-및-이번-수업-전환)·[§5.5 손들기](PRD.md#설정과-손들기)·[§6.2 활동 기록](PRD.md#62-세션-및-다중-접속-제어)의 간격과 권한·느린 응답 경합(PC 시계가 어긋난 경우 포함)을 확인합니다. 간격을 바꾸면 PRD와 이 검사를 함께 고칩니다. 교사 화면의 `최근 4분 활동` 인원은 교사 PC 시계가 아니라 서버가 답한 조회 시각(`checkedAt`)에서 `src/lib/classroom/features.ts`의 `RECENT_ACTIVITY_MS`(활동 보고 간격 `SESSION_ACTIVITY_MS` + 1분)로 세므로 보고 간격을 바꾸면 함께 따라가고, 문구는 `tests/classroom-connected-ui.spec.ts`가 확인합니다.
- **손들기 활성 모드 검사:** `help-requests`·`help-races`와 관련 UI 검사는 지우지 않고, 공유 설정(`src/lib/classroom/features.ts`의 `CLASSROOM_HELP_ENABLED`)이 false이면 명시적으로 건너뛰며 통과로 세지 않습니다. 재개할 때는 설정을 true로 바꾸고 다시 빌드해 이 검사를 실행합니다.
- **읽기 횟수 표본:** `tests/read-usage.spec.ts`는 공개 수업 전부·학생 27명·담당 반 11개의 10분 가상 시간 요청 샘플이며 과금 실측이 아닙니다. 다른 Playwright 실행과 병렬로 돌릴 때는 `--output` 경로를 분리해야 합니다. 활동 갱신 응답은 계정 쓰기를 표본에서 빼려고 fixture로 두고 세션 비용은 별도 모형으로 계산합니다.

### 4.4 학교 시간표 연동 Fixture
<a id="학교-시간표-연동"></a>

- **운영 갱신:** 공개 조회는 `http://comci.net:4082/st`의 현재 요청 규칙과 학교 검색에서 코드에 설정한 학교명·지역·학교코드가 모두 일치하는지 확인합니다. 공식 API 계약은 아니므로 구조가 바뀌면 마지막 정상본을 유지하고 오류를 표시합니다. 현재 두 주 공개 기준 갱신당 외부 요청 4건(페이지 GET 1건, 학교 확인·각 주 POST)이며 최대 네 주까지 6건입니다. 학교 단위 lease·일별 성공 기록으로 중복 예약 실행을 막습니다. 최근 5분 안에 정상 갱신한 자료가 있으면 예약 호출은 외부 재조회 없이 완료합니다. Cron 등록·운영 확인은 [서버 안내](FIREBASE_SETUP.md#학교-시간표-자동-갱신)에 있습니다.
- **학년도:** 받은 한 주는 시작일이 속한 학년도(3월 1일 시작, `schoolYearOfDate`)의 반 ID로 저장합니다. 그 학년도가 설정에 없으면 운영 학년도의 반에 붙입니다. 그 학년도 설정의 학년마다 컴시간의 반 수가 설정과 다르면 `TIMETABLE_CLASS_COUNT`로 갱신을 거절하고 마지막 정상본을 유지합니다. 컴시간은 반 수를 응답마다 하나만 주므로, 받은 주들이 두 학년도에 걸치고 두 학년도의 반 수가 다르면 그 갱신 전체가 거절됩니다. 문서가 학교마다 하나라 최근 주만 담으므로 지난 학년도의 시간표는 남지 않습니다.
- 자동 테스트는 `CS_TIMETABLE_FIXTURE=1`로 실제 컴시간 서버(`comci.net`) 대신 `scripts/timetable-fixture.mjs`의 `127.0.0.1:4781` 합성 서버를 씁니다. Playwright `webServer`가 이 값으로 앱을 띄우며, 데모 프로젝트·로컬 에뮬레이터에서만 켜지고 Vercel에서는 켜지지 않습니다.
- 합성 서버는 v1 형식이라 v2 암호화·난독화 해제는 `tests/timetable-parser.test.ts`의 단위 검사로만 고정합니다. 컴시간은 함수·변수·항목 이름과 요청 주소·암호문 표시를 수시로 바꾸므로 코드에 고정하지 않고, 화면 코드가 그 값을 쓰는 자리에서 읽습니다(`readProtocol`이 요청 주소·본문 규칙·암호문 표시·AES 키를 읽고 `readTimetableFields`·`readFieldCipher`·`readSchoolCodeDivisor`를 부릅니다). 같은 값이 화면 코드 여러 곳에서 다르게 읽히거나 요청 방식이 POST가 아니면 추측하지 않고 실패합니다.
- 컴시간이 형식을 바꿔 운영 갱신이 실패하면 `fetchSchoolTimetable`을 임시 로직 검사 파일에 복사해 실제 컴시간에 갱신 한두 번 분량만 실행해 원인을 찾고, 고친 뒤 같은 방법으로 확인합니다. 화면 코드 읽기는 `readProtocol`에 모여 있으니 먼저 받은 페이지로 이 함수가 어느 값을 읽지 못하는지 봅니다. 응답에 교사 이름이 있으므로 원문은 출력·커밋하지 않고 임시 파일은 지웁니다.

### 4.5 데이터 구조
<a id="데이터-구조"></a>

Firestore 컬렉션·필드와 서버가 쓰기 전에 하는 검사입니다. 브라우저 직접 접근 거부와 권한 경계의 제품 기준은 [PRD §8](PRD.md#8-데이터-무결성-및-보안-원칙)을 따릅니다.

- `csSettings/school`: 학년도 설정. `revision`, `activeYear`(운영 학년도), `years["<학년도>"].grades["<학년>"]`의 `classCount`(1~20)·`maxNumber`(1~50). 문서가 없으면 `revision: 0`, 운영 학년도 2026, 2026학년도 2학년 11개 반·27번까지로 읽습니다(`defaultSchoolSettings`). 읽지 못하거나 형식이 맞지 않으면 기본값으로 넘어가지 않고 요청이 503으로 끝납니다. 2026학년도 항목은 고칠 수 없고 학년도는 20개까지입니다. 교사만 `/api/classroom/school-years`(조회·저장), `…/active`(운영 학년도), `…/view`(보는 학년도)로 다루며, 저장과 운영 학년도 변경은 revision을 확인합니다. 교직원 요청과 학생 로그인은 이 문서를 매번 읽고, 로그인한 학생의 요청은 서버가 60초 동안 기억한 값(`SETTINGS_MEMORY_MS`)을 씁니다. 다만 기억한 운영 학년도와 학생의 학년도가 달라 거절하게 될 때는, 그 계정의 세션을 가진 요청에 한해 거절하기 전에 이 문서를 다시 읽습니다(`auth.ts`의 `authorized`, 꾸며 낸 쿠키로는 읽기가 늘지 않음): 전환 직후에 들어오는 학생은 새 학년도 학생이라, 전환을 아직 모르는 서버가 이들을 돌려보내지 않게 합니다. 이전 학년도 학생이 그 서버에 최대 60초 더 남는 것은 그대로입니다.
- **학년도별 ID:** 2026학년도는 반 `2-1`, 학생 UID `student-20101`, Auth 이메일 `s-20101@cs-class.invalid` 그대로이고, 2027학년도부터 `2027-2-1`, `student-2027-20101`, `s-2027-20101@cs-class.invalid`입니다(`2026-2-1` 형식은 받지 않음). 학생이 입력하는 학번은 같습니다. 아래 컬렉션은 모두 계정 UID나 반 ID에 묶여 있어 학년도별로 나뉩니다. 새 컬렉션도 계정 UID나 반 ID에 묶고 학번이나 반 번호만으로 저장하지 않습니다.
- `csAccounts`: 역할·반·변경 필요 여부·세션 해시·무활동 시각. 평문 개인 비밀번호를 저장하지 않습니다. `disabled`만 있으면 교사가 명단에서 뺀 학생(로그인 막힘, 기록 유지)이고 `authBusy`와 함께면 등록 중단입니다. 학생 계정의 `year`는 학년도이며 없으면 2026학년도입니다(명부 스크립트가 넣음). 교사·강사의 `classIds`는 모든 학년도의 담당 반을 함께 담고, 서버가 요청마다 한 학년도의 반만 골라 씁니다. 학년도를 준비하면 그 학년의 반을 모든 교사 계정의 `classIds`에 더합니다. 강사(`instructor`)의 `classIds`는 선생님이 설정 화면에서 학년도 몫만 바꿉니다([강사 담당 반 배정](#대시보드-및-화면-셸)). 교사의 `viewYear`는 운영 학년도가 아닌 학년도를 볼 때만 있습니다.
- `csClasses`: 공개 수업·이번 수업·revision. 수업을 열고 닫는 규칙과 닫아도 학생 작업을 지우지 않는 것은 [PRD §5.6](PRD.md#교사-대시보드의-1차-범위)을 따릅니다.
- `csWork`: 학생별 초안·풀이 결과·검증·최근 제출본·revision. 활동지의 답은 `draft.worksheet`, 제출한 답의 사본은 `submission.worksheet`에 있습니다. 프로그래밍 수업의 초안은 `draft.programming`, 미션별 검증·제출은 `missions`에 함께 보존합니다. 완료는 서버가 판정합니다. [선생님 확인 요청](PRD.md#선생님-확인-요청)은 학생 화면에서 누른 시점의 요청 번호와 상태(`expected`, 첫 요청만 생략)를 저장 트랜잭션에서 대조합니다. 교사 결정은 초안 revision을 올리지 않습니다. `review`에 있는 최근 결정을 재요청 때 `lastReviewDecision`으로 옮기되 작품은 복제하지 않습니다. 새 결정이 오면 이 필드를 지웁니다. 결과 조회와 응답 유실 복구는 같은 초안에서 바뀐 교사 결정을 수신하면 재전송을 멈춥니다.
- `csTodos/{uid}`: 본인 개인 할 일의 `revision`과 `items`(항목 ID·텍스트·완료 의도). 서버 세션 UID만 사용하고 교사도 다른 사용자의 목록을 조회하지 않습니다.
- `csExcusedAbsences/{classId}`: 수행평가에서 뺀 수업의 `revision`, `items`(학생 UID·수업 ID·사유·메모·처리 시각·처리한 역할), `log`(처리·되돌림, 최신순 200건). `csSchedules`처럼 반마다 문서 하나이며, 담당 교사·강사만 서버 트랜잭션에서 학생이 그 반인지·그 반의 교육과정 판에서 정규 수업인지·revision을 확인해 씁니다. 이미 반영된 변경을 다시 보내면 revision을 올리지 않고 그대로 돌려줍니다.
- `csAssessmentScales/{year}`: 학년도별 강좌 배점 설정의 `revision`과 `courses[courseId]`(`max`·`step`·`deduct`·`floor`). 선생님 계정만 `/api/classroom/assessment/scales`로 씁니다(`2026`학년도·지난 학년도 수정 거절, `revision` 대조, 같은 값 재전송은 revision을 올리지 않음). `2026` 판 반의 조회는 코드 고정 배점을 내려주어 이 문서를 읽지 않습니다.
- `csSchedules/{classId}`: 반 일정의 `revision`과 `items`(항목 ID·제목·한국 날짜·선택 수업 ID). 학생은 본인 반 조회만, 교사·강사는 담당 반 조회·수정만 허용합니다. 계정·반 권한·열린 수업을 같은 서버 트랜잭션에서 확인합니다.
- `csTimetables/<학교코드>`: 정규화한 학교 정보 수업의 날짜·반(주가 속한 학년도의 반 ID)·교시·시작 시각·변경 표시·원본 수정 시각·확인 시각과 비공개 갱신 lease/시도 시각/예약 성공 날짜. 서버 조회에서 반을 제한하고 lease 인증값은 응답하지 않습니다. 직접 일정과 저장소를 분리해 갱신 실패나 수업 교체가 수동 기록을 덮어쓰지 않습니다.
- 쓰기는 Origin·세션 UID·revision을 검사합니다. 재시도·동시 변경의 제품 의미는 [PRD §3.2](PRD.md#작업-저장과-통신-비용), 일정 한도는 [PRD §5.3](PRD.md#작은-버전의-경계와-저장-동작)을 기준으로 합니다.
- `csFirstEntry/{classId}`: 반 공통 첫 입장 코드의 SHA-256 해시·만료 시각·연 교사 UID·틀린 코드 횟수. 코드 원문은 저장하지 않고, 닫거나 틀린 코드가 50번 쌓이면 문서를 지우며 만료된 문서는 다음에 열 때 덮어씁니다.
- `csRateLimits`, `csGoogleExchanges`: 로그인 제한과 Google 로그인 토큰 재사용 방지. 로그인 제한은 출처·계정 단위 횟수만 저장하고, 문서 이름은 IP 주소나 계정을 해시한 값입니다. IPv4는 해시를 전부 대입해 되돌릴 수 있으므로 `expiresAt`(제한 시간이 끝나는 때, Google 토큰 기록은 하루 뒤)에 TTL로 지웁니다. 운영 적용 상태는 [운영 환경 현황](FIREBASE_SETUP.md#운영-환경-현황)에 있습니다.
- `csQuestions`(+`answers`)·`csCommunityLimits`: 우리 반 질문·답변과 계정별 분당 작성 횟수. `csHelpRequests`(+`ids`)·`csHelpSnapshots`·`csHelpLimits`: 손들기 요청·요청 당시 저장본·분당 횟수(손들기 중지 중에도 보존). `csAiUsage`·`csAiCache`·`csAiRequests`: 복습 AI 사용량과 `expiresAt` TTL이 걸린 캐시·요청 기록.
- 무활동 만료·연장·동시 접속·저장 기록의 제품 정책은 [PRD의 로그인 정책](PRD.md#로그인-정책)에 모읍니다. 서버 세션은 계정의 세션 해시·활동 시각과 대조합니다.
- 세션 쿠키는 HttpOnly·SameSite=Strict, 배포 환경 Secure이며 지속 만료일을 넣지 않습니다. 창 닫기가 로그아웃을 보장하지 않는 점은 [PRD §6.2](PRD.md#62-세션-및-다중-접속-제어)에 있습니다.

---

## 5. 운영 도구 및 트러블슈팅 (Tools & Troubleshooting)

### 5.1 학생 명부 및 계정 관리 도구
<a id="실학생-명부-준비와-반별-발급"></a>
<a id="첫-실제-수업-확인-순서"></a>

실제 학생 명부의 변환·등록·반별 발급·백업과 첫 실제 수업 확인 순서는 운영 DB에 쓰는 절차라 [서버 안내의 실제 학생 명부와 첫 수업](FIREBASE_SETUP.md#실제-학생-명부와-첫-수업)으로 옮겼습니다. 이 자리는 옛 링크가 이어지도록 남긴 안내입니다.

### 5.2 실패 진단 및 에러 로깅 규격
<a id="실패-진단과-오류-번호"></a>

- 서버 오류 응답은 `src/lib/server/failure-log.ts`를 통해 고정된 5개 필드(`requestId`, `operation`, `category`, `status`, `timestamp`)를 구조화 로깅합니다. 분류가 `unexpected`인 오류에만 허용 목록에 있는 `errorName`(오류 종류, 예: `TypeError`)과 `errorCode`(Firestore gRPC 상태 이름, 예: `ABORTED`, 또는 `FIREBASE_NOT_CONFIGURED` 같은 서버 설정 코드)를 더하고, 목록 밖의 값은 남기지 않습니다. 오류 메시지·스택·원인은 기록하지 않습니다. 실패한 API 응답(4xx·5xx)의 헤더 `X-Request-ID`가 로그의 `requestId`입니다.
- 학생 식별자, 인증 토큰, 비밀번호, Zod 에러 상세 등 민감 정보는 로그로 복사하지 않습니다.

### 5.3 트러블슈팅 FAQ
<a id="stitch-연결"></a>
<a id="stitch-상태"></a>

- <a id="포트-충돌"></a>**포트 충돌 (9099, 8080, 3000):** 아래 명령으로 포트를 차지한 프로세스와 그 명령줄을 확인합니다. 이 저장소의 에뮬레이터·앱이 비정상 종료해 남은 것이면 종료합니다. 다른 프로젝트의 에뮬레이터·서버이거나 주인을 알 수 없으면 끄지 않고 사용자에게 묻습니다. 그대로 두고 E2E를 돌리면 Playwright가 그 서버를 재사용하고 검사가 그쪽 에뮬레이터에 씁니다. 포트는 `firebase.json`·검사·서버 보호 코드(`guest-mode.ts` 등)에 고정돼 있어 E2E를 다른 포트로 옮길 수 없습니다.
  ```powershell
  Get-NetTCPConnection -LocalPort 9099,8080,3000 -State Listen -ErrorAction SilentlyContinue | Sort-Object OwningProcess -Unique | ForEach-Object { Get-CimInstance Win32_Process -Filter "ProcessId=$($_.OwningProcess)" } | Select-Object ProcessId, CommandLine
  ```
- <a id="next-dev-새로-고침-반복"></a>**로컬 `next dev` 화면이 계속 다시 열릴 때:** 12/19 한 PC에서 화면이 초당 몇 번씩 새로 고침되어 로딩 화면("교실을 준비하고 있어요")을 넘지 못했고, 서버 로그에 `✓ Compiled in 1ms`가 끝없이 반복됐습니다. E2E도 그 화면에서 멈췄습니다. 같은 날 메인 폴더와 작업 트리, 캐시가 있을 때와 없을 때, 미리보기 창을 함께 열었을 때, 탭을 연 채 서버를 다시 켰을 때 모두 재현되지 않았고 `review-abstraction.spec.ts`는 `next dev`로 통과했습니다.
  - **원인 후보:** 당시 쓰던 Next 16.4.6 개발 서버는 페이지가 HTML에서 받은 HMR(화면 부분 갱신) 버전으로 구독할 때 그사이 서버 버전이 올랐으면 그 탭에(`HMR hash mismatch`), 페이지의 변경 구독을 만들다 실패하면 연결된 모든 탭에(`error in … client subscription`) 새로 고침 신호 `reloadPage`를 보냅니다. 다시 연 탭이 같은 조건에 또 걸리면 앱이 뜨기 전에 다시 열리기를 되풀이합니다. 12/22 다시 생겼을 때 받은 신호는 모두 `HMR hash mismatch`였습니다. 계기는 확인하지 못했습니다. `.next/dev/logs` 기록은 원인으로 보지 않습니다. 로그 파일에 줄을 덧붙여도 HMR 버전이 오르지 않았습니다(같은 조건에서 CSS 규칙을 바꾸면 오름). 16.5.3은 `HMR hash mismatch`를 연결마다 첫 구독에서 한 번만 비교합니다. 이것으로 반복이 없어졌는지는 확인하지 못했습니다.
  - **다시 생기면:** 반복하는 탭의 개발자 도구 Network에서 `/_next/hmr` 웹소켓 메시지를 열어 `reloadPage`의 `data` 문구를 적어 둡니다. 개발 서버와 열어 둔 다른 탭·미리보기 창을 모두 닫고 다시 켭니다(12/22 이 방법으로 멈춤). 그래도 되풀이하면 `npm run build` 뒤 환경변수 `CI`를 `1`로 두고 `npx firebase emulators:exec --only auth,firestore --project demo-cs-class "npx playwright test tests/<파일>.spec.ts"`로 돌립니다. PowerShell은 `$env:CI = "1"`을 먼저 실행하고(그 터미널에 남으므로 끝나면 `Remove-Item Env:CI`, 남아 있으면 `npm run dev:emulator`도 `next start`로 켜짐), Bash는 명령 앞에 `CI=1`을 붙입니다. 빌드한 `next start`로 검사되며 12/19 이 방법으로 통과했습니다.
- **Playwright Secure 쿠키 이슈:** E2E 앱 주소는 항상 `http://localhost:3000`을 사용합니다. `127.0.0.1`에서는 운영 빌드의 Secure 쿠키 전송이 차단될 수 있습니다.
- **Stitch 디자인 연동:** API 키는 `STITCH_API_KEY` 환경변수로만 관리하며(설정 스크립트 `scripts/Set-StitchApiKey.ps1`) 저장소나 로그에 노출하지 않습니다.
- **Claude Code 전용 설정:** `.claude/`는 Claude Code만 읽습니다. `settings.json`은 비밀 파일 읽기, 운영을 바꾸는 도구, 위험한 git·배포 명령에 막기·확인 규칙을, 일반 `git push`·`gh pr merge`에 허용 규칙을 두고, `launch.json`은 내장 미리보기용 에뮬레이터 앱 실행 설정(`dev:emulator`와 같은 명령)입니다.
  - 이 규칙은 명령 문자열만 비교하는 실수 방지 장치라 보안 경계가 아니며, 목록을 여기에 옮겨 적지 않습니다. 무엇을 해도 되는지는 모든 에이전트가 [AGENTS의 승인 범위](../AGENTS.md#검증-및-배포-규칙)를 따릅니다.

---

## 6. 문서 작성 기준
<a id="문서-작성-기준"></a>

사람과 모든 에이전트가 같은 기준으로 문서를 고칩니다.

### 6.1 주제별 단일 위치
한 주제는 한 문서에만 쓰고, 다른 문서에는 링크만 둡니다. 같은 규칙을 여러 곳에 쓰면 한 곳만 바뀌어 나머지가 틀리게 됩니다.

| 주제 | 단일 위치 |
| :--- | :--- |
| 에이전트 금지사항·승인 범위 | [AGENTS](../AGENTS.md) |
| 로컬 환경·로컬 합성 계정 | 이 문서 §1 |
| 반영 경로·검증 방법·명령 | 이 문서 §2~3 |
| 제품 정책·사용 한도·권한, 학생이 보는 수업 구성·통과 기준 | [PRD](PRD.md) |
| 엔트리 작업실·채점기·팔레트 구현과 내부 처리 한도 | [ENTRY](ENTRY.md) |
| 그 밖의 구현(데이터 구조·복습 연구소·학년도·수행평가·대시보드·시간표) | 이 문서 §4 |
| 화면·토큰·접근성 | [DESIGN](DESIGN.md) |
| 배포 게이트·운영 절차(명부·첫 수업 포함)·운영 환경 현황 | [FIREBASE_SETUP](FIREBASE_SETUP.md) |
| 현재 진행·최근 반영·다음 작업·남은 한계 | [HANDOFF](HANDOFF.md) |
| 날짜 붙은 조사·검토 보고서·화면 캡처(현재 동작 기준 아님) | `docs/reference/`(HANDOFF·보관 원문·수업 자료 안내에서 링크) |
| 지난 원문 | [보관함](archive/README.md) |

**PRD와 ENTRY의 경계:** 교사가 학생에게 설명하는 데 필요한 것(만들 수 있는 것과 학생 팔레트에 보이는 블록 이름, 통과 기준, 누가 확인하는지, 진행률·완료에 드는지, 학생이 화면에서 겪는 한도, 학생이 고를 수 있는 것과 그 수, 안내·실패 문구가 나오는 때, 미션 ID)은 PRD에, 채점기가 판정하는 방법(숨은 시험 입력 값, 내부 블록 ID, 판정 알고리즘, 한도를 지키는 구현과 학생이 겪지 않는 내부 처리 한도, 파일 경로·자산 개수)은 ENTRY에 둡니다. 모든 엔트리 미션에 공통인 해석기 실행 한도(실행 블록·글자·말하기·반복·선 수)는 서버 처리 시간을 지키는 구현이라 수치를 ENTRY에 두고, PRD는 그 한도를 넘으면 통과하지 않는다는 것만 적습니다. 한 문단에 섞이면 절 단위로 나누고, ENTRY는 학생이 겪는 한도를 PRD로 링크해 숫자를 다시 쓰지 않습니다. 개념·퀴즈 문항 ID는 코드(`*-data.ts`·`lesson-answers.ts`)가 원본이므로 PRD에 적지 않습니다.

문서끼리 답이 다를 때:
- 위 표의 단일 위치가 이깁니다. 단 AGENTS의 '검증 및 배포 규칙'·'절대 금지 사항'이 모든 문서보다 우선합니다.
- HANDOFF의 날짜 붙은 사용자 결정과 절차 문서가 다르면 사용자에게 확인하고 절차 문서를 고칩니다.
- 어긋남을 본 에이전트는 작업 범위 안이면 사본을 링크로 바꾸고, 범위 밖이면 HANDOFF 다음 작업에 적습니다.

### 6.2 쓰기 규칙
- **절차와 상태를 나눕니다.** 절차 문서에는 절차만 씁니다. "현재 ~되어 있다" 같은 상태 중 운영 설정 상태는 FIREBASE_SETUP 끝의 운영 환경 현황 표(마지막 확인일 포함)에만, 작업 진행 상태는 HANDOFF에만 씁니다. HANDOFF는 운영 상태를 되풀이하지 않고 링크와 사용자 할 일만 둡니다.
- **HANDOFF는 짧게 유지합니다.**
  - "최근 반영"에는 PR 경로 변경과 사용자에게 보이는 변경을 적습니다. 5개까지 두고, 새로 적는 항목은 무엇·검증·한계를 세 문장, 약 300자 안으로 씁니다. 자세한 내용은 PR 설명에 둡니다. 항목은 PR 번호(직접 push는 커밋 제목)로 식별하고, 전체 E2E를 돌렸는지 반드시 적습니다.
  - 5개를 넘거나 아래 크기 한도에 걸리면 가장 오래된 항목을 지웁니다. 지우기 전에 아직 유효한 한계는 "남은 한계"로 옮깁니다. 원문은 Git과 PR에 남습니다.
  - HANDOFF 전체는 약 10KB 이내로 유지합니다. 12,000바이트(줄바꿈 LF 기준)를 넘거나 최근 반영이 5개를 넘으면 `node scripts/check-docs.mjs`가 실패합니다.
- **PR 경로 작업은 같은 PR에서 문서를 정리합니다.** HANDOFF 최근 반영을 추가하고, 끝난 다음 작업·해소된 남은 한계를 지우고, 끝난 계획은 보관 스냅샷으로 옮깁니다. 이번에 바꾼 규칙·수치·파일 이름은 `git grep -n "<값>" -- . ':!archive' ':!docs/archive'`로 찾아(`git grep`은 `.ignore`를 따르지 않으므로 보관 원문을 직접 뺌) 다른 문서의 사본을 고치거나 단일 위치 링크로 바꿉니다.
- **기록은 반영과 함께 씁니다.**
  - HANDOFF 기록은 반영하는 같은 PR·커밋 안에서, 병합 전에 알 수 있는 검증만으로 씁니다.
  - [공개 후 확인](FIREBASE_SETUP.md#ci와-운영-공개)에서 이상이 없으면 커밋하지 않고, 병합된 PR 설명 끝에 '공개 후 확인:' 한 줄(확인한 SHA와 범위)을 덧붙입니다.
  - 공개 후 확인이나 수업 현장에서 드러난 실패·우회·복구는 다음 반영에 함께 쓰고, 다음 반영이 없거나 그 사실이 다음 작업을 막으면 HANDOFF·운영 환경 현황만 고치는 문서 커밋으로 남깁니다.
  - '병합 완료'·'운영 확인'만 적는 커밋은 만들지 않습니다. 배포 ID·시각은 이상·우회·복구가 있을 때만 적습니다.
- **문서 정리 범위:** '문서 정리'를 요청받으면 이번 변경과 관련된 문서와 HANDOFF만 봅니다. 활성 문서 전체(`check-docs`의 대상)를 훑는 전수조사는 사용자가 명시할 때만 합니다.
- **계획 문서는 진행 중일 때만 둡니다.** 진행 중인 작업 계획은 도구의 기본 저장 경로와 관계없이 `docs/plans/`에 두고(폴더는 필요할 때 만듭니다) HANDOFF 현재 작업 상태에서 링크하며, 끝나면 보관 스냅샷으로 옮깁니다. HANDOFF에서 링크되지 않은 계획이 있으면 `check-docs`가 실패합니다. 현재 동작의 기준으로 계획 문서를 가리키지 않습니다.
- **진행 중 브랜치를 남깁니다.** 진행 중 브랜치가 있으면 HANDOFF 현재 작업 상태에 이름과 남은 일을 적습니다.
- **구조를 바꿀 때는 원문을 남깁니다.** 문서의 절을 크게 추가·삭제·이동하거나 문서를 옮길 때, 다른 문서가 고정 경로로 가리킬 수 있도록 원문을 `docs/archive/cs-class/<날짜>-<이름>/`에 README와 manifest(sha256 포함)와 함께 남기고 [보관함 목록](archive/README.md)에 항목을 추가합니다.
- **갱신일은 규칙이 바뀔 때만 고칩니다.** 각 문서 첫머리의 "갱신:" 날짜는 규칙·정책·절차의 내용이 바뀔 때만 고치고, 표현만 다듬을 때는 그대로 둡니다.
- **도구 중립으로 씁니다.** 여러 에이전트가 함께 읽으므로 특정 도구 이름에 기대는 규칙을 쓰지 않습니다. 도구 전용 설정은 그 도구의 폴더(예: `.claude/`)에 두고 §5.3처럼 따로 설명합니다.
