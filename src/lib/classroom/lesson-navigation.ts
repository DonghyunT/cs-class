import { missionById } from "./programming-entry";
import { progressFor } from "./progress";
import type { Lesson, Stage, StudentWorkSummary, Work } from "./types";

type ResumeWork = Work | StudentWorkSummary;

// This lesson on top, then regular lessons newest first (the catalog lists them in teaching order), then optional reviews.
// Progress never moves a lesson, so students find each one where it was.
export function prioritizedLessons(lessons: readonly Lesson[], currentLessonId: string | null) {
  const rest = [...lessons.filter(lesson => lesson.mode !== "review").reverse(), ...lessons.filter(lesson => lesson.mode === "review")];
  return [...rest.filter(lesson => lesson.id === currentLessonId), ...rest.filter(lesson => lesson.id !== currentLessonId)];
}

// The stage tab is not part of a save, so the stored stage can be one the student already finished.
// A regular lesson then opens at the first stage with something left; an unfinished stored stage is kept.
export function resumeStageFor(lesson: Lesson, work: ResumeWork): Stage {
  const progress = progressFor(lesson, work), saved = "draft" in work ? work.draft.stage : work.stage;
  if (lesson.mode === "review" || progress[saved].percent < 100) return saved;
  return (["concept", "quiz", "practice"] as const).find(stage => progress[stage].percent < 100) ?? saved;
}

export function resumeLabelFor(lesson: Lesson, work?: ResumeWork | null) {
  if (lesson.mode === "review") return progressFor(lesson, work).status === "completed" ? "복습 완료 · 다시 보기" : work?.updatedAt ? "이어서 복습하기" : "다시 둘러보기";
  if (!work?.updatedAt) return "수업 시작";
  if (progressFor(lesson, work).status === "completed") return "필수 활동 완료 · 다시 보기";
  const stage = resumeStageFor(lesson, work);
  if (stage === "practice") {
    const missionId = "draft" in work ? work.draft.programming?.mission : work.mission;
    const title = lesson.practice.type === "programming"
      ? missionById(missionId ?? "")?.title ?? lesson.practice.title
      : lesson.practice.title;
    return `실습 · ${title}`;
  }
  return stage === "concept" ? "개념 이어하기" : "퀴즈 이어하기";
}
