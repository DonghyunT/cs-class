import { LEGACY_YEAR, parseClassId } from "./school-year.mjs";
import type { Stage } from "./types";

// A curriculum edition: how one school year groups the lessons into courses, which lessons stay optional reviews, and
// how a course's progress is worked out. The edition follows from the school year, so nothing is stored for it.
// It names lessons by ID only: the catalog builds the lesson list from it (lessonsFor).
export type CurriculumId = "2026" | "2027";
// "stage-sum": items are added up per stage across the lessons, and the stages weigh the same.
// "lesson-mean": every lesson weighs the same, whatever number of items it holds.
export type ProgressRule = "stage-sum" | "lesson-mean";
// Full marks `max`, `deduct` points (default 2) off per `step`% short, never below `floor`.
export interface Scale { max: number; step: number; deduct?: number; floor: number }
export interface Course {
  id: string;
  name: string;
  // The term the course is planned for. After the first term its card is folded away as a past course.
  term: 1 | 2;
  lessonIds: readonly string[];
  // Missing until the teacher decides the scale: the assessment then shows progress without a score.
  scale?: Scale;
}
export interface Curriculum {
  id: CurriculumId;
  courses: readonly Course[];
  reviewIds: readonly string[];
  rule: ProgressRule;
  // The student dashboard: the lesson cards as they were, or one card per course.
  layout: "flat" | "courses";
}

const ENTRY = ["programming-13", "conditionals", "loops", "functions", "brick-breaker"] as const;
const HAMSTER = ["hamster-robot", "hamster-board", "hamster-line", "hamster-pet"] as const;
const ARCHIVE_REVIEWS = ["review-abstraction", "review-sandwich", "review-flowchart"] as const;

// 2026: the two assessments of that year are its courses, with the scales the teacher decided on 2026-12-08.
const EDITION_2026: Curriculum = {
  id: "2026", rule: "stage-sum", layout: "flat",
  courses: [
    { id: "programming", name: "프로그래밍", term: 2, lessonIds: ["programming-13", "conditionals", "loops", "functions", "brick-breaker"], scale: { max: 40, step: 4, deduct: 2, floor: 8 } },
    { id: "physical", name: "피지컬 컴퓨팅", term: 2, lessonIds: ["hamster-robot", "hamster-board", "hamster-line", "hamster-pet"], scale: { max: 30, step: 5, deduct: 2, floor: 6 } },
  ],
  reviewIds: [...ARCHIVE_REVIEWS, "review-festival"],
};
// 2027: the seven courses of the textbook in teaching order. The three archive reviews are regular lessons of 알고리즘.
const EDITION_2027: Curriculum = {
  id: "2027", rule: "lesson-mean", layout: "courses",
  courses: [
    { id: "computing-system", name: "컴퓨팅 시스템의 이해", term: 1, lessonIds: [] },
    { id: "data", name: "데이터", term: 1, lessonIds: [] },
    { id: "algorithm", name: "알고리즘", term: 1, lessonIds: ARCHIVE_REVIEWS },
    { id: "programming", name: "프로그래밍", term: 2, lessonIds: ENTRY },
    { id: "physical", name: "피지컬 컴퓨팅", term: 2, lessonIds: HAMSTER },
    { id: "ai", name: "인공지능", term: 2, lessonIds: [] },
    { id: "digital-culture", name: "디지털 문화", term: 2, lessonIds: [] },
  ],
  reviewIds: ["review-festival"],
};
export const CURRICULA: readonly Curriculum[] = [EDITION_2026, EDITION_2027];

export function curriculumFor(year: number): Curriculum { return year > LEGACY_YEAR ? EDITION_2027 : EDITION_2026; }
export function curriculumById(id: string | undefined): Curriculum { return CURRICULA.find((item) => item.id === id) ?? EDITION_2026; }
// The edition is always that of the class's own school year, whichever year operates or is looked at.
export function yearOfClass(classId: string | null | undefined): number { return parseClassId(classId ?? "")?.year ?? LEGACY_YEAR; }
export function curriculumOfClass(classId: string | null | undefined): Curriculum { return curriculumFor(yearOfClass(classId)); }
// Courses that hold a lesson; an empty course is shown nowhere.
export function coursesOf(curriculum: Curriculum): readonly Course[] { return curriculum.courses.filter((course) => course.lessonIds.length > 0); }
export function courseOf(curriculum: Curriculum, lessonId: string | null | undefined): Course | undefined { return curriculum.courses.find((course) => course.lessonIds.includes(lessonId ?? "")); }
export function regularIdsOf(curriculum: Curriculum): string[] { return curriculum.courses.flatMap((course) => course.lessonIds); }

// The second term starts on August 1 of the school year (which itself starts in March): from then a first-term course is a past one.
export function termOn(year: number, date: string): 1 | 2 { return date >= `${year}-08-01` ? 2 : 1; }

type Counts = { completed: number; total: number };
export type StageCounts = Record<Stage, Counts>;
const STAGES: readonly Stage[] = ["concept", "quiz", "practice"];
const gcd = (a: bigint, b: bigint): bigint => { while (b) [a, b] = [b, a % b]; return a; };

// lesson-mean: a lesson's progress is the mean of its stages that hold items, and the lessons weigh the same.
// Worked out in whole numbers and floored once at the end, so 100 means every item of every lesson is done and a
// value like 2/3 never rounds up on the way. A lesson without any item is left out; null when nothing is left to count.
export function lessonMeanPercent(lessons: readonly StageCounts[]): number | null {
  const zero = BigInt(0), one = BigInt(1);
  let numerator = zero, denominator = one, counted = 0;
  for (const lesson of lessons) {
    const present = STAGES.map((stage) => lesson[stage]).filter((stage) => stage.total > 0);
    if (!present.length) continue;
    counted++;
    for (const stage of present) {
      // numerator/denominator += completed / (total × stages of this lesson)
      const part = BigInt(stage.total) * BigInt(present.length), done = BigInt(Math.min(stage.completed, stage.total));
      numerator = numerator * part + done * denominator; denominator *= part;
      const common = gcd(numerator, denominator) || one;
      numerator /= common; denominator /= common;
    }
  }
  return counted ? Number(numerator * BigInt(100) / (denominator * BigInt(counted))) : null;
}
// Every item of every stage the lesson has is done. Judged by counts, never by a rounded percent.
export function lessonDone(lesson: StageCounts): boolean { return STAGES.every((stage) => lesson[stage].completed >= lesson[stage].total); }
