import { type Course, type ProgressRule, type Scale, coursesOf, curriculumFor, lessonDone, lessonMeanPercent } from "./curriculum";
import { overallPercent } from "./progress";
import { LEGACY_YEAR } from "./school-year.mjs";
import type { AssessmentLesson, AssessmentRow, ExcusedLesson, ExcusedReason, Stage, StoredScale } from "./types";
import type { XlsxCell, XlsxSheet } from "./xlsx";

export const ASSESSMENT_STAGES: readonly { stage: Stage; label: string }[] = [{ stage: "concept", label: "개념" }, { stage: "quiz", label: "퀴즈" }, { stage: "practice", label: "실습" }];

// An assessment is one course of the class's curriculum edition (see curriculum.ts): its lessons, how its progress is
// worked out and, once the teacher has decided it, its scale.
// The names below are the 2026 edition's two assessments as they were before editions: Hamster-S lessons are graded as
// physical computing, every other regular lesson as programming. Each has its own scale (2026-12-08 teacher decision):
// full marks `max`, `deduct` points (default 2) off per `step`% short, never below `floor`.
export const ASSESSMENT_PARTS = [{ id: "programming", label: "프로그래밍", max: 40, step: 4, deduct: 2, floor: 8 }, { id: "physical", label: "피지컬 컴퓨팅", max: 30, step: 5, deduct: 2, floor: 6 }] as const;
export type AssessmentPart = (typeof ASSESSMENT_PARTS)[number]["id"];
export const assessmentPart = (lessonId: string): AssessmentPart => lessonId.startsWith("hamster-") ? "physical" : "programming";
const legacyCourse = (part: AssessmentPart) => coursesOf(curriculumFor(LEGACY_YEAR)).find((course) => course.id === part)!;

export const SCALE_LIMITS = { max: [1, 100], step: [1, 100], deduct: [1, 100], floor: [0, 100] } as const;
const within = (value: unknown, [low, high]: readonly [number, number]): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= low && value <= high;

/** The first thing wrong with a scale and the field to fix. */
export function scaleProblem(value: Partial<StoredScale>): { key: keyof StoredScale; message: string } | null {
  if (!within(value.max, SCALE_LIMITS.max)) return { key: "max", message: `만점은 ${SCALE_LIMITS.max[0]}~${SCALE_LIMITS.max[1]} 사이의 정수로 입력해 주세요.` };
  if (!within(value.step, SCALE_LIMITS.step)) return { key: "step", message: `감점 기준 구간은 ${SCALE_LIMITS.step[0]}~${SCALE_LIMITS.step[1]}% 사이의 정수로 입력해 주세요.` };
  if (!within(value.deduct, SCALE_LIMITS.deduct)) return { key: "deduct", message: `구간당 감점은 ${SCALE_LIMITS.deduct[0]}~${SCALE_LIMITS.deduct[1]} 사이의 정수로 입력해 주세요.` };
  if (!within(value.floor, SCALE_LIMITS.floor)) return { key: "floor", message: `최저점은 ${SCALE_LIMITS.floor[0]}~${SCALE_LIMITS.floor[1]} 사이의 정수로 입력해 주세요.` };
  if (value.floor > value.max) return { key: "floor", message: `최저점은 만점(${value.max}점)보다 클 수 없어요.` };
  if (value.deduct > value.max) return { key: "deduct", message: `구간당 감점은 만점(${value.max}점)보다 클 수 없어요.` };
  return null;
}
export const validateScale = (value: Partial<StoredScale>): string | null => scaleProblem(value)?.message ?? null;

export function formatScale(scale: Scale): string {
  return `${scale.max}점 만점 · ${scale.step}% 모자랄 때마다 ${scale.deduct ?? 2}점 감점 · 최저 ${scale.floor}점`;
}

