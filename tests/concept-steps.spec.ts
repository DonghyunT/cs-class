import { expect, test, type Page } from "@playwright/test";
import type { Work } from "../src/lib/classroom/types";
import { db, headers, readyStudent } from "./emulator";

// The step-by-step concept frame, played through on the loops lesson.
const id = "loops", endpoint = `/api/classroom/work/${id}`, workRef = db.doc(`csWork/student-20101__${id}`);
let originalClass: FirebaseFirestore.DocumentData | undefined;
test.use({ actionTimeout: 10000 });
test.beforeEach(async ({ page }) => {
  originalClass = (await db.doc("csClasses/2-1").get()).data();
  await readyStudent(page.request);
  await workRef.delete();
  await db.doc("csClasses/2-1").update({ currentLessonId: id, openedLessonIds: [id] });
});
test.afterEach(async ({ page }) => { await page.goto("about:blank"); await workRef.delete(); if (originalClass) await db.doc("csClasses/2-1").set(originalClass); });

const press = (page: Page, name: string | RegExp) => page.locator("#panel-concept").getByRole("button", { name, exact: typeof name === "string" }).click();
const next = (page: Page) => page.locator("#panel-concept").getByRole("button", { name: "다음", exact: true });
const says = (page: Page, text: string) => expect(page.locator("#panel-concept [role=status]").first()).toContainText(text, { timeout: 8000 });
const title = (page: Page) => page.locator("#panel-concept h3");
const rail = (page: Page) => page.getByRole("navigation", { name: "개념 목록", exact: true }).getByRole("button");
const stepUp = async (page: Page, label: string, times: number) => { for (let i = 0; i < times; i++) await press(page, `${label} 늘리기`); };

