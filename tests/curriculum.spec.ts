import { expect, test, type APIRequestContext, type Download } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { FieldValue } from "firebase-admin/firestore";
import { testEnv } from "../scripts/local-test-env.mjs";
import { scoreOn } from "../src/lib/classroom/assessment";
import { RELEASED_LESSONS, findLesson } from "../src/lib/classroom/catalog";
import { lessonMeanPercent } from "../src/lib/classroom/curriculum";
import { requiredMissionsFor } from "../src/lib/classroom/programming-entry";
import { emptyWork, progressFor } from "../src/lib/classroom/progress";
import { reviewMissionIds } from "../src/lib/classroom/review/project";
import { passwordDigest } from "../src/lib/server/temporary-password.mjs";
import { auth, clearLoginLimit, db, headers, initialPassword, localOnly, loginStudent, readyStudent, readyTeacher, studentPassword } from "./emulator";

// The curriculum edition follows the class's school year: 2026 keeps its two assessments and lesson cards, 2027 has
// courses. These tests prepare 2027 beside 2026 and put the emulator back as every other spec expects it.
const years = "/api/classroom/school-years";
const settings = db.collection("csSettings").doc("school");
const uid = "student-2027-20101", classId = "2027-2-1", studentId = "20101";
const opened = ["review-abstraction", "review-sandwich", "programming-13", "conditionals", "review-festival"];
const revision = async (teacher: APIRequestContext) => (await (await teacher.get(years)).json()).revision as number;
async function restore(request: APIRequestContext) {
  await localOnly(request);
  if ((await settings.get()).exists) {
    await readyTeacher(request); expect((await request.post(`${years}/active`, { headers, data: { revision: await revision(request), year: 2026 } })).status()).toBe(200);
  }
  await settings.delete();
  const teacher = await auth.getUserByEmail(testEnv.CS_TEACHER_EMAILS).catch(() => null);
  if (teacher) await db.collection("csAccounts").doc(teacher.uid).update({ viewYear: FieldValue.delete() }).catch(() => undefined);
  for (const staff of (await db.collection("csAccounts").where("role", "in", ["teacher", "instructor"]).get()).docs) await staff.ref.update({ classIds: (staff.data().classIds as string[]).filter((id) => !/^\d{4}-/.test(id)) });
  await auth.deleteUser(uid).catch(() => undefined);
  for (const work of (await db.collection("csWork").where("uid", "==", uid).get()).docs) await work.ref.delete();
  await db.collection("csAccounts").doc(uid).delete();
  await clearLoginLimit(uid);
  for (let classroom = 1; classroom <= 3; classroom++) for (const name of ["csClasses", "csExcusedAbsences", "csFirstEntry", "csSchedules"]) await db.collection(name).doc(`2027-2-${classroom}`).delete();
  await db.collection("csExcusedAbsences").doc("2-1").delete();
  await db.collection("csAssessmentScales").doc("2027").delete();
  await clearLoginLimit("instructor");
  for (const id of ["sample-no-quiz", "sample-no-practice"]) await db.collection("csWork").doc(`student-20101__${id}`).delete();
}

async function workbook(download: Download): Promise<{ names: string[]; sheets: string[][][] }> {
  const text = (await readFile((await download.path())!)).toString("utf8");
  expect(text.startsWith("PK")).toBe(true);
  const plain = (value = "") => value.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&amp;", "&");
  return {
    names: [...text.matchAll(/<sheet name="([^"]*)"/g)].map((match) => plain(match[1])),
    sheets: [...text.matchAll(/<sheetData>(.*?)<\/sheetData>/g)].map((sheet) => [...sheet[1].matchAll(/<row [^>]*>(.*?)<\/row>/g)]
      .map((row) => [...row[1].matchAll(/<c [^>]*?(?:\/>|>(?:<v>(.*?)<\/v>|<is><t[^>]*>(.*?)<\/t><\/is>)<\/c>)/g)].map((cell) => plain(cell[1] ?? cell[2])))),
  };
}
test.beforeEach(async ({ request }) => { await restore(request); });
test.afterEach(async ({ request }) => { await restore(request); });