// Full marks only at 100%.
export function scoreOn(percent: number, { max, step, deduct = 2, floor }: Scale): number {
  return Math.max(floor, max - deduct * Math.ceil((100 - percent) / step));
}
export function assessmentScore(percent: number, part: AssessmentPart): number {
  return scoreOn(percent, ASSESSMENT_PARTS.find((item) => item.id === part)!);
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
  // Null also while the course has no scale yet.
  score: number | null;
  totals: Record<Stage, { completed: number; total: number }>;
  // How many of the counted lessons are finished.
  done: number;
}
// One student's result in a course: the chosen lessons less the excused ones, by the edition's rule.
export function courseResult(row: AssessmentRow, lessonIds: readonly string[], excused: readonly ExcusedLesson[], rule: ProgressRule, scale: Scale | undefined): AssessmentResult {
  const own = lessonIds.flatMap((id) => excused.filter((item) => item.uid === row.uid && item.lessonId === id));
  const counted = lessonIds.filter((id) => !own.some((item) => item.lessonId === id));
  const totals = stageTotals(row, counted);
  const percent = !counted.length ? null : rule === "lesson-mean" ? lessonMeanPercent(counted.flatMap((id) => row.progress[id] ? [row.progress[id]] : [])) : overallPercent(ASSESSMENT_STAGES.map(({ stage }) => totals[stage]));
  return { counted, excused: own, percent, score: percent === null || !scale ? null : scoreOn(percent, scale), totals, done: counted.filter((id) => row.progress[id] && lessonDone(row.progress[id])).length };
}
export function assessmentResult(row: AssessmentRow, lessonIds: readonly string[], excused: readonly ExcusedLesson[], part: AssessmentPart): AssessmentResult {
  return courseResult(row, lessonIds, excused, "stage-sum", legacyCourse(part).scale);
}

