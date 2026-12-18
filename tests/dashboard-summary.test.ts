import { expect, test } from "@playwright/test";
import { badgeKey, badgesFor, lessonBadgesFor, remainingFor } from "../src/lib/classroom/achievements";
import { NO_PRACTICE_SAMPLE_LESSON, NO_QUIZ_SAMPLE_LESSON, RELEASED_LESSONS } from "../src/lib/classroom/catalog";
import { courseProgress } from "../src/lib/classroom/course-progress";
import { curriculumFor } from "../src/lib/classroom/curriculum";
import { resumeLabelFor, resumeStageFor } from "../src/lib/classroom/lesson-navigation";
import { emptyWork, progressFor, studentWorkSummary, submissionCountFor } from "../src/lib/classroom/progress";
import { missionsFor } from "../src/lib/classroom/programming-entry";
import { initialReviewProject, reviewMissionIds } from "../src/lib/classroom/review/project";
import type { Lesson, StudentWorkSummary, Work } from "../src/lib/classroom/types";

const findLesson = (id: string) => RELEASED_LESSONS.find((lesson) => lesson.id === id)!;
const submission = (id: string) => ({ id, order: ["start"], entryProject: "{\"objects\":[{\"name\":\"dog\"}]}", submittedAt: 1_700_000_000_000, firstSubmittedAt: 1_699_000_000_000 });
const validation = (passed: boolean) => ({ passed, message: passed ? "pass" : "fail", order: ["start"], entryProject: "{\"objects\":[{\"name\":\"dog\"}]}" });

function summarize(lessons: readonly Lesson[], work: Record<string, Work>): Record<string, StudentWorkSummary> {
  return Object.fromEntries(lessons.map((lesson) => [lesson.id, studentWorkSummary(lesson, work[lesson.id])]));
}

test("studentWorkSummary strips heavy drafts and payloads while preserving defaults", () => {
  const programming = findLesson("loops");
  const untouched = studentWorkSummary(programming);
  expect(untouched).toEqual({
    lessonId: "loops",
    revision: 0,
    conceptSolved: [],
    quizSolved: [],
    quizRound: 1,
    updatedAt: null,
    stage: "concept",
    mission: missionsFor("loops")[0].id,
    validated: false,
    submission: null,
  });
  expect("draft" in untouched).toBe(false);
  expect("missions" in untouched).toBe(false);
  expect("hasReflection" in untouched).toBe(false);

  const festival = findLesson("review-festival");
  expect(studentWorkSummary(festival).stage).toBe("practice");

  const full: Work = {
    ...emptyWork(programming),
    revision: 7,
    updatedAt: 1_700_000_123_000,
    conceptSolved: programming.concepts.map((c) => c.id),
    conceptFeedback: { [programming.concepts[0].id]: { correct: true, message: "ok" } },
    quizSolved: [programming.quiz[0].id],
    quizRound: 3,
    quizFeedback: { [programming.quiz[0].id]: { correct: true, message: "ok" } },
    draft: {
      stage: "practice",
      conceptAnswers: { [programming.concepts[0].id]: "a" },
      quizAnswers: { [programming.quiz[0].id]: "a" },
      practiceOrder: ["a", "b"],
      entryProject: "{\"huge\":true}",
      programming: { mission: "safe", projects: { square: "{\"big\":1}", safe: "{\"big\":2}" }, reflection: "  반복 조건을 배웠어요  " },
    },
    validation: validation(true),
    submission: submission("top"),
    missions: {
      square: { validation: validation(true), submission: submission("sub-square") },
      polygon: { validation: validation(false), submission: null },
      safe: { validation: validation(true), submission: submission("sub-safe") },
    },
    aiReview: { project: initialReviewProject("abstraction"), verdict: "pass", message: "good" },
  };

  const summary = studentWorkSummary(programming, full);
  expect(summary).toEqual({
    lessonId: "loops",
    revision: 7,
    conceptSolved: full.conceptSolved,
    quizSolved: full.quizSolved,
    quizRound: 3,
    updatedAt: 1_700_000_123_000,
    stage: "practice",
    mission: "safe",
    hasReflection: true,
    validated: true,
    submission: { id: "top" },
    missions: {
      square: { submission: { id: "sub-square" } },
      safe: { submission: { id: "sub-safe" } },
    },
  });
  const json = JSON.stringify(summary);
  for (const forbidden of ["draft", "entryProject", "projects", "reflection\"", "conceptFeedback", "quizFeedback", "aiReview", "validation\"", "submittedAt"]) {
    expect(json).not.toContain(forbidden);
  }
});

