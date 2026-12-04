import { expect, test, type Page } from "@playwright/test";
import { RELEASED_LESSONS } from "../src/lib/classroom/catalog";
import { buildProgrammingProject, missionStarter, parseProgrammingProject, type EntryNode } from "../src/lib/classroom/programming-entry";
import type { Work } from "../src/lib/classroom/types";
import { db, entryReset, entryStart, headers, readyStudent, saveDraft } from "./emulator";

const id = "hamster-line";
const node = (type: string, ...params: unknown[]): EntryNode => ({ type, params });
const text = (v: string) => node("text", v);
const start = node("when_run_button_click", null);
const number = (v: string) => node("number", v);
const forever = (inner: EntryNode[]): EntryNode => ({ ...node("repeat_inf", null, null), statements: [inner] });
const loop = (n: string, inner: EntryNode[]): EntryNode => ({ ...node("repeat_basic", number(n), null), statements: [inner] });
const sensor = (kind = "leftFloor") => node("hamsterlite_value", kind);

function project(mission: string, threads: EntryNode[][]) {
  const parsed = parseProgrammingProject(missionStarter(mission))!;
  return buildProgrammingProject(undefined, parsed.added.map((object) => ({ ...object, threads })), -1);
}

async function openLesson(page: Page, lesson = id) {
  await page.goto("about:blank");
  await readyStudent(page.request);
  await db.collection("csWork").doc(`student-20101__${lesson}`).delete();
  await db.collection("csClasses").doc("2-1").update({ currentLessonId: lesson, openedLessonIds: [lesson] });
}

async function setMission(page: Page, mission: string, source = missionStarter(mission)) {
  const url = `/api/classroom/work/${id}`;
  const work: Work = await (await page.request.get(url)).json();
  expect((await page.request.post(url, { headers, data: { revision: work.revision, draft: { ...work.draft, stage: "practice", programming: { ...work.draft.programming, mission, projects: { ...work.draft.programming?.projects, [mission]: source }, reflection: work.draft.programming?.reflection ?? "" } } } })).status()).toBe(200);
  await page.goto(`/classroom/${id}?from=dashboard`);
  await page.locator("iframe").scrollIntoViewIfNeeded();
  await expect(entryReset(page)).toBeEnabled({ timeout: 20000 });
  return page.frames().find((frame) => frame.url().includes("/entryjs/workspace.html"))!;
}

async function openMission(page: Page, mission: string, source = missionStarter(mission)) {
  await openLesson(page);
  return setMission(page, mission, source);
}

test("자율주행 수업은 공개 목록에서 말판 수업 다음에 있다", () => {
  const ids = RELEASED_LESSONS.map((lesson) => lesson.id);
  expect(ids.indexOf(id)).toBe(ids.indexOf("hamster-board") + 1);
});

test("다섯 개 개념 그림이 모두 그려지고 가로로 넘치지 않는다", async ({ page }) => {
  await openLesson(page);
  await page.goto(`/classroom/${id}?from=dashboard`);
  const buttons = page.getByRole("navigation", { name: "개념 목록" }).getByRole("button");
  await expect(buttons).toHaveCount(5);
  for (let i = 0; i < 5; i++) {
    await buttons.nth(i).click();
    const figure = page.locator('figure[role="img"]');
    await expect(figure).toBeVisible();
    await expect(figure.locator("svg").first()).toBeVisible();
    for (const width of [1440, 320]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `concept ${i} width ${width}`).toBe(true);
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
  }
});

test("다섯 개 퀴즈 문항의 시각 자료가 깨지지 않고 가로로 넘치지 않는다", async ({ page }) => {
  await openLesson(page);
  await page.goto(`/classroom/${id}?from=dashboard`);
  await page.getByRole("tab", { name: /^퀴즈/ }).click();
  const buttons = page.getByRole("navigation", { name: "퀴즈 문항 목록" }).getByRole("button");
  await expect(buttons).toHaveCount(5);
  for (let i = 0; i < 5; i++) {
    await buttons.nth(i).click();
    const card = page.locator("#panel-quiz article");
    await expect(card).toBeVisible();
    if (i < 4) await expect(card.locator("svg").first()).toBeVisible();
    if (i === 2) await expect(card).toContainText("양쪽 LED를 노란색으로 정하기");
    if (i === 4) await expect(card).toContainText("만일 왼쪽 바닥 센서 < 50이라면");
    for (const [width, height] of [[1280, 720], [320, 900]]) {
      await page.setViewportSize({ width, height });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `quiz ${i} width ${width}`).toBe(true);
    }
  }
});

