import { expect, test, type Page } from "@playwright/test";
import { RELEASED_LESSONS } from "../src/lib/classroom/catalog";
import { buildProgrammingProject, missionStarter, parseProgrammingProject, type EntryNode } from "../src/lib/classroom/programming-entry";
import type { Work } from "../src/lib/classroom/types";
import { db, entryReset, entryStart, headers, readyStudent, saveDraft } from "./emulator";

const id = "hamster-pet";
const node = (type: string, ...params: unknown[]): EntryNode => ({ type, params });
const text = (v: string) => node("text", v);
const start = node("when_run_button_click", null);
const forever = (inner: EntryNode[]): EntryNode => ({ ...node("repeat_inf", null, null), statements: [inner] });
const ifElse = (cond: EntryNode, yes: EntryNode[], no: EntryNode[]): EntryNode => ({ ...node("if_else", cond, null, null), statements: [yes, no] });
const sensor = (kind = "leftProximity") => node("hamsterlite_value", kind);
const cmp = (l: EntryNode, op: string, r: EntryNode) => node("boolean_basic_operator", l, op, r);
const wheels = (l: string, r: string) => node("hamsterlite_set_both_wheels_to", text(l), text(r), null);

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

async function verify(page: Page, expected: string) {
  await page.getByRole("button", { name: "조건 검증", exact: true }).click();
  await expect(page.locator("#practice-feedback")).toContainText(expected);
}

async function submit(page: Page) {
  await verify(page, "목표 조건을 확인했어요");
  await page.getByRole("button", { name: "작품 제출", exact: true }).click();
  await expect(page.getByRole("button", { name: "이 작품 제출 완료", exact: true })).toBeVisible();
}

test("반려 로봇 수업은 공개 목록에서 자율주행 수업 다음에 있다", () => {
  const ids = RELEASED_LESSONS.map((lesson) => lesson.id);
  expect(ids.indexOf(id)).toBe(ids.indexOf("hamster-line") + 1);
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
    if (i === 0) await expect(card.locator("svg").first()).toBeVisible();
    if (i === 1 || i === 2) await expect(card).toContainText("만일 왼쪽 근접 센서 > 오른쪽 근접 센서 이라면");
    if (i === 3) { await expect(card).toContainText("만일 ①이라면"); await expect(card).toContainText("정지하기"); }
    for (const [width, height] of [[1280, 720], [320, 900]]) {
      await page.setViewportSize({ width, height });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `quiz ${i} width ${width}`).toBe(true);
    }
  }
});