test("studentWorkSummary normalizes retired missions, removed stages, whitespace reflections, and partial legacy fields", () => {
  const programming = findLesson("programming-13");
  const legacyProgramming: Partial<Work> = {
    revision: 2,
    updatedAt: 1000,
    draft: {
      stage: "quiz",
      conceptAnswers: {},
      quizAnswers: {},
      practiceOrder: [],
      programming: { mission: "retired-mission", projects: { "retired-mission": "{}" }, reflection: "   \n  " },
    },
  };
  const programmingSummary = studentWorkSummary(programming, legacyProgramming);
  expect(programmingSummary.mission).toBe(missionsFor("programming-13")[0].id);
  expect(programmingSummary.hasReflection).toBeUndefined();
  expect(programmingSummary.quizRound).toBe(1);
  expect(programmingSummary.conceptSolved).toEqual([]);
  expect(programmingSummary.quizSolved).toEqual([]);

  expect(studentWorkSummary(NO_QUIZ_SAMPLE_LESSON, { draft: { stage: "quiz", conceptAnswers: {}, quizAnswers: {}, practiceOrder: [] } }).stage).toBe("concept");
  expect(studentWorkSummary(NO_PRACTICE_SAMPLE_LESSON, { draft: { stage: "practice", conceptAnswers: {}, quizAnswers: {}, practiceOrder: [] } }).stage).toBe("concept");
  expect(studentWorkSummary(programming, {
    draft: { stage: "concept", conceptAnswers: {}, quizAnswers: {}, practiceOrder: [], programming: { mission: "name", projects: {}, reflection: 123 as unknown as string } },
  }).hasReflection).toBeUndefined();

  const entryjs = findLesson("functions");
  const entryInPractice: Work = {
    ...emptyWork(entryjs),
    updatedAt: 5,
    conceptSolved: entryjs.concepts.map((c) => c.id),
    quizSolved: entryjs.quiz.map((q) => q.id),
    draft: { ...emptyWork(entryjs).draft, stage: "practice" },
  };
  expect(resumeLabelFor(entryjs, studentWorkSummary(entryjs, entryInPractice))).toBe(resumeLabelFor(entryjs, entryInPractice));
});