// A finished record of a lesson, as the server would have stored it.
function finished(lessonId: string) {
  const lesson = findLesson(lessonId)!, missionIds = lesson.practice.type === "programming" ? requiredMissionsFor(lessonId).map((mission) => mission.id) : lesson.practice.type === "flowchart" ? reviewMissionIds : [];
  return { ...emptyWork(lesson), revision: 3, updatedAt: 1_800_000_000_000, conceptSolved: lesson.concepts.map((concept) => concept.id), quizSolved: lesson.quiz.map((question) => question.id), quizRoundGraded: true, submission: { id: "done", order: [], submittedAt: 1, firstSubmittedAt: 1 }, missions: Object.fromEntries(missionIds.map((id) => [id, { validation: null, submission: { id, order: [], submittedAt: 1, firstSubmittedAt: 1 } }])) };
}
async function prepare2027(teacher: APIRequestContext) {
  await readyTeacher(teacher);
  expect((await teacher.post(years, { headers, data: { revision: await revision(teacher), year: 2027, grade: 2, classCount: 3, maxNumber: 30 } })).status()).toBe(200);
  expect((await teacher.post(`${years}/active`, { headers, data: { revision: await revision(teacher), year: 2027 } })).status()).toBe(200);
  await auth.createUser({ uid, email: "s-2027-20101@cs-class.invalid", password: initialPassword });
  await db.collection("csAccounts").doc(uid).set({ uid, role: "student", studentId, classId, classIds: [], year: 2027, mustChangePassword: true, temporaryPassword: { hash: passwordDigest(initialPassword), expiresAt: Date.now() + 30 * 60_000 }, disabled: false, authVersion: 0, authBusy: null, session: null });
  await db.collection("csClasses").doc(classId).update({ openedLessonIds: opened, currentLessonId: "conditionals", revision: 1 });
  const conditionals = findLesson("conditionals")!;
  const started = { ...emptyWork(conditionals), revision: 1, updatedAt: 1_800_000_000_000, conceptSolved: [conditionals.concepts[0].id] };
  for (const [lessonId, work] of [["review-abstraction", finished("review-abstraction")], ["programming-13", finished("programming-13")], ["conditionals", started]] as const) await db.collection("csWork").doc(`${uid}__${lessonId}`).set({ ...work, uid, classId });
  // The course's progress by the rule itself: programming-13 done and conditionals with one concept solved.
  return lessonMeanPercent([progressFor(findLesson("programming-13")!, finished("programming-13")), progressFor(conditionals, started)])!;
}

