import { parseEntryProject } from "./entry-project";
import { isLessonMission, missionStarter, missionsFor, programmingProjectMatches, requiredMissionsFor } from "./programming-entry";
import type { Lesson, Progress, Question, Stage, StudentWorkSummary, Submission, ValidationResult, Work, WorkDraft, WorkSummary } from "./types";
import { validAssembly } from "./assemble";
import { currentWorksheet, sameWorksheet, type Worksheet } from "./worksheet";
import { initialReviewProject, isReviewType, sameReviewProject, reviewMissionIds } from "./review/project";

// A new submission keeps the first one's time. A submission saved before firstSubmittedAt existed
// hands on its own submittedAt, which is then only the latest time the first submission can have been.
export function submissionTimes(previous: Pick<Submission, "submittedAt" | "firstSubmittedAt"> | null | undefined, now = Date.now()) {
  return { submittedAt: now, firstSubmittedAt: previous ? previous.firstSubmittedAt ?? previous.submittedAt : now };
}
// The stages a lesson has, in order: concepts and a quiz when they hold a question, a practice unless it is "none".
// Every screen, the saved stage and the progress count go by this one list, so a lesson has one to three stages.
export const hasPractice = (lesson: Lesson) => lesson.practice.type !== "none";
export function stagesOf(lesson: Lesson): Stage[] {
  return [...(lesson.concepts.length ? ["concept" as const] : []), ...(lesson.quiz.length ? ["quiz" as const] : []), ...(hasPractice(lesson) ? ["practice" as const] : [])];
}
// The stage after this one that the lesson has, or null after its last.
export function nextStageOf(lesson: Lesson, stage: Stage): Stage | null {
  const stages = stagesOf(lesson);
  return stages[stages.indexOf(stage) + 1] ?? null;
}
// A stored or sent stage the lesson does not have is put right instead of refused, so the work can still be saved.
export function stageIn(lesson: Lesson, stage: Stage): Stage {
  const stages = stagesOf(lesson);
  return stages.includes(stage) ? stage : stages[0] ?? stage;
}
export const STATUS_LABELS ={ "not-started": "시작 전", "in-progress": "진행 중", completed: "완료" };
export function submissionCountFor(lesson: Lesson, work?: Work | WorkSummary | StudentWorkSummary | null): number {
  if (!hasPractice(lesson)) return 0;
  return lesson.practice.type === "flowchart" ? reviewMissionIds.filter(id => work?.missions?.[id]?.submission).length : lesson.practice.type === "programming" ? missionsFor(lesson.id).filter((mission) => work?.missions?.[mission.id]?.submission).length : work?.submission ? 1 : 0;
}
export function latestSubmissionAtFor(lesson: Lesson, work?: Work | WorkSummary | null): number {
  const ids = lesson.practice.type === "flowchart" ? reviewMissionIds :
    lesson.practice.type === "programming" ? missionsFor(lesson.id).map(mission => mission.id) : null;
  return ids ? Math.max(0, ...ids.map(id => work?.missions?.[id]?.submission?.submittedAt ?? 0)) :
    work?.submission?.submittedAt ?? 0;
}
// A retry round lists only the questions still wrong; once all are solved the whole quiz comes back to look over.
export function shownQuizIds(lesson: Lesson, work: Pick<Work, "quizRoundIds" | "quizSolved">): string[] {
  return lesson.quiz.length && lesson.quiz.every((question) => work.quizSolved.includes(question.id)) ? lesson.quiz.map((question) => question.id) : work.quizRoundIds;
}
export function studentWorkSummary(lesson: Lesson, data?: Partial<Work> | null): StudentWorkSummary {
  const programming = lesson.practice.type === "programming";
  const rawMission = data?.draft?.programming?.mission;
  const mission = programming ? (rawMission && isLessonMission(lesson.id, rawMission) ? rawMission : missionsFor(lesson.id)[0]?.id) : undefined;
  const reflection = data?.draft?.programming?.reflection;
  const hasReflection = programming && typeof reflection === "string" && Boolean(reflection.trim());
  const missions = data?.missions
    ? Object.fromEntries(Object.entries(data.missions).flatMap(([id, record]) => record?.submission?.id ? [[id, { submission: { id: record.submission.id } }]] : []))
    : undefined;
  return {
    lessonId: lesson.id,
    revision: typeof data?.revision === "number" ? data.revision : 0,
    conceptSolved: Array.isArray(data?.conceptSolved) ? data.conceptSolved : [],
    quizSolved: Array.isArray(data?.quizSolved) ? data.quizSolved : [],
    quizRound: typeof data?.quizRound === "number" ? data.quizRound : 1,
    updatedAt: typeof data?.updatedAt === "number" ? data.updatedAt : null,
    stage: stageIn(lesson, data?.draft?.stage ?? (lesson.practice.type === "festival" ? "practice" : "concept")),
    ...(mission ? { mission } : {}),
    ...(hasReflection ? { hasReflection: true } : {}),
    validated: Boolean(data?.validation?.passed),
    submission: data?.submission?.id ? { id: data.submission.id } : null,
    ...(missions && Object.keys(missions).length ? { missions } : {}),
  };
}
export function emptyWork(lesson: Lesson): Work {
  return {
    lessonId: lesson.id, revision: 0,
    draft: {
      stage: lesson.practice.type === "festival" ? "practice" : stageIn(lesson, "concept"),
      conceptAnswers: {},
      quizAnswers: {},
      practiceOrder: lesson.practice.type === "entryjs" ? parseEntryProject(lesson.practice.defaultProject)?.order ?? [] : lesson.practice.blocks.map((block) => block.id),
      entryProject: lesson.practice.defaultProject ?? null,
      ...(lesson.practice.type === "programming" ? { programming: { mission: missionsFor(lesson.id)[0].id, projects: { [missionsFor(lesson.id)[0].id]: missionStarter(missionsFor(lesson.id)[0].id) }, reflection: "" } } : {}),
      ...(isReviewType(lesson.practice.type) ? { reviewProject: initialReviewProject(lesson.practice.type!) } : {}),
      ...(lesson.practice.worksheet ? { worksheet: { answers: {} } } : {}),
    },
    conceptSolved: [], conceptFeedback: {}, quizSolved: [], quizRound: 1,
    quizRoundIds: lesson.quiz.map((question) => question.id), quizRoundGraded: false,
    quizFeedback: {}, validation: null, submission: null, updatedAt: null,
  };
}
// Whether a saved answer still names an option (or, for an assembled answer, only blocks) of the question as it is now.
export function answerFits(question: Question | undefined, answer: string): boolean {
  return !!question && (question.assemble ? validAssembly(question.assemble, answer) : question.options.some((option) => option.id === answer));
}
// A lesson edit can remove a question, an option or a block that stored work still names. A draft naming one is rejected
// on save, so stored work drops them when it is read; the student answers the current question again.
export function dropStaleAnswers<T extends Pick<Work, "draft" | "quizRoundIds" | "quizRoundGraded" | "quizSolved">>(lesson: Lesson, work: T): T {
  const current = (answers: Record<string, string>, questions: Question[]) => Object.fromEntries(Object.entries(answers).filter(([id, answer]) => answerFits(questions.find((question) => question.id === id), answer)));
  const round = work.quizRoundIds.filter((id) => lesson.quiz.some((question) => question.id === id));
  // A round left with no question shows nothing to answer, so it reopens ungraded with what is still unsolved.
  const unsolved = round.length ? [] : lesson.quiz.map((question) => question.id).filter((id) => !work.quizSolved.includes(id));
  return {
    ...work,
    draft: { ...work.draft, stage: stageIn(lesson, work.draft.stage), conceptAnswers: current(work.draft.conceptAnswers, lesson.concepts.map((concept) => concept.question)), quizAnswers: current(work.draft.quizAnswers, lesson.quiz), ...(lesson.practice.worksheet ? { worksheet: currentWorksheet(lesson.practice.worksheet, work.draft.worksheet) } : {}) },
    quizRoundIds: round.length ? round : unsolved,
    quizRoundGraded: work.quizRoundGraded && !unsolved.length,
  };
}
export function practiceMatches(draft: WorkDraft, saved: Pick<ValidationResult, "order" | "entryProject" | "reviewProject"> & { worksheet?: Worksheet } | null | undefined): boolean {
  if (draft.worksheet || saved?.worksheet) return sameWorksheet(draft.worksheet, saved?.worksheet);
  if (draft.reviewProject || saved?.reviewProject) return sameReviewProject(draft.reviewProject, saved?.reviewProject);
  if (!saved || draft.practiceOrder.length !== saved.order.length || !draft.practiceOrder.every((id, index) => id === saved.order[index])) return false;
  if (!draft.entryProject && !saved.entryProject) return true;
  const current = parseEntryProject(draft.entryProject);
  const previous = parseEntryProject(saved.entryProject);
  return current && previous ? JSON.stringify(current.threads) === JSON.stringify(previous.threads) : programmingProjectMatches(draft.entryProject, saved.entryProject);
}
// The fields progress reads, so the assessment can pass work read through a field mask.
type ProgressSource = Pick<WorkSummary, "conceptSolved" | "quizSolved" | "updatedAt"> & { submission: unknown; missions?: Record<string, { submission: unknown }> };
export function progressFor(lesson: Lesson, work?: ProgressSource | null): Progress {
  return progressForItems(progressItems(lesson), work);
}