test("손 거리 재기·손 따라오기·내 반려 로봇 미션이 검증·제출되고 잘못된 센서와 방향을 안내한다", async ({ page }) => {
  test.slow();
  // 1. pet-measure: a floor sensor is pointed out, the proximity sensor passes.
  const frame = await openMission(page, "pet-measure", project("pet-measure", [[start, forever([node("dialog", sensor("leftFloor"), "speak", null)])]]));
  await expect(page.locator("iframe")).toHaveAttribute("allow", "serial");
  await verify(page, "근접 센서가 아니에요");
  const editor = page.frameLocator("iframe");
  await editor.locator("#entryCategoryarduino").click();
  await expect(editor.locator("#entryWorkspaceBlockMenu")).toContainText("햄스터S 연결하기");
  // A stopped measuring loop shows the last number it said.
  await frame.evaluate('send("result", { x: 0, y: 0, speech: "42", reason: "stopped", robotConnected: true })');
  await expect(page.getByRole("status").filter({ hasText: "마지막 측정값: 42" })).toBeVisible();

  await setMission(page, "pet-measure", project("pet-measure", [[start, forever([node("dialog", sensor("leftProximity"), "speak", null)])]]));
  await submit(page);

  // 2. pet-follow: swapped wheel values are pointed out, heading for the hand passes.
  const compare = cmp(sensor("leftProximity"), "GREATER", sensor("rightProximity"));
  await setMission(page, "pet-follow", project("pet-follow", [[start, forever([ifElse(compare, [wheels("40", "10")], [wheels("10", "40")])])]]));
  await expect(page.getByText("값이 더 큰 쪽(손이 있는 쪽)으로 휘어 가게")).toBeVisible();
  await verify(page, "두 칸의 바퀴 값을 서로 바꿔 보세요");
  await setMission(page, "pet-follow", project("pet-follow", [[start, forever([ifElse(compare, [wheels("10", "40")], [wheels("40", "10")])])]]));
  await submit(page);

  // 3. pet-character: all three reactions are required and the missing ones are named; greeting and waiting passes.
  const near = cmp(sensor("leftProximity"), "GREATER", text("30"));
  const led = node("hamsterlite_set_led_to", "BOTH", "2", null), beep = node("hamsterlite_beep", null), turn = node("hamsterlite_turn_for_secs", "LEFT", text("0.5"), null);
  const stop = node("hamsterlite_stop", null), clearLed = node("hamsterlite_clear_led", "BOTH", null);
  await setMission(page, "pet-character", project("pet-character", [[start, forever([ifElse(near, [led], [stop, clearLed])])]]));
  await expect(page.getByText("① LED 켜기 ② 삐 소리 내기 ③ 제자리 돌기를 모두 해서 반기고")).toBeVisible();
  await verify(page, "소리 내기·돌기가 빠졌어요");
  await setMission(page, "pet-character", project("pet-character", [[start, forever([ifElse(near, [led, beep, turn], [stop, clearLed])])]]));
  await submit(page);
  await expect(page.locator("#tab-practice")).toHaveAttribute("aria-label", "실습 100%");
  await expect(page.locator("#tab-practice")).toContainText("완료");

  const saved = (await db.collection("csWork").doc(`student-20101__${id}`).get()).data()!;
  expect(saved.missions["pet-measure"].submission).toBeTruthy();
  expect(saved.missions["pet-follow"].submission).toBeTruthy();
  expect(saved.missions["pet-character"].submission).toBeTruthy();
});

test("자유 탐구는 진행률에 들지 않고, 저장·새로고침·이탈 가드가 동작한다", async ({ page }) => {
  await openMission(page, "pet-free", project("pet-free", [[start, node("hamsterlite_set_led_to", "BOTH", "2", null)]]));
  await expect(page.getByRole("heading", { name: "탐구 · 짝의 로봇 써 보고 고치기" })).toBeVisible();
  await expect(page.getByText("자유 탐구 · 기본 완료 조건에 포함되지 않아요")).toBeVisible();
  await entryStart(page).click();
  await expect(page.getByRole("status").filter({ hasText: "로봇이 연결되지 않았어요" })).toBeVisible({ timeout: 20000 });
  await submit(page);
  await expect(page.locator("#tab-practice")).toContainText("0/3");

  const reflection = page.getByRole("textbox", { name: "오늘 발견한 것을 한 줄로 남겨볼까요?" });
  await reflection.fill("기준값을 30에서 45로 올리니 더 가까이 와야 반겨요.");
  await saveDraft(page);
  await expect(page.locator("[data-lesson-shell] header [role=\"status\"]")).toHaveText("저장 완료");
  await page.reload();
  await page.getByRole("tab", { name: /실습/ }).click();
  await expect(page.getByRole("textbox", { name: "오늘 발견한 것을 한 줄로 남겨볼까요?" })).toHaveValue("기준값을 30에서 45로 올리니 더 가까이 와야 반겨요.");
  await expect(entryReset(page)).toBeEnabled({ timeout: 20000 });

  await page.getByRole("textbox", { name: "오늘 발견한 것을 한 줄로 남겨볼까요?" }).fill("짝이 손을 치우면 불이 꺼지는 게 좋다고 했어요.");
  await page.getByRole("link", { name: "수업 나가기" }).click();
  await expect(page.getByRole("dialog", { name: "저장하지 않은 변경이 있어요" })).toBeVisible();
  await page.getByRole("button", { name: "저장 후 나가기", exact: true }).click();
  await expect(page).toHaveURL(/\/student/);
});
