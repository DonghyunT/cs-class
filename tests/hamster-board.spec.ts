import { expect, test, type Page } from "@playwright/test";
import { RELEASED_LESSONS } from "../src/lib/classroom/catalog";
import { buildProgrammingProject, missionStarter, parseProgrammingProject, type EntryNode } from "../src/lib/classroom/programming-entry";
import type { Work } from "../src/lib/classroom/types";
import { db, entryReset, headers, readyStudent } from "./emulator";

const id = "hamster-board";
const node = (type: string, ...params: unknown[]): EntryNode => ({ type, params });
const start = node("when_run_button_click", null), go = node("hamsterlite_move_forward_once", null), right = node("hamsterlite_turn_once", "RIGHT", null);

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

async function openMission(page: Page, mission: string, source = missionStarter(mission), lesson = id) {
  await openLesson(page, lesson);
  const url = `/api/classroom/work/${lesson}`;
  const work: Work = await (await page.request.get(url)).json();
  expect((await page.request.post(url, { headers, data: { revision: work.revision, draft: { ...work.draft, stage: "practice", programming: { mission, projects: { [mission]: source }, reflection: "" } } } })).status()).toBe(200);
  await page.goto(`/classroom/${lesson}?from=dashboard`);
  await page.locator("iframe").scrollIntoViewIfNeeded();
  await expect(entryReset(page)).toBeEnabled({ timeout: 20000 });
}

test("말판 수업은 공개 목록에서 햄스터S 수업 다음에 있다", () => {
  const ids = RELEASED_LESSONS.map((lesson) => lesson.id);
  expect(ids.indexOf(id)).toBe(ids.indexOf("hamster-robot") + 1);
});

test("다섯 개 개념의 말판 그림이 모두 그려지고 가로로 넘치지 않는다", async ({ page }) => {
  await openLesson(page);
  await page.goto(`/classroom/${id}?from=dashboard`);
  const buttons = page.getByRole("navigation", { name: "개념 목록" }).getByRole("button");
  await expect(buttons).toHaveCount(5);
  for (let i = 0; i < 5; i++) {
    await buttons.nth(i).click();
    const figure = page.locator('figure[role="img"]');
    await expect(figure).toBeVisible();
    // The repeat concept compares blocks; the others draw the board or the hamster.
    if (i === 3) await expect(figure).toContainText("3번 반복하기");
    else await expect(figure.locator("svg").first()).toBeVisible();
    for (const width of [1440, 320]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `concept ${i} width ${width}`).toBe(true);
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
  }
});

test("다섯 개 퀴즈 문항의 말판 그림·블록 캡처가 깨지지 않고 가로로 넘치지 않는다", async ({ page }) => {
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
    for (const img of await card.locator("img").all()) {
      await expect(img).toBeVisible();
      const ok = await img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0);
      expect(ok, `quiz ${i} image`).toBe(true);
    }
    for (const [width, height] of [[1280, 720], [320, 900]]) {
      await page.setViewportSize({ width, height });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `quiz ${i} width ${width}`).toBe(true);
    }
  }
});