// One sheet per assessment: a title line (it names the school year, since every year has a class of the same name), a two-row header (each lesson's title spans its three stages) and one row per student.
// Counts read "3/5" as on the screen; unfinished ones and excused lessons are colored so missing work stands out.
export function assessmentSheet(year: number, className: string, checkedAt: string, lessons: readonly AssessmentLesson[], rows: readonly AssessmentRow[], excused: readonly ExcusedLesson[], part: AssessmentPart): XlsxSheet {
  return courseSheet(year, className, checkedAt, lessons, rows, excused, legacyCourse(part), "stage-sum");
}
// With "lesson-mean" the stage totals would not add up to the percent, so the sheet lists each lesson's own percent
// in their place; without a scale the score column stays empty and the title says so.
export function courseSheet(year: number, className: string, checkedAt: string, lessons: readonly AssessmentLesson[], rows: readonly AssessmentRow[], excused: readonly ExcusedLesson[], course: Pick<Course, "name" | "scale">, rule: ProgressRule): XlsxSheet {
  if (rule === "lesson-mean") return lessonMeanSheet(year, className, checkedAt, lessons, rows, excused, course);
  const label = course.name, max = course.scale?.max;
  const part = { rule, scale: course.scale };
  const ids = lessons.map((lesson) => lesson.id);
  const fixed = ["반", "학번", "닉네임", "전체 진행률(%)", "점수", `반영 수업 수(전체 ${lessons.length})`, "인정결석 제외 수업"];
  const groups = ["단계별 합계", ...lessons.map((lesson) => lesson.title)];
  const cell = (value: XlsxCell["value"], style: XlsxCell["style"]): XlsxCell => ({ value, style });
  const count = (value?: { completed: number; total: number }) => !value?.total ? cell("-", "center") : cell(`${value.completed}/${value.total}`, value.completed < value.total ? "todo" : "center");
  const students = rows.map((row) => {
    const result = courseResult(row, ids, excused, part.rule, part.scale);
    const left = result.excused.map((item) => `${lessons.find((lesson) => lesson.id === item.lessonId)!.title}${item.reason ? `(${EXCUSED_REASON_LABELS[item.reason]})` : ""}`).join(" · ");
    // A student number made of digits goes in as a number, or Excel flags every one as "number stored as text".
    return [cell(className, "center"), cell(/^[1-9]\d{0,14}$/.test(row.studentId) ? Number(row.studentId) : row.studentId, "center"), cell(row.nickname ?? "", "text"), cell(result.percent, "center"), cell(result.score, "strong"), cell(result.counted.length, "center"), cell(left, "text"),
      ...ASSESSMENT_STAGES.map(({ stage }) => count(result.totals[stage])),
      ...lessons.flatMap((lesson) => ASSESSMENT_STAGES.map(({ stage }) => result.counted.includes(lesson.id) ? count(row.progress[lesson.id]?.[stage]) : cell("인정", "excused")))];
  });
  return {
    name: label,
    rows: [
      [cell(`${year}학년도 ${className} · ${label} 수행평가(${max === undefined ? "배점 미정" : `${max}점 만점`}) · ${checkedAt} 기준`, "title")],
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

function lessonMeanSheet(year: number, className: string, checkedAt: string, lessons: readonly AssessmentLesson[], rows: readonly AssessmentRow[], excused: readonly ExcusedLesson[], course: Pick<Course, "name" | "scale">): XlsxSheet {
  const ids = lessons.map((lesson) => lesson.id);
  const fixed = ["반", "학번", "닉네임", "강좌 진도율(%)", "점수", `반영 수업 수(전체 ${lessons.length})`, "완료한 수업 수", "인정결석 제외 수업"];
  const cell = (value: XlsxCell["value"], style: XlsxCell["style"]): XlsxCell => ({ value, style });
  const count = (value?: { completed: number; total: number }) => !value?.total ? cell("-", "center") : cell(`${value.completed}/${value.total}`, value.completed < value.total ? "todo" : "center");
  const students = rows.map((row) => {
    const result = courseResult(row, ids, excused, "lesson-mean", course.scale);
    const left = result.excused.map((item) => `${lessons.find((lesson) => lesson.id === item.lessonId)!.title}${item.reason ? `(${EXCUSED_REASON_LABELS[item.reason]})` : ""}`).join(" · ");
    return [cell(className, "center"), cell(/^[1-9]\d{0,14}$/.test(row.studentId) ? Number(row.studentId) : row.studentId, "center"), cell(row.nickname ?? "", "text"), cell(result.percent, "center"), cell(result.score, "strong"), cell(result.counted.length, "center"), cell(result.done, "center"), cell(left, "text"),
      ...lessons.flatMap((lesson) => {
        if (!result.counted.includes(lesson.id)) return [cell("인정", "excused"), cell("인정", "excused"), cell("인정", "excused"), cell("인정", "excused")];
        const progress = row.progress[lesson.id], percent = progress ? lessonMeanPercent([progress]) : null;
        return [cell(percent, percent !== null && percent < 100 ? "todo" : "center"), ...ASSESSMENT_STAGES.map(({ stage }) => count(progress?.[stage]))];
      })];
  });
  const stages = ["진도율(%)", ...ASSESSMENT_STAGES.map(({ label }) => label)];
  return {
    name: course.name,
    rows: [
      [cell(`${year}학년도 ${className} · ${course.name} 강좌 진도율(${course.scale ? `${course.scale.max}점 만점` : "배점 미정"}) · ${checkedAt} 기준`, "title")],
      [...fixed, ...lessons.flatMap((lesson) => [lesson.title, "", "", ""])].map((text) => cell(text, "head")),
      [...fixed.map(() => ""), ...lessons.flatMap(() => stages)].map((text) => cell(text, "head")),
      ...students,
    ],
    widths: [10, 9, 14, 11, 7, 10, 10, 26, ...lessons.flatMap(() => [10, 8, 8, 8])],
    heights: { 0: 26, 1: 36 },
    merges: [...fixed.map((_, column): [number, number, number, number] => [1, column, 2, column]), ...lessons.map((_, group): [number, number, number, number] => [1, fixed.length + group * 4, 1, fixed.length + group * 4 + 3])],
    frozen: { rows: 3, columns: 5 },
  };
}
