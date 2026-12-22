import { type Download, expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import type { DocumentSnapshot } from "firebase-admin/firestore";
import { assessmentPart } from "../src/lib/classroom/assessment";
import { RELEASED_LESSONS } from "../src/lib/classroom/catalog";
import { requiredMissionsFor } from "../src/lib/classroom/programming-entry";
import { emptyWork } from "../src/lib/classroom/progress";
import type { Lesson, Work } from "../src/lib/classroom/types";
import { db, headers, localOnly, readyStudent, readyTeacher } from "./emulator";

// The workbook's parts are stored uncompressed, so sheet names and cell values can be read straight from the bytes.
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

// Class 2-6 has no seeded students and no other spec uses it.
const classRef = db.collection("csClasses").doc("2-6");
const regular = RELEASED_LESSONS.filter((lesson) => lesson.mode !== "review");
const [first, second, closed] = regular;
const students = [
  { uid: "assessment-a", studentId: "20601", nickname: "다해냄" },
  { uid: "assessment-b", studentId: "20602", nickname: "=SUM(1)" },
  { uid: "assessment-c", studentId: "20603" },
];
// Listed students only: one taken off the list and one trial account must not count.
const unlisted = [{ uid: "assessment-off", studentId: "20604", disabled: true }, { uid: "assessment-trial", studentId: "20699", disabled: false }];
const workIds = [...students, ...unlisted].flatMap((student) => regular.map((lesson) => `${student.uid}__${lesson.id}`));
let originalClass: DocumentSnapshot;

function work(lesson: Lesson, { practice }: { practice: boolean }): Work {
  const value = emptyWork(lesson);
  value.updatedAt = 1000;
  value.conceptSolved = lesson.concepts.map((item) => item.id);
  value.quizSolved = lesson.quiz.map((item) => item.id);
  if (practice) value.missions = Object.fromEntries(requiredMissionsFor(lesson.id).map((mission) => [mission.id, { validation: null, submission: { id: `submission-${mission.id}`, order: [], entryProject: null, submittedAt: 1000 } }]));
  return value;
}

test.beforeEach(async ({ request }) => {
  await localOnly(request);
  originalClass = await classRef.get();
  await classRef.set({ id: "2-6", name: "2학년 6반", revision: 0, currentLessonId: first.id, openedLessonIds: [first.id, second.id] });
  for (const student of [...students.map((value) => ({ ...value, disabled: false })), ...unlisted]) {
    await db.collection("csAccounts").doc(student.uid).set({ uid: student.uid, role: "student", studentId: student.studentId, classId: "2-6", classIds: [], ...("nickname" in student ? { nickname: student.nickname } : {}), mustChangePassword: false, disabled: student.disabled, authVersion: 0, authBusy: null, session: null });
  }
  // a finishes everything; b does concepts and quizzes but no practice; c has no work at all.
  for (const lesson of [first, second, closed]) {
    await db.collection("csWork").doc(`assessment-a__${lesson.id}`).set({ ...work(lesson, { practice: true }), uid: "assessment-a", classId: "2-6" });
    await db.collection("csWork").doc(`assessment-b__${lesson.id}`).set({ ...work(lesson, { practice: false }), uid: "assessment-b", classId: "2-6" });
    await db.collection("csWork").doc(`assessment-off__${lesson.id}`).set({ ...work(lesson, { practice: true }), uid: "assessment-off", classId: "2-6" });
  }
});

test.afterEach(async () => {
  if (originalClass.exists) await classRef.set(originalClass.data()!); else await classRef.delete();
  await db.collection("csExcusedAbsences").doc("2-6").delete();
  await db.collection("csAccounts").doc("assessment-elsewhere").delete();
  for (const student of [...students, ...unlisted]) await db.collection("csAccounts").doc(student.uid).delete();
  for (const id of workIds) await db.collection("csWork").doc(id).delete();
});

test("수행평가: 고른 수업만 읽어 1/3 진행률·점수를 보이고 이름을 가린 채 엑셀 파일로 내려받음", async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await readyTeacher(page.request);
  const opening = page.waitForResponse((response) => response.url().includes("/api/classroom/assessment"));
  await page.goto("/teacher/assessment?classId=2-6");
  await expect(page.getByText(/2026학년도 평가 항목과 배점/)).toBeVisible();
  // Opening the page reads no student work.
  expect((await (await opening).json()).report).toBeNull();
  await expect(page.getByRole("heading", { level: 1, name: "수행평가 진행률" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "교실 메뉴" }).getByRole("link", { name: "수행평가", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("checkbox", { name: `${first.title} 열림` })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: `${second.title} 열림` })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: `${closed.title} 닫힘` })).not.toBeChecked();
  await expect(page.getByRole("table")).toHaveCount(0);

  await page.getByRole("button", { name: "진행률 불러오기", exact: true }).click();
  const table = page.getByRole("table", { name: "2학년 6반 수행평가 진행률" });
  await expect(table.locator("tbody tr")).toHaveCount(3);
  await expect(page.getByText("3명 표시 · 전체 3명", { exact: true })).toBeVisible();
  // Names stay hidden until asked for.
  await expect(table).not.toContainText("20601");
  await expect(table).not.toContainText("다해냄");
  const row = (name: string) => table.getByRole("row", { name: new RegExp(`^${name} `) });
  await expect(row("학생 1").getByRole("cell")).toHaveText(["100%", "40점", /^\d+\/\d+$/, /^\d+\/\d+$/, /^\d+\/\d+$/, "없음"]);
  // Concepts and quizzes done without practice are two of three thirds.
  await expect(row("학생 2").getByRole("cell").nth(0)).toHaveText("66%");
  await expect(row("학생 2").getByRole("cell").nth(1)).toHaveText("22점");
  await expect(row("학생 2").getByRole("listitem")).toHaveText([`${first.title} · 실습 0/${requiredMissionsFor(first.id).length}`, `${second.title} · 실습 0/${requiredMissionsFor(second.id).length}`]);
  await expect(row("학생 3").getByRole("cell").nth(0)).toHaveText("0%");
  await expect(row("학생 3").getByRole("cell").nth(1)).toHaveText("8점");
  // An untouched lesson is one chip, not one per stage.
  await expect(row("학생 3").getByRole("listitem")).toHaveText([`${first.title} · 시작 전`, `${second.title} · 시작 전`]);

  await page.getByRole("checkbox", { name: "학번·닉네임 보기" }).check();
  await expect(row("20601").getByRole("rowheader")).toHaveText("20601다해냄");
  await page.getByRole("checkbox", { name: "100% 미만만" }).check();
  await expect(table.locator("tbody tr")).toHaveCount(2);
  await expect(page.getByText("2명 표시 · 전체 3명", { exact: true })).toBeVisible();

  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px에서 가로 넘침 없음`).toBe(true);
    // Scrolled sideways on a phone, each row still says whose it is.
    if (width === 390) expect(await table.evaluate(element => {
      const frame = element.parentElement!; frame.scrollLeft = 200;
      const moved = frame.scrollLeft, gap = element.querySelector("tbody th")!.getBoundingClientRect().left - frame.getBoundingClientRect().left;
      frame.scrollLeft = 0;
      return moved > 0 && Math.abs(gap) <= 2;
    })).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`assessment-${width}.png`), fullPage: true });
  }

  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "엑셀 내려받기" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^2026학년도-수행평가-진행률-2학년 6반-\d{12}\.xlsx$/);
  const book = await workbook(download);
  // Only the assessment with loaded lessons gets a sheet.
  expect(book.names).toEqual(["프로그래밍"]);
  const lines = book.sheets[0];
  expect(lines).toHaveLength(6);
  expect(lines[0][0]).toMatch(/^2026학년도 2학년 6반 · 프로그래밍 수행평가\(40점 만점\) · \d{4}-\d\d-\d\d \d\d:\d\d 기준$/);
  expect(lines[3].slice(0, 5)).toEqual(["2학년 6반", "20601", "다해냄", "100", "40"]);
  // A nickname that looks like a formula is stored as text.
  expect(lines[4].slice(0, 5)).toEqual(["2학년 6반", "20602", "=SUM(1)", "66", "22"]);
  expect(lines[5].slice(0, 5)).toEqual(["2학년 6반", "20603", "", "0", "8"]);

  // Changing the chosen lessons waits for an explicit reload.
  await page.getByRole("checkbox", { name: `${second.title} 열림` }).uncheck();
  await expect(page.getByText("고른 수업이 바뀌었어요. 다시 불러와야 표에 반영돼요.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "진행률 다시 불러오기", exact: true }).click();
  await expect(page.getByText(`${first.title} 기준이에요.`, { exact: true })).toBeVisible();
  await expect(row("20602").getByRole("listitem")).toHaveText([`${first.title} · 실습 0/${requiredMissionsFor(first.id).length}`]);
  expect(errors).toEqual([]);
});

test("수행평가 구분: 한 번 읽은 기록으로 프로그래밍과 피지컬 컴퓨팅을 따로 계산", async ({ page }) => {
  const robot = regular.find((lesson) => assessmentPart(lesson.id) === "physical")!;
  await classRef.update({ openedLessonIds: [first.id, robot.id] });
  await readyTeacher(page.request);
  await page.goto("/teacher/assessment?classId=2-6");
  const parts = page.getByRole("group", { name: "수행평가 구분" });
  // Starts on the assessment of the class's current lesson and lists only its lessons.
  await expect(parts.getByRole("button", { name: /^프로그래밍\s*1개 선택$/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("checkbox", { name: `${first.title} 열림` })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: `${robot.title} 열림` })).toHaveCount(0);
  await page.getByRole("button", { name: "진행률 불러오기", exact: true }).click();
  const row = page.getByRole("table", { name: "2학년 6반 수행평가 진행률" }).getByRole("row", { name: /^학생 1 / });
  await expect(row.getByRole("cell").nth(0)).toHaveText("100%");
  // Each assessment has its own scale: 40 points for programming, 30 for physical computing.
  await expect(row.getByRole("cell").nth(1)).toHaveText("40점");
  await expect(page.getByText("100% (40점)", { exact: true })).toBeVisible();

  let reads = 0;
  page.on("request", (request) => { if (request.url().includes("/api/classroom/assessment")) reads += 1; });
  await parts.getByRole("button", { name: /^피지컬 컴퓨팅\s*1개 선택$/ }).click();
  await expect(page.getByRole("checkbox", { name: `${robot.title} 열림` })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: `${first.title} 열림` })).toHaveCount(0);
  await expect(page.getByText(`${robot.title} 기준이에요.`, { exact: true })).toBeVisible();
  await expect(row.getByRole("cell").nth(0)).toHaveText("0%");
  await expect(row.getByRole("cell").nth(1)).toHaveText("6점");
  await expect(page.getByText("100% (30점)", { exact: true })).toBeVisible();
  await expect(row.getByRole("listitem")).toHaveText([`${robot.title} · 시작 전`]);
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "엑셀 내려받기" }).click();
  // One file carries both assessments as sheets, whichever one is on screen.
  const book = await workbook(await downloading);
  expect(book.names).toEqual(["프로그래밍", "피지컬 컴퓨팅"]);
  expect(book.sheets[0][3].slice(3, 5)).toEqual(["100", "40"]);
  expect(book.sheets[1][3].slice(3, 5)).toEqual(["0", "6"]);
  await expect(page.getByText(/수행평가 엑셀 파일을 내려받기 시작했어요/)).toBeVisible();
  // A file made after changing the lessons would still hold the earlier choice, so it waits for the next read.
  const download = page.getByRole("button", { name: "엑셀 내려받기" }), robotChoice = page.getByRole("checkbox", { name: `${robot.title} 열림` });
  await robotChoice.uncheck();
  await expect(download).toBeDisabled();
  await expect(download).toHaveAccessibleDescription(/고른 수업이 바뀌기 전에 불러온 결과예요/);
  await robotChoice.check();
  await expect(download).toBeEnabled();
  expect(book.sheets[1][1]).toContain(robot.title);
  // Switching the assessment reads nothing again.
  expect(reads).toBe(0);

  // An assessment with no loaded lesson shows a note instead of an empty table.
  await page.getByRole("checkbox", { name: `${robot.title} 열림` }).uncheck();
  await page.getByRole("button", { name: "진행률 다시 불러오기", exact: true }).click();
  await expect(page.getByText("피지컬 컴퓨팅 수행평가로 불러온 수업이 없어요.", { exact: false })).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
});

test("수행평가 API: 학생·담당 밖 반·복습 수업은 거절", async ({ page }) => {
  await readyTeacher(page.request);
  const review = RELEASED_LESSONS.find((lesson) => lesson.mode === "review")!;
  expect((await page.request.get(`/api/classroom/assessment?classId=2-6&lessons=${review.id}`, { headers })).status()).toBe(400);
  expect((await page.request.get("/api/classroom/assessment?classId=2-6&lessons=", { headers })).status()).toBe(400);
  expect((await page.request.get("/api/classroom/assessment?classId=3-1", { headers })).status()).toBe(403);
  const allowed = await page.request.get(`/api/classroom/assessment?classId=2-6&lessons=${first.id}`, { headers });
  expect(allowed.status()).toBe(200);
  expect((await allowed.json()).report.rows.map((row: { studentId: string }) => row.studentId)).toEqual(["20601", "20602", "20603"]);
  await readyStudent(page.request);
  expect((await page.request.get(`/api/classroom/assessment?lessons=${first.id}`, { headers })).status()).toBe(403);
});

test("수행평가 인정결석: 칩에서 빼면 그 학생만 다시 계산하고, 수업별로 한꺼번에 바꾸며 엑셀 파일·기록에 남김", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  // One unbroken run of letters, which only wraps when the log lets it.
  const memo = "진단서받음".repeat(20);
  // c skipped the first lesson and finished the second: (5/10 + 5/10 + 3/7) / 3 = 47% until the first is excused.
  await db.collection("csWork").doc(`assessment-c__${second.id}`).set({ ...work(second, { practice: true }), uid: "assessment-c", classId: "2-6" });
  await readyTeacher(page.request);
  await page.goto("/teacher/assessment?classId=2-6");
  await page.getByRole("button", { name: "진행률 불러오기", exact: true }).click();
  const table = page.getByRole("table", { name: "2학년 6반 수행평가 진행률" });
  const row = (name: string) => table.getByRole("row", { name: new RegExp(`^${name} `) });
  await expect(row("학생 3").getByRole("cell").nth(0)).toHaveText("47%");
  await expect(page.getByText("인정결석 제외0명", { exact: true })).toBeVisible();

  const chip = row("학생 3").getByRole("button", { name: `${first.title} · 시작 전` });
  await chip.click();
  const editor = page.getByRole("dialog", { name: `학생 3 · ${first.title}`, exact: true });
  await expect(editor).toContainText("시작 전 · 이 수업을 진행률에 넣을지 정해요.");
  await expect(editor.getByRole("button", { name: "저장" })).toBeDisabled();
  await editor.getByText("인정결석으로 빼기", { exact: true }).click();
  await editor.getByRole("button", { name: "질병", exact: true }).click();
  await editor.getByRole("textbox", { name: "메모 (선택)" }).fill(memo);
  await expect(editor.locator("p").filter({ hasText: "저장하면" })).toHaveText("저장하면47% · 12점 → 100% · 40점");
  await editor.getByRole("button", { name: "저장" }).click();
  await expect(editor).toBeHidden();
  await expect(page.getByText(`학생 3 · ${first.title} 수업을 인정결석으로 뺐어요.`)).toBeVisible();
  await expect(row("학생 3").getByRole("cell").nth(0)).toHaveText("100%2개 중 1개 반영");
  await expect(row("학생 3").getByRole("cell").nth(1)).toHaveText("40점");
  // The reason stays off the projector until names are shown.
  const excusedChip = row("학생 3").getByRole("button", { name: `인정 ${first.title}`, exact: true });
  await expect(excusedChip).toBeFocused();
  await expect(page.getByText("인정결석 제외1명 · 1개 수업", { exact: true })).toBeVisible();
  await page.getByRole("checkbox", { name: "학번·닉네임 보기" }).check();
  await expect(row("20603").getByRole("button", { name: `인정 ${first.title} · 질병`, exact: true })).toBeVisible();
  let stored = (await db.collection("csExcusedAbsences").doc("2-6").get()).data()!;
  expect(stored).toMatchObject({ revision: 1, items: [{ uid: "assessment-c", lessonId: first.id, reason: "illness", memo, byRole: "teacher" }], log: [{ uid: "assessment-c", studentId: "20603", lessonId: first.id, action: "excuse", reason: "illness", memo }] });

  // The dialog opens on the class's current lesson; finished students stay folded away.
  await page.getByRole("button", { name: "인정결석 처리" }).click();
  const dialog = page.getByRole("dialog", { name: "인정결석 처리" });
  await expect(dialog.getByRole("combobox", { name: "인정결석으로 뺄 수업" })).toHaveText(first.title);
  await expect(dialog.getByRole("checkbox")).toHaveCount(2);
  await expect(dialog.getByRole("checkbox", { name: /20603/ })).toBeChecked();
  await dialog.getByRole("button", { name: "끝낸 학생 1명도 보기" }).click();
  await expect(dialog.getByRole("checkbox", { name: /20601/ })).toBeDisabled();
  await dialog.getByRole("checkbox", { name: /20603/ }).uncheck();
  await dialog.getByRole("checkbox", { name: /20602/ }).check();
  await dialog.getByRole("button", { name: "체험학습" }).click();
  await expect(dialog.getByRole("status")).toHaveText("새로 뺄 학생 1명 · 되돌릴 학생 1명");
  await dialog.getByText("처리 기록 1건").click();
  await expect(dialog.getByRole("listitem")).toHaveCount(1);
  await expect(dialog.getByRole("listitem")).toContainText(memo);
  expect(await dialog.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1);
  await dialog.getByRole("button", { name: "저장" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "인정결석 처리" })).toBeFocused();
  await expect(row("20603").getByRole("cell").nth(0)).toHaveText("47%");
  await expect(row("20602").getByRole("cell").nth(0)).toHaveText("66%2개 중 1개 반영");
  stored = (await db.collection("csExcusedAbsences").doc("2-6").get()).data()!;
  expect(stored.revision).toBe(2);
  expect(stored.items).toEqual([expect.objectContaining({ uid: "assessment-b", lessonId: first.id, reason: "field-trip", memo: "" })]);
  expect(stored.log.map((entry: { studentId: string; action: string }) => `${entry.studentId} ${entry.action}`)).toEqual(["20602 excuse", "20603 restore", "20603 excuse"]);

  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "엑셀 내려받기" }).click();
  const [lines] = (await workbook(await downloading)).sheets;
  expect(lines[1].slice(5, 8)).toEqual(["반영 수업 수(전체 2)", "인정결석 제외 수업", "단계별 합계"]);
  expect(lines[4].slice(0, 7)).toEqual(["2학년 6반", "20602", "=SUM(1)", "66", "22", "1", `${first.title}(체험학습)`]);
  expect(lines[4].filter((value) => value === "인정")).toHaveLength(3);
  expect(lines[5].slice(0, 7)).toEqual(["2학년 6반", "20603", "", "47", "12", "2", ""]);
  expect(errors).toEqual([]);
});

test("수행평가 인정결석 API: 담당 반 학생·정규 수업만, 오래된 revision은 거절하고 같은 요청 재시도는 그대로", async ({ page }) => {
  await readyTeacher(page.request);
  const save = (body: unknown, classId = "2-6") => page.request.post(`/api/classroom/assessment/${classId}/excused`, { headers, data: body });
  const change = { uid: "assessment-c", lessonId: first.id, excused: true };
  const review = RELEASED_LESSONS.find((lesson) => lesson.mode === "review")!;
  await db.collection("csAccounts").doc("assessment-elsewhere").set({ uid: "assessment-elsewhere", role: "student", studentId: "20701", classId: "2-7", classIds: [], mustChangePassword: false, disabled: false, authVersion: 0, authBusy: null, session: null });
  expect((await save({ revision: 0, changes: [{ ...change, lessonId: review.id }], reason: null, memo: "" })).status()).toBe(400);
  expect((await save({ revision: 0, changes: [change, change], reason: null, memo: "" })).status()).toBe(400);
  expect((await save({ revision: 0, changes: [change], reason: "unknown", memo: "" })).status()).toBe(400);
  expect((await save({ revision: 0, changes: [{ ...change, uid: "assessment-elsewhere" }], reason: null, memo: "" })).status()).toBe(403);
  expect((await save({ revision: 0, changes: [change], reason: null, memo: "" }, "3-1")).status()).toBe(403);
  const first_ = await save({ revision: 0, changes: [change], reason: "official", memo: "" });
  expect(first_.status()).toBe(200);
  expect((await first_.json()).revision).toBe(1);
  // A lost acknowledgement retried with the old revision saves nothing new.
  const retried = await save({ revision: 0, changes: [change], reason: "official", memo: "" });
  expect(retried.status()).toBe(200);
  expect((await retried.json()).revision).toBe(1);
  expect((await save({ revision: 0, changes: [{ ...change, excused: false }], reason: null, memo: "" })).status()).toBe(409);
  const report = await (await page.request.get(`/api/classroom/assessment?classId=2-6&lessons=${first.id}`, { headers })).json();
  expect(report.report.excused).toMatchObject({ revision: 1, items: [{ uid: "assessment-c", lessonId: first.id, reason: "official" }] });
  await readyStudent(page.request);
  expect((await save({ revision: 1, changes: [{ ...change, excused: false }], reason: null, memo: "" })).status()).toBe(403);
});

test("수행평가 인정결석: 다시 불러오는 중에 저장해도 늦게 온 응답이 저장한 기록을 덮지 않음", async ({ page }) => {
  await readyTeacher(page.request);
  await page.goto("/teacher/assessment?classId=2-6");
  await page.getByRole("button", { name: "진행률 불러오기", exact: true }).click();
  const row = page.getByRole("table", { name: "2학년 6반 수행평가 진행률" }).getByRole("row", { name: /^학생 3 / });
  await expect(row.getByRole("cell").nth(0)).toHaveText("0%");
  // The reload reads the excusals before the save lands, then answers after it.
  let release!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/classroom/assessment?*", async (route) => { const response = await route.fetch(); await held; await route.fulfill({ response }); });
  await page.getByRole("button", { name: "진행률 다시 불러오기", exact: true }).click();
  await row.getByRole("button", { name: `${first.title} · 시작 전` }).click();
  const editor = page.getByRole("dialog", { name: `학생 3 · ${first.title}`, exact: true });
  await editor.getByText("인정결석으로 빼기", { exact: true }).click();
  await editor.getByRole("button", { name: "저장" }).click();
  await expect(editor).toBeHidden();
  release();
  await expect(page.getByRole("button", { name: "진행률 다시 불러오기", exact: true })).toBeEnabled();
  await expect(row.getByRole("button", { name: `인정 ${first.title}`, exact: true })).toBeVisible();
  await expect(row.getByRole("cell").nth(0)).toHaveText("0%2개 중 1개 반영");
});
