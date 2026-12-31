import { expect, test } from "@playwright/test";
import { LESSONS, STAGE_SAMPLE_LESSONS, WORKSHEET_SAMPLE_LESSON as lesson } from "../src/lib/classroom/catalog";
import { dropStaleAnswers, emptyWork, practiceMatches, progressFor, stagesOf } from "../src/lib/classroom/progress";
import type { Work } from "../src/lib/classroom/types";
import { allFields, sameWorksheet, worksheetGaps, writtenLength, type WorksheetAnswer } from "../src/lib/classroom/worksheet";
import { sameWorkContent } from "../src/components/student/work-draft";
import { draftDifferences } from "../src/components/student/draft-differences";
import { hasActionResult, hasRecoveryFields } from "../src/components/student/work-recovery";

const def = lesson.practice.worksheet!;
const why = "어제 본 영상과 비슷한 영상이 첫 화면에 여러 개 나와서";
const filled: Record<string, WorksheetAnswer> = { service: "video", data: ["history", "like"], why };
const workWith = (answers: Record<string, WorksheetAnswer>): Work => { const work = emptyWork(lesson); return { ...work, draft: { ...work.draft, worksheet: { answers } } }; };
async function learning() {
  // learning.ts is server-only; the marker package only throws outside Next, so stub it for this unit test.
  require.cache[require.resolve("server-only")] = { exports: {} } as NodeJS.Module;
  return import("../src/lib/server/learning");
}

test("글자 수는 앞뒤 공백을 빼고 이어진 공백을 하나로 셈", () => {
  expect(["", "   ", " 가  나 ", "가\n\n나", "👍👍"].map(writtenLength)).toEqual([0, 0, 3, 3, 2]);
});

test("모자란 필수 문항만 순서대로 알리고, 선택 문항과 뺀 문항은 요구하지 않음", () => {
  const gaps = (answers: Record<string, WorksheetAnswer>) => worksheetGaps(def, { answers }).map(({ id, message }) => [id, message]);
  expect(gaps({})).toEqual([["service", "아직 고르지 않았어요."], ["data", "아직 고르지 않았어요."], ["why", "아직 쓰지 않았어요."]]);
  expect(gaps({ ...filled, data: ["history"], why: "비슷해서" })).toEqual([["data", "2개 이상 골라 주세요."], ["why", "16자를 더 써 주세요."]]);
  expect(gaps(filled)).toEqual([]);
});

test("빈 답과 고른 순서는 내용 차이가 아니고, 충돌 비교는 다른 문항만 보여 줌", () => {
  expect(sameWorksheet({ answers: { data: ["like", "history"], why: "" } }, { answers: { data: ["history", "like"] } })).toBe(true);
  expect(sameWorksheet({ answers: { why: "가" } }, { answers: { why: "나" } })).toBe(false);
  expect(sameWorkContent(workWith({ why: "", service: "video" }).draft, workWith({ service: "video" }).draft)).toBe(true);
  expect(draftDifferences(lesson, workWith(filled).draft, workWith({ ...filled, service: "music" }).draft)).toMatchObject([{ id: "worksheet-service", mine: "동영상 추천", saved: "음악 추천" }]);
});

test("서버는 활동지 형식이 아닌 저장과 정의에 없는 답을 거절하고, 뺀 문항의 글은 받음", async () => {
  const { validateDraft, draftSchema } = await learning();
  const check = (answers: Record<string, WorksheetAnswer>) => validateDraft(draftSchema.parse(workWith(answers).draft), lesson);
  expect(check({ ...filled, old: "예전에 쓴 글" }).worksheet!.answers.old).toBe("예전에 쓴 글");
  expect(check({ why: "짧음" }).stage).toBe("practice");
  for (const bad of [{ nope: "x" }, { service: "tv" }, { service: ["video"] }, { data: ["history", "history"] }, { data: ["history", "like", "time", "search"] }, { why: "가".repeat(501) }] as Record<string, WorksheetAnswer>[]) expect(() => check(bad), JSON.stringify(bad)).toThrow();
  const { worksheet: _, ...without } = emptyWork(lesson).draft; void _;
  expect(() => validateDraft(without, lesson)).toThrow();
  const ordering = LESSONS.find((item) => item.id === "sequence-lab")!;
  expect(() => validateDraft({ ...emptyWork(ordering).draft, worksheet: { answers: {} } }, ordering)).toThrow();
});

test("제출은 검증 단계 없이 필수 문항을 확인하고, 다시 내도 첫 제출 시각을 이어받음", async () => {
  const { applyAction } = await learning();
  expect(stagesOf(lesson)).toEqual(["practice"]);
  expect(() => applyAction(workWith({ service: "video" }), { type: "submit-practice" }, lesson)).toThrow("추천에 쓰일 것 같은 정보를 모두 골라요.");
  expect(() => applyAction(workWith(filled), { type: "validate-practice" }, lesson)).toThrow();
  const before = workWith(filled), first = applyAction(before, { type: "submit-practice" }, lesson);
  expect(progressFor(lesson, first).status).toBe("completed");
  expect(first.submission!.worksheet!.answers).toEqual(filled);
  expect(hasRecoveryFields(first)).toBe(true);
  expect(hasActionResult(before, { type: "submit-practice" }, first)).toBe(true);
  expect(hasActionResult(before, { type: "submit-practice" }, { ...first, submission: null })).toBe(false);
  const edited = { ...first, draft: { ...first.draft, worksheet: { answers: { ...filled, service: "music" } } }, submission: { ...first.submission!, firstSubmittedAt: 5 } };
  expect(practiceMatches(edited.draft, edited.submission)).toBe(false);
  expect(first.submission!.worksheet!.answers.service).toBe("video");
  expect(applyAction(edited, { type: "submit-practice" }, lesson).submission).toMatchObject({ firstSubmittedAt: 5, worksheet: { answers: { service: "music" } } });
});

test("수업에서 사라진 문항·보기의 답은 읽을 때 빠지고 나머지는 남음", () => {
  expect(dropStaleAnswers(lesson, workWith({ ...filled, gone: "x", service: "tv" })).draft.worksheet!.answers).toEqual({ data: filled.data, why });
});

test("활동지 정의: ID는 겹치지 않고, 링크는 https이며, 가득 써도 저장 요청 한도 안", () => {
  for (const item of [...LESSONS, ...STAGE_SAMPLE_LESSONS].filter((entry) => entry.practice.type === "worksheet")) {
    const sheet = item.practice.worksheet!, fields = allFields(sheet), ids = fields.map((field) => field.id);
    expect(new Set(ids).size, item.id).toBe(ids.length);
    expect(ids.every((id) => id.length <= 30), item.id).toBe(true);
    for (const link of sheet.sections.flatMap((section) => section.links ?? [])) expect(new URL(link.url).protocol, link.url).toBe("https:");
    for (const field of fields) if (field.type === "text") expect(field.minChars <= field.maxChars && field.maxChars <= 2000, field.id).toBe(true);
    // Korean takes 3 bytes a character, and the route takes 32KB for the whole request.
    expect(fields.reduce((sum, field) => sum + (field.type === "text" ? field.maxChars * 3 : 0), 0), item.id).toBeLessThanOrEqual(28_000);
  }
});
