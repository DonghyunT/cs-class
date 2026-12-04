# 엔트리 실습 구현 (Entry Implementation)

갱신: 2026-12-04(Asia/Seoul). EntryJS 4.0.23 기반 엔트리 실습의 작업실·팔레트·실행·채점 구현 기준입니다. 학생이 보는 수업 구성·통과 기준과 학생이 겪는 한도는 [PRD](PRD.md#엔트리-수업-공통), 반영 경로·검증·새 수업 체크리스트는 [DEVELOPMENT](DEVELOPMENT.md), 작업실 주소·CDN이 지금 켜져 있는지 같은 운영 상태는 [운영 환경 현황](FIREBASE_SETUP.md#운영-환경-현황)을 따릅니다. 이 문서는 2026-11-30에 개발 안내 §4.1에서 옮겼습니다([옮기기 전 원문](archive/cs-class/2026-11-30-before-docs-restructure/DEVELOPMENT.md)).

---

## 1. 구조와 코드 위치
<a id="entry-구조"></a>

- **작업실 활동:** iframe의 실제 키·포인터·입력·스크롤·터치 조작을 `activity` 메시지로 초당 최대 한 번 부모 화면에 알립니다. 함수 편집 중에도 작품 내보내기와 별도로 전달하며, 합성 이벤트나 실행 타이머는 활동으로 보내지 않습니다. 서버 활동 보고 간격은 공통 세션 설정을 그대로 사용합니다.
- **iframe 격리:** 작업실(`public/entryjs/workspace.html`)과 브리지(`workspace.js`)는 격리 iframe에서 구동되며 부모의 쿠키나 세션에 접근할 수 없습니다. 앱과 같은 주소면 `allow-scripts`만 허용하고, 다른 주소(작업실 도메인·CDN)일 때만 `allow-same-origin`을 더합니다([`entry-workspace-frame.ts`](../src/lib/classroom/entry-workspace-frame.ts), 이 규칙의 단일 설명). 같은 주소에 둘을 함께 주면 iframe이 격리를 풀 수 있으므로 섞지 않습니다.
- **CORS·포커스:** `next.config.ts`가 `/entryjs/` 응답에 `Access-Control-Allow-Origin: *`를 붙입니다. PreloadJS는 작업실과 같은 주소의 파일에 `X-Requested-With`를 붙여 격리 iframe에서 사전 요청(OPTIONS)을 만들고 CDN은 OPTIONS에 405로 답하므로, `workspace.js`가 `createjs.RequestUtils.isCrossDomain`을 늘 참으로 바꿔 효과음을 사전 요청 없이 GET으로 받습니다(빼면 `entry-cdn` 검사가 효과음 2개로 실패함). [`src/proxy.ts`](../src/proxy.ts)는 남은 사전 요청에만 204로 답하는 안전장치입니다. 프록시 matcher는 `access-control-request-method` 헤더가 있는 요청으로 한정해 일반 파일 요청마다 Vercel 함수가 실행(과금)되지 않게 하므로 넓히지 않습니다. `Entry.init` 전 이미지 생성에 `crossOrigin="anonymous"`를 적용하여 픽셀 클릭 판정을 보장합니다. 질문창 커서 깜빡임 방지를 위해 중복 `focus()` 호출을 제한합니다.
- **수동 저장 연동:** 실행 중 전체 내보내기 대신 정지 상태의 코드만 반영하며, `useWork`를 통해 단일 불변 스냅샷으로 저장합니다.

## 2. 작업실 파일과 주소
<a id="entry-작업실-파일"></a>

- **자산 및 무결성:** `npm ci` 시 `scripts/prepare-entryjs.mjs`가 SHA-512 검증 후 `public/entryjs/vendor/`에 브라우저 자산을 준비합니다. `next.config.ts`는 `public/entryjs/vendor/`·`sprites/`에 `Cache-Control: public, max-age=86400`을 붙여 브라우저가 하루 동안 다시 받지 않게 하므로(파일 이름에 버전이 없음), 엔트리 패키지 버전을 올리거나 `sprites/`의 그림을 제자리에서 바꾸면 이미 열어 본 PC에는 최대 하루 뒤에 반영됩니다(`workspace.html`·`workspace.js`·`workspace.css`는 매번 확인, CDN의 `/entryjs/` 사본도 하루 캐시). 수업이 없는 날에 올리거나 바꾼 파일의 이름을 바꿉니다. `workspace.html`은 `workspace.js`·`workspace.css`를 상대 주소로 불러야 CDN 폴더에서도 같은 버전을 엽니다.
- **작업실 주소:** 크롬은 출처 없는 격리 iframe(`sandbox="allow-scripts"`) 안의 파일을 브라우저 캐시에서 다시 쓰지 않아 작업실을 열 때마다 라이브러리·브리지·그림을 모두 다시 받습니다. 그래서 운영은 작업실을 같은 Vercel 프로젝트의 두 번째 운영 도메인(`scripts/entryjs-cdn.json`의 `workspaceHost`, [설정 절차](FIREBASE_SETUP.md#엔트리-작업실-주소))에서 `allow-same-origin`을 더해 엽니다. 다른 사이트라 앱의 쿠키·저장소에 닿지 못하면서 그 주소의 출처를 가져 캐시를 다시 씁니다. Cloudflare CDN([올리기 절차](FIREBASE_SETUP.md#엔트리-라이브러리-cdn))에서 여는 경로도 코드에 남아 있으며, 켜져 있는지와 끈 까닭은 [운영 환경 현황](FIREBASE_SETUP.md#운영-환경-현황)에 있습니다. 실험·사건 경과는 [정리 전 원문](archive/cs-class/2026-11-24-before-docs-cleanup/DEVELOPMENT.md)에 있습니다. Playwright의 Chromium은 캐시를 다시 써서 검사로는 이 차이가 보이지 않습니다.
  - **작업실 도메인으로 바꾸기:** Vercel 운영 빌드(`VERCEL_ENV=production`)에서 `base`가 비고 `workspaceHost`가 있으면, `prebuild`의 [`scripts/entryjs-cdn.mjs`](../scripts/entryjs-cdn.mjs)가 `https://<workspaceHost>/entryjs/workspace.html`이 리디렉트 없이 200으로 답할 때만 수업 iframe 주소를 그곳으로 바꿉니다(도메인이 아직 앱으로 넘기면 로컬 파일 그대로). 그 도메인은 앱과 같은 배포를 내주므로 `workspace.html`의 상대 주소와 저장된 그림 경로가 그대로 맞고, 버전 맞추기나 올리기가 없습니다. [`next.config.ts`](../next.config.ts)는 그 도메인에서 `/entryjs/`와 축제 복습 게임 `/festival-romance.html` 밖의 요청을 `appHost`로 307 이동시키고(그 도메인에서 로그인할 수 없음), 다른 모든 주소의 `workspace.html`에 `Content-Security-Policy: sandbox allow-scripts`를 붙여 앱의 사본은 늘 출처 없이 돌게 합니다. 엔트리가 `localStorage`에 남기는 화면 배치는 `workspace.js`가 늘 메모리에만 둡니다.
  - **CDN으로 바꾸기:** `base`가 있으면 두 단계로 바꿉니다. ① 라이브러리 `version.txt`가 있으면 `workspace.html`의 `/entryjs/vendor/` 주소를 [`scripts/entryjs-cdn.json`](../scripts/entryjs-cdn.json)의 `base` 아래 `/<라이브러리 지문 16자>/`로 바꾸고(지문은 `.prepared`의 값으로, `entryjs-assets.json`과 `prepare-entryjs.mjs`를 LF로 맞춰 계산한 SHA-256), ② 브리지 폴더 `/v/<브리지 지문 16자>-<라이브러리 지문 16자>/version.txt`와 그림 사본 `/entryjs/cdn-version.txt`(`<사본 지문> <라이브러리 지문>`)가 이 빌드와 맞으면 수업 iframe 주소([`entry-workspace.json`](../src/lib/classroom/entry-workspace.json)의 `src`)를 그 폴더의 `workspace.html`로 바꿉니다. 브리지 지문은 `workspace.html`·`workspace.js`·`workspace.css`를, 사본 지문은 `public/entryjs/`에서 `vendor/`·브리지와 `.vercelignore`가 빼는 파일(그림 폴더의 `NOTICE.md` 등, Vercel 빌드에 없음)을 뺀 모든 파일을 CRLF→LF로 맞춰(그림 파일도 같은 규칙) 계산해 Windows 체크아웃·git·Vercel이 같습니다. 어느 `version.txt`든 없거나 `base`가 비면 그 단계는 로컬 파일 그대로 빌드하므로(요청만 Vercel로 감) 로컬·CI·E2E는 늘 로컬 파일을 쓰고, 커밋된 `entry-workspace.json`은 늘 `/entryjs/workspace.html`입니다(`tests/entryjs-cdn.test.mjs`가 확인).
  - **CDN 구조:** `/<라이브러리 지문>/`(라이브러리), `/v/<브리지>-<라이브러리>/`(브리지, 경로에 지문이 있어 1년 `immutable`), `/entryjs/`(앱의 `/entryjs/`에서 브리지와 `.vercelignore` 대상을 뺀 사본, 하루 캐시). 작품에 저장된 그림 주소(`/entryjs/sprites/…`, `/entryjs/name-dog.svg`, 엔트리 기본 그림 `/entryjs/vendor/entry/images/media/…`)는 그대로 두고, 브리지가 CDN에서 돌면 같은 경로가 CDN의 사본을 가리킵니다. 저장 파서가 신뢰 목록의 이 경로만 받으므로 작품에 CDN 주소가 남지 않습니다. 묶음은 git의 `origin/main`에서 참조 주소로 통신하는 최근 브리지 20개를 함께 넣어, 올리기 전에 연 탭과 Vercel 롤백이 자기 버전을 계속 찾습니다. `_headers` 규칙은 겹치지 않게 둡니다(Cloudflare는 두 규칙이 같은 헤더를 주면 쉼표로 이어 붙임).
  - **브리지 통신:** 브리지는 부모 창의 주소를 `document.referrer`(수업 iframe은 `referrerPolicy="origin"`), 없으면 `location.ancestorOrigins`에서 읽고, 메시지를 그 주소로만 보내고 그 주소·`parent`에서 온 것만 받습니다. 어느 사이트든 이 파일을 넣을 수 있으므로 브리지가 도는 곳에는 받은 작품 말고 아무것도 없어야 합니다. 앱 주소의 사본은 위 CSP 헤더로 늘 출처 없이 돌고, 작업실 도메인은 작업실 파일과 축제 복습 게임 파일만, CDN은 작업실 파일만 내줍니다. 부모 쪽은 `event.source`와 [`entryFrameOrigin`](../src/lib/classroom/entry-workspace-frame.ts)(`allow-same-origin`인 다른 주소면 그 출처, 아니면 `"null"`)을 확인합니다.
  - <a id="entry-교체-순서"></a>**교체 순서:** `public/entryjs/`(라이브러리 제외: 브리지·그림·`name-dog.svg`)가 바뀌는 PR은 CI 통과 뒤 PR 브랜치에서 [CDN에 올리기](FIREBASE_SETUP.md#엔트리-라이브러리-cdn)를 하고 병합하면 공개 빌드가 바로 CDN을 씁니다(병합 뒤 올리면 다음 배포까지 Vercel 파일을 씀). 브랜치에 커밋을 더해 그 파일들이 바뀌면 다시 올립니다. 올리기는 `origin/main`을 포함하고 `public/entryjs/`에 커밋하지 않은 변경이 없는 체크아웃에서만 됩니다(사본이 이미 병합된 그림을 지우지 않게). 엔트리 패키지나 `prepare-entryjs.mjs`를 바꾸면 라이브러리 지문이 바뀌어 지난 지문의 라이브러리·브리지 폴더가 사라지므로, 수업이 없는 날 병합(새 지문이 CDN에 없어 로컬 파일로 공개) → 올리기 → Vercel 재배포 순서로 합니다. 먼저 올리면 운영이 쓰던 지문이 사라져 작업실이 열리지 않습니다.
  - **검사:** `programming-classroom`의 `entry-host` 검사가 작업실을 가짜 다른 주소에서 `allow-same-origin`으로 열어 출처·실행·검증·저장, 앱 `/entryjs/` 요청 0건, 앱 사본의 CSP 헤더, 작업실 도메인의 리디렉트를 확인합니다. 캐시를 다시 쓰는지는 Playwright로 볼 수 없어 설치된 크롬으로 따로 봅니다. `entry-cdn` 검사가 `writeBundle`로 실제 묶음을 만들어 가짜 CDN으로 열고, 실행·검증·저장, 앱 `/entryjs/` 요청 0건, CDN 요청의 `X-Requested-With`·사전 요청 0건을 확인합니다. 실제 CDN 확인은 로컬에서만 `entry-workspace.json`의 `src`를 운영 브리지 주소로 잠시 바꾸고 `channel: "chrome"` 설정으로 엔트리 E2E를 돌립니다(커밋하지 않음). 이때 iframe을 `/entryjs/workspace.html` 주소로 찾는 검사 도우미는 조건을 넓혀야 통과합니다.

## 3. 팔레트·블록·저장 형식
<a id="entry-팔레트"></a>

- **수업 팔레트와 블록 문장 변환:** 팔레트·이름표·미션별 허용 블록은 [`entry-palette.ts`](../src/lib/classroom/entry-palette.ts) 한 곳에 둡니다. 격리 iframe은 이 모듈을 가져올 수 없어 `workspace.js`의 `PROGRAMMING_PALETTE`에 복사본을 두며, `tests/entry-palette.test.ts`가 두 목록이 같은지 확인합니다. `EntryStatic.getAllBlocks`는 `Entry.init` 전에 바꿔야 반영됩니다. [`programming-entry.ts`](../src/lib/classroom/programming-entry.ts)의 `formatEntryNode`와 `entryBlockCategory`는 팔레트의 모든 블록(햄스터S 포함, 종류 수는 [PRD](PRD.md#엔트리-수업-공통))의 입력 슬롯(`params`), 드롭다운 라벨, 연산자 기호를 교사 열람용 한국어 문장과 9개 카테고리 색상(기본 8종 + 하드웨어)으로 변환합니다.
- **저장 파서와 기존 키:** `parseProgrammingProject`는 원래 12종 블록을 기존 분기 그대로 정제하고, 그 밖의 팔레트 블록만 일반 규칙(원래 `params`, 반복·조건 블록에만 `statements`)으로 보존합니다. 이 순서를 바꾸면 기존 작품의 `key`가 달라져 검증·제출 기록이 어긋납니다. `tests/fixtures/entry-legacy-keys.json`이 기존 키·정규화·채점 결과를 고정합니다(이 파일과 `entry-legacy-objects.json`을 고치는 변경의 반영 경로는 [DEVELOPMENT §2.1](DEVELOPMENT.md#위험도별-반영-경로)). 의도한 형식 변경이 아닌데 검사가 실패하면 고정 파일이 아니라 파서를 고칩니다.
- **블록 묶음 위치와 미저장 비교:** 미저장 비교(`work-draft.ts`의 `scriptContent`)는 묶음 첫 블록의 좌표를 보며, 저장본에 좌표가 없으면 (50, 30)으로 칩니다(엔트리가 좌표 없는 묶음을 놓는 자리). 엔트리는 `loadProject` 안에서 묶음을 조립판의 캐시된 크기에 맞추는데(`adjustThreadsPosition`), 이 캐시는 무대 크기를 바꾼 직후(좁은 화면의 `stage-size`) 늦게 갱신되어 느린 PC에서 좌표 없는 묶음이 옆으로 밀리고(x 76.84) 손대지 않은 작품이 ‘저장하지 않은 변경 있음’이 됐습니다. 그래서 `workspace.js`는 `loadProject` 직전에 `board.updateOffset()`으로 조립판을 다시 재고, 좌표가 있는 묶음은 불러온 뒤 저장된 자리로 되돌립니다.
- **정규화·복제 제약:** 원래 12종 블록이 자기 분기 조건에 맞지 않으면 일반 규칙으로 넘기지 않고 거부합니다(교사 작품 보기 오류 방지). 파서는 정규화가 한 번에 수렴하도록 이름을 자른 뒤 다시 다듬고, 엔트리가 음수로 뒤집은 크기는 부호를 유지합니다. 서버는 받은 원문 대신 자체 정규화본을 저장하고 `MAX_PROJECT_BYTES`(32,768)를 클라이언트와 공유합니다. 파서 결과의 `key`(작품 전체)는 검증·제출 비교에 씁니다. 엔트리의 복제·붙여넣기(`addCloneObject`)는 강아지 복제를 막고, 오브젝트 수가 강아지 수업은 6개·강아지 없는 수업은 12개를 넘지 않게 합니다. ‘오브젝트 추가하기’ 직후에는 강아지 수업은 강아지를, 강아지 없는 수업은 새 오브젝트를 선택합니다. 채점 오류 중 인터프리터가 의도한 `MissionError`만 학생에게 보이고, 나머지는 미션의 채점 실패 문구(`failure`)로 대신합니다.
- **오브젝트 추가:** 프로그래밍 수업에서만 `objectEditable`·`objectaddable`·`objectdeletable`을 켭니다. `objectEditable`이 켜져 있어야 `objectaddable`이 동작합니다. 엔트리 추가 버튼의 `openSpriteManager`를 `add-object-request`로 전달하면 수업 화면이 `ENTRY_SPRITES` 대화상자를 열고, 고른 그림으로 만든 모델을 `add-object`로 보냅니다. `removeObject`는 불러오는 중이 아니면 `entrybot` 삭제를 막습니다. 엔트리는 새 오브젝트를 목록 맨 앞에 넣으므로 파서는 강아지를 `id`로 찾고, 추가 오브젝트의 그림은 목록 파일과 일치할 때만 받아 다시 조립합니다. 오브젝트가 강아지뿐이면 키·정규화는 이전과 같습니다.
- **모양이 여러 개인 오브젝트:** `entry-palette.ts`의 `LESSON_SPRITES`는 수업 시작 작품에만 쓰는 그림(나무 6단계·물뿌리개 2개·흙, 벽돌 깨기의 막대·벽돌·You win!)이고, 저장 검증은 고르기 목록과 합친 `TRUSTED_SPRITES`로 합니다. 저장된 그림 목록은 모두 한 그림 묶음에 속해야 하며 서버가 묶음 정의로 다시 만듭니다. 모양 id는 `<오브젝트 id>-pic`, `-pic2`, …이고, 보이는 모양은 `picture`(두 번째부터의 번호)로 저장해 첫 모양인 옛 작품의 키를 바꾸지 않습니다(`tests/fixtures/entry-legacy-objects.json`). 나무 미션의 ‘클릭 수’(`cs-clicks`)는 시작 작품에 있을 때만 프로젝트 변수로 유지하며, 벽돌 깨기의 ‘점수’(`score`)는 막대 오브젝트가 있는 작품에서 항상 유지합니다. 미션별 첫 작품은 `missionStarter`가 만들며 처음 진입·다시 만들기·미저장 비교가 같은 값을 씁니다.
- **강아지 없는 작품([PRD §4 표](PRD.md#4-수업-카탈로그-명세)의 `시작 작업실`이 강아지 없음인 수업):** `isFreeMission` 미션은 `workspace.html?...&free=1&locked=…`으로 열고 `pictureeditable`(모양 탭)을 켭니다. 그림판(`.entryPlaygroundPainter`)은 CSS로 숨기고 `openPictureManager`·`clonePicture`·`_removePicture`·`painter.newPicture`(‘새로 그리기’는 관리자 창을 거치지 않고 믿을 수 없는 빈 그림을 바로 더함)는 `picture-locked`로 막습니다. `LOCKED_OBJECTS`의 오브젝트와 마지막 오브젝트는 지울 수 없습니다. 파서는 `entrybot`이 없고 그림이 신뢰 목록에 있는 작품을 `free`(`mainIndex -1`)로 읽어 모든 오브젝트를 같은 방식으로 다시 조립합니다(최대 `MAX_FREE_OBJECTS` 12개). 채점과 `missionBlockIssue`는 시작 줄을 가진 한 오브젝트를 보고, 여러 오브젝트에 나뉘면 같은 문구로 화면 토스트와 검증 실패를 냅니다.
- **엔트리 오브젝트 묶음:** 그림은 `public/entryjs/sprites/library/`, 목록은 `src/lib/classroom/entry-library.json`(`LIBRARY_SPRITES`)입니다. 바꾸려면 `scripts/entry-library-picks.json`(분류별 엔트리 오브젝트 id)을 고친 뒤 `node scripts/fetch-entry-library.mjs`를 돌려 커밋합니다. 스크립트는 엔트리 사이트의 오브젝트 목록을 읽어 모양 10장까지 내려받고 위험한 SVG를 버립니다. 앱은 실행 중 엔트리 사이트에 접속하지 않습니다. 출처 조건은 같은 폴더의 `NOTICE.md`에 있습니다.

## 4. 실행과 감시
<a id="entry-실행"></a>

- **실행·이벤트 및 내부 패치 방어:**
  - **실행 버튼:** 프로그래밍 수업은 툴바 실행 버튼 없이 엔트리의 "시작하기/정지하기"를 씁니다(`entry-bot-lab`은 툴바 버튼 유지).
  - **감시기:** 모든 오브젝트의 실행 코드가 비면 끝내되, 이벤트로 시작하는 줄이 있으면 결과를 `finished`로 한 번 보내고 `waiting`을 알린 뒤 정지·15초까지 유지합니다. 실행되는 줄(시작·이벤트 블록으로 시작하는 줄)에 붓 블록(`start_drawing`·`start_fill`)이 있는 실행도 시작 줄이 끝난 뒤 정지하지 않고 같은 대기 상태로 두며(`waiting`의 `drawing`), 엔트리는 정지할 때 선·채우기·위치·말풍선을 처음 상태로 되돌리기 때문입니다(도장은 남으므로 대상이 아님). `stop_object`가 있는 실행 줄(벽돌 깨기)도 같은 까닭으로 모든 코드가 끝나면 승패 화면을 남기고 `waiting`의 `result`로 알립니다.
  - **15초 강제 종료(로봇 수업은 120초):** 타이머(`activeTime`)는 매 틱 유휴 여부(`idle`)를 먼저 판정해, 질문을 기다리는 실행 줄(`asking`: 모든 오브젝트의 질문, 이벤트로 시작한 질문 포함. `코드 멈추기`로 끝난 질문 줄은 대답 칸이 남아도 빼지 않음)과 이벤트 대기(`waitingIdle`)를 시간 누적에서 제외하며, 사용자 입력(`keydown`, `mousedown`, `mousemove`, `touchstart`, 부모 창의 `key` 메시지)이 들어오면 `activeTime`을 0으로 초기화합니다. `robot=1`로 여는 로봇 수업(`robot: true`)은 트랙 주행·센서 상호작용을 위해 120초를 적용합니다.
  - **내부 패치:** `workspace.js`에서 EntryJS 내부 함수(`CanvasInput.prototype.render`, `Entry.block.*.func`/`def`, `Entry.container.*`)를 패치할 때는 `typeof ... === "function"` 존재 검사를 먼저 거칩니다.
  - **말풍선 결과:** 결과에는 지금 떠 있는 말풍선만 담습니다(`speechNow`: 강아지, 자유 미션은 모든 오브젝트). 실행 기록은 남기지 않습니다.
  - **테스트:** `tests/emulator.ts`의 `entryStart`·`entryStop`·`entryReset` 도우미를 씁니다.
- <a id="entry-해석기"></a>**해석기 의미:** 채점기는 엔트리 4.0.23 블록 정의를 따릅니다. 비교는 빈칸이 아닌 숫자 글자를 숫자로 바꾸고(`=`는 엄격 비교), 몫·나머지는 버림 나눗셈입니다. 움직임은 이동 방향과 오브젝트 방향의 합으로 계산하며, `( )번 반복하기`는 횟수를 내림하고 음수는 오류입니다. `move_x`·`move_y`는 좌표를 더하고, 시간이 있는 블록(`move_xy_time`·`locate_xy_time`·`rotate_by_time`·`direction_relative_duration`)은 엔트리 프레임이 끝난 상태(끝점·더한 각도)로 한 번에 옮기며 초는 결과에 쓰지 않습니다. `move_to_angle`은 오브젝트 방향과 상관없이 그 각도로 움직입니다. `calc_basic`의 더하기는 엔트리 `Entry.Utils.isNumber`처럼 한쪽이 숫자가 아닌 글자면 이어 붙이고(빈칸은 지금처럼 숫자 오류), 말하기 두 블록은 `speak`·`think`를 같은 방식으로 다룹니다. 결과를 바꾸지 않는 `HARMLESS_BLOCKS`(`entry-palette.ts`)는 건너뜁니다. `될 때까지`는 조건이 거짓인 동안, `인 동안`은 참인 동안 돕니다. 한 번 실행에서 블록 20,000개·글자 500자·말하기 50번·반복 1,000번·선 200개를 넘으면 실패로 처리해 서버 트랜잭션 시간을 묶습니다.

## 5. 미션과 채점
<a id="entry-채점"></a>

- **수업별 미션:** 미션 정의는 `programming-entry.ts`의 `PROGRAMMING_MISSIONS` 한 곳에 두고, 미션 ID는 수업이 달라도 겹치지 않게 짓습니다.
  - **필드:** `hint`는 화면의 한 줄 요약, `steps`는 접힌 번호 조립 순서, `tip`은 💡 한 줄(선택), `failure`는 채점 실패 문구(필수, 칩 없는 평문)입니다. `tests/fixtures/entry-legacy-keys.json`이 name·multiply·average·move·keys의 실패 문구를 고정하므로 이 다섯 `failure`는 바꾸지 않습니다.
  - **힌트 문구:** 블록 칩을 `` `블록종류: 보이는 글자` ``(예: `` `set_variable: A를 대답으로 정하기` ``)로 쓰고 화면은 `hintParts`, 평문 비교는 `hintPlain`으로 읽습니다(문구 기준은 [DESIGN §5.1](DESIGN.md#51-엔트리-미션-실습-화면-구성)).
  - **`tests/entry-palette.test.ts`가 확인하는 것:**
    - 칩의 블록 종류가 그 미션의 검증 블록인지, 칩 글자에 그 블록의 고정 낱말이 있는지(`CHIP_WORDS`)
    - 칩 밖 백틱·`( )`·'팔레트에서는'이 없는지, 단계 수·길이 상한
    - 조립 순서대로 만든 해답이 채점을 통과하고 그 해답의 블록이 모두 칩이나 낱말(묻기·말하기·대답·값)로 나오는지(시작 작품에 없는 시작 블록 포함)
    - 그 해답의 값(횟수·각도·비교식·말할 글자·키·변수에 정할 값·‘그리고’/‘또는’)이 해답 순서대로 단계에 나오는지
    - 블록 칩이 해답의 블록 순서대로 처음 나오는지
    - 끼울 자리를 말하는 낱말(안에·아래(바깥))은 자동으로 확인하지 않습니다.
  - **블록 목록:** 학생에게 보이는 블록 목록은 `missionBlockTypes`(팔레트 순서)와 `PALETTE_TEXT`(실제 팔레트 표기)이며, 미션에 블록을 더하면 `PALETTE_TEXT`에도 넣습니다.
  - **`active`·`retired`:** 수업마다 보여 주는 미션은 `LESSON_MISSIONS`의 `active`이며, 수업에서 뺀 미션은 `retired`에 두어 옛 저장본만 읽을 수 있게 합니다. 초안 저장은 `active`·`retired` 작품을 모두 받고 선택 미션이 `active`가 아니면 첫 미션으로 바꿉니다. 검증·제출·교사 미리보기 행동은 `active`만 받습니다.
  - **전달과 채점기:** 미션의 `variables`(무대에 A·B 표시)·`keyEvents`(방향키 대기)는 iframe 주소의 `vars=1`·`keys=1`로 전달하고, 채점기 `checkProgrammingMission`은 고정 입력이 학생 화면 코드에 실리지 않도록 [`src/lib/server/programming-grader.ts`](../src/lib/server/programming-grader.ts)에 둡니다.
- <a id="entry-채점-범위"></a>**채점 범위:**
  - **미션 밖 블록:** `missionBlockIssue`가 미션 신호로 시작하는 줄(값 블록·반복 안쪽 포함)에서 미션 밖 블록을 찾아 이름표로 안내하고, 서버 인터프리터는 그 뒤에만 실행합니다.
  - **받는 블록 목록:** 모든 미션의 `MISSION_BLOCKS`에는 `HARMLESS_BLOCKS`가 더해지고, 학생에게 보이는 블록 목록(`missionBlockTypes`)에서는 이 묶음과 같은 뜻으로 받는 움직임·시간 회전 블록(`ALSO_ACCEPTED`), 미션별로 받지만 알리지 않는 블록(`UNLISTED`: 그리기 미션의 말하기, 벽돌 깨기·햄스터S 미션의 보조 블록 등)이 빠집니다. 단 `LISTED_HARMLESS`에 적은 블록(벽돌 미션의 `hide`, 자유 탐구의 `wait_second`)은 목록에 남깁니다. `MISSION_BLOCKS`에 넣는 동작 블록은 해석기 분기가 있어야 하며(없으면 ‘시작 블록은 맨 위에…’로 떨어짐), `tests/entry-palette.test.ts`의 안전장치 테스트가 블록마다 확인합니다.
  - **넣지 않는 블록:** 움직임 미션(`move`·`keys`)에는 절대 위치 블록(`locate_x`·`locate_y`·`locate_xy(_time)`)을 넣지 않고(해석기가 늘 (0, 0)에서 시작해 절대 이동이 통과함), 벽돌 깨기 `paddle` 미션은 마우스 x 좌푯값을 따라가도록 `locate_x`와 `coordinate_mouse`를 허용하되 `move_x`를 쓰면 `SIMILAR_BLOCKS`로 `locate_x`를 안내합니다. `rotate_absolute`는 오브젝트 방향을 정하므로 `direction_absolute`와 같게 보지 않으며, `move`·`keys`·`square`에는 묻기를 넣지 않습니다(`asksQuestion`이 실행 결과 표시를 말하기로 바꿈).
  - **말 판정:** 말은 글자·숫자만 남겨 결과별 핵심어로 보고(다른 결과 낱말이 이 낱말을 품으면 먼저 지움), 마지막 질문 뒤에 말한 줄 전체로 판정합니다(질문 전 인사는 입력과 무관하므로 제외). 이름은 입력에서 온 줄, 곱셈·평균은 입력으로 계산한 마지막 줄, A·B는 처음 저장한 입력값, 금고는 마지막 질문 뒤의 ‘열렸’ 한 줄과 반복 안의 질문(첫 질문만 반복 앞 허용)을 봅니다.
  - **도형 판정:** 도형은 이어진 같은 방향의 선을 하나로(‘두 바퀴 이상 그린 반복 안’ 여부는 모든 조각의 그리고), 앞서 그린 선과 겹치는 선은 빼고 판정하되(겹친 선이 반복 밖이면 남은 선도 반복 밖으로 봄), 정다각형은 합친 선 수가 변 수의 배수일 때만 겹친 선을 빼서 고정 반복 횟수가 통과하지 못하게 합니다(숨은 변 수 3~8의 최소공배수 840이 선 상한 200을 넘음). 모든 변이 두 바퀴 이상에서 선을 그린 반복 안에서 그려지고(`repeated`, 반복이 끝날 때 그 안에서 그린 선에 표시하므로 한 바퀴에만 그린 반복은 반복으로 치지 않음), 어느 반복이든 두 번째 바퀴부터 그린 변이 하나는 있어야 합니다(`again`; 통과 기준은 [PRD §4.1.2](PRD.md#412-정규-수업-반복으로-똑똑하게)).
  - **방향키 미션:** 한 기계에서 네 키 줄을 두 가지 순서로 차례로 실행해 키마다의 x·y 변화를 봅니다.
  - **재채점과 안내 문구:** 통과하지 못하면 `생각하기`를 말로 치고 한 번 더 채점해 통과하면 ‘생각하기’ 안내를 내고, 결과 미션(`RESULT_WORDS`)은 `wordingOnly`로 다시 채점해(`branchesRight`: 숫자를 뺀 뒤 모든 경우에 같은 줄은 빼고, 결과 낱말이 있는 줄이 한 결과의 경우에서만 나오며, 경우마다 결과 낱말이 있는 첫 줄이 기대한 낱말을 품음) 통과하면 목표의 결과 말(`RESULT_PHRASES`)을 인용한 `wordingMessage`를 냅니다. 시작 줄이 0개면 그 시작 블록(‘시작하기 버튼을 클릭했을 때’, 방향키는 ‘위쪽 화살표 키를 눌렀을 때’ 등) 아래에 연결하라고, 2개 이상이면 한 줄로 이으라고 안내하며, 0개일 때의 문구는 `entry-legacy-keys.json`이 고정합니다.
- <a id="entry-수업별-채점"></a>**수업별 채점 세부:** 학생이 보는 통과 기준은 [PRD](PRD.md#4-수업-카탈로그-명세)의 각 수업 절이고, 여기에는 채점기가 쓰는 시험 입력·핵심어·흉내 횟수만 둡니다.
  - **기초 수업 거스름돈 계산기(선택 도전):** 채점은 정해진 네 쌍(물건값이 낸 돈과 같은 경우 포함)으로 합니다([통과 기준](PRD.md#41-정규-수업-프로그래밍의-기초)).
  - **조건 수업(`conditionals`):** 결과별 핵심어는 [PRD](PRD.md#411-정규-수업-조건에-따라-달라지는-프로그램)에 있습니다. 놀이기구 탑승이 맞는지는 기준값(130·10)과 하나만 모자란 값을 포함한 일곱 입력 조합으로 확인합니다([통과 기준](PRD.md#411-정규-수업-조건에-따라-달라지는-프로그램)).
  - **반복 수업 나무 키우기(`loops`):** 채점기는 클릭을 30번 흉내 내며, 각 클릭 뒤와 클릭 없이 기다리는 동안 계속 반복을 몇 번씩 실행해 나무가 클릭으로만 한 단계씩 자라는지, 클릭 수가 1씩 느는지, 다 자랐을 때 처음 말하는지를 봅니다([통과 기준](PRD.md#412-정규-수업-반복으로-똑똑하게)).

## 6. 학생 변수와 함수
<a id="entry-변수-함수"></a>

- **학생 변수(속성 탭):** 프로그래밍 수업에서만 `variableEnable`을 켭니다(리스트·신호는 끔, 함수는 아래 '함수(함수 수업)').
  - **읽기:** 파서는 프로젝트 `variables` 중 `variableType`이 `variable`(또는 `slide`)이고 수업 변수(`LESSON_VARIABLES`: `cs-A`·`cs-B`·`cs-clicks`)가 아닌 것을 `StudentVariable`로 읽어 `buildProgrammingProject`가 다시 조립합니다(벽돌 깨기의 `score`도 `StudentVariable`로 보존하되 작업실 `workspace.js`의 `LESSON_VARIABLES`에 넣어 삭제·이름 변경을 막음).
  - **한도와 거절 기준:**
    - 개수: 추가 창은 `MAX_STUDENT_VARIABLES` 10개에서 막지만 오브젝트 복제는 그 오브젝트 변수를 함께 복사하므로, 파서는 개수를 세지 않고 `MAX_PROJECT_BYTES`로만 막습니다.
    - 기본값이 무한대(`1e309`)가 되면 거부합니다.
    - 이름은 다듬어 20자까지입니다(엔트리는 10자 제한이지만 복사한 이름 뒤에 번호를 붙임). 이름 중복은 보지 않습니다(블록·채점은 id를 씀).
    - ‘이 오브젝트에서 사용’ 변수의 `object`는 작품에 있는 오브젝트여야 합니다.
    - 공유·실시간·슬라이드 속성은 버립니다.
  - **키와 미저장 비교:** 학생 변수가 있을 때만 `key`와 미저장 비교(`work-draft.ts`의 `programmingContent`)에 id 순으로 정렬해 넣으므로(엔트리는 새 변수를 앞에 내보냄) 없는 작품의 키는 그대로이고, 변수만 바꿔도 저장할 변경으로 봅니다.
  - **채점:** 놀이기구 미션의 ‘논리 블록 사용’ 확인은 A·B를 옮겨 담은 학생 변수도 셉니다. 채점기는 학생 변수를 저장된 기본값에서 시작합니다. 기본값은 엔트리가 다시 불러온 값(`Entry.parseNumber`: 숫자 글자는 숫자, 0으로 시작하면 글자 그대로, 빈 값은 0)으로 저장해 새로고침 뒤에도 키와 검증 기록이 맞습니다.
  - **지운 변수:** 엔트리는 변수를 지워도 그 변수를 쓰던 블록을 ‘대상 없음’으로 남기므로, 변수 블록(`get_variable`·`set_variable`)은 형식이 맞는 id면 작품에 없는 변수라도 받고, 교사 문장은 ‘대상 없음’, 채점기는 실행될 때 다시 고르라는 문구로 실패시킵니다.
  - **작업실(`workspace.js`·`workspace.css`):** `workspace.js`는 수업 변수의 `removeVariable`·`changeVariableName`·기본값 바꾸기(`Entry.do("variableSetDefaultValue")`)를 `variable-locked`로, 11번째 `_addVariable`을 `variable-limit`로 막고(목록 사본을 같은 파일에 둠), 블록 변경 이벤트가 없는 `Entry.do`의 `variable…` 명령(삭제·이름·기본값·보이기) 뒤에 `changed`를 보냅니다. `workspace.css`는 공유·실시간 변수 선택(`.entryVariableTypeBoxWrapper`)과 슬라이드(`.slide_inpt`)를 숨깁니다.
- <a id="entry-함수"></a>**함수(함수 수업):**
  - **켜기:** 미션의 `functions`가 iframe 주소의 `fn=1`이 되어 `functionEnable`과 `FUNCTION_PALETTE`(‘함수 만들기’ 버튼, `entry-palette.ts`와 `workspace.js` 복사본을 `tests/entry-palette.test.ts`가 비교)를 켭니다(교사 실행 작업실도 같음). 편집 메뉴의 매개변수 블록·‘함수 속성 보기’·`function_name`은 `isNotFor`를 늘 금지된 클래스 `csClassHidden` 하나로 바꿔 숨깁니다(엔트리는 `isNotFor`의 모든 클래스가 금지될 때만 숨김).
  - **만들기 거절:** ‘함수 만들기’(팔레트)와 ‘함수 추가하기’(속성 탭)는 둘 다 새 id로 `Entry.do("funcEditStart")`를 부릅니다. `workspace.js`의 `Entry.do` 감싸기가 이 명령을 엔트리가 실행·기록하기 전에 거절합니다: 함수 편집 중이면 `notice`(편집 중 문구), 함수가 `MAX_FUNCTIONS`(같은 파일의 사본, `tests/entry-palette.test.ts`가 비교)개면 `function-limit`(11번째를 받으면 파서가 작품을 읽지 못함). 기록된 뒤 거절하면 다음 Ctrl+Z가 열린 함수 편집을 취소해 고치던 내용을 잃습니다. 속성 탭에서 새 함수를 열면 팔레트처럼 블록 탭(`changeViewMode("code")`)으로 바꿉니다.
  - **지우기 확인:** 엔트리는 함수 삭제(속성 탭 ‘함수’·‘전체’ 목록의 ✕)를 `Entry.modal`로 묻는데 작업실에 그 부품(`window.EntryModal`·`entrylms`)이 없어 오류로 멈췄습니다. `workspace.js`가 `window.EntryModal`을 두어 확인은 `confirm` 메시지로 부모의 `window.confirm`에(격리 iframe은 대화상자를 못 엶), 알림은 `notice`로 안내 줄에 보냅니다. 삭제 질문은 누른 줄(`pointerdown`·`focusin`으로 기억, 함수의 `listElement`)의 이름(20자, 같은 이름이면 ‘함수 중 위에서 N번째’)과 그 함수를 부르는 블록 수(오브젝트 코드와 다른 함수 본문)를 담습니다. Ctrl+Z는 지운 함수만 되살리고 호출 블록은 되살리지 않습니다. 함수 편집 중에는 묻지 않고 거절합니다(엔트리 `destroyFunction`이 열린 편집을 먼저 취소하므로).
  - **안내 줄:** 부모는 `function-limit`·`notice`를 받으면 안내 줄을 화면 안으로 스크롤합니다(그려진 뒤, 매번). 작품이 바뀔 때(`changed`, ✕·Ctrl+Z·다시 실행 모두) 실제 함수 수로 한도 안내와 ‘함수를 지웠어요…’를 맞추고, 함수 편집 창이 열리면 편집 안내로 바꿉니다.
  - **블록 수:** 머리줄(`Entry.BlockCountViewer.prototype.updateView`)은 엔트리가 오브젝트의 시작 줄만 세므로 함수 본문(정의 줄의 `getBlockListForEventThread(true)`에서 정의 블록·이름 칸을 뺀 것)을 더해 `작품 전체 블록 N 개`로 씁니다. 함수 삭제·편집 취소·Ctrl+Z·다시 실행은 엔트리가 코드 변경 이벤트를 보내지 않아, `destroyFunction` 뒤와 `endEdit` 뒤에 `codeChangedEvent`를 알리고 `changed()`마다 다시 셉니다. 조립판의 오브젝트별 블록 수는 엔트리 그대로입니다.
  - **내보내기 형식:** 엔트리는 함수를 `functions[i] = { id, type: "normal", localVariables, useLocalVariables, content }`로 내보내며, 본문은 `content`의 `function_create.statements[0]`, 이름은 `function_field_label` 칸, 호출은 `func_<id>`(params `[null]`)입니다(`tests/fixtures/entry-function-export.json`).
  - **읽기 규칙:** 파서는 일반 함수만 받고(값 함수·매개변수·지역 변수 거절) `MAX_FUNCTIONS` 10개, 이름 20자, 본문은 기존 블록 수·중첩 한도에 합쳐 읽습니다. 없는 함수를 부르는 블록은 엔트리처럼 빼고(엔트리는 함수 삭제·불러오기 때 이런 호출을 지움), 함수 편집판에 따로 둔 블록은 저장하지 않습니다. 함수 id는 `Object.prototype` 이름과 `func_`로 시작하는 것을 거절합니다(엔트리 함수 목록이 일반 객체이고 편집기가 `func_` 접두를 떼기 때문). 함수가 있을 때만 `key`와 미저장 비교(`programmingContent`)에 함수(id 순)를 넣어 기존 작품의 키를 지킵니다.
  - **교사 열람과 검사:** 교사 열람은 함수마다 '함수 ‘이름’'과 본문, 호출은 '‘이름’ 부르기'이고, `missionBlockIssue`는 채점 줄에서 닿는 함수 본문만 함수마다 한 번 검사합니다.
  - **채점기:** 호출마다 호출 기록(함수 id·부른 호출·그때 돌던 반복)을 남기고 선과 모양 바뀜에 바로 그 호출 번호를 붙이며, 도형은 호출과 그 안의 호출이 그린 선을 `visible`로 합쳐 `closedRegular`(기하만)로 봅니다. 호출 깊이 20(`MAX_CALL_DEPTH`)을 넘으면 실패하고, 키 미션(`cat-walk`)은 방향키 줄을 가진 오브젝트를 실행 주체로 넘깁니다. 함수 미션의 채점은 시작 줄(고양이는 방향키 줄)을 가진 오브젝트의 저장된 이동 방향·방향·회전 방식에서 시작하며(`orient`), 회전 방식이 자유가 아니면 엔트리처럼 방향을 0으로 두고 ‘방향 회전’ 블록이 그리는 방향을 바꾸지 않습니다(다른 수업 채점은 그대로).
  - **실행 감시:** `keepsDrawing`은 실행 줄이 부르는 함수 본문의 붓 블록까지 보고(`drawsIn`), 실행 중 내보내기(`captureScripts`)도 `getFunctionJSON()`으로 함수를 새로 담습니다.
- **함수 편집 중 보호:** `workspace.js`는 `Entry.Func.edit`·`endEdit`를 감싸 `function-editing`을 알리고, 편집 중에는 `changed`를 보내지 않으며(끝날 때 한 번 보냄) `export` 요청에 `refused: "function-editing"`으로 답합니다(엔트리는 편집 중에도 내보내므로). 부모의 `readProject`가 유일한 거절 지점으로, 편집 상태면 묻지 않고 `FunctionEditingError`(`function-editing.ts`)로 실패하고 무대 아래 안내 줄에 문구를 띄웁니다(토스트는 편집 창의 저장·취소 버튼을 가려 쓰지 않음). 저장·Ctrl+S·검증·제출·미션/단계 바꾸기·'저장 후 나가기'가 모두 이 지점을 거칩니다. `use-work.ts`의 `captureDraft`·`flush`·`switchStage`·`prepareLeave`는 이 오류에 `fail()`을 부르지 않고(`flush`는 저장 전 상태로 되돌림) 멈추며, 실습 버튼의 `act`는 `finally`에서 `preparing`을 풉니다. 진짜 실패·충돌은 지금대로 처리합니다. 작업실 연결은 `EntryExport { read, editing }`(`read-editor-draft.ts`)이고, `useWork`의 `editorBusy`가 `editing()`을 이탈 확인의 `isDirty`에 넣어 뒤로 가기·새로고침도 편집 중인 함수를 미저장으로 봅니다(앱 안 링크는 `prepareLeave`의 작품 읽기에서 먼저 멈춤). 편집 상태는 작업실을 다시 불러오거나(`retry`) 새 iframe이 `ready`를 보내면 풀리고, 교사 미리보기(`use-preview-work.ts`)도 이 오류를 실패로 표시하지 않습니다.

## 7. 햄스터S
<a id="entry-햄스터"></a>

- **햄스터S 수업([PRD §4 표](PRD.md#4-수업-카탈로그-명세)의 `추가 블록`이 하드웨어인 수업):** `robot: true` 미션만 학생 작업실과 교사 실행 작업실을 `&robot=1`·iframe `allow="serial"`로 열어 엔트리의 웹 시리얼 연결(`HamsterSLite`, 모듈 `020E01`)을 켭니다. 다른 수업은 `allow`가 없어 포트를 쓸 수 없습니다.
  - **팔레트:** `ROBOT_PALETTE`(`entry-palette.ts`, `workspace.js`에 복사본)의 첫 항목이 연결 버튼이고 나머지 32종이 엔트리의 햄스터S 블록 전부입니다(순서는 엔트리의 `blockMenuBlocks`). 기본 미션 세 개는 그중 `ROBOT_BASIC` 8종만 받고(`robot-sensor`는 `hamsterlite_clear_buzzer`를 비노출 허용), 자유 탐구 `robot-free`는 팔레트의 모든 블록을 받습니다. 새 블록의 교사 화면 문장은 `programming-entry.ts`의 `ROBOT_TEXT`(엔트리 문구와 드롭다운 이름)로 만듭니다. 포트 선택 창은 작업실 안 `햄스터S 연결하기` 클릭에서만 열립니다.
  - **로드 순서:** 하드웨어 모드는 팔레트 블록을 잠시 x -99999에 두고 지연 정렬합니다. 그 사이에 끌면 블록이 보드 밖에 놓이므로 정렬을 기다린 뒤 `loaded`를 보냅니다.
  - **채점:** `programming-grader.ts`가 해석기로 실행하지 않고 블록 구조와 순서를 봅니다(`robot-go`는 앞·뒤 이동 초 합계, `robot-signal`은 `robotLine`, `robot-sensor`는 `repeat_inf` 안 `checkSensorBody`, `line-measure`·`line-treasure`·`line-diy`는 `gradeLineMeasure`·`gradeLineTreasure`·`gradeLineDiy`(기존 바퀴 속도 풀이는 `gradeLineDiyLegacy` 호환), `robot-free`는 시작 블록 아래 `hamsterlite_` 블록 하나). 미션의 `explore`는 선택 미션을 화면에서 `선택 도전` 대신 `자유 탐구`로 부르게 하고, `explore`인 로봇 미션(`robot-free`·`board-free`·`line-free`)은 같은 규칙으로 채점합니다.
  - **말판 수업:** 미션의 `board`(`BoardLayout`: 출발·도착·장애물·칸별 음)를 학생 화면이 `board-map.tsx`로 그리고, 서버는 `hamster-board.ts`의 `simulateBoard`로 시작하기 줄을 따라가 멈춘 칸·장애물·반복·음 순서를 봅니다(`gradeBoard`). 기본 미션 세 개는 시작·숫자 블록과 `HARMLESS_BLOCKS`, `BOARD_BASIC`(반복·말판 이동·말판 돌기·삐)을 받고, `board-music`만 `hamsterlite_play_note_for`를 더 받습니다. 다른 시작 블록(마우스·키 등) 아래에 로봇 블록이나 `restart_project`가 있으면 거부합니다. 수업 슬라이드(`teaching-materials/hamster-board/slides.html`)는 같은 규칙을 따로 들고 있어, 규칙을 바꾸면 두 곳을 함께 고칩니다(슬라이드의 자체 점검이 콘솔에 실패를 찍습니다).
  - **실행 결과:** `workspace.js`는 로봇 미션의 `running`·`result` 메시지에 `robotConnected`를 함께 보냅니다. 학생 화면은 `false`일 때 실행 시작과 종료 모두 연결 안내를, 연결된 채 끝나거나(`finished`) 계속 반복 미션(`robot-sensor`·`line-measure`·`line-diy`)을 수동 정지(`stopped`)했을 때 로봇 확인(측정값) 안내를 보여 줍니다.
  - **검사의 한계:** 실물 없이 자동 검사로 확인할 수 있는 것은 포트 권한(`getPorts`)까지이고, `requestPort`는 포트가 없어 `NotFoundError`로 끝납니다. 연결된 실행은 E2E가 그 `result` 메시지를 직접 보내 화면 문구만 확인하며, 실제 연결 상태 읽기(`Entry.hwLite.getStatus()`)는 실물로 확인해야 합니다.
  - **말판 채점 한도:** 반복 횟수(0~20)와 실행 블록 수(200개) 한도는 학생이 안내 문구로 겪는 한도라 [PRD §4.1.7](PRD.md#417-정규-수업-햄스터s-말판-위-길-찾기)에 있고, 코드는 `hamster-board.ts`의 `MAX_REPEAT`·`MAX_STEPS`입니다.

## 8. 개념·퀴즈 화면
<a id="entry-그림-캡처"></a>

- **블록 조립 개념 확인:** `Question.assemble`(`blocks`·칸 들여쓰기 `slots`)이 있으면 `options`는 비우고, 답은 블록 id를 쉼표로 이은 문자열로 `conceptAnswers`에 저장합니다. 맞는 순서는 서버 `brick-assembly.ts`에만 둡니다.
- **개념·퀴즈 그림 캡처:** `public/concepts/`의 엔트리 블록 캡처를 다시 만드는 방법입니다(그림 규격은 [DESIGN](DESIGN.md)의 '개념 화면 그림').
  - **방법:** Windows에서 로컬 `/entryjs/workspace.html?exercise=programming`을 최상위로 열어 `Entry.loadProject`로 `buildProgrammingProject` 예시를 불러오고, 개념 블록(이벤트가 개념이면 시작 블록)의 `block.view.getDataUrl()` SVG에서 `<image>` 아이콘을 data URL로 바꾼 뒤 (너비+2)·(높이+2)의 3배 캔버스에 그려 PNG로 저장합니다(이 방법으로 `cc4`가 바이트 단위로 같게 재현됨).
  - **함수 정의 블록:** 함수 정의 블록을 캡처할 때는 함수 편집 창에만 그려지므로 `Entry.Func.edit` 뒤 `overlayBoard`의 정의 블록을 같은 방법으로 캡처합니다(함수 퀴즈).
  - **하드웨어 블록:** 햄스터S 블록을 캡처할 때는 `?exercise=programming&robot=1`로 열어 하드웨어 꾸러미가 등록되고 지연 정렬이 끝난(`loaded`) 뒤 같은 방법으로 캡처합니다(햄스터 퀴즈).
