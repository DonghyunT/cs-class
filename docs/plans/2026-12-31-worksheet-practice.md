# 활동지 실습(`worksheet`) 설계

작성: 2026-12-31(Asia/Seoul), 기준 `main` `804a82a`. 진행 중인 작업의 설계안입니다. 배경은 [2027 개편 계획 §3](../reference/2026-12-14-2027-curriculum-plan.md#3-수업-틀lessonshell-유연화와-활동-부품-확장)이며, 현재 동작의 기준은 [PRD](../PRD.md)입니다.

## 1. 목표와 범위

사례 고르기, 근거 쓰기, 외부 도구를 써 본 결과 정리를 한 화면에서 하는 실습 종류를 만듭니다. 수업마다 화면을 새로 만들지 않고 수업 정의에 문항만 적으면 되게 합니다.

- **넣는 것:** 고르기(하나·여러 개), 글쓰기, 외부 도구 링크, 제출, 선생님의 돌려보내기, 교사 미리보기
- **이번에 넣지 않는 것:** 표 입력, 사진·파일 올리기, 학생이 붙이는 링크, 자동 채점과 AI 도움([PRD §7](../PRD.md#7-non-goals-명시적-미지원-범위)), 체험 위젯(`interactive`), 실제 수업 내용

## 2. 정한 것

**돌려보낸 활동지는 다시 낼 때까지 미완료로 셉니다(2026-12-31 선생님 결정).** 돌려보내면 진도와 수행평가가 내려가고 다시 내면 돌아옵니다. 성의 없는 답이 그대로 점수가 되지 않게 하려는 것입니다. 낸 글과 첫 제출 시각은 지우지 않으며, 학생에게 진도가 내려간 까닭을 알립니다. 돌려보내기를 넣을 때 [PRD §8](../PRD.md#8-데이터-무결성-및-보안-원칙)의 "완료 기록은 절대 손실되지 않습니다"에 이 예외를 적습니다.

## 3. 문항 정의

`PracticeType`에 `"worksheet"`를, `PracticeDef`에 `worksheet`를 더합니다.

```ts
interface WorksheetDef { sections: { id: string; title: string; guide?: string; links?: WorksheetLink[]; fields: WorksheetField[] }[] }
interface WorksheetLink { label: string; url: string; note?: string }
type WorksheetField = { id: string; label: string; required: boolean; retired?: true } & (
  | { type: "choice"; options: { id: string; label: string }[]; multiple?: { min: number; max: number } }
  | { type: "text"; minChars: number; maxChars: number; placeholder?: string });
```

- **필수·최소 분량:** 글자 수는 앞뒤 공백을 빼고 이어진 공백을 하나로 세며, 화면과 서버가 같은 함수(`checkWorksheet`)를 씁니다. 분량을 채운 무의미한 글은 가려내지 못하므로 선생님이 돌려보냅니다.
- **링크:** 수업 정의에 적은 `https` 주소만 새 탭으로 엽니다(`noopener noreferrer`). 외부 도구에 얼굴 사진·이름을 올리지 않도록 링크 옆에 안내합니다.
- **공개한 뒤 고치기:** 문항 ID는 다시 쓰지 않습니다. 뺀 문항은 지우지 않고 `retired`로 두어 학생에게는 숨기고, 저장된 글은 유지하며, 선생님은 제출본에서 계속 볼 수 있게 합니다.

## 4. 저장과 제출

| 자리 | 내용 |
| :--- | :--- |
| `draft.worksheet` | `{ answers: Record<문항 ID, string \| string[]> }`. `useWork`의 수동 저장을 그대로 씀 |
| `submission.worksheet` | 제출한 답의 사본. 기존 `submission` 하나를 쓰므로 진도 계산과 수행평가 조회는 고치지 않음 |
| `returned`(새 필드) | `{ submission, message, returnedAt }`. 돌려보낸 제출본과 안내 |

- **제출:** 따로 검증 버튼을 두지 않고 `제출` 한 번으로 서버가 필수 항목을 확인하고 저장합니다. 모자라면 빠진 문항을 알립니다. `flowchart` 퍼즐처럼 [PRD §3.1](../PRD.md#실습-검증과-제출)의 예외로 적습니다.
- **돌려보내기:** 선생님이 안내(필수)를 쓰고 보내면 서버가 본 제출본의 ID를 대조한 뒤 `submission`을 `returned`로 옮기고 `submission`을 비웁니다. 초안과 revision은 건드리지 않아 학생이 쓰던 글을 계속 저장할 수 있습니다.
- **다시 제출:** 돌려받은 것과 똑같은 답은 받지 않습니다. 받으면 첫 제출 시각을 이어받고 `returned`를 지웁니다.
- **기존 `review`를 쓰지 않는 이유:** 학생이 먼저 요청해야 하고 AI 리뷰를 전제로 하며 형식이 `ReviewProject`에 묶여 있습니다.
- **크기:** 활동지 저장은 기존 요청 한도 32KB 안에 둡니다. 수업 정의마다 `maxChars` 합 × 3바이트가 28KB를 넘지 않는지 단위 검사로 막습니다.

## 5. 화면

- **학생:** 구역별로 이어지는 한 장. 글쓰기 칸에 `42자 / 50자 이상`, 아래에 `필수 5개 중 3개`와 빠진 문항으로 가는 버튼, `제출`을 둡니다. 돌려받으면 맨 위에 선생님 안내를, 대시보드 카드에 `다시 내 주세요`를 보여 줍니다. 실습 집중 모드는 쓰지 않습니다.
- **선생님:** 제출 작품 창에서 문항과 답을 함께 보고 돌려보냅니다. 현황 표에는 `돌려보냄 · 다시 제출 전`을 더합니다.
- **교사 미리보기:** 체험 제출까지 되고 돌려보내기는 없습니다.

## 6. 고칠 자리

| 파일 | 할 일 |
| :--- | :--- |
| `lib/classroom/worksheet.ts`(새 파일) | 정의·저장 형식, `checkWorksheet`, `sameWorksheet`, 글자 수 |
| `lib/classroom/types.ts`, `progress.ts` | 종류와 필드, `emptyWork`, `practiceMatches`, `dropStaleAnswers`, 학생 요약의 `returned` |
| `lib/server/learning.ts` | `draftSchema`, `validateDraft`, 제출 |
| `lib/server/classroom.ts` | `toWork`가 `returned`를 읽게 함(빠뜨리면 사라짐), 같은 제출의 재전송, 조회 필드, `returnWork` |
| `lib/server/solutions.ts`, `teacher-preview.ts` | 활동지 수업의 정답 정보와 미리보기 기록 검사 |
| `app/api/classroom/[...path]/route.ts`, `client.ts` | `students/<uid>/return/<수업 ID>` |
| `components/student/worksheet.tsx`(새 파일), `lesson-editor.tsx`, `lesson-shell.tsx` | 화면과 연결, 집중 모드 제외 |
| `work-recovery.ts`, `draft-differences.ts` | 응답 유실 복구와 충돌 비교 |
| `components/teacher/work-details.tsx`, `dashboard.tsx`, `lesson-preview.tsx` | 답 보기, 돌려보내기, 현황 문구 |

## 7. 나누어 반영

1. **학생 활동지(구현함, 2026-12-31):** 정의·저장·제출·미리보기와 선생님의 답 보기. 공개 목록에 없는 견본 수업(`STAGE_SAMPLE_LESSONS`)으로 확인하므로 운영 화면은 바뀌지 않습니다.
2. **돌려보내기:** `returned`, 선생님 화면, 학생 안내.
3. **한꺼번에 보기(제안):** 한 반의 답을 문항별로 모아 봅니다. 30명의 창을 하나씩 여는 일을 줄이며, 열 때마다 학생 수만큼 읽습니다. 2번까지 써 보고 정합니다.

**검사:** 단위(글자 수, 필수, 크기, 뺀 문항), E2E(저장·새로고침 복원, 이탈 확인, 빠진 문항 안내, 제출, 돌려보내기 전후의 진도와 수행평가, 학생이 쓰는 중에 돌려보내기, 제출 응답 유실 중 돌려보내기, 다른 반 교사 거절, 390px·키보드).

## 8. 실제 수업을 만들기 전에

- 새 수업은 2027학년도에만 쓰므로 `2027` 판에만 넣는 방식을 [먼저 정해야](../DEVELOPMENT.md#2027-전용-수업) 합니다. 지금 검사는 공개 수업이 두 판에 모두 있기를 요구합니다. 부품은 견본 수업으로 만들 수 있어 이 결정을 기다리지 않습니다.
- 첫 수업 내용은 길벗 교과서 실물 목차를 확인한 뒤 정합니다.
- 학생이 자유롭게 쓴 글을 저장하므로 [개인정보 처리방침](../PRD.md#개인정보-처리방침)의 수집 항목이 이를 포함하는지 확인합니다.
