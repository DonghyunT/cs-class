import { expect, test } from "@playwright/test";
import { findLesson } from "../src/lib/classroom/catalog";
import { blockText } from "../src/lib/classroom/assemble";
import { BRICK_ASSEMBLY } from "../src/lib/server/brick-assembly";
import { LESSON_ANSWERS } from "../src/lib/server/lesson-answers";
import type { Work } from "../src/lib/classroom/types";
import { PLAYS, next, press, rail, says, title } from "./concept-plays";
import { db, headers, readyStudent } from "./emulator";

// The step-by-step concept frame: every lesson that has it is played through, and the frame itself is checked on the loops lesson.
const id = "loops", endpoint = `/api/classroom/work/${id}`, SCREENS = PLAYS.loops, LESSON_IDS = Object.keys(PLAYS);
const workOf = (lesson: string) => db.doc(`csWork/student-20101__${lesson}`);
let originalClass: FirebaseFirestore.DocumentData | undefined;
test.use({ actionTimeout: 10000 });
test.beforeEach(async ({ page }) => {
  originalClass = (await db.doc("csClasses/2-1").get()).data();
  await readyStudent(page.request);
  for (const lesson of LESSON_IDS) await workOf(lesson).delete();
  await db.doc("csClasses/2-1").update({ currentLessonId: id, openedLessonIds: LESSON_IDS });
});
test.afterEach(async ({ page }) => { await page.goto("about:blank"); for (const lesson of LESSON_IDS) await workOf(lesson).delete(); if (originalClass) await db.doc("csClasses/2-1").set(originalClass); });

