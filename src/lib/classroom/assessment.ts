import { overallPercent } from "./progress";
import type { AssessmentLesson, AssessmentRow, ExcusedLesson, ExcusedReason, Stage } from "./types";
import type { XlsxCell, XlsxSheet } from "./xlsx";

export const ASSESSMENT_STAGES: readonly { stage: Stage; label: string }[] = [{ stage: "concept", label: "개념" }, { stage: "quiz", label: "퀴즈" }, { stage: "practice", label: "실습" }];

// Two separate assessments: Hamster-S lessons are graded as physical computing, every other regular lesson as programming.
// Each has its own scale (2026-12-08 teacher decision): full marks `max`, 2 points off per `step`% short, never below `floor`.
export const ASSESSMENT_PARTS = [{ id: "programming", label: "프로그래밍", max: 40, step: 4, floor: 8 }, { id: "physical", label: "피지컬 컴퓨팅", max: 30, step: 5, floor: 6 }] as const;
export type AssessmentPart = (typeof ASSESSMENT_PARTS)[number]["id"];
export const assessmentPart = (lessonId: string): AssessmentPart => lessonId.startsWith("hamster-") ? "physical" : "programming";

// Full marks only at 100%.
export function assessmentScore(percent: number, part: AssessmentPart): number {
  const { max, step, floor } = ASSESSMENT_PARTS.find((item) => item.id === part)!;
  return Math.max(floor, max - 2 * Math.ceil((100 - percent) / step));
}

// Counts across the chosen lessons, the way the student's dashboard ring adds up its open lessons.
export function stageTotals(row: AssessmentRow, lessonIds: readonly string[]): Record<Stage, { completed: number; total: number }> {
  const sum = (stage: Stage) => lessonIds.reduce((total, id) => {
    const value = row.progress[id]?.[stage];
    return { completed: total.completed + (value?.completed ?? 0), total: total.total + (value?.total ?? 0) };
  }, { completed: 0, total: 0 });
  return { concept: sum("concept"), quiz: sum("quiz"), practice: sum("practice") };
}

export function rowPercent(row: AssessmentRow, lessonIds: readonly string[]): number {
  const totals = stageTotals(row, lessonIds);
  return overallPercent(ASSESSMENT_STAGES.map(({ stage }) => totals[stage]));
}

export const EXCUSED_REASONS = ["illness", "official", "field-trip", "other"] as const satisfies readonly ExcusedReason[];
export const EXCUSED_REASON_LABELS: Record<ExcusedReason, string> = { illness: "질병", official: "공결", "field-trip": "체험학습", other: "기타" };
export const EXCUSED_MEMO_LIMIT = 100;
export const EXCUSED_LOG_LIMIT = 200;

export interface AssessmentResult {
  // Lessons that count for this student, in report order; excused lessons are left out of both sides of the ratio.
  counted: string[];
  excused: ExcusedLesson[];
  // Null when every chosen lesson is excused: there is nothing to grade, so the teacher decides the score.
  percent: number | null;
  score: number | null;
  totals: Record<Stage, { completed: number; total: number }>;
}
export function assessmentResult(row: AssessmentRow, lessonIds: readonly string[], excused: readonly ExcusedLesson[], part: AssessmentPart): AssessmentResult {
  const own = lessonIds.flatMap((id) => excused.filter((item) => item.uid === row.uid && item.lessonId === id));
  const counted = lessonIds.filter((id) => !own.some((item) => item.lessonId === id));
  const totals = stageTotals(row, counted);
  const percent = counted.length ? overallPercent(ASSESSMENT_STAGES.map(({ stage }) => totals[stage])) : null;
  return { counted, excused: own, percent, score: percent === null ? null : assessmentScore(percent, part), totals };
}

// One sheet per assessment: a title line, a two-row header (each lesson's title spans its three stages) and one row per student.
// Counts read "3/5" as on the screen; unfinished ones and excused lessons are colored so missing work stands out.
export function assessmentSheet(className: string, checkedAt: string, lessons: readonly AssessmentLesson[], rows: readonly AssessmentRow[], excused: readonly ExcusedLesson[], part: AssessmentPart): XlsxSheet {
  const { label, max } = ASSESSMENT_PARTS.find((item) => item.id === part)!;
  const ids = lessons.map((lesson) => lesson.id);
  const fixed = ["반", "학번", "닉네임", "전체 진행률(%)", "점수", `반영 수업 수(전체 ${lessons.length})`, "인정결석 제외 수업"];
  const groups = ["단계별 합계", ...lessons.map((lesson) => lesson.title)];
  const cell = (value: XlsxCell["value"], style: XlsxCell["style"]): XlsxCell => ({ value, style });
  const count = (value?: { completed: number; total: number }) => !value?.total ? cell("-", "center") : cell(`${value.completed}/${value.total}`, value.completed < value.total ? "todo" : "center");
  const students = rows.map((row) => {
    const result = assessmentResult(row, ids, excused, part);
    const left = result.excused.map((item) => `${lessons.find((lesson) => lesson.id === item.lessonId)!.title}${item.reason ? `(${EXCUSED_REASON_LABELS[item.reason]})` : ""}`).join(" · ");
    // A student number made of digits goes in as a number, or Excel flags every one as "number stored as text".
    return [cell(className, "center"), cell(/^[1-9]\d{0,14}$/.test(row.studentId) ? Number(row.studentId) : row.studentId, "center"), cell(row.nickname ?? "", "text"), cell(result.percent, "center"), cell(result.score, "strong"), cell(result.counted.length, "center"), cell(left, "text"),
      ...ASSESSMENT_STAGES.map(({ stage }) => count(result.totals[stage])),
      ...lessons.flatMap((lesson) => ASSESSMENT_STAGES.map(({ stage }) => result.counted.includes(lesson.id) ? count(row.progress[lesson.id]?.[stage]) : cell("인정", "excused")))];
  });
  return {
    name: label,
    rows: [
      [cell(`${className} · ${label} 수행평가(${max}점 만점) · ${checkedAt} 기준`, "title")],
      [...fixed, ...groups.flatMap((title) => [title, "", ""])].map((text) => cell(text, "head")),
      [...fixed.map(() => ""), ...groups.flatMap(() => ASSESSMENT_STAGES.map(({ label: stage }) => stage))].map((text) => cell(text, "head")),
      ...students,
    ],
    widths: [10, 9, 14, 11, 7, 10, 26, ...groups.flatMap(() => [8, 8, 8])],
    heights: { 0: 26, 1: 36 },
    merges: [...fixed.map((_, column): [number, number, number, number] => [1, column, 2, column]), ...groups.map((_, group): [number, number, number, number] => [1, fixed.length + group * 3, 1, fixed.length + group * 3 + 2])],
    // The header and the columns up to the score stay in view while scrolling through lessons.
    frozen: { rows: 3, columns: 5 },
  };
}