type Screen = { concept: string; title: string; play: (page: Page) => Promise<void> };
// Each activity: first a wrong try and its answer, then what opens the next screen.
const SCREENS: Screen[] = [
  { concept: "lc0", title: "깃발까지 도장 4개를 찍어 보세요", play: async (page) => {
    await press(page, "이동 방향으로 50만큼 움직이기"); await says(page, "아직 도장이 없어요");
    for (let i = 0; i < 4; i++) { await press(page, "도장 찍기"); if (i === 0) { await press(page, "도장 찍기"); await says(page, "이미 찍었어요"); } if (i === 3) await says(page, "한 번 더 움직여 깃발에"); await press(page, "이동 방향으로 50만큼 움직이기"); }
    await says(page, "블록을 8개나 썼네요");
  } },
  { concept: "lc0", title: "되풀이되는 묶음을 골라 보세요", play: async (page) => {
    await press(page, "1번째 도장 찍기"); await press(page, "4번 해 보기"); await says(page, "한자리에만 찍었어요");
    await press(page, "2번째 50만큼 움직이기"); await press(page, "4번 해 보기"); await says(page, "블록 8개가 3개로 줄었어요");
    await stepUp(page, "반복 횟수", 1); await says(page, "도장이 5개가 됐어요");
  } },
  { concept: "lc1", title: "3번 반복하면 어떤 선이 그려질까요?", play: async (page) => {
    await expect(page.getByRole("button", { name: "실행해서 비교하기", exact: true })).toBeDisabled();
    // Each guess, the right one too, shows as a dotted line before anything runs.
    const dotted = page.locator("#panel-concept [data-guess]"); await expect(dotted).toHaveCount(0);
    for (const [label, id] of [["계단 세 칸", "stairs"], ["계단 한 칸", "one"], ["비스듬한 선", "slope"], ["크게 꺾인 선", "corner"]]) { await press(page, label); await expect(dotted).toHaveCount(1); await expect(dotted).toHaveAttribute("data-guess", id); await expect(dotted).toHaveAttribute("d", /^M70 235\S/); }
    await says(page, "점선이 내가 예상한 선이에요");
    await press(page, "실행해서 비교하기"); await says(page, "묶음을 통째로 되풀이해요");
    // A wrong guess may go on, but it is not marked as right.
    await expect(page.locator("#panel-concept [data-tone]")).toHaveAttribute("data-tone", "idle");
  } },
  { concept: "lc1", title: "대답만 바꿔서 두 번 실행해 보세요", play: async (page) => {
    await press(page, "이 대답으로 실행하기"); await says(page, "3번 반복했어요");
    await press(page, "이 대답으로 실행하기"); await says(page, "다른 수로 바꿔 보세요");
    await stepUp(page, "내 대답", 2); await press(page, "이 대답으로 실행하기"); await says(page, "3번, 5번 반복했어요");
  } },
  { concept: "lc1", title: "별을 딱 12개 찍어 보세요", play: async (page) => {
    await press(page, "실행하기"); await says(page, "2 × 2 = 4개예요. 더 찍으려면");
    await stepUp(page, "바깥 횟수", 1); await stepUp(page, "안쪽 횟수", 2); await press(page, "실행하기"); await says(page, "3 × 4 = 12개예요");
  } },
  { concept: "lc2", title: "각도를 움직여 세모를 닫아 보세요", play: async (page) => {
    const slider = page.getByRole("slider"); await slider.focus();
    await slider.press("Home"); await says(page, "세모 안쪽의 각이에요"); await slider.press("End"); await says(page, "출발점을 지나쳤어요");
    for (let i = 0; i < 3; i++) await slider.press("ArrowLeft");
    await says(page, "세모가 닫혔어요"); await expect(next(page)).toBeEnabled(); await expect(slider).toBeFocused();
  } },
  { concept: "lc2", title: "표를 보고 팔각형의 각도를 찾아보세요", play: async (page) => {
    await press(page, "135°"); await says(page, "세 바퀴나 돌아서 별 모양"); await press(page, "30°"); await says(page, "모두 240°만 돌았어요"); await press(page, "90°"); await says(page, "네모를 두 번 그렸어요");
    await press(page, "45°"); await says(page, "45° × 8 = 360°");
  } },
  { concept: "lc2", title: "찾은 규칙을 한 문장으로 만들어 보세요", play: async (page) => {
    for (const word of ["변의 수", "360°", "한 번에 도는 각도"]) await press(page, word);
    await press(page, "십각형에 써 보기"); await says(page, "네모에 넣어 볼까요?");
    // Only the pressed word comes out; the right third word stays.
    await press(page, /^1번째 칸/); await press(page, /^2번째 칸/); for (const word of ["360°", "변의 수"]) await press(page, word);
    await press(page, "십각형에 써 보기"); await says(page, "360 ÷ 10 = 36°");
  } },
  { concept: "lc3", title: "로봇이 벽에 닿으면 멈추게 해 보세요", play: async (page) => {
    await press(page, "10 < 20"); await press(page, "실행하기"); await says(page, "처음부터 참이에요");
    await press(page, "10 > 20"); await press(page, "실행하기"); await says(page, "참이 될 수 없어요");
    await press(page, "벽에 닿았는가?"); await press(page, "실행하기"); await says(page, "조건이 참이 돼서 반복이 끝났어요");
  } },
  { concept: "lc3", title: "‘계속 반복하기’에서 빠져나오게 해 보세요", play: async (page) => {
    await press(page, "이동 방향을 180°만큼 회전하기"); await press(page, "실행하기"); await says(page, "왔다 갔다");
    await press(page, "반복 중단하기"); await press(page, "실행하기"); await says(page, "만나 빠져나왔어요");
  } },
  { concept: "lc4", title: "무대를 클릭해 나무를 키워 보세요", play: async (page) => {
    await press(page, /^무대 클릭하기/); await says(page, "‘1 = 5’는 거짓이라");
    for (let i = 0; i < 4; i++) await press(page, /^무대 클릭하기/); await says(page, "나무가 자랐어요");
    await press(page, /^무대 클릭하기/); await says(page, "‘6 = 5’는 거짓이라");
  } },
  { concept: "lc4", title: "3씩 더해도 5에서 나무가 자랄까요?", play: async (page) => {
    await expect(page.getByRole("button", { name: /^무대 클릭하기/ })).toBeDisabled(); await press(page, "자라요");
    for (let i = 0; i < 2; i++) await press(page, /^무대 클릭하기/); await says(page, "5를 건너뛰었어요");
    await stepUp(page, "조건의 숫자", 4); for (let i = 0; i < 3; i++) await press(page, /^무대 클릭하기/); await says(page, "3씩 더하면 9를 딱 만나요");
  } },
];

