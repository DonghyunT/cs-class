import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Lesson, Work, WorkAction } from "../classroom/types";
import { parseEntryProject } from "../classroom/entry-project";
import { MAX_PROJECT_BYTES, MAX_RAW_PROJECT_CHARS, isKnownLessonMission, isLessonMission, knownMissionCount, missionsFor, parseProgrammingProject, programmingProjectMatches } from "../classroom/programming-entry";
import { checkProgrammingMission } from "./programming-grader";
import { allFields, worksheetAnswerFits, worksheetGaps } from "../classroom/worksheet";
import { answerFits, hasPractice, practiceMatches, stageIn, submissionTimes } from "../classroom/progress";
import { requireCondition } from "./errors";
import { getLessonSolution } from "./solutions";
import { assembledIds } from "../classroom/assemble";
import { basicReviewCheck, frozenReviewProject, isReviewType, reviewMissionIds, reviewProjectSchema, sameReviewProject } from "../classroom/review/project";

export const worksheetSchema = z.object({ answers: z.record(z.string().max(30), z.union([z.string().max(2000), z.array(z.string().max(30)).max(20)])) }).strict();
export const revisionSchema = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
export const draftSchema = z.object({
  stage: z.enum(["concept", "quiz", "practice"]),
  conceptAnswers: z.record(z.string().max(30), z.string().max(30)),
  quizAnswers: z.record(z.string().max(30), z.string().max(30)),
  practiceOrder: z.array(z.string().max(30)).max(50),
  entryProject: z.string().max(100000).nullable().optional(),
  programming: z.object({ mission: z.string().max(20), projects: z.record(z.string().max(20), z.string().max(MAX_RAW_PROJECT_CHARS)), reflection: z.string().max(500) }).strict().optional(),
  reviewProject: reviewProjectSchema.optional(),
  worksheet: worksheetSchema.optional(),
}).strict();

export const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("check-concept"), conceptId: z.string().max(30) }).strict(),
  z.object({ type: z.literal("grade-quiz") }).strict(),
  z.object({ type: z.literal("retry-quiz") }).strict(),
  z.object({ type: z.literal("validate-practice"), missionId: z.string().max(20).optional() }).strict(),
  z.object({ type: z.literal("submit-practice"), missionId: z.string().max(20).optional() }).strict(),
  z.object({
    type: z.literal("request-review"), missionId: z.string().max(20).optional(),
    expected: z.object({ id: z.string().uuid(), status: z.enum(["pending", "changes", "approved", "replaced"]) }).strict().optional(),
  }).strict(),
]);

export function sameOrder(a: string[], b: string[]) {
  return a.length === b.length && a.every((id, i) => b[i] === id);
}

