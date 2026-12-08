import { overallPercent } from "./progress";
import type { AssessmentLesson, AssessmentRow, ExcusedLesson, ExcusedReason, Stage } from "./types";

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

// Excel runs a cell that starts with = + - @ (or tab/CR) as a formula; a leading quote keeps nicknames as text.
function cell(value: string | number): string {
  const text = String(value);
  const safe = typeof value === "string" && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

// Counts sit in their own numeric cells; a lesson's item count sits in its header, because "3/5" would open in Excel as a date.
// Each student's stage totals can differ once a lesson is excused, so those totals get their own columns.
export function assessmentCsv(className: string, lessons: readonly AssessmentLesson[], rows: readonly AssessmentRow[], excused: readonly ExcusedLesson[], part: AssessmentPart): string {
  const ids = lessons.map((lesson) => lesson.id);
  const first = rows[0];
  const header = ["반", "학번", "닉네임", "전체 진행률(%)", "점수", `반영 수업 수(전체 ${lessons.length})`, "인정결석 제외 수업",
    ...ASSESSMENT_STAGES.flatMap(({ label }) => [`${label} 완료`, `${label} 전체`]),
    ...lessons.flatMap((lesson) => ASSESSMENT_STAGES.map(({ stage, label }) => `${lesson.title} ${label}(전체 ${first?.progress[lesson.id]?.[stage].total ?? 0})`))];
  const lines = rows.map((row) => {
    const result = assessmentResult(row, ids, excused, part);
    const left = result.excused.map((item) => `${lessons.find((lesson) => lesson.id === item.lessonId)!.title}${item.reason ? `(${EXCUSED_REASON_LABELS[item.reason]})` : ""}`).join(" · ");
    return [className, row.studentId, row.nickname ?? "", result.percent ?? "", result.score ?? "", result.counted.length, left,
      ...ASSESSMENT_STAGES.flatMap(({ stage }) => [result.totals[stage].completed, result.totals[stage].total]),
      ...lessons.flatMap((lesson) => ASSESSMENT_STAGES.map(({ stage }) => result.counted.includes(lesson.id) ? row.progress[lesson.id]?.[stage].completed ?? 0 : "인정"))];
  });
  return [header, ...lines].map((line) => line.map(cell).join(",")).join("\r\n");
}