test("미션 설명 아래에 말판 그림과 출발·도착·장애물 칸이 글로 보인다", async ({ page }) => {
  await openMission(page, "board-avoid");
  const map = page.locator("aside figure").filter({ has: page.locator("svg") });
  await expect(map.locator("figcaption")).toHaveText("출발 A1(위를 봐요) · 도착 C3 · 장애물 A3·B2");
  await page.getByRole("button", { name: "칸마다 연주하기" }).click();
  await expect(page.locator("aside figure figcaption")).toHaveText("출발 A1(위를 봐요) · 도착 A4 · 연주 A1 도, A2 레, A3 미, A4 파");
  await page.setViewportSize({ width: 320, height: 900 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("학교 화면 폭에서 말판 그림은 목표 옆에 있고 작업실을 다른 수업보다 크게 밀어내지 않는다", async ({ page }) => {
  await openMission(page, "board-avoid");
  for (const [width, height] of [[1024, 768], [1280, 720]]) {
    await page.setViewportSize({ width, height });
    const figure = (await page.locator("aside figure").boundingBox())!, hint = (await page.getByText("블록 연결 힌트 보기").boundingBox())!;
    expect(figure.y + figure.height, `${width}: picture above the hint`).toBeLessThanOrEqual(hint.y);
    const top = await page.locator("iframe").evaluate((element) => element.getBoundingClientRect().top + window.scrollY);
    // The same bound as the other Entry lessons at 1280×720 (tests/ui-workspace-refinement.spec.ts).
    expect(top, `${width}: workspace top`).toBeLessThan(740);
  }
  // Focus mode keeps the goal text, which names the same crossings, and hides the picture.
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByRole("button", { name: "실습 집중 모드" }).click();
  await expect(page.locator("aside figure")).toBeHidden();
  await expect(page.locator("#programming-mission-title + p")).toContainText("A3과 B2");
});

test("말판 그림이 목표 아래로 내려오면 바로 아래 힌트 칸과 폭이 같다", async ({ page }) => {
  await openMission(page, "board-avoid");
  // 1440: the brief is the narrow left column; 390: the phone stacks everything.
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    await page.setViewportSize({ width, height });
    const figure = (await page.locator("aside figure").boundingBox())!;
    const hint = (await page.locator("aside details").filter({ hasText: "블록 연결 힌트 보기" }).first().boundingBox())!;
    expect(Math.abs(figure.x - hint.x), `${width}: left edges`).toBeLessThanOrEqual(1);
    expect(Math.abs(figure.width - hint.width), `${width}: widths`).toBeLessThanOrEqual(1);
  }
});

test("휴대폰 폭에서는 말판 그림이 목표 글 바로 아래에 오고, 그림 없는 수업의 목표 아래에는 빈칸이 생기지 않는다", async ({ page }) => {
  // The mission heading holds the title block (span, h3, goal p) and, in this lesson, the board figure.
  const gapBelowGoal = async () => page.locator("#programming-mission-title").evaluate((title) => {
    const block = title.parentElement!, goal = title.nextElementSibling!.getBoundingClientRect(), figure = block.parentElement!.querySelector("figure");
    return (figure ? figure.getBoundingClientRect().top : block.getBoundingClientRect().bottom) - goal.bottom;
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await openMission(page, "board-avoid");
  expect(await gapBelowGoal(), "board picture right under the goal").toBeLessThanOrEqual(16);
  // The heading rule is for the board picture only: another lesson's goal box ends with its text.
  await openMission(page, "robot-go", missionStarter("robot-go"), "hamster-robot");
  expect(await gapBelowGoal(), "no empty space under another lesson's goal").toBeLessThanOrEqual(1);
});

test("도착 칸 미션은 작업실의 말판 블록으로 검증·제출하고, 틀리면 멈춘 칸을 알려 준다", async ({ page }) => {
  await openMission(page, "board-path", project("board-path", [[start, go, go, right, go]]));
  await expect(page.locator("iframe")).toHaveAttribute("allow", "serial");
  const editor = page.frameLocator("iframe");
  await editor.locator("#entryCategoryarduino").click();
  await expect(editor.locator("#entryWorkspaceBlockMenu")).toContainText("말판 앞으로 한 칸 이동하기");
  await page.getByRole("button", { name: "조건 검증", exact: true }).click();
  await expect(page.locator("#practice-feedback")).toContainText("햄스터가 B3에서 멈춰요. C3까지 가도록 블록을 고쳐 주세요.");

  await openMission(page, "board-path", project("board-path", [[start, go, go, right, go, go]]));
  await page.getByRole("button", { name: "조건 검증", exact: true }).click();
  await expect(page.locator("#practice-feedback")).toContainText("목표 조건을 확인했어요");
  await page.getByRole("button", { name: "작품 제출", exact: true }).click();
  await expect(page.getByRole("button", { name: "이 작품 제출 완료", exact: true })).toBeVisible();
  const saved = (await db.collection("csWork").doc(`student-20101__${id}`).get()).data()!;
  expect(saved.missions["board-path"].submission).toBeTruthy();
});
