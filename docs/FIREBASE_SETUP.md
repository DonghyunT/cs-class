# Firebase·Vercel 운영 설정과 배포

갱신: 2026-12-29(Asia/Seoul). 운영 Firebase·Vercel의 설정·배포·복구 절차와 실제 학생 명부·첫 수업 운영 절차입니다. 승인 대상은 `cs-class-f74c4`, 기본 Firestore Standard DB는 서울(`asia-northeast3`)입니다. V1이나 도구가 이전에 가리키던 다른 프로젝트를 사용하지 않습니다. 지금 설정이 어떤 상태인지는 끝의 [운영 환경 현황](#운영-환경-현황)에 모읍니다.

## 연결 기준

실제 환경은 이메일/비밀번호·Google 제공자, 서버의 교사 허용 목록과 서버 전용 Firestore 규칙을 사용합니다. 관리자 키 원본은 저장소 밖에 두고 Git 제외 `.env.local`은 경로만 참조합니다. 설정 상태와 마지막 확인일은 [운영 환경 현황](#운영-환경-현황)에 둡니다. 이 문서의 설정 절차가 계정 등록이나 운영 변경의 승인을 뜻하지 않습니다.

### Firestore 규칙·인덱스·TTL 배포

**Firestore 규칙:** 브라우저 직접 접근을 모두 거부하고 권한은 서버 API가 강제합니다. `main` 병합·Vercel 배포는 규칙을 운영에 올리지 않습니다. 바꾸면 PR 경로로 병합한 뒤 사용자 승인을 받아 `npx firebase deploy --only firestore:rules --project cs-class-f74c4`로 따로 적용하고 운영 환경 현황에 적습니다.

**새 복합 인덱스:** 새 복합 인덱스가 필요한 조회를 추가하면 앱보다 인덱스를 먼저 올립니다. PR을 병합하면 앱이 바로 운영에 반영되므로, 병합 전에 사용자 승인을 받아 작업 브랜치의 `firestore.indexes.json`을 아래 AI TTL과 같은 명령으로 배포하고 `READY`를 확인합니다. 이 배포는 파일에 있고 운영에 없는 다른 인덱스도 함께 만들므로 승인을 받을 때 알리고, 끝나면 [운영 환경 현황](#운영-환경-현황)을 고칩니다. 인덱스가 없으면 운영에서만 그 조회가 실패하고 에뮬레이터에서는 드러나지 않습니다. 배포 중에 파일에 없는 인덱스나 필드 설정을 지울지 물으면 `No`로 답하고, 묻지 않고 지우는 `--force`는 쓰지 않습니다.

**질문 인덱스:** 기본 질문 기능은 `firestore.indexes.json`의 `csQuestions` 복합 인덱스(`classId ASC / createdAt DESC`)를 사용합니다. 운영 공개 전 실제 프로젝트의 기존 인덱스·AI TTL을 확인·보존하고 적용한 인덱스의 `READY`를 확인합니다. 로컬 에뮬레이터 성공만으로 운영 인덱스 준비를 판단하지 않습니다. 질문/답변·손들기/저장본·한도 장부도 기존 전체 서버 전용 규칙으로 직접 DB 접근을 거부합니다. 인덱스 적용 상태는 [운영 환경 현황](#운영-환경-현황)을 봅니다.

**손들기 인덱스:** 손들기를 활성화한 앱을 운영에 반영할 때는 `firestore.indexes.json`의 `csHelpRequests` 복합 인덱스(`classId ASC`, `status ASC`, COLLECTION 범위)를 먼저 배포하고 준비 완료를 확인한 뒤 앱을 반영합니다. 손들기가 중지된 동안에는 관련 API가 DB 접근 전에 차단되어 이 인덱스 배포가 앱 배포의 선행 조건은 아닙니다. 구성·기존 기록은 보존합니다. 복구 전 기존 대기 요청의 처리 기준과 활성 모드 검사를 확인하며, 에뮬레이터 통과로 운영 인덱스 준비를 판정하거나 운영 합성 시드를 사용하지 않습니다.

**AI TTL:** 공개 전 AI 캐시/요청 장부에만 `expiresAt` TTL을 활성화합니다. 기존 인덱스 설정을 읽어 보존하고 `firestore.indexes.json`의 두 컬렉션을 확인한 뒤 승인된 프로젝트에 `npx firebase deploy --only firestore:indexes --project cs-class-f74c4`로 적용합니다. [공식 TTL/인덱스 정의](https://firebase.google.com/docs/reference/firestore/indexes)를 따르며 Firestore 비용·활성 상태를 확인합니다. 학생 작품/제출 컬렉션에는 적용하지 않습니다. 적용 상태는 [운영 환경 현황](#운영-환경-현황)을 봅니다.

**로그인 기록 TTL:** `csRateLimits`·`csGoogleExchanges`의 `expiresAt` TTL도 위와 같은 명령으로 적용합니다. TTL이 없어도 로그인은 그대로 되고 기록이 지워지지 않을 뿐이므로, 앱 배포와 순서를 맞출 필요는 없습니다. `expiresAt`을 넣기 전에 만든 문서는 TTL이 지우지 않습니다. 같은 IP·계정으로 다시 로그인하면 새 값이 들어가고, 나머지는 사용자 승인을 받아 한 번 지웁니다.

TTL은 만료 직후 즉시 삭제를 보장하지 않으며, 실제 정리·청구와 월 AI 예산은 운영 집계로 확인합니다.

## 다른 PC의 서버 설정

화면·학습 흐름 개발과 자동 검사는 [개발 안내의 에뮬레이터 실행](DEVELOPMENT.md#다른-pc에서-시작)만으로 가능합니다. 아래는 실제 `cs-class-f74c4`에 연결해야 할 때만 사용합니다.

이미 설정한 PC의 연결을 이어갈 때는 기존 `.env.local`과 관리자 JSON을 본인이 관리하는 안전한 경로로 따로 옮기고 `GOOGLE_APPLICATION_CREDENTIALS`만 새 PC의 경로로 맞춥니다. 같은 프로젝트의 교사 허용 목록과 과거 공통값 재사용 거부 설정은 유지합니다. Git이나 채팅에 파일·값을 올리지 않습니다. 아래 설정 도구는 기존 환경파일이 없는 최초 준비용입니다.

1. **관리자 키(사용자):** Firebase 콘솔 → 프로젝트 설정 → 서비스 계정([바로가기](https://console.firebase.google.com/project/cs-class-f74c4/settings/serviceaccounts/adminsdk))에서 **새 비공개 키 생성**으로 받은 JSON을 저장소 밖의 본인만 접근하는 위치에 둡니다. 키 파일·내용을 채팅, Git, 화면 캡처에 넣지 않습니다.
2. **CLI 로그인(사용자):** 저장소 루트에서 `npx firebase login`으로 해당 프로젝트 권한이 있는 계정에 로그인합니다.
3. 아래 명령의 경로와 교사 이메일을 실제 값으로 바꿔 실행합니다. 기존 `.env.local`이 있으면 덮어쓰지 않고 중단합니다. 첫 명령은 공개되는 웹 앱 설정만 읽습니다. 둘째·셋째 명령은 **운영에 연결하므로 [먼저 묻는 일](../AGENTS.md#검증-및-배포-규칙)**입니다. `check-firebase.mjs`는 운영 DB 한 건·사용자 한 명과 로그인 설정을 읽습니다. `npm run dev`로 연 앱은 로그인만 해도 운영 계정의 세션을 바꿔 같은 계정으로 쓰던 다른 접속이 로그아웃되고, 저장·제출하면 운영 기록이 바뀝니다.

```powershell
node scripts/configure-local-firebase.mjs "D:/private/firebase-admin.json" "teacher@example.com"
node --env-file=.env.local scripts/check-firebase.mjs
npm run dev -- --hostname localhost --port 3000
```

Google 로그인을 확인할 때는 승인된 `localhost`를 사용해 [교사 입장](http://localhost:3000/login/teacher)을 엽니다. 내장 웹뷰에서 Google이 로그인을 제한하면 일반 Chrome/Edge에서 엽니다. 임의의 Preview 주소를 승인 도메인에 일괄 추가하지 않습니다.

설정 도구는 공개 웹 설정을 CLI에서 읽고 관리자 파일 경로·교사 이메일·호환용 초기/초기화 설정값을 `.env.local`에 작성합니다. 이 공통값은 학생에게 전달하거나 운영 계정 발급에 사용하지 않습니다. 실제 발급은 아래 학생별 임시값 생성 기준을 따릅니다. 비밀번호는 로그에 출력하지 않습니다. [.env.example](../.env.example)은 변수명 안내입니다.

<a id="환경변수"></a>

| 설정 | 용도 | 등록 위치 |
|---|---|---|
| `FIREBASE_PROJECT_ID`, `FIREBASE_WEB_API_KEY`, `FIREBASE_AUTH_DOMAIN` | 선택한 Firebase 웹 프로젝트 | 로컬, Production(Secret) |
| `GOOGLE_APPLICATION_CREDENTIALS` | 로컬 관리자 JSON의 절대 경로(ADC) | 로컬 |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | 관리자 JSON 내용. 호스팅에서 파일 경로 대신 사용 | Production(Secret) |
| `CS_TEACHER_EMAILS` | Google 로그인 허용 이메일, 여러 개는 쉼표로 구분 | 로컬, Production(Secret) |
| `CS_INITIAL_PASSWORD`, `CS_RESET_PASSWORD` | 과거 공통값의 개인 비밀번호 재사용 거부와 demo fixture용. 운영 임시 입장 인증에는 사용하지 않음 | 로컬, Production(Secret) |
| `CRON_SECRET` | 운영 시간표 Cron의 Bearer 인증값. 16자 이상(32자 이상 권장)의 임의값 | Production(Secret) |
| `UPSTAGE_API_KEY` | [복습 AI](#복습-ai-서버-설정)의 Upstage Solar 키 | Production(Secret). 공개 전 실제 제공자 확인 때만 로컬 |
| `CS_AI_COMMAND_SECRET` | 복습 AI가 해석한 명령의 서버 서명 키. 32자 이상의 임의값 | Production(Secret) |
| `CS_AI_PAUSED` | `1`이면 새 AI 요청 중지 | 필요할 때 Production(Config) |
| `NODE_OPTIONS` | `--experimental-require-module`([아래](#vercel-서버-설정)) | Production·Preview(Config) |

호스팅에는 로컬 파일 경로를 옮기지 않습니다. 승인된 호스팅의 서버 비밀 설정 또는 해당 플랫폼의 관리형 인증을 사용하며, 비공개 키를 `NEXT_PUBLIC_*`로 등록하지 않습니다. Auth·Firestore 에뮬레이터 변수와 로컬 게스트용 `CS_TEST_GUEST_PASSWORD`는 호스팅에 넣지 않습니다. 게스트 준비 조건은 [개발 안내](DEVELOPMENT.md#로컬-게스트-입장)에 있습니다. 현재 코드는 Vercel에서 에뮬레이터 변수가 감지되면 거부합니다.

## Vercel 서버 설정

질문 인덱스(`csQuestions`)와 Firestore 규칙의 운영 적용은 [Firestore 규칙·인덱스·TTL 배포](#firestore-규칙인덱스ttl-배포)를 따릅니다.

연결 프로젝트는 `cs-class`(`prj_RUUtcTMukVY9kjudgDr6VA89KKxP`)입니다. Root Directory는 비워 둔 저장소 루트, Framework Preset은 Next.js, Node.js는 `package.json`의 `engines.node`로 26.x를 지정하며([Vercel 프로젝트 설정보다 우선](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)) 빌드·출력은 프레임워크 기본값을 사용합니다. 설치만 `vercel.json`의 `installCommand`로 npm 버전을 고정합니다([DEVELOPMENT §1.1](DEVELOPMENT.md#다른-pc에서-시작)). Git 자동 배포는 `main`(Production)만 하며(`vercel.json`), Preview는 아래 [수동 Preview](#수동-preview)로만 만듭니다. 조회 응답에 루트 설정이 없으면 Build and Deployment 화면에서 확인합니다. 한 도구나 API의 403을 전체 연결 불가로 일반화하지 않습니다.

Node 서버 함수는 `vercel.json`의 `regions: ["icn1"]`로 서울에 배치합니다. 기본 Firestore도 서울이므로 반 조회·인증·저장마다 미국 서버를 왕복하지 않도록 한 설정입니다. [Vercel 공식 지역 설정](https://vercel.com/docs/functions/configuring-functions/region)에 따라 새 배포부터 적용되며 정적 파일의 CDN 배치와 구분합니다. 공개 후 배포의 `regions`·SHA·별칭과 인증 API를 확인합니다. 복구가 필요하면 이 설정만 이전 값으로 되돌려 재배포하며 데이터베이스·반 설정·학생 기록은 이동하거나 초기화하지 않습니다.

운영 주소는 [CS Class](https://cs-class-donghyunt.vercel.app)이며, 이 도메인이 Firebase Authentication 허용 목록에 있어야 합니다. Vercel `cs-class`의 Environment Variables에는 [환경변수 표](#환경변수)의 등록 위치대로 넣습니다. Type은 비밀값을 **Secret**(저장 뒤 값을 다시 읽을 수 없음, 예전 Sensitive도 Secret으로 표시), 나머지를 **Config**로 고릅니다([Vercel 안내](https://vercel.com/docs/environment-variables/sensitive-environment-variables)). 일반 Preview에는 운영 인증정보를 넣지 않습니다.

운영 도메인은 Vercel 프로젝트의 Production에 `cs-class-donghyunt.vercel.app`을 연결하고, 이전 `cs-class-sigma.vercel.app`은 [엔트리 작업실 주소](#엔트리-작업실-주소)로 씁니다. 공유 링크와 로그인 확인에는 운영 주소를 사용합니다. Vercel 도메인 연결과 Firebase Authentication의 승인 도메인은 별도 설정입니다. 다른 주소에서 Google 로그인이 실패하면 최종 접속 도메인과 Firebase의 도메인 오류를 먼저 확인하며, 임의의 배포·Preview 주소를 승인 목록에 추가해 해결하지 않습니다. 설정 변경 뒤에는 이전 주소의 경로 유지와 실제 Google 로그인·세션 생성을 구분해 검증합니다.

Preview와 Production 양쪽에 Config 유형의 `NODE_OPTIONS=--experimental-require-module`을 등록해야 합니다. Firebase Admin 14의 `jwks-rsa`가 ESM 전용 `jose`를 불러오는데, Vercel은 이 Node 기능을 기본으로 끕니다. 설정 없이 빌드와 로컬 검사가 통과해도 배포 API 시작 시 `ERR_REQUIRE_ESM`으로 실패합니다. [Vercel 공식 실행 설정](https://vercel.com/docs/functions/runtimes/node-js/advanced-node-configuration#experimental-nodejs-require-of-es-module)을 적용하며, 의존성을 임의로 낮추지 않습니다.

환경변수 변경은 새 배포부터 적용됩니다. 배포 후 `/api/auth/session`이 JSON으로 응답하는지 확인합니다. Firebase 키가 없는 일반 Preview는 `configured: false`와 로그인 준비 안내가 정상입니다. Production에서는 Google 교사 로그인·대시보드 읽기를 확인하고 비로그인 사용자의 수업 API 거부도 검사합니다.

### CI와 운영 공개

main push는 CI와 Vercel 빌드를 병행합니다. Vercel 프로젝트의 Deployment Checks에 GitHub `app` 검사를 Production 조건으로 연결하며, 성공 전에는 새 배포를 운영 도메인에 연결하지 않습니다. 실패·취소·대기는 기존 운영 버전을 유지합니다. 불안정한 검사 때문에 `app`이 실패하면 Production 배포가 `failure`로 표시되며, 실패한 작업과 그 뒤의 `app`만 재실행(`gh run rerun <run-id> --failed`)해 성공하면 같은 SHA가 운영에 반영됩니다. `app`이 Vercel 빌드 READY보다 먼저 끝나면 `app` 성공 뒤에도 배포가 `Waiting for checks`로 멈출 수 있습니다. 그 `app` 실행을 다시 돌리면(`gh run rerun <run-id>`) 연결됩니다. 두 재실행 모두 그 SHA를 운영에 공개하므로 [AGENTS의 승인 범위](../AGENTS.md#검증-및-배포-규칙)를 따릅니다. 이 설정은 Vercel 대시보드에서만 바꿀 수 있어 코드나 문서만으로는 현재 상태를 알 수 없습니다. 빌드 READY와 운영 별칭 연결을 구분합니다. 게이트의 연결 상태는 [운영 환경 현황](#운영-환경-현황)에 두며, 게이트를 추가·제거하면 같은 작업에서 이 절과 현황 표를 함께 고칩니다.

자동 `app` 범위와 전체 E2E 실행 조건은 [검증](DEVELOPMENT.md#검증)을 따르며, 배포 검사 통과를 전체 E2E 통과로 기록하지 않습니다. 실제 검사한 코드 지문이 같은 성공 PR 실행을 재사용하는 `verified`도 성공한 `app`이므로 게이트를 통과합니다. 재사용하는 검사와 기록 조건은 개발 안내가 단일 기준이며 Vercel Production 빌드는 별도로 실행합니다.

게이트와 workflow는 `app`이라는 검사 이름으로 맺어져 있어 아래를 함께 지킵니다.

- `app`은 `verify.yml`의 마지막 작업이며, 앞선 `plan`·`checks`·`e2e` 작업이 모두 성공해야(문서·`verified` 실행은 `checks`·`e2e`를 건너뛴 경우에만) 성공합니다. 판정은 [`ci-policy.mjs`](../scripts/ci-policy.mjs)의 `gatePassed`입니다. `app`의 `needs`와 `if: always()`를 지우지 않습니다. 없으면 앞 작업이 실패·취소됐을 때 `app`이 실패가 아니라 건너뜀으로 끝나며, 게이트가 건너뜀을 어떻게 다루는지는 확인하지 않았습니다.
- `.github/workflows/verify.yml`의 job ID `app`을 바꾸거나 지우기 전에 Vercel의 Deployment Checks를 먼저 새 이름으로 바꿉니다. 이름이 어긋나면 새 배포가 운영에 연결되지 않고 대기합니다.
- `main` push에는(`docs/`와 `.md`만 바뀐 push 제외) [`cache.yml`](../.github/workflows/cache.yml)의 `cache` 작업도 함께 돕니다(다음 PR이 읽을 설치·빌드 캐시 저장, [PR CI 시간](DEVELOPMENT.md#검증)). 게이트 대상이 아니므로 이 작업이 늦거나 실패해도 배포는 `app`만 기다립니다. 이 workflow에 `app`이라는 작업을 두지 않습니다.
- 커밋 메시지에 `[skip ci]`를 쓰지 않습니다. 앱 변경 커밋에서 `app` 검사가 만들어지지 않아 같은 이유로 대기합니다. 문서만 바꾼 커밋은 Vercel이 빌드를 생략(CANCELED)하므로 게이트와 무관하며 `app`도 문서 모드로 짧게 끝나, `[skip ci]`로 얻는 것이 없습니다.
- `main`에 연달아 push하면 앞선 실행이 취소되고(`verify.yml`의 `concurrency`), 그 SHA는 `app` 성공 없이 운영에 연결되지 않은 채 다음 SHA의 결과를 기다립니다. 취소된 실행의 `app`은 취소가 아니라 실패로 끝납니다(앞 작업이 취소돼도 `app`은 실행되어 판정합니다). 그 SHA의 Production 배포가 `failure`로 보이는지는 확인하지 않았습니다. 공개 순서가 꼬이지 않도록 앞 커밋의 `app` 결과를 본 뒤 다음 push를 합니다.
- 전체 E2E 수동 실행은 같은 SHA에 별도 `app` 실행을 만들어 배포 대기를 늘릴 수 있습니다(미확인). 언제 어디서 돌리는지는 [검증](DEVELOPMENT.md#검증)을 따릅니다.

문서 전용 변경은 `vercel.json`의 Ignored Build Step으로 앱 빌드를 생략합니다. `VERCEL_GIT_PREVIOUS_SHA`(같은 프로젝트·브랜치의 마지막 성공 배포)부터 비교하며 기준 없음·이력 부족·판정 실패는 빌드를 진행합니다. Vercel은 판정 전에 제외 파일을 지우므로 `.vercelignore`에서 Git commit 메타데이터는 남기고 인증 config·hooks·logs는 제외합니다. 생략은 CANCELED로 표시되고 배포 한도에 포함될 수 있습니다. 문서 push 뒤 main과 운영 SHA가 달라도 정상입니다.

공개 후 확인은 [PR 경로](DEVELOPMENT.md#위험도별-반영-경로)의 기본 절차입니다.
- **PR 경로:** SHA·운영 별칭·익명 API·로그인 화면을 확인합니다. 익명 API는 로그인하지 않은 채 `/api/auth/session`이 200에 `session: null`·`configured: true`로, `/api/classroom/student`가 401로 답하면 정상입니다. 게이트가 `app`을 기다렸는지는 GitHub Production 배포 상태의 `success` 시각이 `app` 성공 직후인지로 판단합니다(배포 ID는 `gh api 'repos/DonghyunT/cs-class/deployments?sha=<SHA>&environment=Production'`로 찾고, 상태는 `gh api repos/DonghyunT/cs-class/deployments/<ID>/statuses`로 봅니다). Vercel 빌드 READY는 `app` 성공보다 먼저 올 수 있으므로 판단 근거로 쓰지 않습니다. 이상이 없으면 커밋하지 않고 병합된 PR 설명 끝에 '공개 후 확인:' 한 줄로 남깁니다([쓰기 규칙](DEVELOPMENT.md#문서-작성-기준)).
- **직접 push 경로:** 게이트(`app` 성공 전 운영 미연결)에 맡기고, 이상이 있을 때만 확인합니다.
- 익명 확인을 Windows Git Bash의 `curl`로 하면 인증서 폐기 확인 오류(`CRYPT_E_NO_REVOCATION_CHECK`)로 실패할 수 있습니다. 검사를 끄지 말고 Node의 `fetch`나 PowerShell로 요청합니다.
- READY·익명 응답만으로 실제 계정 로그인·저장/재접속 성공을 주장하지 않습니다. CI와 Vercel의 검사 SHA가 같은지 확인하며 Force Promote는 기본 절차로 사용하지 않습니다.
- 게이트를 우회하는 수동 Promote나 검사 제거는 사용자의 명시 요청이 있을 때만 하고, 우회한 릴리스는 `app` 검사 없이 공개했다고 HANDOFF에 기록합니다.
- **오류 복구:** 급하면 Vercel Instant Rollback으로 **직전** Production 배포로 되돌리고, 재발 방지를 코드에 반영해 검사 후 공개합니다. 검사 명령은 [DEVELOPMENT](DEVELOPMENT.md#검증)를 따릅니다. Rollback과 Promote는 각각 [먼저 묻는 일](../AGENTS.md#검증-및-배포-규칙)입니다.
  - Hobby는 직전 배포 하나로만 되돌릴 수 있습니다. 그 배포에도 같은 문제가 있으면 `git revert`로 고칩니다.
  - 되돌리면 Vercel이 운영 도메인의 자동 연결을 끕니다. 그 뒤에는 `main`에 병합해 `app`이 성공해도 운영이 바뀌지 않습니다. `Waiting for checks`와 달리 `app`을 다시 돌려도 풀리지 않습니다.
  - 고친 커밋의 `app` 성공과 배포 READY를 확인한 뒤 그 배포를 Promote합니다(대시보드 운영 배포의 **Manage**에서 배포를 골라 **Confirm**, 또는 `vercel promote <배포 ID나 URL>`). 그래야 자동 연결이 다시 켜집니다. `app`을 통과한 배포이므로 게이트 우회가 아닙니다. 끝나면 운영 SHA를 확인합니다.
  - 되돌린 배포는 빌드 당시의 환경변수와 cron 설정으로 돕니다. Firestore 데이터와 규칙은 되돌아가지 않습니다. 근거: [Vercel Instant Rollback](https://vercel.com/docs/instant-rollback)(2026-12-25 확인).

### 수동 Preview

Git 자동 배포는 `main`만 허용하므로 작업 브랜치 push는 Preview를 만들지 않습니다. Preview는 사용자가 요청할 때만 만듭니다([AGENTS](../AGENTS.md#검증-및-배포-규칙)). 요청이 있으면 기존 프로젝트의 **Preview** 환경으로 브랜치·SHA를 지정해 생성하고, 같은 SHA의 준비된 배포는 재사용합니다. Preview 생성은 CI·운영 공개를 자동 실행하지 않습니다. Vercel 배포 생성(API·CLI·대시보드)에서 기존 프로젝트와 gitSource의 전체 SHA를 지정하고 target은 생략합니다(API의 기본값이 Preview이며 문자열 `preview`는 받지 않습니다). 생성 후 환경·SHA·READY를 확인합니다.

Preview에는 운영 Firebase 비밀정보·학생 자료를 복사하지 않고 호스팅 게스트·에뮬레이터도 켜지 않습니다. 온라인 화면 확인과 로그인·저장 검증을 구분하며 별도 인증용 Preview 환경은 만들지 않습니다. main 빌드의 CI 대기 중 배포별 주소는 **Production 설정**일 수 있으므로 Preview와 혼동하지 않고 실제 학생 자료를 변경하지 않습니다. 아래 접근 보호를 유지하며, 대상 SHA·주소·환경·검증 한계는 요청한 사용자에게 보고합니다.

Vercel 프로젝트의 기존 SSO 보호 설정은 유지합니다. 보호가 적용되는 주소에서는 앱 API에 도달하기 전에 Vercel 인증 화면으로 이동할 수 있습니다. 프로젝트 도메인·Preview·배포별 주소의 적용 범위를 구분하며, 이전 배포 주소에서 관찰한 302를 모든 운영 도메인의 현재 동작으로 일반화하지 않습니다. 실제 학생이 쓰는 운영 도메인의 보호 적용 범위는 확인하면 운영 환경 현황에 확인일과 함께 적습니다.

### 운영 오류 조사(읽기 전용)

시각·화면·가능하면 실패 응답의 `X-Request-ID`([실패 진단](DEVELOPMENT.md#실패-진단과-오류-번호))를 받아 Vercel Production 런타임 로그에서 `operation`·`category`를 찾고, 재현은 로컬 에뮬레이터에서 합니다. 운영 DB 조회·쓰기와 운영 계정 저장·제출은 AGENTS 승인 범위대로 따로 묻습니다.

### 학교 시간표 자동 갱신

`vercel.json`의 `/api/cron/timetable`은 UTC 10시, 한국 저녁 7시에 하루 한 번 실행하도록 설정합니다. [Vercel 최신 안내](https://vercel.com/docs/cron-jobs/usage-and-pricing)에 따라 Hobby에서는 19:00~19:59에 실행될 수 있고 Cron도 일반 함수 사용량에 포함됩니다. 자동 실행은 Production 배포에서만 활성화됩니다. 대상은 위 `cs-class` 프로젝트이며 `CRON_SECRET`을 Production에 Secret으로 등록하고([환경변수 표](#환경변수)) 해당 변경을 배포해야 합니다. Preview에는 운영 시간표 쓰기를 허용하지 않습니다. 환경변수 값·Authorization 헤더를 채팅이나 로그로 공유하지 않습니다.

외부 조회·요청 수·중복 실행 방지 같은 갱신 방식은 [개발 안내 §4.4](DEVELOPMENT.md#학교-시간표-연동)에 있습니다. 별도 자동 재시도는 없으며 실패 뒤 교사 갱신 버튼을 사용할 수 있습니다(예약·수동을 가리지 않고 마지막 시도 5분 뒤부터).

배포 후 Cron 인증 없는 요청의 401, 담당 교사의 첫 수동 갱신, 학생 본인 반 조회·직접 일정 보존을 확인합니다. Vercel Cron 설정·실제 예약 실행 로그와 `csTimetables/<학교코드>.checkedAt`을 확인한 뒤에만 운영 일일 갱신이 검증됐다고 기록합니다. 로컬 `next start`의 호출 검증을 실제 예약 실행으로 표현하지 않습니다.

### 엔트리 작업실 주소

운영 수업 iframe은 작업실을 같은 Vercel 프로젝트의 두 번째 운영 도메인 `cs-class-sigma.vercel.app`(`scripts/entryjs-cdn.json`의 `workspaceHost`)에서 엽니다. 다른 사이트라서 `allow-same-origin`을 줘도 앱의 쿠키에 닿지 못하고, 그 덕분에 크롬이 작업실 파일을 캐시해 학생마다 수업 중 처음 한 번만 받습니다(이유와 구조는 [엔트리 구현 §2](ENTRY.md#entry-작업실-파일)). 같은 배포를 내주므로 따로 올리거나 버전을 맞출 일이 없습니다.

이 호스트는 `/entryjs/` 외에 축제 복습 게임 파일 `/festival-romance.html`도 내줍니다(`next.config.ts`의 이동 규칙이 이 파일만 빼 둠). `review-festival` 수업 iframe이 이 주소에서 `allow-same-origin`으로 열리고, 그 밖의 경로는 그대로 운영 주소로 307 이동합니다. 확인은 아래 2번에서 `https://cs-class-sigma.vercel.app/festival-romance.html`이 200인지 함께 봅니다.

1. **도메인 설정(사용자):** Vercel `cs-class` → Settings → Domains에서 `cs-class-sigma.vercel.app`이 Redirect 없이(No redirect) Production에 연결돼 있어야 합니다. 새로 설정할 때는 수업이 없을 때 바꾸고, 곧바로 `scripts/entryjs-cdn.json`에 `workspaceHost`를 넣는 PR을 병합합니다(그 사이 잠깐은 그 주소에서 앱 전체가 열림).
2. **확인:** 공개 빌드 로그의 `Entry vendor files:` 줄이 `workspace host cs-class-sigma.vercel.app`인지 봅니다(`answered 307`이면 1번이 안 된 것으로, 작업실은 앱 사본으로 열림). `https://cs-class-sigma.vercel.app/login`이 운영 주소로 307 이동하고(`/_next/`의 공개 빌드 파일은 Next.js가 리디렉트에서 빼므로 그대로 응답), `/entryjs/workspace.html`은 200에 `Content-Security-Policy`가 없는지, 운영 주소의 같은 파일에는 `sandbox allow-scripts`가 있는지 봅니다. 수업에서 Observability의 경로별 요청으로 `/entryjs/vendor/`가 학생 수 정도로 줄었는지 확인합니다.
3. **되돌리기:** `workspaceHost`를 비워 병합·배포하면 앱 사본으로 돌아갑니다(이미 열린 탭은 새로고침). 도메인 Redirect를 다시 켜는 것은 그 배포가 공개된 뒤에만 합니다. 먼저 켜면 작업실이 앱 사본으로 넘어가 출처가 맞지 않아 열리지 않습니다.

### 엔트리 라이브러리 CDN

엔트리 작업실 파일(`/entryjs/` 전체)을 Cloudflare Workers 정적 파일 `cs-class-entry`([`cloudflare/entry-cdn/wrangler.jsonc`](../cloudflare/entry-cdn/wrangler.jsonc), 주소 `https://cs-class-entry.cs-class.workers.dev`)에서 열어 Vercel CDN 요청을 줄이는 경로입니다. 정적 파일만이라 [무료 플랜에서 요청이 무료](https://developers.cloudflare.com/workers/platform/pricing/)이고 [한도](https://developers.cloudflare.com/workers/platform/limits/#static-assets)를 넘으면 묶음 단계가 멈춥니다. 주소 전환·CDN 구조·교체 순서는 [엔트리 구현 §2](ENTRY.md#entry-작업실-파일)에, 켜져 있는지와 CDN에 남은 묶음은 [운영 환경 현황](#운영-환경-현황)에 있습니다. 다시 켤 때는 아래 순서를 따릅니다.

1. **올리기(사용자 승인 필요):** 작업 브랜치에서 `scripts/entryjs-cdn.json`의 `base`에 위 주소(`https://`, 경로 없이)를 먼저 넣고, `npx wrangler login`(사용자 로그인) 뒤 `npm run deploy:entry-cdn`을 실행합니다. 올릴 때마다 그 묶음만 남으므로 이 명령으로만 올립니다.
2. **확인:** 묶음 단계가 출력한 브리지 주소의 `version.txt`가 `<브리지 지문> <라이브러리 지문>`이고, `workspace.html`이 리디렉트 없이 200, `/entryjs/name-dog.svg`에 `Access-Control-Allow-Origin: *`와 `Cache-Control: public, max-age=86400` 하나만 있는지 봅니다. 학교 PC에서도 같은 주소가 열려야 합니다.
3. **켜기:** 1번 브랜치를 PR로 병합합니다. Vercel 설정은 바꾸지 않습니다. 공개 뒤 빌드 로그의 `Entry vendor files:` 줄에 브리지 주소(`/v/…`)가 있는지, Vercel Observability의 수업 시간 경로별 요청에서 `/entryjs/`가 사라졌는지 확인합니다. 켠 뒤 `public/entryjs/`나 엔트리 라이브러리를 바꾸는 PR은 [교체 순서](ENTRY.md#entry-교체-순서)를 따릅니다.
4. **되돌리기:** `base`를 비워 병합·배포하면 Vercel 파일로 돌아갑니다. 이미 열린 탭은 새로고침해야 바뀌고, CDN 장애 때 자동으로 돌아가지 않습니다. Vercel 롤백은 그 배포의 브리지가 최근 20개 안이고 라이브러리 지문이 CDN 묶음과 같을 때만 작업실이 열리므로, 아니면 `base`를 비운 배포로 되돌립니다.

### 복습 AI 서버 설정

cs-class Vercel 프로젝트(`prj_RUUtcTMukVY9kjudgDr6VA89KKxP`)의 Production 서버 설정에 `UPSTAGE_API_KEY`와 임의 생성한 32자 이상 `CS_AI_COMMAND_SECRET`을 Secret으로 등록합니다([환경변수 표](#환경변수)). 키를 채팅·Git·로그·명령 인자·문서·브라우저 `NEXT_PUBLIC_*`에 넣지 않습니다. Preview에 운영 인증값을, Preview·Development에 AI 키를 복사하지 않습니다.

공개 전 실제 제공자 확인에는 로컬 PC의 Git 제외 `.env.local`(파일 접근 권한 제한) 또는 사용자가 지정한 비공개 로컬 설정 경로도 필요합니다. Vercel의 Secret은 저장 뒤 값을 다시 읽을 수 없어 로컬 검사에 가져올 수 없습니다. 실제 Solar 호출은 [AGENTS의 먼저 묻는 일](../AGENTS.md#검증-및-배포-규칙)을 따릅니다.

서버는 [Upstage 공식 Chat API](https://console.upstage.ai/api/chat)의 `solar-mini-4-5`와 구조화 JSON 출력을 사용합니다. 출력 토큰·호출 한도와 비보관 정책은 [PRD §4.3](PRD.md#43-선택-복습-수업-공통-정책)을 따릅니다. 시간 제한은 제공자 25초·전체 45초·브라우저 50초이며, 응답 잘림·형식 오류를 성공으로 처리하지 않습니다. `CS_AI_PAUSED=1`로 새 AI 요청을 중지할 수 있습니다.

AI 캐시·요청 장부의 `expiresAt` TTL과 인덱스 적용은 [Firestore 규칙·인덱스·TTL 배포](#firestore-규칙인덱스ttl-배포)를 따릅니다.

## 실제 프로젝트 초기화와 시험

`node --env-file=.env.local scripts/init-firebase.mjs`는 추가할 빈 반(2026학년도 2학년 1~11반)을 먼저 보여줍니다(운영 조회라 먼저 묻습니다). 2027학년도부터의 반은 이 스크립트가 아니라 [새 학년도 준비](#새-학년도-준비와-전환)로 만듭니다. `--apply`는 이메일/비밀번호 로그인 활성화와 없는 반 생성만 수행하며 기존 반·학생 기록을 덮어쓰지 않습니다. Google 제공자는 콘솔에서 지원 이메일과 함께 설정합니다.

실학생 계정은 [명부 절차](#명부-준비와-반별-발급)의 전용 스크립트로만 등록합니다. Auth UID(2026학년도 `student-학번`, 2027학년도부터 `student-학년도-학번`)와 서버 `csAccounts`를 함께 만듭니다. 이름·연락처는 현재 모델에 필요하지 않습니다. 강사 계정은 별도 발급합니다.

### 승인된 운영 테스트 계정

운영의 합성 계정은 사용자 승인으로 만든 체험 계정뿐입니다. 구성과 실학생 정책의 예외는 [PRD §6.3](PRD.md#운영-테스트-계정), 발급 상태는 [운영 환경 현황](#운영-환경-현황), 당시 발급·검증 기록은 [보관함](archive/README.md)의 인계 원문을 봅니다. 이 승인을 반복 검사나 다른 운영 계정 생성으로 넓히지 않으며, 더 만들 때는 그때마다 사용자 승인을 받습니다.

체험 학생 계정은 [학생 입장](https://cs-class-donghyunt.vercel.app/login/student)에서 전달받은 해당 반의 학번과 공통 비밀번호를 입력합니다(실제 학생은 [명부 절차](#명부-준비와-반별-발급)의 학생별 임시값 또는 반 공통 첫 입장 코드). 교사 비밀번호 로그인은 실제 강사 계정 `instructor` 하나뿐입니다. 그 비밀번호를 바꾸면 체험용으로는 쓸 수 없습니다. 체험 학생 계정은 비밀번호 변경 없이 대시보드로 이동합니다. 비밀번호 원문과 반별 안내는 발급 PC의 Git 제외 `private/배포-테스트-로그인.txt`에만 전달하며 저장소·일반 로그에는 넣지 않습니다. 다른 PC에서는 본인이 안전한 경로로 안내 파일을 별도로 옮깁니다.

해당 반을 체험하려면 교사가 `수업 관리`에서 반을 선택하고 수업을 열어야 합니다. 학생 기록과 수업 설정은 운영 DB에 저장되므로 체험 뒤 실제 학생 기록과 혼동하지 않도록 합성 학번을 사용합니다. 체험 학생 계정(각 반 99번)의 교사 화면 표시는 [PRD §5.6](PRD.md#교사-대시보드의-1차-범위)을 따릅니다.

## 실제 학생 명부와 첫 수업

실제 학생 계정의 명부 준비·등록·반별 발급·백업과 첫 실제 수업의 확인 순서입니다. 운영 DB를 읽거나 쓰므로 [AGENTS의 승인 범위](../AGENTS.md#검증-및-배포-규칙)를 따릅니다.

### 새 학년도 준비와 전환

학년도와 그 학년도의 반은 교사 계정의 `설정` 화면 `학년도` 영역에서 관리합니다(강사 계정에는 보이지 않음). 설정은 Firestore `csSettings/school` 문서에 있고, 문서가 없으면 서버는 2026학년도(2학년 11개 반, 번호 27번까지)가 운영 학년도인 것으로 읽습니다. 구조와 ID 규칙은 [DEVELOPMENT §4.5](DEVELOPMENT.md#45-데이터-구조)에 있습니다. 운영 사이트에서 아래 일을 하면 운영 DB에 쓰므로 사용자가 정한 때에 합니다.

1. **준비:** `새 학년도 준비`에 학년도·학년·반 수·반별 마지막 번호를 넣어 저장합니다. 설정에 그 학년을 더하고, 없는 반 문서만 만들며, 그 학년의 반을 모든 교사 계정의 담당 반에 더합니다. 운영 학년도는 바뀌지 않습니다. 반 수와 반별 마지막 번호는 나중에 바꿀 수 있고, 줄일 때는 빠지는 반이나 번호에 그 학년도의 학생 계정(명단에서 뺀 계정 포함)이 없어야 합니다. 2026학년도 항목은 바꿀 수 없습니다.
2. **명부 등록:** 준비한 뒤에 [명부 절차](#명부-준비와-반별-발급)를 그 학년도로 실행합니다. 스크립트는 설정에 없는 학년도와 그 학년도의 반·번호 범위를 벗어난 명부를 거절합니다.
3. **미리 준비(선택):** 전환하기 전에 `○○학년도 보기`로 새 학년도를 보면서 반별 수업 열기와 일정 입력을 해 둘 수 있습니다. 강사가 맡을 반도 이때 같은 설정 화면의 `강사 담당 반`에서 골라 저장해 둡니다(전환하는 순간부터 강사에게 보임, 전환한 뒤에 해도 됨). 이 동안에도 학생은 운영 학년도의 계정으로만 로그인하므로, 첫 입장 코드와 임시 비밀번호(교사 화면의 `비밀번호 초기화`·`임시 비밀번호 한꺼번에 발급`, 명부 스크립트의 `issue`)는 전환한 뒤에만 만들 수 있습니다.
4. **전환:** `○○학년도를 운영 학년도로 바꾸기`를 누르고 확인 창에서 확인합니다. 배포는 필요 없습니다. 그 뒤로는 새 운영 학년도의 학생만 로그인하고, 접속해 있던 이전 학년도 학생은 다음 요청에서(다른 서버에서는 늦어도 1분 안에) 로그아웃됩니다. 새 학년도 학생은 전환 직후부터 기다리지 않고 로그인해 쓸 수 있습니다. 기록은 학년도별 ID로 나뉘어 그대로 남으므로 같은 버튼으로 되돌릴 수 있습니다.
5. **지난 학년도 보기:** 전환한 뒤 지난 학년도의 `○○학년도 보기`를 누르면 그 교사 계정만 그 학년도의 반·학생·작품·수행평가를 보기 전용으로 봅니다. 화면 위 알림의 `운영 학년도로 돌아가기`로 돌아옵니다.

강사 계정의 담당 반은 새 학년도 준비로 늘어나지 않으므로, 선생님이 `강사 담당 반`에서 그 학년도의 반을 배정하지 않고 전환하면 강사는 담당 반이 없어 반을 고를 수 없습니다([PRD §5.5](PRD.md#강사-담당-반)). 2027학년도부터의 반은 수업 목록·진도율·학생 대시보드가 강좌 기준으로 달라집니다([PRD §4.5](PRD.md#학년도별-교육과정-판과-강좌)): 문제 추상화·알고리즘 설계·순서도 연구소가 `알고리즘` 강좌의 정규 수업이 되어 그 반 학생 모두가 복습 AI(Upstage, 학생당 한도는 [PRD §4.3](PRD.md#43-선택-복습-수업-공통-정책))를 쓸 수 있게 됩니다. 학교 시간표는 컴시간이 두 주를 한 번에 주므로, 2월 말과 3월 초가 함께 걸린 갱신에서 두 학년도의 반 수가 다르면 갱신이 거절되고 마지막 시간표가 남습니다(길어야 두 주, [DEVELOPMENT §4.4](DEVELOPMENT.md#학교-시간표-연동)). 새 학년도 반의 체험 계정(99번)도 만들어지지 않으며, 운영에 만들려면 [승인된 운영 테스트 계정](#승인된-운영-테스트-계정)처럼 사용자 승인이 필요합니다.

### 명부 준비와 반별 발급

실제 학생 계정의 등록·발급은 실제 명부·학년도·Firebase 대상·복구 범위를 확인한 뒤 승인된 범위에서만 전용 스크립트로 합니다. `--apply`는 학생 계정이나 비공개 파일을 실제로 바꿉니다. 명부·발급·백업 파일은 모두 저장소 루트의 Git 제외 `private/`에 두고(스크립트가 발급·백업 출력을 이 폴더 안으로 제한), 폴더 접근 권한을 선생님만 볼 수 있게 설정합니다(Git 제외가 파일 접근 보호를 대신하지는 않습니다). 관리자 키는 저장소 밖에 둡니다([다른 PC의 서버 설정](#다른-pc의-서버-설정)).

1. **명부 변환:** 기존 Excel(반마다 `1반`·`2반`처럼 이름 붙인 시트, 첫 행 `번호`·`학번`)을 CSV로 바꿉니다. 기본값은 2026학년도 구성(2학년 11개 반, 27번까지)이고, 다른 구성은 `-Grade`·`-Classes`·`-MaxNumber`로 학년도 설정과 같게 넣습니다(예: 2학년 9개 반이면 `-Classes 9`). 시트는 그 반 수만큼 모두 있어야 합니다. 이름·공통 비밀번호 열은 복사하지 않고 원본은 읽기만 합니다.
2. **검증과 계획(운영 조회):** `validate`로 형식을, 기본 모드(`plan`)로 운영의 기존 계정·반 기록·이메일 충돌을 확인합니다. `validate`는 DB를 읽지 않아 2027학년도부터는 준비한 반 수·번호 범위를 모르므로, 명부가 학년도 설정 안에 드는지는 `plan`부터 확인됩니다. `plan`도 운영 DB를 읽으므로 [AGENTS의 먼저 묻는 일](../AGENTS.md#검증-및-배포-규칙)입니다. 같은 학년도에 다른 명부로 등록된 같은 학번은 거절합니다. 다른 학년도의 같은 학번은 별도 계정이라 서로 건드리지 않습니다.
3. **사전 등록:** `register`는 계정을 만들되 최초 입장 비밀번호는 아직 발급하지 않습니다. 중단되면 계정을 비활성·잠금으로 남기며, 같은 명부·학년도의 중단만 `--resume`으로 재개합니다.
4. **반별 발급:** 수업 직전에 발급합니다. 임시값은 30분 뒤 만료되므로 여러 반을 미리 한꺼번에 발급하지 않습니다. 운영 학년도의 반에만 발급할 수 있습니다([전환 절차](#새-학년도-준비와-전환)). 아래 세 방법 중 어느 것을 쓸지는 사용자가 정하며, 지금 쓰는 방법은 [운영 환경 현황](#운영-환경-현황)에 있습니다.
   - **스크립트(`issue`):** 반별 임시값을 만듭니다. 교사가 명단에서 뺀(사용 중지) 학생은 건너뛰고 요약의 `offList`에 수만 셉니다. 출력 파일에서 `issued` 확인 행이 있는 학생에게만 개별 전달하고, 공용 화면에 전체 파일을 띄우지 않습니다.
   - **교사 화면(관리자 키 불필요):** `학생 현황·계정`에서 같은 30분 임시값을 학생별 `비밀번호 초기화`(이미 개인 비밀번호를 정한 학생 포함)나, 아직 정하지 않은 학생만 고르는 `임시 비밀번호 한꺼번에 발급`(쪽지 인쇄)으로 발급합니다. 프로젝터를 끄고 발급합니다.
   - **반 공통 코드:** 반 전체 첫 입장에는 같은 화면의 `첫 입장 열기`로 반 공통 코드를 프로젝터에 띄웁니다([PRD §5.6](PRD.md#교사-대시보드의-1차-범위)).
5. **수업 기록 백업:** `backup`은 반 설정·비밀 없는 계정 정보·`csWork`만 담습니다. 자동 복원이나 전체 시스템 백업이 아닙니다.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/roster-from-xlsx.ps1 -Source '<명부의 절대 경로>' -Output private/student-roster.csv
node scripts/student-roster.mjs --csv private/student-roster.csv --year 2026 --mode validate
# 기본 모드는 plan(운영 조회, 먼저 묻기)입니다.
node --env-file=.env.local scripts/student-roster.mjs --csv private/student-roster.csv --year 2026
node --env-file=.env.local scripts/student-roster.mjs --csv private/student-roster.csv --year 2026 --mode register --apply --confirm-project cs-class-f74c4
node --env-file=.env.local scripts/student-roster.mjs --csv private/student-roster.csv --year 2026 --mode issue --class 2-1 --output private/class-2-1.ndjson --apply --confirm-project cs-class-f74c4
node --env-file=.env.local scripts/student-roster.mjs --csv private/student-roster.csv --year 2026 --mode backup --output private/backup.json --apply --confirm-project cs-class-f74c4
```

`--year`는 명부의 학년도이며 계정 UID와 반 ID를 정합니다. `--class`에는 그 학년도의 반 ID를 씁니다(2026학년도 `2-1`, 2027학년도부터 `2027-2-1`). 다른 학년도의 반 ID는 거절합니다.

발급이 중단되면 완료·실패 학생을 비공개 파일에서 확인하고, 남은 잠금은 [계정 변경 장애 복구](#계정-변경-장애-복구)를 씁니다. 계정·작품을 지우고 다시 등록하는 방식으로 복구하지 않습니다. 검사 코드는 `tests/student-roster.spec.ts`이며 운영 자료를 쓰지 않습니다.

### 첫 실제 수업 확인 순서

1. **수업 전:** 실제 학년도·명부·대상 반을 확인합니다. 이미 등록한 반은 다시 하지 않고, 아직 등록하지 않은 반만 명부 CSV·관리자 키가 있는 PC에서 위 변환·검증·계획·등록을 합니다. 교사의 `수업 관리`에서 해당 반의 공개 수업과 이번 수업을 확인합니다.
2. **수업 직전:** 해당 반을 [명부 절차](#명부-준비와-반별-발급) 4단계 중 사용자가 정한 방법(`issue`, 교사 화면 학생별 초기화·일괄 발급, 또는 반 공통 `첫 입장 열기`)으로 입장시키고, 개별 임시값은 완료된 것만 학생별로 전달합니다. 학생은 최초 입장에서 본인 비밀번호를 정하고 배정된 반과 이번 수업 제목을 확인합니다. 만료·입장 실패는 교사가 계정 상태를 확인하며, 예전 공통 비밀번호(`CS_INITIAL_PASSWORD` 등)로 우회하지 않습니다.
3. **수업 중:** 학생 한 명의 학교 브라우저에서 개념·퀴즈·실습 진입과 실제 엔트리 블록 입력·실행·정지를 확인합니다. 엔트리 수업은 [PRD의 수업별 기본 미션](PRD.md#4-수업-카탈로그-명세)과 선택 도전을 구분하고 `저장 완료`·검증 통과·제출 완료를 각각 확인합니다.
4. **저장 확인:** 저장 실패 때 입력이 남는지, 재시도 뒤 같은 작업을 이어가는지 확인합니다. 학교망·실제 입력기·로그아웃 후 재접속은 로컬 에뮬레이터 결과와 따로 기록합니다. 학생 비밀번호·작품 원문을 공개 화면이나 로그에 남기지 않습니다.
5. **수업 종료 전:** 교사의 `학생 현황·계정`에서 진행과 제출을 확인합니다(제출 학생 수와 작품 수를 구분). 발견한 문제는 범위·환경과 함께 [HANDOFF](HANDOFF.md#남은-한계와-다음-결정)에 남깁니다.

## 로컬 자동 검사

설치·실행 명령과 CI 방식은 [DEVELOPMENT의 검증](DEVELOPMENT.md#검증)을 따릅니다. Firebase 검사는 `demo-cs-class`, Auth `127.0.0.1:9099`, Firestore `127.0.0.1:8080`만 사용합니다. 합성 계정은 [seed-emulator.mjs](../scripts/seed-emulator.mjs)가 만들고 비밀번호는 [local-test-env.mjs](../scripts/local-test-env.mjs)에 정의하며 운영 계정·자료를 사용하지 않습니다.

## 계정 변경 장애 복구

Auth 비밀번호 변경 뒤 DB 확정이 실패하면 이전 접속을 살리지 않고 `authBusy`와 작업 시각을 남겨 잠급니다. 잠금은 자동으로 풀지 않습니다. 일시 오류를 무시하고 DB의 잠금 필드만 삭제하지 않습니다.

이 도구는 학생 계정만 복구합니다. 잠긴 동안에는 새 계정 변경이 시작되지 않으므로, 잠그기 전에 시작한 요청이 끝난 뒤에 복구합니다.

1. **진행 중 요청이 끝나기를 기다립니다.** 로컬 앱이면 서버를 멈춥니다. 운영(Vercel)은 서버를 멈추지 않고, 2번 출력의 `lockedAt`(잠근 시각, 밀리초. `node -e "console.log(new Date(<값>).toLocaleString())"`로 읽음)에서 10분이 지난 뒤 3번을 합니다. Hobby 함수는 [최대 300초](https://vercel.com/docs/functions/configuring-functions/duration)(2026-12-25 확인)에 끝나므로 그 두 배입니다. `lockedAt`이 없으면 2번을 실행한 때부터 10분을 셉니다. 프로젝트 일시 중지는 모든 학생의 접속을 끊으므로 쓰지 않습니다. 명부 스크립트(`student-roster.mjs`)를 쓰다 생긴 잠금이면 시간과 상관없이 그 실행이 끝났는지 먼저 확인합니다.
2. `node --env-file=.env.local scripts/recover-account.mjs 20101`로 승인 프로젝트와 잠금 상태를 확인합니다(운영 조회라 먼저 묻습니다). 같은 학번이 학년도마다 다른 계정이므로, 학번만 주면 운영 학년도의 계정을 찾고 다른 학년도의 계정은 `--year 2026`처럼 학년도를 붙입니다. 출력의 `year`와 `uid`로 대상 계정을 확인합니다.
3. 대상 학번과 1번 조건을 확인한 뒤 같은 명령에 `--apply-app-stopped`(진행 중 요청이 끝났음을 확인했다는 뜻)와 `--credential-file "private/student-20101-new.json"`을 붙입니다. 저장소의 Git 제외 `private/` 안의 새 파일만 받고(다른 위치는 계정을 바꾸기 전에 거절), 기존 파일은 덮어쓰지 않습니다.

복구는 학생별 임시값을 전달 파일에 확보하고 별도의 Firebase 무작위 비밀번호, 기존 토큰·세션 폐기, 다음 입장 변경 요구를 모두 수행한 뒤 잠금을 풉니다. 비밀번호는 로그에 출력하지 않습니다. 성공 안내 후 파일을 해당 학생에게만 전달하고 안전하게 삭제합니다. 중간 실패 시 잠금을 유지하며 새 파일로 다시 실행합니다. 학습 기록은 건드리지 않습니다.

### 보안 수정 적용과 남은 공급자 경계

학생별 임시값의 발급·만료·재발급은 [PRD](PRD.md#학생-비밀번호와-초기화)를 따르고, 등록·재발급은 [명부 절차](#명부-준비와-반별-발급)와 위 복구 스크립트(`src/lib/server/temporary-password.mjs`로 Firebase용·학생용 값을 따로 만듦)로만 하며 공통값을 그대로 넣지 않습니다. 개인 비밀번호 계정은 Firebase REST로 앱 장부 밖에서 인증·비밀번호 변경을 시도할 수 있고(임시 입장은 차단), 이 경로는 콘솔의 [비밀번호 정책](https://firebase.google.com/docs/auth/web/password-auth#recommended_set_a_password_policy)과 Identity Toolkit 남용 방어·[할당량](https://firebase.google.com/docs/auth/limits)으로만 제한됩니다(확인 상태는 [운영 환경 현황](#운영-환경-현황)). 네이티브 정책 강제(`passwordPolicyConfig`·`forceUpgradeOnSignin`)는 기존 학생 입장을 막을 수 있어 사용자 승인 없이 켜지 않습니다.

## 데이터 구조와 보안 경계
<a id="데이터와-남은-한계"></a>

컬렉션·필드 구조와 서버의 쓰기 검사는 [개발 안내의 데이터 구조](DEVELOPMENT.md#데이터-구조)에 있습니다. 여기에는 운영자가 지킬 일만 둡니다.

- `csAccounts`: 명단 복귀는 문서를 직접 고치지 않고 교사 화면 `다시 넣기`로 합니다.
- 미전송 초안과 강제 종료 후 복구 경계는 [PRD의 저장 정책](PRD.md#작업-저장과-통신-비용), 미해결 제품·운영 과제는 [HANDOFF](HANDOFF.md#남은-한계와-다음-결정)에 있습니다. EntryJS 실행·자산·검사는 [엔트리 구현](ENTRY.md)을 따릅니다.
- 의존성 점검의 미해결 항목·확인 날짜는 [HANDOFF](HANDOFF.md#남은-한계와-다음-결정)에 기록합니다.

공식 설정: [Firebase Admin SDK](https://firebase.google.com/docs/admin/setup), [Application Default Credentials](https://docs.cloud.google.com/docs/authentication/provide-credentials-adc).

## 운영 환경 현황

운영 설정의 현재 상태를 한곳에 모읍니다. 위 절들은 절차만 설명합니다. 상태가 바뀌거나 다시 확인하면 이 표만 고치고 마지막 확인일을 바꿉니다. "(문서 기록)"은 그 날짜판 문서·인계 원문에 적힌 내용으로, 그 뒤 확인한 기록이 없다는 뜻입니다.

| 항목 | 상태 | 근거·마지막 확인 |
| :--- | :--- | :--- |
| 서버 함수 지역 | Vercel `cs-class` Production 배포가 `icn1`(서울) | 2026-10-18, #44 배포 정보 |
| 운영 도메인 | `cs-class-donghyunt.vercel.app`, Firebase Authentication 허용 목록에 등록 | 2026-09-28 사용자 승인으로 등록 |
| Production 환경변수 | [환경변수 표](#환경변수)의 Production 항목 중 필요할 때만 넣는 `CS_AI_PAUSED`와 `NODE_OPTIONS`(아래 행)를 뺀 전부 등록. `CRON_SECRET` 밖은 Production 전용 Secret(AI 키 2개는 예전 이름 Sensitive로 기록) | 2026-10-13(문서 기록) |
| 배포 게이트 | Deployment Checks에 GitHub `app`(Production) 연결 | 2026-12-01, #141~#143 공개에서 `app` 성공 뒤 운영 연결 확인(`1f5e1d4`). 같은 날 배포가 `cache` 작업을 기다리지 않는 것(#143)과 취소된 실행의 `app`이 실패로 끝나는 것(#141의 PR 실행)도 확인. 실패 차단은 2026-10-19 확인 |
| 실행 설정 `NODE_OPTIONS` | Preview·Production에 `--experimental-require-module` | 2026-09-30(보관 인계 기록) |
| Firestore 규칙 | 전체 거부(서버 전용). 운영 적용본은 저장소 `firestore.rules`와 주석만 다름(주석은 9/28 `ba0dbc7` 판본) | 2026-11-05 사용자 승인으로 기본 DB 규칙을 읽어 대조. 2026-12-29 비로그인 읽기 22곳이 모두 403(원문은 다시 읽지 않음) |
| 배포 보존 기간 | Build and Deployment의 Deployment Retention Policy 네 항목 모두 1주. Hobby 롤백은 직전 Production까지만 되므로 늘리지 않음 | 2026-10-18 대시보드 확인(Deployment Storage 4.97/10 GB) |
| 시간표 Cron | Production 일일 예약 Enabled | 2026-10-13(문서 기록) |
| 결제·AI TTL | 결제 계정 연결(Blaze 요금제). 수업 중 무료 한도 초과로 멈추지 않게 하려는 것이며, 과금 없이 무료 한도 안에서 운영하는 것이 목표. 예산 알림 설정 여부 미확인. `csAiCache`·`csAiRequests`의 `expiresAt` TTL 인덱스 적용 | 결제 연결·목적은 2026-12-10 사용자 확인, TTL은 2026-10-13(문서 기록) |
| 로그인 기록 TTL | `csRateLimits`·`csGoogleExchanges`의 `expiresAt` TTL `ACTIVE`. `expiresAt`이 없는 옛 문서는 남아 있음 | 2026-12-29 배포 뒤 상태 조회(실제 삭제는 미확인) |
| Firestore 무료 한도 | 10/21 두 반(엔트리) 읽기 약 3만·쓰기 약 1.4만(저장·채점만 반당 쓰기 약 1천)이라 일일 무료 읽기 5만 내 미보장. 12/9 코드로 센 읽기: 저장·채점 2(#158 전 3), 학생 홈·수업 목록·배지 각 2+열린 수업 수, 접속 유지 3분마다 1, 교사 현황 약 73. #164부터 교직원 요청마다 학년도 설정 1건, 학생 로그인마다 2건을 더 읽습니다(로그인한 학생의 요청은 서버마다 60초에 한 번꼴, #165부터 학년도가 다른 학생의 세션 요청은 거절 직전 1건). | 10/21은 두 반 수업의 하루 사용량, 나머지는 2026-12-09 이후 코드로 센 값. 운영 실측은 미확인 |
| Vercel 무료 한도 | 30일 CDN·함수 각 1M, Active CPU 4h(11/2 94% 도달로 조회 간격 연장, #101). 부족하면 Pro(10M 월 $20, [정액 CDN](https://vercel.com/docs/pricing/flat-rate-cdn))를 검토합니다. `/_next/static` 분리 금지(버전 어긋나면 전체 중단). [Hobby 안내](https://vercel.com/docs/plans/hobby)는 한도 초과 시 30일 뒤 복구만 적고 정지 여부 미기재. | 2026-11-02 사용량 확인. 11/30에는 연결 도구로 합계를 조회하지 못함 |
| 질문 인덱스 | `csQuestions`(`classId ASC / createdAt DESC`) READY | 2026-10-10([보관 인계 원문](archive/cs-class/2026-10-10-before-consulting-release/HANDOFF.md)) |
| 손들기 인덱스 | `csHelpRequests`(`classId ASC / status ASC`) READY. 손들기는 중지 중 | 2026-12-29 배포 뒤 상태 조회 |
| 인증 제공자 | 이메일/비밀번호·Google 활성. 네이티브 비밀번호 정책(Require·최소 8자·영문/숫자)의 강제 여부와 Identity Toolkit 남용 방어·할당량이 동시 입장 규모에 맞는지는 미확인 | 2026-10-13(문서 기록). 할당량은 확인 기록 없음 |
| 운영 계정 | 승인된 체험 계정 12개(학생 11개 + 실제 강사용으로 넘긴 `instructor`, 2026-10-03). 실제 학생 계정(2026학년도 명부의 반별 번호 전체)을 사전 등록함. 2026-10-21 첫 실제 수업부터 반 공통 첫 입장 코드로 입장. 실제 인원이 명부 번호 범위보다 적은 반은 없는 번호의 계정도 있음 | 2026-10-19 사용자 승인으로 `student-roster.mjs` register·backup, 입장 방식은 2026-10-25 사용자 확인 |
| 학년도 설정 | 운영 DB에서 학년도를 준비하거나 바꾼 적이 없으므로 `csSettings/school` 문서가 없고, 서버는 2026학년도(2학년 11개 반)를 운영 학년도로 읽음. 2027학년도 준비·명부 등록·전환은 [절차](#새-학년도-준비와-전환)대로 사용자가 정한 때에 함 | 2026-12-17 #164 운영 반영 시점의 코드 기준(운영 DB는 조회하지 않음. 운영 설정 화면에서 `학년도 준비`를 누르면 이 행을 고침) |
| 강사 계정 `instructor` | 담당 반 2026학년도 10·11반(체험용 1~11반에서 줄임). 이제 선생님이 설정 화면의 `강사 담당 반`에서 바꿀 수 있으며, 바꾸면 이 행을 고침. 비밀번호는 체험용 공통 비밀번호이며, 강사가 이미 쓰고 있어 바꾸지 않기로 함 | 2026-10-18 운영 DB 쓰기·확인, 비밀번호 유지는 2026-10-26 사용자 결정 |
| 엔트리 작업실 주소 | `cs-class-sigma.vercel.app`을 Redirect 없이 Production에 연결하고 `workspaceHost`로 사용 | 2026-11-03 Redirect 해제·#104 공개 후 확인. 학교 PC에서 작업실이 빨리 열리는 것은 수업에서 확인(2026-11-30 사용자), 수업 중 `/entryjs/vendor/` 요청 수는 미확인 |
| 엔트리 작업실 CDN | 꺼 둠(`base` 비움). 한국 접속이 Cloudflare LA로 가 수업 중 작업실이 20초 안에 열리지 않았기 때문. Workers `cs-class-entry`에 남은 묶음(라이브러리 지문 `edd97a3a4026506f`)은 지금 저장소의 라이브러리 지문과 맞지 않음 | 끈 날 2026-11-03, 묶음 업로드 2026-11-02(사용자 승인), 지문 불일치는 2026-11-24 저장소 대조. 학교 PC에서 CDN 작업실 실행은 미확인. 경과는 [정리 전 원문](archive/cs-class/2026-11-24-before-docs-cleanup/FIREBASE_SETUP.md) |
| 배포 접근 보호(SSO) | 실제 학생이 쓰는 운영 도메인·Preview·배포별 주소에 [SSO 보호](#수동-preview)가 어디까지 적용되는지 미확인 | 미확인 |
