import { expect, test, type Page } from "@playwright/test";
import { WORKSHEET_SAMPLE_LESSON as lesson } from "../src/lib/classroom/catalog";
import type { Work } from "../src/lib/classroom/types";
import { auth, clearLoginLimit, db, headers, initialPassword, loginStudent, readyTeacher, resetStudent, saveDraft, studentPassword } from "./emulator";

const studentId = "20112", uid = `student-${studentId}`;
const endpoint = `/api/classroom/work/${lesson.id}`, path = `/classroom/${lesson.id}`;
const why = "어제 본 영상과 비슷한 영상이 첫 화면에 여러 개 나와서";
let originalClass: FirebaseFirestore.DocumentData | undefined;
test.beforeAll(async () => { originalClass = (await db.doc("csClasses/2-1").get()).data(); });
test.beforeEach(async ({ page }) => {
  await resetStudent(page.request, studentId);
  await db.doc(`csWork/${uid}__${lesson.id}`).delete();
  await db.doc("csClasses/2-1").update({ openedLessonIds: [lesson.id], currentLessonId: lesson.id });
  expect((await loginStudent(page.request, initialPassword, studentId)).status()).toBe(200);
  expect((await page.request.post("/api/auth/password", { headers, data: { password: studentPassword } })).status()).toBe(200);
});
test.afterAll(async () => {
  await db.doc(`csWork/${uid}__${lesson.id}`).delete();
  await db.doc(`csAccounts/${uid}`).delete();
  await clearLoginLimit(uid);
  if (originalClass) await db.doc("csClasses/2-1").set(originalClass);
  await auth.deleteUser(uid).catch(() => {});
});
const stored = async (page: Page): Promise<Work> => (await page.request.get(endpoint)).json();
const text = (page: Page) => page.getByRole("textbox", { name: /그 정보가 추천에 쓰인다고/ });
const submit = (page: Page, name = "활동지 제출") => page.getByRole("button", { name, exact: true });
async function fill(page: Page) {
  await page.getByRole("radio", { name: "동영상 추천", exact: true }).check();
  await page.getByRole("checkbox", { name: "본 기록", exact: true }).check();
  await page.getByRole("checkbox", { name: "좋아요", exact: true }).check();
  await text(page).fill(why);
}

test("쓴 활동지는 저장해야 남고, 새로 고쳐도 이어 쓰며, 저장하지 않고 나가면 묻는다", async ({ page }) => {
  await page.goto(path);
  await expect(page.getByRole("tablist")).toHaveCount(0);
  await expect(page.getByText("예전 문항")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /집중/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /티처블 머신/ })).toHaveAttribute("rel", "noopener noreferrer");
  await fill(page);
  expect((await stored(page)).revision).toBe(0);
  await text(page).press("Control+s");
  await expect(page.locator("[data-lesson-shell] header [role=status]")).toHaveText("저장 완료");
  await page.reload();
  await expect(text(page)).toHaveValue(why);
  await expect(page.getByRole("radio", { name: "동영상 추천", exact: true })).toBeChecked();
  await expect(page.locator("[data-lesson-shell] header [role=status]")).toHaveText("저장 완료");
  await text(page).fill(`${why} 그랬어요`);
  await page.locator("[data-lesson-shell] header a").first().click();
  await expect(page.getByRole("button", { name: "저장하지 않고 나가기", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "취소", exact: true }).click();
  await expect(text(page)).toHaveValue(`${why} 그랬어요`);
});