test("2027학년도 학생은 강좌 카드와 강좌별 수업 목록을 보고, 복습이던 수업을 정규 수업으로 배움", async ({ page, request }) => {
  const programming = await prepare2027(request);
  expect(programming).toBeGreaterThan(50); expect(programming).toBeLessThan(100);
  expect((await loginStudent(page.request, initialPassword, studentId)).status()).toBe(200);
  expect((await page.request.post("/api/auth/password", { headers, data: { password: studentPassword } })).status()).toBe(200);
  const data = await (await page.request.get("/api/classroom/student")).json();
  expect(data).toMatchObject({ curriculum: "2027", term: 1 });
  expect(data.lessons.map((lesson: { id: string; mode?: string }) => [lesson.id, lesson.mode ?? "regular"])).toEqual([["review-abstraction", "regular"], ["review-sandwich", "regular"], ["programming-13", "regular"], ["conditionals", "regular"], ["review-festival", "review"]]);
  expect((await (await page.request.get("/api/classroom/student/class")).json()).curriculum).toBe("2027");

  await page.goto("/student");
  const overview = page.getByRole("region", { name: "지금 배우는 강좌" });
  await expect(overview.getByText("프로그래밍", { exact: true })).toBeVisible();
  await expect(overview.getByRole("img", { name: `프로그래밍 강좌 진도 ${programming}%` })).toBeVisible();
  await expect(overview.getByText("수업 1/2개 완료")).toBeVisible();
  await expect(page.getByRole("heading", { name: "나의 학습 진도" })).toHaveCount(0);
  const courses = page.getByRole("region", { name: "강좌별 학습 진도" });
  await expect(courses.getByRole("article")).toHaveCount(2);
  const first = courses.getByRole("article", { name: "프로그래밍" }), second = courses.getByRole("article", { name: "알고리즘" });
  await expect(courses.getByRole("article").first()).toHaveAccessibleName("프로그래밍");
  await expect(first).toContainText("지금");
  await expect(first).toContainText(`강좌 진도율 ${programming}%`);
  await expect(first).toContainText("이어갈 수업: 조건에 따라 달라지는 프로그램");
  await expect(first).toContainText("남은 활동:");
  await expect(first.getByRole("link")).toHaveText("이어하기");
  await expect(second).toContainText("수업 1/2개 완료");
  await expect(second).toContainText("강좌 진도율 50%");
  await expect(second).toContainText("이어갈 수업: 알고리즘 설계");
  await expect(second.getByRole("link")).toHaveText("시작하기");
  await expect(second.getByRole("link")).toHaveAttribute("href", "/classroom/review-sandwich?from=dashboard");
  // December of the year before is the first term, so nothing is folded away yet.
  await expect(courses.getByText(/지난 학기 강좌/)).toHaveCount(0);
  await expect(courses.getByRole("link", { name: "선택 복습 수업 둘러보기" })).toBeVisible();

  await page.goto("/student/lessons");
  const library = page.locator("#opened-lessons");
  await expect(library.getByRole("heading", { level: 3 })).toHaveText([`프로그래밍수업 1/2개 완료 · ${programming}%`, "알고리즘수업 1/2개 완료 · 50%", "선택 복습"]);
  // Inside a course the newest lesson comes first, as in the list without courses.
  await expect(library.getByRole("heading", { level: 4 })).toHaveText(["조건에 따라 달라지는 프로그램", "프로그래밍의 기초", "알고리즘 설계", "문제 추상화", "내일, 축제에서 만나"]);
  const abstraction = library.getByRole("article", { name: "문제 추상화" });
  await expect(abstraction).toContainText("완료");
  await expect(abstraction).not.toContainText("복습 수업");
  await expect(abstraction).not.toContainText("성적에 반영하지 않아요");
  // The course line keeps counting every open lesson while the filter hides the finished ones.
  await page.getByRole("group", { name: "열린 수업 필터" }).getByRole("button", { name: "미완료" }).click();
  await expect(library.getByRole("heading", { level: 3 }).first()).toHaveText(`프로그래밍수업 1/2개 완료 · ${programming}%`);
  await expect(library.getByRole("article", { name: "문제 추상화" })).toHaveCount(0);

  // The practice of a review turned regular lesson speaks of a submission record, not of an ungraded review.
  // The pages of the dev server keep their own memory of the operating year (as another server would), and a test
  // before this one may have left 2026 there: the student of the year that operates is let in all the same.
  await page.goto("/classroom/review-sandwich?from=lessons");
  await page.getByRole("tab", { name: /실습/ }).click();
  await expect(page.getByRole("heading", { name: "검증하고 제출해요" })).toBeVisible();
  await expect(page.getByText("이 활동은 성적에 반영하지 않아요.")).toHaveCount(0);
});