test("눈금 재기·보물찾기·라인트레이서 미션이 검증·제출되고 잘못된 센서와 순서를 안내한다", async ({ page }) => {
  test.slow();
  // 1. line-measure: wrong sensor error vs pass & submit
  const frame = await openMission(page, "line-measure", project("line-measure", [[start, forever([node("dialog", sensor("leftProximity"), "speak", null)])]]));
  await expect(page.locator("iframe")).toHaveAttribute("allow", "serial");
  expect(await frame.evaluate(() => (navigator as Navigator & { serial: { getPorts(): Promise<unknown[]> } }).serial.getPorts().then((p) => `ports:${p.length}`, (e: Error) => e.name))).toBe("ports:0");
  await page.getByRole("button", { name: "조건 검증", exact: true }).click();
  await expect(page.locator("#practice-feedback")).toContainText("바닥 센서가 아니에요");

  const editor = page.frameLocator("iframe");
  await editor.locator("#entryCategoryarduino").click();
  await expect(editor.locator("#entryWorkspaceBlockMenu")).toContainText("햄스터S 연결하기");

  // Robot lessons report a 120s timeout message.
  await frame.evaluate('send("result", { x: 0, y: 0, speech: "", reason: "timeout", robotConnected: true })');
  await expect(page.getByRole("status").filter({ hasText: "120초가 지나 실행을 멈췄어요." })).toBeVisible();

  await setMission(page, "line-measure", project("line-measure", [[start, forever([node("dialog", sensor("leftFloor"), "speak", null)])]]));
  await page.getByRole("button", { name: "조건 검증", exact: true }).click();
  await expect(page.locator("#practice-feedback")).toContainText("목표 조건을 확인했어요");
  await page.getByRole("button", { name: "작품 제출", exact: true }).click();
  await expect(page.getByRole("button", { name: "이 작품 제출 완료", exact: true })).toBeVisible();

  // 2. line-treasure: stop before wait error vs pass & submit
  await setMission(page, "line-treasure", project("line-treasure", [[start, node("hamsterlite_follow_line_using", "BLACK", "BOTH", null), node("hamsterlite_stop", null)]]));
  await page.getByRole("button", { name: "조건 검증", exact: true }).click();
  await expect(page.locator("#practice-feedback")).toContainText("될 때까지 기다리기");

  await setMission(page, "line-treasure", project("line-treasure", [[start, node("hamsterlite_follow_line_using", "BLACK", "BOTH", null), node("wait_until_true", node("hamsterlite_hand_found"), null), node("hamsterlite_stop", null), node("hamsterlite_set_led_to", "BOTH", "6", null), node("hamsterlite_play_note_for", "4", "4", text("0.5"), null)]]));
  await page.getByRole("button", { name: "조건 검증", exact: true }).click();
  await expect(page.locator("#practice-feedback")).toContainText("목표 조건을 확인했어요");
  await page.getByRole("button", { name: "작품 제출", exact: true }).click();
  await expect(page.getByRole("button", { name: "이 작품 제출 완료", exact: true })).toBeVisible();

  // 3. line-diy: missing wait-after-stop error vs multi-treasure pass & submit, plus EntryJS chip colors
  const follow = node("hamsterlite_follow_line_using", "BLACK", "BOTH", null);
  const hand = node("hamsterlite_hand_found");
  const notHand = node("boolean_not", null, hand, null);
  const stop = node("hamsterlite_stop", null);
  const led = node("hamsterlite_set_led_to", "BOTH", "6", null);
  const beep = node("hamsterlite_beep", null);
  const clearLed = node("hamsterlite_clear_led", "BOTH", null);
  await setMission(page, "line-diy", project("line-diy", [[start, node("hamsterlite_set_following_speed_to", "5", null), loop("3", [follow, node("wait_until_true", hand, null), stop, led, beep, clearLed])]]));
  await expect(page.getByText("보물 3개를 차례로 찾아 주세요")).toBeVisible();
  await page.getByRole("button", { name: "조건 검증", exact: true }).click();
  await expect(page.locator("#practice-feedback")).toContainText("보물을 치울 때까지 기다리지 않으면");

  await setMission(page, "line-diy", project("line-diy", [[start, node("hamsterlite_set_following_speed_to", "5", null), loop("3", [follow, node("wait_until_true", hand, null), stop, led, beep, node("wait_until_true", notHand, null), clearLed])]]));
  await page.getByText("블록 연결 힌트 보기", { exact: true }).click();
  const startChip = page.locator('[data-category="start"]').first();
  const arduinoChip = page.locator('[data-category="arduino"]').first();
  await expect(startChip).toHaveCSS("border-left-color", "rgb(0, 180, 0)");
  await expect(startChip).toHaveCSS("background-color", "rgb(227, 249, 227)");
  await expect(startChip).toHaveCSS("color", "rgb(31, 42, 56)");
  await expect(arduinoChip).toHaveCSS("border-left-color", "rgb(0, 182, 177)");
  await expect(arduinoChip).toHaveCSS("background-color", "rgb(223, 248, 247)");
  await page.getByRole("button", { name: "조건 검증", exact: true }).click();
  await expect(page.locator("#practice-feedback")).toContainText("목표 조건을 확인했어요");
  await page.getByRole("button", { name: "작품 제출", exact: true }).click();
  await expect(page.getByRole("button", { name: "이 작품 제출 완료", exact: true })).toBeVisible();
  await expect(page.locator("#tab-practice")).toHaveAttribute("aria-label", "실습 100%");
  await expect(page.locator("#tab-practice")).toContainText("완료");

  const saved = (await db.collection("csWork").doc(`student-20101__${id}`).get()).data()!;
  expect(saved.missions["line-measure"].submission).toBeTruthy();
  expect(saved.missions["line-treasure"].submission).toBeTruthy();
  expect(saved.missions["line-diy"].submission).toBeTruthy();
});

