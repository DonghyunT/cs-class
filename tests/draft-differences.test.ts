import { expect, test } from "@playwright/test";
import { findLesson } from "../src/lib/classroom/catalog";
import { emptyWork } from "../src/lib/classroom/progress";
import type { WorkDraft } from "../src/lib/classroom/types";
import { draftDifferences } from "../src/components/student/draft-differences";

const draftOf = (id: string, change: Partial<WorkDraft> = {}): WorkDraft => ({ ...structuredClone(emptyWork(findLesson(id)!).draft), ...change });

test("저장 비교는 서로 다른 항목만 수업 순서대로 보여 준다", () => {
  const lesson = findLesson("sequence-lab")!, concept = lesson.concepts[0], [first, second] = concept.question.options;
  const mine = draftOf("sequence-lab", { conceptAnswers: { [concept.id]: first.id } });
  const saved = draftOf("sequence-lab", { conceptAnswers: { [concept.id]: second.id }, stage: "quiz" });
  expect(draftDifferences(lesson, mine, mine)).toEqual([]);
  expect(draftDifferences(lesson, mine, saved)).toEqual([
    { id: "stage", name: "이어갈 단계", mine: "개념", saved: "퀴즈", sameText: false },
    { id: `concept-${concept.id}`, name: "개념 1", mine: first.label, saved: second.label, sameText: false },
  ]);
});

test("복습 작품은 실습 순서 없이 비교하고, 글로는 같아도 내용이 다르면 알려 준다", () => {
  const lesson = findLesson("review-sandwich")!, base = draftOf("review-sandwich");
  const project = base.reviewProject;
  if (project?.type !== "sandwich") throw new Error("샌드위치 초안이 아닙니다.");
  const step = { ...project, input: "" };
  const mine = { ...base, reviewProject: { ...step, current: "식빵" } }, saved = { ...base, reviewProject: { ...step, current: "접시" } };
  expect(draftDifferences(lesson, mine, saved)).toEqual([{ id: "project", name: "복습 작품", mine: "0개 명령 · 작성 중: ", saved: "0개 명령 · 작성 중: ", sameText: true }]);
  // Firestore can hand a map back with its keys in another order.
  const reordered = { ...base, reviewProject: Object.fromEntries(Object.entries(mine.reviewProject).reverse()) as typeof mine.reviewProject };
  expect(draftDifferences(lesson, mine, reordered)).toEqual([]);
});