for (const lessonId of LESSON_IDS) test(`${lessonId}: 활동을 해내야 다음 화면이 열리고, 확인 문제까지 마치면 개념이 모두 완료된다`, async ({ page }, testInfo) => {
  test.setTimeout(240_000);
  const screens = PLAYS[lessonId], lesson = findLesson(lessonId)!, endpoint = `/api/classroom/work/${lessonId}`;
  // The frame's own lesson plays with its motion, the others go straight to each result.
  if (lessonId !== id) await page.emulateMedia({ reducedMotion: "reduce" });
  const errors: string[] = []; page.on("pageerror", (error) => errors.push(error.message));
  const small: string[] = [];
  // Every screen fits its window sideways and keeps 44px targets, as it opens and once it is done.
  async function measure(name: string) {
    for (const [width, height] of [[1440, 900], [1024, 768], [390, 844], [320, 700]]) {
      await page.setViewportSize({ width, height });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${name} ${width}`).toBeLessThanOrEqual(1);
      small.push(...await page.locator("#panel-concept button, #panel-concept summary").evaluateAll((items, label) => items.filter((item) => item.getBoundingClientRect().height < 41.9).map((item) => `${label} ${item.textContent}`), `${name} ${width}`));
    }
    // Kept with the test's output, to look at after a change.
    await page.setViewportSize({ width: 1366, height: 768 }); await page.evaluate(() => scrollTo(0, 0));
    await page.locator("#panel-concept").evaluate((panel) => { if (panel.getBoundingClientRect().bottom > innerHeight) panel.scrollIntoView({ behavior: "instant" }); });
    await page.screenshot({ path: testInfo.outputPath(`${name}.png`) });
    await page.setViewportSize({ width: 1440, height: 1000 });
  }
  await page.goto(`/classroom/${lessonId}?from=lessons`);
  let concept = "";
  for (const [i, screen] of screens.entries()) {
    concept = screen.concept;
    await expect(title(page)).toHaveText(screen.title);
    if (i) await expect(title(page)).toBeFocused();
    await expect(next(page).and(page.locator(":enabled"))).toHaveCount(0);
    await expect(rail(page).locator("[data-now]")).toHaveCount(1);
    await measure(`${String(i + 1).padStart(2, "0")}-open`);
    await screen.play(page);
    await expect(next(page)).toBeEnabled();
    await measure(`${String(i + 1).padStart(2, "0")}-done`);
    await next(page).click();
    if (screens[i + 1]?.concept === concept) continue;
    // The concept's check question is the only thing saved.
    await expect(title(page)).toHaveText("배운 것을 확인해요");
    const work: Work = await (await page.request.get(endpoint)).json();
    expect(work.conceptSolved).not.toContain(concept);
    // A check is one of three choices, or blocks put in order.
    const { assemble } = lesson.concepts.find((item) => item.id === concept)!.question, correct = LESSON_ANSWERS[lessonId].concepts[concept].correct!;
    const solution = (BRICK_ASSEMBLY as Record<string, string>)[concept]?.split(",") ?? [];
    const build = async (ids: string[]) => { for (const block of ids) await page.getByRole("group", { name: "블록 모음" }).getByRole("button", { name: blockText(assemble!.blocks.find((item) => item.id === block)!.label), exact: true }).click(); };
    if (assemble) await build([...solution].reverse()); else await page.getByRole("radio").and(page.locator(`[value="${correct ? 0 : 1}"]`)).check();
    await press(page, "정답 확인"); await expect(page.locator(`#concept-feedback-${concept}`)).toBeFocused();
    await measure(`${concept}-retry`);
    await expect(page.locator(`#concept-next-${concept}`)).toHaveCount(0);
    if (assemble) { await press(page, "모두 빼기"); await build(solution); } else await page.getByRole("radio").and(page.locator(`[value="${correct}"]`)).check();
    await press(page, "정답 확인");
    await expect(page.locator(`#concept-next-${concept}`)).toBeFocused();
    await expect(page.locator(`#concept-feedback-${concept}`)).toContainText("맞았어요.");
    await page.setViewportSize({ width: 1366, height: 768 });
    const summary = page.locator("details").filter({ hasText: "개념 정리 보기" });
    await summary.locator("summary").click();
    // The opened summary comes into view above the bar without scrolling by hand; one taller than the window shows its start.
    await expect.poll(() => summary.evaluate((item) => { const box = item.getBoundingClientRect(), bar = document.querySelector("#panel-concept [data-tone]:has(button)")!.getBoundingClientRect(); return box.top >= 0 && (box.bottom <= bar.top || box.top < 60); }), { message: `${concept} summary in view` }).toBe(true);
    await expect.poll(() => summary.locator("img").evaluateAll((items) => items.every((item) => (item as HTMLImageElement).naturalWidth > 0)), { message: `${concept} pictures` }).toBe(true);
    await measure(`${concept}-solved`);
    // In a low window the next screen starts at the rail, so what to press first is not under the bar.
    if (concept === "lc4") await expect(page.locator("#concept-feedback-lc4")).toContainText("0 → 2 → 4 → 6");
    if (concept === "lc0") await page.setViewportSize({ width: 1366, height: 650 });
    await page.locator(`#concept-next-${concept}`).click();
    if (concept === "lc0") await expect.poll(() => page.locator("#panel-concept [aria-label='내 예상']").evaluate((item) => item.getBoundingClientRect().bottom <= document.querySelector("#panel-concept [data-tone]:has(button)")!.getBoundingClientRect().top)).toBe(true);
  }
  await expect(page.getByRole("tab", { name: /^퀴즈/ })).toHaveAttribute("aria-selected", "true");
  const work: Work = await (await page.request.get(endpoint)).json();
  expect(work.conceptSolved).toEqual(lesson.concepts.map((item) => item.id));
  await expect(page.getByRole("tab", { name: /^개념/ })).toContainText(`${lesson.concepts.length}/${lesson.concepts.length}개 확인`);
  expect(errors).toEqual([]);
  expect(small).toEqual([]);
});

test("이어하기: 퀴즈를 보고 와도 보던 화면이고, 답한 개념은 확인 문제에서, 끝낸 개념은 활동을 자유롭게 넘겨 본다", async ({ page }) => {
  await page.goto(`/classroom/${id}?from=lessons`);
  await expect(rail(page)).toHaveCount(5);
  await expect(rail(page).nth(1)).toBeDisabled();
  await SCREENS[0].play(page); await next(page).click();
  await expect(title(page)).toHaveText(SCREENS[1].title);
  await expect(rail(page).nth(0)).toHaveAccessibleName(/화면 3개 중 2번째/);
  await page.getByRole("tab", { name: /^퀴즈/ }).click(); await expect(page.locator("#panel-quiz")).toBeVisible();
  await page.getByRole("tab", { name: /^개념/ }).click(); await expect(title(page)).toHaveText(SCREENS[1].title);
  // A concept that was checked before this frame, or in an earlier visit, needs no activity again.
  let work: Work = await (await page.request.get(endpoint)).json();
  let response = await page.request.post(endpoint, { headers, data: { revision: work.revision, draft: { ...work.draft, conceptAnswers: { lc0: "0", lc1: "1" } } } }); expect(response.status()).toBe(200); work = await response.json();
  for (const conceptId of ["lc0", "lc1"]) { response = await page.request.post(`${endpoint}/action`, { headers, data: { revision: work.revision, action: { type: "check-concept", conceptId } } }); expect(response.status()).toBe(200); work = await response.json(); }
  await page.goto("about:blank"); await page.goto(`/classroom/${id}?from=lessons`);
  await expect(page.locator("#concept-lc1")).toBeVisible();
  await expect(title(page)).toHaveText("배운 것을 확인해요");
  await expect(page.locator("#concept-feedback-lc1")).toContainText("다시 생각해 보기");
  await expect(rail(page).nth(2)).toBeDisabled();
  await rail(page).nth(0).click();
  await expect(page.locator("#concept-feedback-lc0")).toContainText("맞았어요.");
  await press(page, "이전"); await press(page, "이전");
  await expect(title(page)).toHaveText(SCREENS[0].title);
  await expect(next(page)).toBeEnabled(); await next(page).click(); await next(page).click();
  await press(page, "다음 개념"); await expect(page.locator("#concept-lc1")).toBeVisible();
});

test("움직임 줄이기 설정에서는 실행 결과가 바로 나오고 키보드만으로 활동을 마친다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/classroom/${id}?from=lessons`);
  const stamp = page.getByRole("button", { name: "도장 찍기", exact: true }), move = page.getByRole("button", { name: "이동 방향으로 50만큼 움직이기", exact: true });
  for (let i = 0; i < 4; i++) { await stamp.press("Enter"); await move.press("Enter"); }
  await expect(next(page)).toBeFocused(); await page.keyboard.press("Enter");
  await expect(title(page)).toBeFocused();
  for (const name of ["1번째 도장 찍기", "2번째 50만큼 움직이기"]) await page.getByRole("button", { name, exact: true }).press("Space");
  await page.getByRole("button", { name: "4번 해 보기", exact: true }).press("Enter");
  await says(page, "블록 8개가 3개로 줄었어요"); await expect(next(page)).toBeFocused();
});