test("활동을 해내야 다음 화면이 열리고, 확인 문제까지 마치면 개념 5개가 완료된다", async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = []; page.on("pageerror", (error) => errors.push(error.message));
  const small: string[] = [];
  // Every screen fits its window sideways and keeps 44px targets, as it opens and once it is done.
  async function measure(name: string) {
    for (const [width, height] of [[1440, 900], [1024, 768], [390, 844], [320, 700]]) {
      await page.setViewportSize({ width, height });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${name} ${width}`).toBeLessThanOrEqual(1);
      small.push(...await page.locator("#panel-concept button, #panel-concept summary").evaluateAll((items, label) => items.filter((item) => item.getBoundingClientRect().height < 41.9).map((item) => `${label} ${item.textContent}`), `${name} ${width}`));
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
  }
  await page.goto(`/classroom/${id}?from=lessons`);
  let concept = "";
  for (const [i, screen] of SCREENS.entries()) {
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
    if (SCREENS[i + 1]?.concept === concept) continue;
    // The concept's check question is the only thing saved.
    await expect(title(page)).toHaveText("배운 것을 확인해요");
    const work: Work = await (await page.request.get(endpoint)).json();
    expect(work.conceptSolved).not.toContain(concept);
    await page.getByRole("radio").and(page.locator('[value="1"]')).check();
    await press(page, "정답 확인"); await expect(page.locator(`#concept-feedback-${concept}`)).toBeFocused();
    await measure(`${concept}-retry`);
    await expect(page.locator(`#concept-next-${concept}`)).toHaveCount(0);
    await page.getByRole("radio").and(page.locator('[value="0"]')).check(); await press(page, "정답 확인");
    await expect(page.locator(`#concept-next-${concept}`)).toBeFocused();
    await expect(page.locator(`#concept-feedback-${concept}`)).toContainText("맞았어요.");
    await page.setViewportSize({ width: 1366, height: 768 });
    const summary = page.locator("details").filter({ hasText: "개념 정리 보기" });
    await summary.locator("summary").click();
    // The opened summary comes into view above the bar without scrolling by hand.
    await expect.poll(() => summary.evaluate((item) => { const box = item.getBoundingClientRect(), bar = document.querySelector("#panel-concept [data-tone]")!.getBoundingClientRect(); return box.top >= 0 && box.bottom <= bar.top; }), { message: `${concept} summary in view` }).toBe(true);
    await measure(`${concept}-solved`);
    // In a low window the next screen starts at the rail, so what to press first is not under the bar.
    if (concept === "lc4") await expect(page.locator("#concept-feedback-lc4")).toContainText("0 → 2 → 4 → 6");
    if (concept === "lc0") await page.setViewportSize({ width: 1366, height: 650 });
    await page.locator(`#concept-next-${concept}`).click();
    if (concept === "lc0") await expect.poll(() => page.locator("#panel-concept [aria-label='내 예상']").evaluate((item) => item.getBoundingClientRect().bottom <= document.querySelector("#panel-concept [data-tone]")!.getBoundingClientRect().top)).toBe(true);
  }
  await expect(page.getByRole("tab", { name: /^퀴즈/ })).toHaveAttribute("aria-selected", "true");
  const work: Work = await (await page.request.get(endpoint)).json();
  expect(work.conceptSolved).toEqual(["lc0", "lc1", "lc2", "lc3", "lc4"]);
  await expect(page.getByRole("tab", { name: /^개념/ })).toContainText("5/5개 확인");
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