test("자유 탐구는 진행률에 들지 않고, 저장·새로고침·이탈 가드가 동작한다", async ({ page }) => {
  await openMission(page, "line-free", project("line-free", [[start, node("hamsterlite_set_both_wheels_to", text("30"), text("30"), null)]]));
  await expect(page.getByRole("heading", { name: "탐구 · 보물 탐험 업그레이드" })).toBeVisible();
  await expect(page.getByText("자유 탐구 · 기본 완료 조건에 포함되지 않아요")).toBeVisible();
  await entryStart(page).click();
  await expect(page.getByRole("status").filter({ hasText: "로봇이 연결되지 않았어요" })).toBeVisible({ timeout: 20000 });
  await page.getByRole("button", { name: "조건 검증", exact: true }).click();
  await expect(page.locator("#practice-feedback")).toContainText("목표 조건을 확인했어요");
  await page.getByRole("button", { name: "작품 제출", exact: true }).click();
  await expect(page.getByRole("button", { name: "이 작품 제출 완료", exact: true })).toBeVisible();
  await expect(page.locator("#tab-practice")).toContainText("0/3");

  const reflection = page.getByRole("textbox", { name: "오늘 발견한 것을 한 줄로 남겨볼까요?" });
  await reflection.fill("검은 선 값과 흰 바탕 값의 중간이 기준값이에요.");
  await saveDraft(page);
  await expect(page.locator("[data-lesson-shell] header [role=\"status\"]")).toHaveText("저장 완료");

  await reflection.fill("바퀴 속도를 낮추니 커브도 잘 돌아요.");
  await page.getByRole("link", { name: "수업 나가기" }).click();
  await expect(page.getByRole("dialog", { name: "저장하지 않은 변경이 있어요" })).toBeVisible();
  await page.getByRole("button", { name: "저장 후 나가기", exact: true }).click();
  await expect(page).toHaveURL(/\/student/);
});
