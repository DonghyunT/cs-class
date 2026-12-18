import { expect, test } from "@playwright/test";
import { LESSONS, NO_PRACTICE_SAMPLE_LESSON, NO_QUIZ_SAMPLE_LESSON, RELEASED_LESSONS, findLesson, lessonIn, lessonsFor } from "../src/lib/classroom/catalog";
import { CURRICULA, courseOf, coursesOf, curriculumById, curriculumFor, curriculumOfClass, lessonDone, lessonMeanPercent, regularIdsOf, termOn, type StageCounts } from "../src/lib/classroom/curriculum";
import { ASSESSMENT_PARTS, assessmentPart } from "../src/lib/classroom/assessment";
import { emptyWork, nextStageOf, progressFor, stageIn, stagesOf } from "../src/lib/classroom/progress";
import { reviewMissionIds } from "../src/lib/classroom/review/project";
import { requiredMissionsFor } from "../src/lib/classroom/programming-entry";

const counts = (concept: [number, number], quiz: [number, number], practice: [number, number]): StageCounts => ({ concept: { completed: concept[0], total: concept[1] }, quiz: { completed: quiz[0], total: quiz[1] }, practice: { completed: practice[0], total: practice[1] } });
const done = counts([5, 5], [5, 5], [4, 4]), none = counts([0, 5], [0, 5], [0, 4]);

test("판은 반의 학년도로 정해지고 2026학년도는 예전 ID 그대로", () => {
  expect([2026, 2027, 2028, 2100].map((year) => curriculumFor(year).id)).toEqual(["2026", "2027", "2027", "2027"]);
  expect(["2-1", "2-11", "2027-2-1", "2028-1-3", null, undefined, "", "wrong"].map((id) => curriculumOfClass(id).id)).toEqual(["2026", "2026", "2027", "2027", "2026", "2026", "2026", "2026"]);
  expect(curriculumById("2027").id).toBe("2027");
  expect(curriculumById(undefined).id).toBe("2026");
});

test("공개 수업은 판마다 강좌 하나나 선택 복습 중 정확히 한 곳에 들어가고, 판에 적힌 수업은 모두 공개 수업", () => {
  const released = RELEASED_LESSONS.map((lesson) => lesson.id);
  for (const curriculum of CURRICULA) {
    const listed = [...regularIdsOf(curriculum), ...curriculum.reviewIds];
    expect([...listed].sort(), curriculum.id).toEqual([...released].sort());
    expect(new Set(listed).size, curriculum.id).toBe(listed.length);
    expect(new Set(curriculum.courses.map((course) => course.id)).size).toBe(curriculum.courses.length);
  }
});

test("2026 판의 수업 목록과 강좌 구분·배점은 지금 그대로", () => {
  const curriculum = curriculumFor(2026);
  expect(lessonsFor(curriculum)).toEqual(RELEASED_LESSONS);
  // The very definitions, so nothing about a 2026 lesson can differ.
  lessonsFor(curriculum).forEach((lesson, index) => expect(lesson).toBe(RELEASED_LESSONS[index]));
  expect(curriculum.rule).toBe("stage-sum");
  expect(curriculum.layout).toBe("flat");
  expect(coursesOf(curriculum).map(({ id, name, scale }) => ({ id, label: name, ...scale }))).toEqual(ASSESSMENT_PARTS.map((part) => ({ ...part })));
  for (const lesson of RELEASED_LESSONS.filter((item) => item.mode !== "review")) expect(courseOf(curriculum, lesson.id)?.id, lesson.id).toBe(assessmentPart(lesson.id));
  for (const lesson of RELEASED_LESSONS.filter((item) => item.mode === "review")) expect(courseOf(curriculum, lesson.id), lesson.id).toBeUndefined();
});