test("모자란 문항을 알려 주고, 채워서 제출하면 완료되며, 고치면 다시 낼 수 있다", async ({ page }) => {
  await page.goto(path);
  await page.getByRole("radio", { name: "음악 추천", exact: true }).check();
  await text(page).fill("비슷해서");
  await submit(page).click();
  const gaps = page.getByRole("alert").filter({ hasText: "아직 마치지 않은 문항이 2개" });
  await expect(gaps).toContainText("16자를 더 써 주세요.");
  await expect(page.getByRole("checkbox", { name: "본 기록", exact: true })).toBeFocused();
  await gaps.getByRole("button", { name: /그 정보가/ }).click();
  await expect(text(page)).toBeFocused();
  expect((await stored(page)).submission).toBeNull();
  await fill(page);
  await page.getByRole("checkbox", { name: "검색어", exact: true }).check();
  await expect(page.getByRole("checkbox", { name: "이용한 시간", exact: true })).toBeDisabled();
  await expect(gaps).toHaveCount(0);
  await submit(page).click();
  await expect(submit(page, "제출 완료")).toBeDisabled();
  await expect(page.getByRole("list", { name: "단계별 완료", exact: true }).getByRole("listitem")).toHaveText(["실습 1/1"]);
  const first = await stored(page);
  expect(first.submission!.worksheet!.answers).toEqual({ service: "video", data: ["history", "like", "search"], why });
  // Sending the same submission again answers with the one already kept.
  const again = await (await page.request.post(`${endpoint}/action`, { headers, data: { revision: first.revision, action: { type: "submit-practice" } } })).json();
  expect(again.submission.id).toBe(first.submission!.id);
  await page.getByRole("button", { name: "완료 안내 닫기", exact: true }).click();
  await text(page).fill(`${why} 고쳤어요`);
  await saveDraft(page);
  expect((await stored(page)).submission!.worksheet!.answers.why).toBe(why);
  await submit(page, "고친 활동지 제출").click();
  await expect(submit(page, "제출 완료")).toBeDisabled();
  expect((await stored(page)).submission).toMatchObject({ firstSubmittedAt: first.submission!.firstSubmittedAt, worksheet: { answers: { why: `${why} 고쳤어요` } } });
});

test("서버는 덜 쓴 활동지의 제출과 정의에 없는 답의 저장을 거절한다", async ({ page }) => {
  const work = await stored(page);
  const refused = await page.request.post(`${endpoint}/action`, { headers, data: { revision: 0, action: { type: "submit-practice" } } });
  expect(refused.status()).toBe(400); expect(JSON.stringify(await refused.json())).toContain("WORKSHEET_INCOMPLETE");
  for (const answers of [{ nope: "x" }, { service: "tv" }, { why: "가".repeat(501) }]) expect((await page.request.post(endpoint, { headers, data: { revision: 0, draft: { ...work.draft, worksheet: { answers } } } })).status()).toBe(400);
  // Every box written full still fits the request limit.
  expect((await page.request.post(endpoint, { headers, data: { revision: 0, draft: { ...work.draft, worksheet: { answers: { why: "가".repeat(500), more: "나".repeat(300), old: "다".repeat(300) } } } } })).status()).toBe(200);
});

test("좁은 화면에서도 가로로 넘치지 않고 누를 곳이 44px 이상", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(path);
  await submit(page).click();
  await expect(page.getByRole("alert").filter({ hasText: "아직 마치지 않은 문항이 3개" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  const small = await page.locator("#panel-practice :is(button, a, label:has(input))").evaluateAll((items) => items.filter((item) => item.getBoundingClientRect().height < 44).map((item) => item.textContent));
  expect(small).toEqual([]);
});

test("선생님은 제출한 답을 문항과 함께 보고, 미리보기에서는 저장 없이 체험 제출한다", async ({ page }) => {
  await page.goto(path); await fill(page); await submit(page).click();
  await expect(submit(page, "제출 완료")).toBeDisabled();
  await page.context().clearCookies();
  await readyTeacher(page.request);
  // The sample is in no school year's list, so the list the screen reads gets it here.
  await page.route("**/api/classroom/teacher?*", async (route) => {
    const response = await route.fetch(), data = await response.json();
    await route.fulfill({ response, json: { ...data, lessons: [...data.lessons, lesson] } });
  });
  await page.goto(`/teacher/students?classId=2-1&lessonId=${lesson.id}`);
  await page.getByRole("button", { name: `${studentId} 제출 작품 보기`, exact: true }).click();
  const viewer = page.getByRole("dialog", { name: `${studentId} 학생의 제출 작품`, exact: true });
  await expect(viewer.getByText(why)).toBeVisible();
  await expect(viewer.getByText("본 기록, 좋아요")).toBeVisible();
  await expect(viewer.getByText("쓰지 않았어요")).toBeVisible();

  const before = (await db.collection("csWork").get()).size;
  await page.goto(`/teacher/preview/${lesson.id}?classId=2-1`);
  await fill(page);
  await submit(page, "활동지 체험 제출").click();
  await expect(submit(page, "체험 제출 완료")).toBeDisabled();
  // A second submit sends the first one back with the work, so its format is checked too.
  await page.getByRole("button", { name: "계속 둘러보기", exact: true }).click();
  await text(page).fill(`${why} 고쳤어요`);
  await submit(page, "고친 활동지 체험 제출").click();
  await expect(submit(page, "체험 제출 완료")).toBeDisabled();
  expect((await db.collection("csWork").get()).size).toBe(before);
});
