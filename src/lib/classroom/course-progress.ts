import { type Course, type Curriculum, coursesOf, lessonMeanPercent } from "./curriculum";
import { overallPercent, progressFor } from "./progress";
import type { Lesson, Progress, Stage, StudentWorkSummary, Work } from "./types";

// One course as a student's class has it: the course's open lessons and the student's progress through them.
export interface CourseProgress {
  course: Course;
  // The course's lessons that are open to the class, in course order.
  lessons: Lesson[];
  // By the edition's rule over the open lessons, floored. 100 only when every one of them is finished.
  percent: number;
  done: number;
  // The lesson to go on with, and whether every open lesson is already finished (then it is the last one, to look over).
  next: Lesson;
  allDone: boolean;
  // A first-term course once the second term has begun, unless the class is learning it now.
  past: boolean;
}
const STAGES: readonly Stage[] = ["concept", "quiz", "practice"];
export function coursePercent(rule: Curriculum["rule"], progress: readonly Pick<Progress, Stage>[]): number {
  if (rule === "lesson-mean") return lessonMeanPercent(progress) ?? 0;
  return overallPercent(STAGES.map((stage) => progress.reduce((sum, item) => ({ completed: sum.completed + item[stage].completed, total: sum.total + item[stage].total }), { completed: 0, total: 0 })));
}
// The lesson a course card offers: this lesson while it is unfinished, else the unfinished lesson saved last, else the
// first one not started, else (all finished) the last lesson.
function nextLesson(lessons: readonly Lesson[], work: Record<string, Work | StudentWorkSummary | undefined>, currentLessonId: string | null): { next: Lesson; allDone: boolean } {
  const status = (lesson: Lesson) => progressFor(lesson, work[lesson.id]).status;
  const current = lessons.find((lesson) => lesson.id === currentLessonId && status(lesson) !== "completed");
  const started = lessons.filter((lesson) => status(lesson) === "in-progress").sort((a, b) => (work[b.id]?.updatedAt ?? 0) - (work[a.id]?.updatedAt ?? 0))[0];
  const fresh = lessons.find((lesson) => status(lesson) === "not-started");
  const next = current ?? started ?? fresh;
  return next ? { next, allDone: false } : { next: lessons[lessons.length - 1], allDone: true };
}
// The courses with a lesson open to the class. `current` is the course the class is learning: the one this lesson is
// in, or without one (no lesson set, or an optional review) the last course in course order that has an open lesson.
// `courses` lists that course first and the others from the latest back.
export function courseProgress(curriculum: Curriculum, lessons: readonly Lesson[], work: Record<string, Work | StudentWorkSummary | undefined>, currentLessonId: string | null, term: 1 | 2): { current: CourseProgress | null; courses: CourseProgress[] } {
  const open = coursesOf(curriculum).flatMap((course) => {
    const own = course.lessonIds.flatMap((id) => lessons.filter((lesson) => lesson.id === id && lesson.mode !== "review"));
    if (!own.length) return [];
    const progress = own.map((lesson) => progressFor(lesson, work[lesson.id]));
    return [{ course, lessons: own, percent: coursePercent(curriculum.rule, progress), done: progress.filter((item) => item.status === "completed").length, ...nextLesson(own, work, currentLessonId), past: false }];
  });
  const current = open.find((item) => item.course.lessonIds.includes(currentLessonId ?? "")) ?? open[open.length - 1] ?? null;
  const courses = [...(current ? [current] : []), ...open.filter((item) => item !== current).reverse()].map((item) => ({ ...item, past: term === 2 && item.course.term === 1 && item !== current }));
  return { current: courses[0] ?? null, courses };
}