test("2027 판은 7개 강좌이고 복습 3개가 알고리즘의 정규 수업이지만 수업 정의는 바뀌지 않음", () => {
  const curriculum = curriculumFor(2027);
  expect(curriculum.courses.map((course) => [course.id, course.term, course.lessonIds.length])).toEqual([["computing-system", 1, 0], ["data", 1, 0], ["algorithm", 1, 3], ["programming", 2, 5], ["physical", 2, 4], ["ai", 2, 0], ["digital-culture", 2, 0]]);
  expect(coursesOf(curriculum).map((course) => course.name)).toEqual(["알고리즘", "프로그래밍", "피지컬 컴퓨팅"]);
  expect(curriculum.courses.every((course) => !course.scale)).toBe(true);
  const lessons = lessonsFor(curriculum);
  expect(lessons.map((lesson) => lesson.id)).toEqual(["review-abstraction", "review-sandwich", "review-flowchart", "programming-13", "conditionals", "loops", "functions", "brick-breaker", "hamster-robot", "hamster-board", "hamster-line", "hamster-pet", "review-festival"]);
  expect(lessons.filter((lesson) => lesson.mode === "review").map((lesson) => lesson.id)).toEqual(["review-festival"]);
  expect(lessons[0]).toMatchObject({ id: "review-abstraction", category: "알고리즘" });
  expect(lessons[0].mode).toBeUndefined();
  // The same list every time, and the shared definitions keep their own mode for the 2026 list and the server.
  expect(lessonsFor(curriculum)).toBe(lessons);
  expect(findLesson("review-abstraction")).toMatchObject({ mode: "review", category: "알고리즘 · 선택 복습" });
  expect(lessonsFor(curriculumFor(2026)).find((lesson) => lesson.id === "review-abstraction")!.mode).toBe("review");
  expect(lessons[0].concepts).toBe(findLesson("review-abstraction")!.concepts);
  // A lesson of no edition opens as defined.
  expect(lessonIn(curriculum, "review-sandwich")!.mode).toBeUndefined();
  expect(lessonIn(curriculumFor(2026), "review-sandwich")!.mode).toBe("review");
  expect(lessonIn(curriculum, "sequence-lab")).toBe(findLesson("sequence-lab"));
  expect(lessonIn(curriculum, "missing")).toBeUndefined();
});

test("2학기는 그 학년도 8월 1일부터", () => {
  expect([["2027-03-02", 1], ["2027-07-31", 1], ["2027-08-01", 2], ["2027-12-31", 2], ["2028-02-28", 2]].map(([date, term]) => termOn(2027, date as string) === term)).toEqual([true, true, true, true, true]);
});

test("수업별 평균: 수업마다 같은 비중, 끝에 한 번만 내림", () => {
  // Plan §6.2 example 1: two of four done, the third at 5/5, 5/10, 0/3.
  expect(lessonMeanPercent([done, done, counts([5, 5], [5, 10], [0, 3]), none])).toBe(62);
  // Example 2: 2/3 each is 66, not the mean of three rounded 67s.
  const twoThirds = counts([3, 3], [3, 3], [0, 3]);
  expect(lessonMeanPercent([twoThirds, twoThirds, twoThirds])).toBe(66);
  // Example 3: every lesson weighs the same whatever its item counts.
  expect(lessonMeanPercent([done, counts([3, 3], [0, 4], [0, 1])])).toBe(66);
  expect(lessonMeanPercent([done])).toBe(100);
  expect(lessonMeanPercent([none])).toBe(0);
  expect(lessonMeanPercent([])).toBeNull();
  // 100 only when everything is done, however close.
  expect(lessonMeanPercent([...Array.from({ length: 59 }, () => done), counts([29, 30], [30, 30], [30, 30])])).toBe(99);
  expect(lessonMeanPercent([counts([199, 200], [200, 200], [200, 200])])).toBe(99);
  // A true 95 that float math puts at 94.99999999999999.
  expect(lessonMeanPercent([counts([19, 20], [19, 20], [19, 20])])).toBe(95);
  // Exactly on a whole number.
  expect(lessonMeanPercent([done, none])).toBe(50);
  expect(lessonMeanPercent([done, none, none])).toBe(33);
  expect(lessonMeanPercent([done, done, none])).toBe(66);
  // A missing stage is left out of its lesson, and a lesson with no item at all out of the course.
  expect(lessonMeanPercent([counts([2, 4], [0, 0], [1, 1])])).toBe(75);
  expect(lessonMeanPercent([counts([1, 1], [0, 0], [0, 0]), counts([0, 0], [0, 3], [0, 0])])).toBe(50);
  expect(lessonMeanPercent([counts([0, 0], [0, 0], [0, 0]), done])).toBe(100);
  expect(lessonMeanPercent([counts([0, 0], [0, 0], [0, 0])])).toBeNull();
  // Many lessons with awkward item counts stay exact.
  const awkward = Array.from({ length: 60 }, (_, index) => counts([index % 7, 7 + index % 23], [index % 11, 11 + index % 19], [index % 3, 3 + index % 17]));
  const exact = awkward.reduce((sum, lesson) => sum + (lesson.concept.completed / lesson.concept.total + lesson.quiz.completed / lesson.quiz.total + lesson.practice.completed / lesson.practice.total) / 3, 0) / 60 * 100;
  expect(lessonMeanPercent(awkward)).toBe(Math.floor(exact));
  expect(lessonDone(done)).toBe(true);
  expect(lessonDone(counts([5, 5], [0, 0], [1, 1]))).toBe(true);
  expect(lessonDone(counts([5, 5], [4, 5], [1, 1]))).toBe(false);
});