export interface ProgressItems {
  concepts: readonly string[];
  quiz: readonly string[];
  practice: "none" | "single" | readonly string[];
}
export function progressItems(lesson: Lesson): ProgressItems {
  return {
    concepts: lesson.concepts.map(c => c.id),
    quiz: lesson.quiz.map(q => q.id),
    practice: !hasPractice(lesson) ? "none" : lesson.practice.type === "flowchart" ? reviewMissionIds :
      lesson.practice.type === "programming" ? requiredMissionsFor(lesson.id).map(m => m.id) : "single",
  };
}
export function progressForItems(items: ProgressItems, work?: ProgressSource | null): Progress {
  const ratio = (completed: number, total: number) => ({ completed, total, percent: total ? Math.round(completed / total * 100) : 100 });
  const concept = ratio(items.concepts.filter(id => work?.conceptSolved?.includes(id)).length, items.concepts.length);
  const quiz = ratio(items.quiz.filter(id => work?.quizSolved?.includes(id)).length, items.quiz.length);
  const practice = items.practice === "none" ? ratio(0, 0) : items.practice === "single" ? ratio(work?.submission ? 1 : 0, 1) :
    ratio(items.practice.filter(id => work?.missions?.[id]?.submission).length, items.practice.length);
  // By counts: a rounded percent would call 199 of 200 done.
  const completed = [concept, quiz, practice].every((stage) => stage.completed === stage.total);
  return { concept, quiz, practice, status: completed ? "completed" : work?.updatedAt ? "in-progress" : "not-started" };
}
// Concept, quiz and practice weigh a third each however many items they hold; a stage with no items is left out.
// Floored, so 100 means every item is done, after rounding away float error (94.99999999999999 for a true 95).
export function overallPercent(stages: readonly { completed: number; total: number }[]): number {
  const present = stages.filter((stage) => stage.total > 0);
  if (!present.length) return 0;
  const mean = present.reduce((sum, stage) => sum + stage.completed / stage.total, 0) / present.length;
  return Math.floor(+(mean * 100).toFixed(6));
}