test("Work and StudentWorkSummary produce identical progress, badges, resume labels, and course progress", () => {
  const programming = findLesson("programming-13");
  const conditionals = findLesson("conditionals");
  const loops = findLesson("loops");
  const abstraction = findLesson("review-abstraction");
  const sandwich = findLesson("review-sandwich");
  const flowchart = findLesson("review-flowchart");
  const festival = findLesson("review-festival");

  const doneProgramming: Work = {
    ...emptyWork(programming),
    updatedAt: 10,
    quizRound: 1,
    conceptSolved: programming.concepts.map((c) => c.id),
    quizSolved: programming.quiz.map((q) => q.id),
    draft: {
      ...emptyWork(programming).draft,
      stage: "concept",
      programming: { mission: "multiply", projects: {}, reflection: "한 줄 배움" },
    },
    missions: Object.fromEntries(missionsFor("programming-13").map((m) => [m.id, { validation: validation(true), submission: submission(m.id) }])),
  };
  const partialConditionals: Work = {
    ...emptyWork(conditionals),
    updatedAt: 20,
    quizRound: 3,
    conceptSolved: conditionals.concepts.map((c) => c.id),
    quizSolved: [conditionals.quiz[0].id],
    draft: {
      ...emptyWork(conditionals).draft,
      stage: "practice",
      programming: { mission: "freethrow", projects: {}, reflection: "" },
    },
    validation: validation(true),
  };
  const challengeOnlyLoops: Work = {
    ...emptyWork(loops),
    updatedAt: 30,
    quizRound: 2,
    conceptSolved: loops.concepts.map((c) => c.id),
    quizSolved: loops.quiz.map((q) => q.id),
    missions: {
      square: { validation: null, submission: submission("sq") },
      safe: { validation: null, submission: submission("sf") },
    },
  };
  const doneAbstraction: Work = {
    ...emptyWork(abstraction),
    updatedAt: 40,
    quizRound: 1,
    conceptSolved: abstraction.concepts.map((c) => c.id),
    quizSolved: abstraction.quiz.map((q) => q.id),
    submission: submission("abs"),
  };
  const partialSandwich: Work = {
    ...emptyWork(sandwich),
    updatedAt: 50,
    quizRound: 3,
    conceptSolved: sandwich.concepts.map((c) => c.id),
    quizSolved: sandwich.quiz.map((q) => q.id),
    validation: validation(true),
  };
  const doneFlowchart: Work = {
    ...emptyWork(flowchart),
    updatedAt: 60,
    quizRound: 1,
    conceptSolved: flowchart.concepts.map((c) => c.id),
    quizSolved: flowchart.quiz.map((q) => q.id),
    missions: Object.fromEntries(reviewMissionIds.map((id) => [id, { validation: null, submission: submission(id) }])),
  };
  const activeFestival: Work = {
    ...emptyWork(festival),
    updatedAt: 70,
    submission: submission("fest"),
  };

  const fixtures: [Lesson, Work | undefined][] = [
    [programming, doneProgramming],
    [conditionals, partialConditionals],
    [loops, challengeOnlyLoops],
    [abstraction, doneAbstraction],
    [sandwich, partialSandwich],
    [flowchart, doneFlowchart],
    [festival, activeFestival],
    [findLesson("functions"), undefined],
    [NO_QUIZ_SAMPLE_LESSON, emptyWork(NO_QUIZ_SAMPLE_LESSON)],
    [NO_PRACTICE_SAMPLE_LESSON, emptyWork(NO_PRACTICE_SAMPLE_LESSON)],
  ];

  const lessons = fixtures.map(([lesson]) => lesson);
  const fullWorkMap = Object.fromEntries(fixtures.flatMap(([lesson, work]) => (work ? [[lesson.id, work]] : [])));
  const summaryWorkMap = summarize(lessons, fullWorkMap);

  for (const [lesson, work] of fixtures) {
    const summary = summaryWorkMap[lesson.id];
    expect(progressFor(lesson, summary), lesson.id).toEqual(progressFor(lesson, work));
    expect(submissionCountFor(lesson, summary), lesson.id).toBe(submissionCountFor(lesson, work));
    expect(remainingFor(lesson, summary), lesson.id).toEqual(remainingFor(lesson, work));
    expect(lessonBadgesFor(lesson, summary), lesson.id).toEqual(lessonBadgesFor(lesson, work));
    expect(resumeLabelFor(lesson, summary), lesson.id).toBe(resumeLabelFor(lesson, work));
    if (work) expect(resumeStageFor(lesson, summary), lesson.id).toBe(resumeStageFor(lesson, work));
  }

  expect(badgesFor(lessons, summaryWorkMap)).toEqual(badgesFor(lessons, fullWorkMap));
  expect(badgesFor(lessons, summaryWorkMap).map(badgeKey)).toEqual(badgesFor(lessons, fullWorkMap).map(badgeKey));

  for (const year of [2026, 2027] as const) {
    const curriculum = curriculumFor(year);
    const editionLessons = RELEASED_LESSONS;
    const summaryAll = summarize(editionLessons, fullWorkMap);
    expect(courseProgress(curriculum, editionLessons, summaryAll, "conditionals", 1)).toEqual(
      courseProgress(curriculum, editionLessons, fullWorkMap, "conditionals", 1)
    );
    expect(courseProgress(curriculum, editionLessons, summaryAll, "conditionals", 2)).toEqual(
      courseProgress(curriculum, editionLessons, fullWorkMap, "conditionals", 2)
    );
  }
});