test("수업의 단계는 있는 것만: 지금 수업은 세 단계, 축제는 실습 하나, 표본은 두 단계", () => {
  for (const lesson of LESSONS.filter((item) => item.practice.type !== "festival")) expect(stagesOf(lesson), lesson.id).toEqual(["concept", "quiz", "practice"]);
  expect(stagesOf(findLesson("review-festival")!)).toEqual(["practice"]);
  expect(stagesOf(NO_QUIZ_SAMPLE_LESSON)).toEqual(["concept", "practice"]);
  expect(stagesOf(NO_PRACTICE_SAMPLE_LESSON)).toEqual(["concept", "quiz"]);
  expect(nextStageOf(NO_QUIZ_SAMPLE_LESSON, "concept")).toBe("practice");
  expect(nextStageOf(NO_PRACTICE_SAMPLE_LESSON, "quiz")).toBeNull();
  expect(nextStageOf(findLesson("sequence-lab")!, "concept")).toBe("quiz");
  expect(stageIn(NO_QUIZ_SAMPLE_LESSON, "quiz")).toBe("concept");
  expect(stageIn(NO_PRACTICE_SAMPLE_LESSON, "practice")).toBe("concept");
  expect(stageIn(findLesson("review-festival")!, "concept")).toBe("practice");
  expect(stageIn(findLesson("sequence-lab")!, "quiz")).toBe("quiz");
  expect(emptyWork(NO_PRACTICE_SAMPLE_LESSON).draft).toMatchObject({ stage: "concept", practiceOrder: [] });
  expect(emptyWork(findLesson("review-festival")!).draft.stage).toBe("practice");
});

// A lesson with nothing to do would be "done" from the start yet count for nothing in a course's mean, so the card
// and the assessment would disagree about it. The catalog holds none.
test("모든 수업에는 필수 활동이 하나 이상 있음", () => {
  for (const lesson of [...LESSONS, NO_QUIZ_SAMPLE_LESSON, NO_PRACTICE_SAMPLE_LESSON]) {
    const progress = progressFor(lesson, emptyWork(lesson));
    expect(stagesOf(lesson).reduce((sum, stage) => sum + progress[stage].total, 0), lesson.id).toBeGreaterThan(0);
  }
});

test("없는 단계는 진도에서 빠지고, 있는 단계를 모두 끝내야 완료", () => {
  const solved = { conceptSolved: ["algorithm", "sequence"], quizSolved: ["q1", "q2", "q3"], updatedAt: 1 };
  const noPractice = progressFor(NO_PRACTICE_SAMPLE_LESSON, { ...solved, submission: null });
  expect(noPractice.practice).toMatchObject({ completed: 0, total: 0 });
  expect(noPractice.status).toBe("completed");
  expect(progressFor(NO_PRACTICE_SAMPLE_LESSON, { ...solved, quizSolved: ["q1"], submission: null }).status).toBe("in-progress");
  // A stray submission cannot stand in for a stage the lesson lacks.
  expect(progressFor(NO_PRACTICE_SAMPLE_LESSON, { conceptSolved: [], quizSolved: [], updatedAt: 1, submission: { id: "x" } }).practice.completed).toBe(0);
  const noQuiz = progressFor(NO_QUIZ_SAMPLE_LESSON, { ...solved, quizSolved: [], submission: { id: "x" } });
  expect(noQuiz.quiz).toMatchObject({ completed: 0, total: 0 });
  expect(noQuiz.status).toBe("completed");
  expect(progressFor(NO_QUIZ_SAMPLE_LESSON, { ...solved, quizSolved: [], submission: null }).status).toBe("in-progress");
  expect(progressFor(NO_QUIZ_SAMPLE_LESSON, null).status).toBe("not-started");
});

test("수행평가가 골라 읽는 필드만으로 낸 진도는 기록 전체로 낸 진도와 같음", () => {
  // What the assessment keeps of a work document: the solved answers, the submission and each counted mission's submission.
  for (const lesson of RELEASED_LESSONS) {
    const missionIds = lesson.practice.type === "programming" ? requiredMissionsFor(lesson.id).map((mission) => mission.id) : lesson.practice.type === "flowchart" ? reviewMissionIds : [];
    const full = { conceptSolved: lesson.concepts.map((concept) => concept.id), quizSolved: lesson.quiz.map((question) => question.id), updatedAt: 1, submission: { id: "s", order: [], submittedAt: 1 }, missions: Object.fromEntries(missionIds.map((id) => [id, { submission: { id }, validation: { passed: true } }])) };
    const masked = { conceptSolved: full.conceptSolved, quizSolved: full.quizSolved, updatedAt: null, submission: { id: "s" }, missions: Object.fromEntries(missionIds.map((id) => [id, { submission: { id } }])) };
    const { concept, quiz, practice } = progressFor(lesson, full);
    expect(progressFor(lesson, masked), lesson.id).toMatchObject({ concept, quiz, practice });
    expect(practice.completed, lesson.id).toBe(practice.total);
    expect(practice.total, lesson.id).toBe(missionIds.length || 1);
  }
});