test("2027학년도 수행평가는 강좌별로 수업 평균 진도율을 내고 배점이 없으며, 2026학년도 반은 예전 구분 그대로", async ({ page, playwright }) => {
  const excuse = (target: string, lessonId: string, revisionNumber = 0) => page.request.post(`/api/classroom/assessment/${target}/excused`, { headers, data: { revision: revisionNumber, changes: [{ uid, lessonId, excused: true }], reason: "illness", memo: "" } });
  // While 2026 operates its own classes can be written, and a review stays outside its grades. The class is settled
  // before the lesson: someone signed out, or without the class, is not told which lessons the edition counts.
  await readyTeacher(page.request);
  const refused = await excuse("2-1", "review-abstraction");
  expect(refused.status()).toBe(400); expect((await refused.json()).code).toBe("INVALID_LESSON");
  const stranger = await playwright.request.newContext({ baseURL: "http://localhost:3000" });
  expect((await stranger.post("/api/classroom/assessment/2-1/excused", { headers, data: { revision: 0, changes: [{ uid, lessonId: "review-abstraction", excused: true }], reason: null, memo: "" } })).status()).toBe(401);
  await stranger.dispose();

  const programming = await prepare2027(page.request);
  const assessment = (query: string) => page.request.get(`/api/classroom/assessment?${query}`);
  const first = await (await assessment(`classId=${classId}`)).json();
  expect(first.curriculum).toBe("2027");
  expect(first.lessons.map((lesson: { id: string }) => lesson.id)).toEqual(["review-abstraction", "review-sandwich", "review-flowchart", "programming-13", "conditionals", "loops", "functions", "brick-breaker", "hamster-robot", "hamster-board", "hamster-line", "hamster-pet"]);
  expect((await assessment(`classId=${classId}&lessons=review-festival`)).status()).toBe(400);
  const report = (await (await assessment(`classId=${classId}&lessons=review-abstraction,review-sandwich,review-flowchart,programming-13,conditionals`)).json()).report;
  // The flowchart practice counts four missions, which the narrowed read has to fetch too.
  expect(report.rows[0].progress["review-flowchart"].practice).toMatchObject({ completed: 0, total: 4 });
  expect(report.rows[0].progress["review-abstraction"].practice).toMatchObject({ completed: 1, total: 1 });
  await db.collection("csWork").doc(`${uid}__review-flowchart`).set({ ...finished("review-flowchart"), uid, classId });
  expect((await (await assessment(`classId=${classId}&lessons=review-flowchart`)).json()).report.rows[0].progress["review-flowchart"].practice).toMatchObject({ completed: 4, total: 4 });
  await db.collection("csWork").doc(`${uid}__review-flowchart`).delete();
  // A lesson that is regular in this class's school year can be excused; the optional review cannot.
  expect((await excuse(classId, "review-festival")).status()).toBe(400);
  expect((await excuse(classId, "review-sandwich")).status()).toBe(200);
  expect((await page.request.post(`/api/classroom/assessment/${classId}/excused`, { headers, data: { revision: 1, changes: [{ uid, lessonId: "review-sandwich", excused: false }], reason: null, memo: "" } })).status()).toBe(200);

  await page.goto(`/teacher/assessment?classId=${classId}`);
  await expect(page.getByText("고른 수업마다 같은 비중으로 낸 강좌 진도율이에요. 배점은 아직 정하지 않아서 점수는 비워 두었어요.")).toBeVisible();
  const parts = page.getByRole("group", { name: "수행평가 구분" });
  await expect(parts.getByRole("button")).toHaveText(["알고리즘2개 선택", "프로그래밍2개 선택", "피지컬 컴퓨팅0개 선택"]);
  await expect(parts.getByRole("button", { name: /프로그래밍/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("지금 열린 수업 그대로예요. 인정결석이 없는 학생은 학생 화면의 강좌 진도율과 같아요.")).toBeVisible();
  await page.getByRole("button", { name: "진도율 불러오기" }).click();
  const table = page.getByRole("table", { name: "2학년 1반 수행평가 진도율" });
  await expect(table.getByRole("columnheader")).toHaveText(["학생", "강좌 진도율", "점수", "완료한 수업", "남은 활동"]);
  const row = table.getByRole("row").nth(1);
  await expect(row.getByRole("cell").nth(0)).toHaveText(`${programming}%`);
  await expect(row.getByRole("cell").nth(1)).toHaveText("—");
  await expect(row.getByRole("cell").nth(2)).toHaveText("1/2");
  await expect(page.getByRole("heading", { name: "학생별 강좌 진도율" })).toBeVisible();
  await parts.getByRole("button", { name: /알고리즘/ }).click();
  await expect(table.getByRole("row").nth(1).getByRole("cell").nth(0)).toHaveText("50%");
  // Taking a lesson out of the choice no longer matches what students see.
  await page.getByRole("checkbox", { name: /알고리즘 설계/ }).uncheck();
  await expect(page.getByText("지금 열린 수업과 다른 묶음이에요. 학생 화면은 열린 수업으로 계산해서 값이 다를 수 있어요.")).toBeVisible();

  // The lesson list of the class is grouped by course, without the courses that have no lesson yet.
  await page.goto(`/teacher/classes?classId=${classId}`);
  await page.getByRole("button", { name: "수업 관리", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("group").filter({ has: page.locator(":scope > legend") }).locator(":scope > legend")).toHaveText(["열린 수업", "알고리즘", "프로그래밍", "피지컬 컴퓨팅", "선택 복습"]);
  await expect(dialog.getByRole("group", { name: "알고리즘" }).getByRole("checkbox")).toHaveCount(3);
  await expect(dialog.getByRole("group", { name: "선택 복습" }).getByRole("checkbox")).toHaveCount(1);

  // A 2026 class, now a past year, keeps its edition: two assessments, reviews outside the grades.
  expect((await page.request.post(`${years}/view`, { headers, data: { year: 2026 } })).status()).toBe(200);
  const old = await (await assessment("classId=2-1")).json();
  expect(old.curriculum).toBe("2026");
  expect(old.lessons.map((lesson: { id: string }) => lesson.id)).toEqual(RELEASED_LESSONS.filter((lesson) => lesson.mode !== "review").map((lesson) => lesson.id));
  expect((await assessment("classId=2-1&lessons=review-abstraction")).status()).toBe(400);
  expect((await (await excuse("2-1", "review-abstraction")).json()).code).toBe("YEAR_READ_ONLY");
  const dashboard = await (await page.request.get("/api/classroom/teacher?classId=2-1")).json();
  expect(dashboard.curriculum).toBe("2026");
  expect(dashboard.lessons.map((lesson: { id: string; mode?: string }) => [lesson.id, lesson.mode])).toEqual(RELEASED_LESSONS.map((lesson) => [lesson.id, lesson.mode]));
  await page.goto("/teacher/assessment?classId=2-1");
  await expect(page.getByRole("tablist", { name: "수행평가 영역" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /배점/ })).toHaveCount(0);
  await expect(page.getByRole("group", { name: "수행평가 구분" }).getByRole("button")).toHaveText([/^프로그래밍/, /^피지컬 컴퓨팅/]);
  await expect(page.getByText("개념·퀴즈·실습을 1/3씩 반영한 전체 진행률로 점수를 계산해요. 프로그래밍은 40점 만점에 4%가 모자랄 때마다, 피지컬 컴퓨팅은 30점 만점에 5%가 모자랄 때마다 2점씩 내려가요(최저 8점·6점). 인정결석으로 뺀 수업은 그 학생의 계산에서 빠져요.")).toBeVisible();
});

test("2027학년도 수행평가는 포트폴리오·온라인 시험 탭을 나누고, 강좌별 배점을 저장·반영·삭제할 수 있음", async ({ page, browser, playwright }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });

  const scaleEndpoint = "/api/classroom/assessment/scales";
  const scalePayload = { year: 2027, revision: 0, courseId: "programming", scale: { max: 30, step: 5, deduct: 3, floor: 6 } };

  // 2026 operating year rejects scale edits with YEAR_LOCKED.
  await readyTeacher(page.request);
  const locked2026 = await page.request.post(scaleEndpoint, { headers, data: { year: 2026, revision: 0, courseId: "programming", scale: { max: 40, step: 4, deduct: 2, floor: 8 } } });
  expect(locked2026.status()).toBe(400); expect((await locked2026.json()).code).toBe("YEAR_LOCKED");

  const programming = await prepare2027(page.request);

  // Unauthenticated and instructor writes must be rejected.
  const stranger = await playwright.request.newContext({ baseURL: "http://localhost:3000" });
  expect((await stranger.post(scaleEndpoint, { headers, data: scalePayload })).status()).toBe(401);
  await stranger.dispose();

  const instructorContext = await browser.newContext({ baseURL: "http://localhost:3000" });
  try {
    expect((await instructorContext.request.post("/api/auth/login", { headers, data: { role: "instructor", studentId: "", password: testEnv.CS_TEST_INSTRUCTOR_PASSWORD } })).status()).toBe(200);
    const forbidden = await instructorContext.request.post(scaleEndpoint, { headers, data: scalePayload });
    expect(forbidden.status()).toBe(403); expect((await forbidden.json()).code).toBe("TEACHER_ONLY");
    expect((await page.request.post("/api/classroom/instructor-classes", { headers, data: { year: 2027, expected: [], classIds: [classId] } })).status()).toBe(200);

    // Invalid payloads return 400.
    for (const bad of [
      { year: 2027, revision: 0, courseId: "programming", scale: { max: 30, step: 5, deduct: 3, floor: 31 } },
      { year: 2027, revision: 0, courseId: "programming", scale: { max: 30, step: 5, deduct: 31, floor: 6 } },
      { year: 2027, revision: 0, courseId: "programming", scale: { max: 101, step: 5, deduct: 2, floor: 0 } },
      { year: 2027, revision: 0, courseId: "unknown-course", scale: { max: 30, step: 5, deduct: 2, floor: 6 } },
      { ...scalePayload, extra: true },
    ]) {
      expect((await page.request.post(scaleEndpoint, { headers, data: bad })).status()).toBe(400);
    }

    // Past year (2026) is locked and read-only.
    expect((await page.request.post(`${years}/view`, { headers, data: { year: 2026 } })).status()).toBe(200);
    const pastYear = await page.request.post(scaleEndpoint, { headers, data: { year: 2026, revision: 0, courseId: "programming", scale: { max: 40, step: 4, deduct: 2, floor: 8 } } });
    expect(pastYear.status()).toBe(403); expect((await pastYear.json()).code).toBe("YEAR_READ_ONLY");
    // Even if passed 2027 while viewing 2026, YEAR_READ_ONLY blocks writing.
    expect((await page.request.post(scaleEndpoint, { headers, data: scalePayload })).status()).toBe(403);
    expect((await page.request.post(`${years}/view`, { headers, data: { year: 2027 } })).status()).toBe(200);

    // Open 2027 assessment page and verify tabs & portfolio state preservation.
    await page.goto(`/teacher/assessment?classId=${classId}`);
    const tabs = page.getByRole("tablist", { name: "수행평가 영역" });
    const portfolioTab = tabs.getByRole("tab", { name: "포트폴리오 (강좌별)" });
    const examTab = tabs.getByRole("tab", { name: "온라인 시험 (회차별)" });
    await expect(portfolioTab).toHaveAttribute("aria-selected", "true");
    await expect(examTab).toHaveAttribute("aria-selected", "false");

    await page.getByRole("button", { name: "진도율 불러오기" }).click();
    const table = page.getByRole("table", { name: "2학년 1반 수행평가 진도율" });
    await expect(table.getByRole("row").nth(1).getByRole("cell").nth(1)).toHaveText("—");

    await portfolioTab.focus();
    await page.keyboard.press("ArrowRight");
    await expect(examTab).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("heading", { name: "온라인 시험 (회차별) 기능은 준비 중이에요." })).toBeVisible();
    await page.keyboard.press("ArrowLeft");
    await expect(portfolioTab).toHaveAttribute("aria-selected", "true");
    await expect(table).toBeVisible();

    // Configure scale via UI dialog and check live preview & in-place recalculation.
    await page.getByRole("button", { name: "배점 설정" }).click();
    const dialog = page.getByRole("dialog", { name: "프로그래밍 배점 설정" });
    await dialog.getByLabel(/만점/).fill("30");
    await dialog.getByLabel(/감점 기준 구간/).fill("5");
    await dialog.getByLabel(/구간당 감점/).fill("3");
    // The message names one field, and only that field is marked as wrong.
    await dialog.getByLabel(/최저점/).fill("31");
    await expect(dialog.getByLabel(/최저점/)).toHaveAccessibleDescription("최저점은 만점(30점)보다 클 수 없어요.");
    await expect(dialog.locator("[aria-invalid]")).toHaveCount(1);
    await dialog.getByLabel(/최저점/).fill("6");
    await expect(dialog.locator("[aria-invalid]")).toHaveCount(0);
    await expect(dialog.getByText("100%", { exact: true }).locator("..")).toContainText("30점");
    await expect(dialog.getByText("99%", { exact: true }).locator("..")).toContainText("27점");
    await expect(dialog.getByText("0%", { exact: true }).locator("..")).toContainText("6점");
    await dialog.getByRole("button", { name: "배점 저장" }).click();
    await expect(dialog).toHaveCount(0);

    const expectedScore = scoreOn(programming, { max: 30, step: 5, deduct: 3, floor: 6 });
    await expect(page.getByText("30점 만점 · 5% 모자랄 때마다 3점 감점 · 최저 6점")).toBeVisible();
    await expect(page.getByText("100% (30점)")).toBeVisible();
    await expect(table.getByRole("row").nth(1).getByRole("cell").nth(1)).toHaveText(`${expectedScore}점`);

    // Excel export reflects configured scale.
    const downloading = page.waitForEvent("download");
    await page.getByRole("button", { name: "엑셀 내려받기" }).click();
    const book = await workbook(await downloading);
    const progSheetIndex = book.names.indexOf("프로그래밍");
    expect(progSheetIndex).toBeGreaterThan(-1);
    expect(book.sheets[progSheetIndex][0][0]).toContain("30점 만점");
    expect(book.sheets[progSheetIndex][3][4]).toBe(String(expectedScore));

    // Reload preserves saved scale, and API checks revision conflict & idempotency.
    await page.reload();
    await expect(page.getByText("30점 만점 · 5% 모자랄 때마다 3점 감점 · 최저 6점")).toBeVisible();
    await expect(page.getByRole("button", { name: "배점 수정" })).toBeVisible();
    await page.getByRole("button", { name: "진도율 불러오기" }).click();
    await expect(table.getByRole("row").nth(1).getByRole("cell").nth(1)).toHaveText(`${expectedScore}점`);
    // Idempotent retry keeps revision 1, while a different value with stale revision returns 409.
    const idempotent = await page.request.post(scaleEndpoint, { headers, data: scalePayload });
    expect(idempotent.status()).toBe(200);
    expect((await idempotent.json()).revision).toBe(1);
    const conflict = await page.request.post(scaleEndpoint, { headers, data: { year: 2027, revision: 0, courseId: "programming", scale: { max: 40, step: 4, deduct: 2, floor: 8 } } });
    expect(conflict.status()).toBe(409); expect((await conflict.json()).code).toBe("REVISION_CONFLICT");

    // Instructor sees saved scale & score in read-only mode.
    const instructorPage = await instructorContext.newPage();
    // Before anything has loaded, a 2027 class may not be told the 2026 score rule.
    await instructorPage.route("**/api/classroom/assessment?*", route => route.fulfill({ status: 503, json: { message: "합성 조회 실패" } }));
    await instructorPage.goto(`/teacher/assessment?classId=${classId}`);
    await expect(instructorPage.getByRole("alert").filter({ hasText: "합성 조회 실패" })).toBeVisible();
    await expect(instructorPage.locator("h1 + p")).toContainText("강좌 진도율이에요.");
    await expect(instructorPage.locator("h1 + p")).not.toContainText("점 만점");
    await instructorPage.unroute("**/api/classroom/assessment?*");
    await instructorPage.goto(`/teacher/assessment?classId=${classId}`);
    await expect(instructorPage.getByText("30점 만점 · 5% 모자랄 때마다 3점 감점 · 최저 6점")).toBeVisible();
    await expect(instructorPage.getByText("배점은 선생님 계정에서 정해요.")).toBeVisible();
    await expect(instructorPage.getByRole("button", { name: /배점/ })).toHaveCount(0);
    await instructorPage.getByRole("button", { name: "진도율 불러오기" }).click();
    await expect(instructorPage.getByRole("table", { name: "2학년 1반 수행평가 진도율" }).getByRole("row").nth(1).getByRole("cell").nth(1)).toHaveText(`${expectedScore}점`);
    await instructorPage.close();

    // Responsive check across 320, 390, 768, 1280px including dialog and exam tab.
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `portfolio ${width}px`).toBe(true);
    }
    await page.getByRole("button", { name: "배점 수정" }).click();
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `scale dialog ${width}px`).toBe(true);
    }
    // Clear scale via UI button and verify in-place table update without reloading student works.
    const clearing = page.getByRole("alertdialog", { name: "프로그래밍 배점을 비울까요?" });
    await page.getByRole("button", { name: "배점 비우기" }).click();
    await expect(clearing.getByRole("button", { name: "취소" })).toBeFocused();
    await clearing.getByRole("button", { name: "취소" }).click();
    await expect(clearing).toHaveCount(0);
    await expect(page.getByText("30점 만점 · 5% 모자랄 때마다 3점 감점 · 최저 6점")).toBeVisible();
    await page.getByRole("button", { name: "배점 비우기" }).click();
    await clearing.getByRole("button", { name: "모든 반에서 비우기" }).click();
    await expect(page.getByText("미정 · 점수는 비워 두어요.")).toBeVisible();
    await expect(table.getByRole("row").nth(1).getByRole("cell").nth(1)).toHaveText("—");
    await examTab.click();
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `exam tab ${width}px`).toBe(true);
    }
  } finally {
    await instructorContext.close();
  }
  expect(errors).toEqual([]);
});