export function validateDraft(draft: z.infer<typeof draftSchema>, lesson: Lesson) {
  // A stage the lesson does not have is put right, not refused: a refusal would keep the student from ever saving.
  draft = { ...draft, stage: stageIn(lesson, draft.stage) };
  for (const [id, value] of Object.entries(draft.conceptAnswers)) {
    requireCondition(answerFits(lesson.concepts.find((c) => c.id === id)?.question, value), 400, "INVALID_ANSWER", "개념 답안을 확인해 주세요.");
  }
  for (const [id, value] of Object.entries(draft.quizAnswers)) {
    requireCondition(answerFits(lesson.quiz.find((q) => q.id === id), value), 400, "INVALID_ANSWER", "퀴즈 답안을 확인해 주세요.");
  }
  if (lesson.practice.type === "worksheet") {
    const fields = allFields(lesson.practice.worksheet!);
    requireCondition(draft.worksheet && !draft.reviewProject && !draft.programming && !draft.entryProject && !draft.practiceOrder.length, 400, "INVALID_PROJECT", "이 수업의 활동지 형식을 확인해 주세요.");
    requireCondition(Object.entries(draft.worksheet.answers).every(([id, answer]) => worksheetAnswerFits(fields.find((field) => field.id === id), answer)), 400, "INVALID_ANSWER", "활동지 답을 확인해 주세요.");
    return draft;
  }
  requireCondition(!draft.worksheet, 400, "INVALID_PROJECT", "이 수업의 작품 형식을 확인해 주세요.");
  if (isReviewType(lesson.practice.type)) {
    requireCondition(draft.reviewProject?.type === lesson.practice.type && !draft.programming && !draft.entryProject && !draft.practiceOrder.length, 400, "INVALID_PROJECT", "이 복습 수업의 작품 형식을 확인해 주세요.");
    requireCondition(Buffer.byteLength(JSON.stringify(draft), "utf8") <= 160000, 400, "PROJECT_TOO_LARGE", "작품이 저장 한도를 넘었어요. 입력을 보존하고 필요한 내용만 남겨 주세요.");
    return draft;
  }
  requireCondition(!draft.reviewProject, 400, "INVALID_PROJECT", "이 수업의 작품 형식을 확인해 주세요.");
  if (lesson.practice.type === "programming") {
    // Saves keep work from retired missions; only checking and submitting require a current mission.
    requireCondition(draft.programming && Object.keys(draft.programming.projects).length <= knownMissionCount(lesson.id) && Object.entries(draft.programming.projects).every(([id, raw]) => isKnownLessonMission(lesson.id, id) && parseProgrammingProject(raw)), 400, "INVALID_PROJECT", "미션의 작품과 입력값을 확인해 주세요.");
    // Store the server's own normalization, never the client's raw extra fields.
    const projects = Object.fromEntries(Object.entries(draft.programming!.projects).map(([id, raw]) => [id, JSON.stringify(parseProgrammingProject(raw)!.project)]));
    const mission = isLessonMission(lesson.id, draft.programming!.mission) ? draft.programming!.mission : missionsFor(lesson.id)[0].id;
    const normalized = { ...draft, programming: { ...draft.programming!, mission, projects }, entryProject: null, practiceOrder: [] };
    requireCondition(Object.values(projects).every((project) => Buffer.byteLength(project, "utf8") <= MAX_PROJECT_BYTES) && Buffer.byteLength(JSON.stringify(normalized), "utf8") <= 120000, 400, "PROJECT_TOO_LARGE", "작품이 저장 한도를 넘었어요. 현재 블록을 보존하고 필요한 블록만 남겨 다시 시도해 주세요.");
    return normalized;
  }
  requireCondition(!draft.programming, 400, "INVALID_PROJECT", "이 수업의 작품 형식을 확인해 주세요.");
  if (lesson.practice.type === "entryjs") {
    const blocks = parseEntryProject(draft.entryProject);
    requireCondition(blocks, 400, "INVALID_PROJECT", "이 실습에서 사용하는 블록과 값을 확인해 주세요.");
    return { ...draft, practiceOrder: blocks.order };
  } else {
    // Default: ordering practice
    requireCondition(new Set(draft.practiceOrder).size === lesson.practice.blocks.length && draft.practiceOrder.every((id) => lesson.practice.blocks.some((block) => block.id === id)), 400, "INVALID_ORDER", "실습 블록을 확인해 주세요.");
  }
  return draft;
}