test("강좌 카드: 열린 수업만 세고, 지금 배우는 강좌가 맨 앞이며 이어갈 수업을 고름", async () => {
  const { courseProgress } = await import("../src/lib/classroom/course-progress");
  const curriculum = curriculumFor(2027), all = lessonsFor(curriculum);
  const open = (...ids: string[]) => all.filter((lesson) => ids.includes(lesson.id));
  const finished = (id: string, updatedAt = 1) => {
    const lesson = findLesson(id)!, missionIds = lesson.practice.type === "programming" ? requiredMissionsFor(id).map((mission) => mission.id) : lesson.practice.type === "flowchart" ? reviewMissionIds : [];
    return { ...emptyWork(lesson), conceptSolved: lesson.concepts.map((concept) => concept.id), quizSolved: lesson.quiz.map((question) => question.id), updatedAt, submission: { id: "s", order: [], submittedAt: 1 }, missions: Object.fromEntries(missionIds.map((id) => [id, { submission: { id }, validation: null }])) } as never;
  };
  const started = (id: string, updatedAt: number) => ({ ...emptyWork(findLesson(id)!), conceptSolved: [findLesson(id)!.concepts[0].id], updatedAt });
  // Nothing open: no course, no card.
  expect(courseProgress(curriculum, [], {}, null, 1)).toEqual({ current: null, courses: [] });
  expect(courseProgress(curriculum, open("review-festival"), {}, "review-festival", 1).courses).toEqual([]);

  const lessons = open("review-abstraction", "review-sandwich", "programming-13", "conditionals", "loops", "review-festival");
  const work = { "review-abstraction": finished("review-abstraction"), "programming-13": finished("programming-13"), conditionals: started("conditionals", 50), loops: started("loops", 90) };
  const first = courseProgress(curriculum, lessons, work, "conditionals", 1);
  expect(first.courses.map((item) => [item.course.id, item.lessons.length, item.done, item.past])).toEqual([["programming", 3, 1, false], ["algorithm", 2, 1, false]]);
  expect(first.current).toBe(first.courses[0]);
  // This lesson while unfinished; a closed lesson of the course is not counted at all.
  expect(first.courses[0].next.id).toBe("conditionals");
  expect(first.courses[0].allDone).toBe(false);
  expect(first.courses[1]).toMatchObject({ percent: 50, allDone: false });
  expect(first.courses[1].next.id).toBe("review-sandwich");
  // Without this lesson in the course: the unfinished lesson saved last.
  expect(courseProgress(curriculum, lessons, work, "review-abstraction", 1).courses.map((item) => [item.course.id, item.next.id])).toEqual([["algorithm", "review-sandwich"], ["programming", "loops"]]);
  // No lesson set, or an optional review: the latest course with an open lesson.
  expect(courseProgress(curriculum, lessons, work, null, 1).current!.course.id).toBe("programming");
  expect(courseProgress(curriculum, lessons, work, "review-festival", 1).current!.course.id).toBe("programming");
  // The second term folds first-term courses away, but never the one being learned.
  expect(courseProgress(curriculum, lessons, work, "conditionals", 2).courses.map((item) => item.past)).toEqual([false, true]);
  expect(courseProgress(curriculum, lessons, work, "review-sandwich", 2).courses.map((item) => [item.course.id, item.past])).toEqual([["algorithm", false], ["programming", false]]);
  // Every open lesson finished: 100 and the last lesson to look over.
  const done = courseProgress(curriculum, open("review-abstraction", "programming-13"), work, "programming-13", 1);
  expect(done.courses.map((item) => [item.percent, item.allDone, item.next.id, item.done])).toEqual([[100, true, "programming-13", 1], [100, true, "review-abstraction", 1]]);
  // The 2026 edition adds its stages up, as its dashboard ring does.
  const old = courseProgress(curriculumFor(2026), lessonsFor(curriculumFor(2026)).filter((lesson) => ["programming-13", "conditionals", "review-abstraction"].includes(lesson.id)), work, "conditionals", 2);
  expect(old.courses.map((item) => [item.course.id, item.lessons.length, item.past])).toEqual([["programming", 2, false]]);
});