test("두 단계 수업은 있는 단계만 보여 주고, 없는 단계의 저장과 실습 요청을 바로잡거나 거절", async ({ page }) => {
  await readyStudent(page.request);
  await db.collection("csClasses").doc("2-1").update({ openedLessonIds: ["sequence-lab", "sample-no-quiz", "sample-no-practice"] });
  // Without a quiz: the concepts lead straight to the practice.
  await page.goto("/classroom/sample-no-quiz");
  const tabs = page.getByRole("tablist", { name: "수업 단계" });
  await expect(tabs.getByRole("tab")).toHaveText([/^개념/, /^실습/]);
  const work = await (await page.request.get("/api/classroom/work/sample-no-quiz")).json();
  expect(work.draft.stage).toBe("concept");
  // A stage the lesson lacks is stored as its first stage instead of being refused.
  const saved = await page.request.post("/api/classroom/work/sample-no-quiz", { headers, data: { revision: work.revision, draft: { ...work.draft, stage: "quiz", conceptAnswers: { algorithm: "clear", sequence: "save" } } } });
  expect(saved.status()).toBe(200);
  let current = await saved.json();
  expect(current.draft.stage).toBe("concept");
  for (const conceptId of ["algorithm", "sequence"]) current = await (await page.request.post("/api/classroom/work/sample-no-quiz/action", { headers, data: { revision: current.revision, action: { type: "check-concept", conceptId } } })).json();
  expect(current.conceptSolved).toEqual(["algorithm", "sequence"]);
  await page.reload();
  await expect(tabs.getByRole("tab", { name: /개념/ })).toHaveAttribute("aria-selected", "false");
  await expect(tabs.getByRole("tab", { name: /실습/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: "개념 돌아보기" })).toBeVisible();
  await tabs.getByRole("tab", { name: /개념/ }).click();
  await page.getByRole("button", { name: "다음 개념" }).click();
  await page.getByRole("button", { name: "실습으로 이동" }).click();
  await expect(tabs.getByRole("tab", { name: /실습/ })).toHaveAttribute("aria-selected", "true");

  // Without a practice: concepts and quiz finish the lesson, and practice requests are refused.
  await page.goto("/classroom/sample-no-practice");
  await expect(tabs.getByRole("tab")).toHaveText([/^개념/, /^퀴즈/]);
  let other = await (await page.request.get("/api/classroom/work/sample-no-practice")).json();
  for (const type of ["validate-practice", "submit-practice"]) {
    const refused = await page.request.post("/api/classroom/work/sample-no-practice/action", { headers, data: { revision: other.revision, action: { type } } });
    expect(refused.status()).toBe(400); expect((await refused.json()).code).toBe("NO_PRACTICE");
  }
  other = await (await page.request.post("/api/classroom/work/sample-no-practice", { headers, data: { revision: other.revision, draft: { ...other.draft, stage: "practice", conceptAnswers: { algorithm: "clear", sequence: "save" }, quizAnswers: { q1: "a", q2: "b", q3: "c" } } } })).json();
  expect(other.draft.stage).toBe("concept");
  for (const action of [{ type: "check-concept", conceptId: "algorithm" }, { type: "check-concept", conceptId: "sequence" }, { type: "grade-quiz" }]) other = await (await page.request.post("/api/classroom/work/sample-no-practice/action", { headers, data: { revision: other.revision, action } })).json();
  expect(other.quizSolved).toEqual(["q1", "q2", "q3"]);
  await page.reload();
  await expect(page.getByText("이 수업은 완료했어요.")).toBeVisible();
  await tabs.getByRole("tab", { name: /퀴즈/ }).click();
  await expect(page.getByRole("button", { name: /실습/ })).toHaveCount(0);
  // The three-stage lesson beside them keeps its three tabs.
  await page.goto("/classroom/sequence-lab");
  await expect(tabs.getByRole("tab")).toHaveText([/^개념/, /^퀴즈/, /^실습/]);
});