export function applyAction(work: Work, action: WorkAction, lesson: Lesson): Work {
  const next = structuredClone(work);
  const solution = getLessonSolution(lesson.id);
  requireCondition(solution, 500, "SOLUTION_MISSING", "수업 정답 정보가 준비되지 않았어요.");
  requireCondition(hasPractice(lesson) || !["validate-practice", "submit-practice", "request-review"].includes(action.type), 400, "NO_PRACTICE", "이 수업에는 실습이 없어요.");

  if (isReviewType(lesson.practice.type) && ["validate-practice", "submit-practice", "request-review"].includes(action.type)) {
    const project = next.draft.reviewProject!;
    const missionId = "missionId" in action ? action.missionId : undefined;
    requireCondition(project.type === "flowchart" ? !!missionId && reviewMissionIds.includes(missionId) : !missionId, 400, "INVALID_MISSION", "현재 실습을 선택해 주세요.");
    const checked = basicReviewCheck(project, missionId);
    const snapshot = frozenReviewProject(project, missionId);
    const previous = missionId ? next.missions?.[missionId] ?? { validation: null, submission: null } : next;
    const needsAi = project.type === "flowchart" && missionId === "free";
    const review = next.aiReview;
    const aiPassed = !needsAi || !!review && review.verdict === "pass" && review.missionId === missionId && sameReviewProject(project, review.project, missionId);
    if (action.type === "validate-practice") {
      const validation = { ...checked, passed: checked.passed && aiPassed, order: [], reviewProject: snapshot, message: !checked.passed || aiPassed ? checked.message : review && review.missionId === missionId && sameReviewProject(project, review.project, missionId) ? "기본 검사를 통과했어요. AI 리뷰가 보완할 점을 알려 줬으니 고쳐서 다시 점검받거나 선생님께 확인을 요청해 주세요." : "기본 검사를 통과했어요. 현재 작품의 AI 설계 리뷰를 받아 주세요." };
      if (missionId) next.missions = { ...next.missions, [missionId]: { ...previous, validation, submission: previous.submission } };
      else next.validation = validation;
    } else if (action.type === "request-review") {
      // Teacher decisions leave the draft revision untouched. Compare the request the student
      // actually saw before the pre-action save, inside the same transaction as the replacement.
      const current = next.review;
      requireCondition(current?.id === action.expected?.id && current?.status === action.expected?.status,
        409, "REVIEW_CHANGED", "선생님 확인 결과가 바뀌었어요. 새 요청을 보내기 전에 결과를 확인해 주세요.");
      requireCondition(checked.passed && review && review.verdict !== "pass" && review.missionId === missionId, 409, "REVIEW_NOT_AVAILABLE", "기본 검사를 통과하고 AI가 보완이나 확인을 안내한 작품을 요청해 주세요.");
      requireCondition(review && sameReviewProject(project, review.project, missionId), 409, "AI_REVIEW_REQUIRED", "현재 작품의 AI 리뷰를 먼저 받아 주세요.");
      requireCondition(!previous.submission?.approvedByTeacher || !sameReviewProject(project, previous.submission.reviewProject, missionId),
        409, "REVIEW_CHANGED", "선생님이 이미 승인한 작품이에요.");
      if (current && current.missionId === missionId && sameReviewProject(project, current.project, missionId)) {
        requireCondition(current.status !== "pending" && current.status !== "approved", 409, "REVIEW_CHANGED", "이미 요청했거나 승인된 작품이에요. 확인 결과를 확인해 주세요.");
      }
      if (current?.status === "changes" || current?.status === "approved") {
        const { id, status, message, missionId: previousMission, decidedAt } = current;
        next.lastReviewDecision = { id, status, message, ...(previousMission ? { missionId: previousMission } : {}), ...(decidedAt !== undefined ? { decidedAt } : {}) };
      }
      next.review = { id: randomUUID(), ...(missionId ? { missionId } : {}), project: snapshot, status: "pending", message: review.message, requestedAt: Date.now() };
    } else {
      requireCondition(checked.passed && aiPassed && previous.validation?.passed && sameReviewProject(project, previous.validation.reviewProject, missionId), 409, "VALIDATION_REQUIRED", "현재 작품을 검증한 뒤 제출해 주세요.");
      const submission = { id: randomUUID(), order: [], reviewProject: snapshot, ...submissionTimes(previous.submission) };
      if (missionId) next.missions = { ...next.missions, [missionId]: { validation: previous.validation, submission } };
      else next.submission = submission;
      // Only this mission's request ends; a puzzle submission leaves a waiting free-work request alone.
      if (next.review?.status === "pending" && next.review.missionId === missionId) next.review = { ...next.review, status: "replaced" };
    }
    next.revision++; next.updatedAt = Date.now(); return next;
  }
  requireCondition(action.type !== "request-review", 400, "INVALID_ACTION", "이 수업에서는 확인 요청을 사용할 수 없어요.");

  if (lesson.practice.type === "worksheet" && (action.type === "validate-practice" || action.type === "submit-practice")) {
    // Nothing is graded, so submitting is the only step: it checks the required answers itself.
    requireCondition(action.type === "submit-practice" && !action.missionId, 400, "INVALID_ACTION", "활동지는 제출 버튼으로 내 주세요.");
    const gaps = worksheetGaps(lesson.practice.worksheet!, next.draft.worksheet);
    requireCondition(!gaps.length, 400, "WORKSHEET_INCOMPLETE", `아직 마치지 않은 문항이 있어요: ${gaps.map((gap) => gap.label).join(" · ")}`);
    next.submission = { id: randomUUID(), order: [], worksheet: structuredClone(next.draft.worksheet!), ...submissionTimes(next.submission) };
    next.revision += 1; next.updatedAt = Date.now();
    return next;
  }

  if (action.type === "validate-practice" || action.type === "submit-practice") {
    if (lesson.practice.type === "programming") {
      const id = action.missionId;
      requireCondition(id && isLessonMission(lesson.id, id), 400, "MISSION_REQUIRED", "확인할 미션을 선택해 주세요.");
      const project = next.draft.programming?.projects[id];
      requireCondition(project && parseProgrammingProject(project), 400, "INVALID_PROJECT", "현재 작품을 확인해 주세요.");
      const checked = checkProgrammingMission(id, project);
      const previous = next.missions?.[id] ?? { validation: null, submission: null };
      if (action.type === "validate-practice") next.missions = { ...next.missions, [id]: { ...previous, validation: { ...checked, order: [], entryProject: project } } };
      else {
        requireCondition(previous.validation?.passed && programmingProjectMatches(project, previous.validation.entryProject) && checked.passed, 409, "VALIDATION_REQUIRED", "현재 작품을 검증한 뒤 제출해 주세요.");
        next.missions = { ...next.missions, [id]: { ...previous, submission: { id: randomUUID(), order: [], entryProject: project, ...submissionTimes(previous.submission) } } };
      }
      next.revision += 1; next.updatedAt = Date.now();
      return next;
    }
    requireCondition(!action.missionId, 400, "INVALID_MISSION", "이 수업의 실습을 확인해 주세요.");
  }

  if (action.type === "check-concept") {
    const concept = lesson.concepts.find((c) => c.id === action.conceptId);
    requireCondition(concept, 404, "NOT_FOUND", "개념을 찾을 수 없어요.");
    const answer = next.draft.conceptAnswers[concept.id];
    requireCondition(answer, 400, "ANSWER_REQUIRED", "답을 먼저 선택해 주세요.");
    const correct = solution.conceptAnswers[concept.id] === answer;
    const retry = solution.conceptRetry?.[concept.id] ?? concept.question.hint, expected = assembledIds(solution.conceptAnswers[concept.id]);
    // Naming the first wrong slot keeps a student from being stuck without giving the block away.
    const wrongSlot = concept.question.assemble && !correct ? assembledIds(answer).findIndex((id, i) => id !== expected[i]) : -1;
    next.conceptFeedback[concept.id] = { correct, message: correct ? solution.conceptRight?.[concept.id] ?? concept.explanation : wrongSlot >= 0 ? `${wrongSlot + 1}번 칸부터 다시 볼까요? ${retry}` : retry };
    if (correct && !next.conceptSolved.includes(concept.id)) next.conceptSolved.push(concept.id);
  } else if (action.type === "grade-quiz") {
    requireCondition(!next.quizRoundGraded, 409, "ROUND_GRADED", "이미 확인한 풀이예요. 틀린 문제 다시 풀기를 선택해 주세요.");
    requireCondition(next.quizRoundIds.length && next.quizRoundIds.every((id) => next.draft.quizAnswers[id]), 400, "UNANSWERED", "이번 풀이의 모든 문항에 답한 뒤 확인해 주세요.");
    for (const id of next.quizRoundIds) {
      const correct = next.draft.quizAnswers[id] === solution.quizAnswers[id];
      const question = lesson.quiz.find((q) => q.id === id)!;
      const customFeedback = solution.quizFeedback?.[id];
      const defaultCorrectMsg = "맞았어요. 구체적인 명령과 실행 순서가 중요해요.";
      const wrong = customFeedback?.incorrect;
      next.quizFeedback[id] = {
        correct,
        message: correct ? (customFeedback?.correct ?? defaultCorrectMsg) : ((typeof wrong === "string" ? wrong : wrong?.[next.draft.quizAnswers[id]]) ?? question.hint),
      };
      if (correct && !next.quizSolved.includes(id)) next.quizSolved.push(id);
    }
    next.quizRoundGraded = true;
  } else if (action.type === "retry-quiz") {
    requireCondition(next.quizRoundGraded, 409, "ROUND_NOT_GRADED", "현재 풀이를 먼저 확인해 주세요.");
    const remaining = lesson.quiz.map((q) => q.id).filter((id) => !next.quizSolved.includes(id));
    requireCondition(remaining.length, 409, "QUIZ_COMPLETE", "모든 문제를 해결했어요.");
    next.quizRoundIds = remaining;
    next.quizRound += 1;
    next.quizRoundGraded = false;
    for (const id of remaining) {
      delete next.draft.quizAnswers[id];
      delete next.quizFeedback[id];
    }
  } else if (action.type === "validate-practice") {
    if (solution.practice.type === "ordering") {
      const passed = sameOrder(next.draft.practiceOrder, solution.practice.expectedOrder);
      next.validation = {
        passed,
        order: [...next.draft.practiceOrder],
        entryProject: next.draft.entryProject ?? null,
        message: passed ? solution.practice.successMessage : solution.practice.failureMessage,
      };
    } else {
      const results = solution.practice.criteria.map((c) => ({
        id: c.id,
        label: c.label,
        ...c.check(next.draft.entryProject, next.draft),
      }));
      const passed = results.every((r) => r.passed);
      next.validation = {
        passed,
        order: [...next.draft.practiceOrder],
        entryProject: next.draft.entryProject ?? null,
        message: passed ? solution.practice.successMessage : solution.practice.failureMessage,
        criteriaResults: results.map((r) => ({ id: r.id, passed: r.passed, message: r.message })),
      };
    }
  } else {
    // action.type === "submit-practice"
    if (solution.practice.type === "ordering") {
      requireCondition(
        next.validation?.passed &&
        practiceMatches(next.draft, next.validation) &&
        sameOrder(next.draft.practiceOrder, solution.practice.expectedOrder),
        409,
        "VALIDATION_REQUIRED",
        "현재 작품을 검증한 뒤 제출해 주세요."
      );
      next.submission = { id: randomUUID(), order: [...next.draft.practiceOrder], ...submissionTimes(next.submission) };
    } else {
      const allPassed = solution.practice.criteria.every((c) => c.check(next.draft.entryProject, next.draft).passed);
      requireCondition(
        next.validation?.passed && practiceMatches(next.draft, next.validation) && allPassed,
        409,
        "VALIDATION_REQUIRED",
        "현재 작품을 검증한 뒤 제출해 주세요."
      );
      next.submission = {
        id: randomUUID(),
        order: [...next.draft.practiceOrder],
        entryProject: next.draft.entryProject ?? null,
        ...submissionTimes(next.submission),
      };
    }
  }
  next.revision += 1;
  next.updatedAt = Date.now();
  return next;
}
