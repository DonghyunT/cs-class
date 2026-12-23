import { expect, test, type Page } from "@playwright/test";
import { db, headers, readyStudent } from "./emulator";
import type { Work } from "../src/lib/classroom/types";
import type { ReviewProject } from "../src/lib/classroom/review/project";

// 학교 PC는 FHD라 창 안쪽이 약 1908×943이다. 나머지는 작은 노트북과 한 화면 배치의 하한에 가까운 크기다.
const sizes = [[1908, 943], [1440, 800], [1366, 650], [1024, 650]] as const;
const lessons = ["review-abstraction", "review-sandwich", "review-flowchart"];
const long = "수행평가 자료 조사는 했지만 발표 대본을 아직 쓰지 못해서 매일 밤 걱정만 하다가 잠들고 있는 상태예요.";
let originalClass: FirebaseFirestore.DocumentData | undefined;
test.beforeEach(async () => { originalClass = (await db.collection("csClasses").doc("2-1").get()).data(); });
test.afterEach(async ({ page }) => {
  await page.goto("about:blank");
  if (originalClass) await db.collection("csClasses").doc("2-1").set(originalClass);
  for (const id of lessons) await db.collection("csWork").doc(`student-20101__${id}`).delete();
});

async function open(page: Page, id: string, fields: Partial<ReviewProject>) {
  await readyStudent(page.request);
  await db.collection("csClasses").doc("2-1").update({ openedLessonIds: lessons, currentLessonId: null });
  await db.collection("csWork").doc(`student-20101__${id}`).delete();
  const work = await (await page.request.get(`/api/classroom/work/${id}`)).json() as Work;
  Object.assign(work.draft.reviewProject!, fields); work.draft.stage = "practice";
  expect((await page.request.post(`/api/classroom/work/${id}`, { headers, data: { revision: work.revision, draft: work.draft } })).ok()).toBe(true);
  await page.goto(`/classroom/${id}`);
  await expect(page.locator("[data-practice]")).toBeVisible();
}
const overflow = (page: Page) => page.evaluate(() => {
  const main = document.querySelector("main")!, root = document.documentElement;
  return { page: root.scrollHeight - root.clientHeight, main: main.scrollHeight - main.clientHeight, side: Math.max(root.scrollWidth - root.clientWidth, main.scrollWidth - main.clientWidth) };
});
async function fits(page: Page, name: string, check: () => Promise<void>) {
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => overflow(page), `${name} ${width}×${height}`).toEqual({ page: 0, main: 0, side: 0 });
    await page.screenshot({ path: test.info().outputPath(`${name}-${width}.png`) });
    await check();
  }
}
const height = (page: Page, name: string) => page.getByRole("region", { name, exact: true }).evaluate(element => element.clientHeight);

test("추상화의 네 단계와 닥터 대화가 집중 모드 없이 한 화면에 들어온다", async ({ page }) => {
  await open(page, "review-abstraction", { tutorialDone: true, view: "workbook", step: 1, topic: "수행평가 준비", current: long, goal: "마감 하루 전에 대본을 끝내고 두 번 연습한 상태", conditions: ["밤 10시 전에 끝내기", "직접 쓰기", "친구와 나눈 역할 지키기"], core: ["남은 날짜", "발표 시간", "맡은 역할"], noise: ["발표 자료 색"], plans: ["오늘은 대본 첫 문단을 쓴다", "내일 나머지를 쓴다", "모레 소리 내어 두 번 연습한다"] });
  for (const step of [1, 2, 3, 4]) {
    await expect(page.getByText(`${step}/4단계`, { exact: false })).toBeVisible();
    await fits(page, `abstraction-${step}`, async () => {
      expect(await height(page, "닥터 대화")).toBeGreaterThanOrEqual(page.viewportSize()!.height > 900 ? 480 : 240);
      await expect(page.getByRole("button", { name: "이전 단계", exact: true })).toBeInViewport({ ratio: 1 });
      await expect(page.getByRole("complementary", { name: "추상화 닥터" }).getByRole("textbox")).toBeInViewport({ ratio: 1 });
    });
    if (step < 4) await page.getByRole("button", { name: "다음 단계 →", exact: true }).click();
  }
});

test("샌드위치의 주방·대화·기록·제출이 집중 모드 없이 한 화면에 들어온다", async ({ page }) => {
  await open(page, "review-sandwich", {});
  const input = page.getByLabel("자연어 명령");
  const visible = async () => {
    expect(await height(page, "로봇과의 대화")).toBeGreaterThanOrEqual(page.viewportSize()!.height > 900 ? 420 : 160);
    expect(await page.locator("[data-practice=sandwich] svg").first().evaluate(element => element.getBoundingClientRect().height)).toBeGreaterThanOrEqual(150);
    await expect(input).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: "작품 검증", exact: true })).toBeInViewport({ ratio: 1 });
  };
  await fits(page, "sandwich-start", visible);
  for (const [index, command] of ["빵 봉지를 열어", "식빵 두 장을 꺼내", "잼 뚜껑을 열어", "칼에 잼을 묻혀"].entries()) {
    await input.fill(command); await page.getByRole("button", { name: "실행", exact: true }).click();
    await expect(page.locator("[data-command-id]")).toHaveCount(index + 1);
  }
  await fits(page, "sandwich-run", visible);
});

test("순서도의 다섯 단계가 집중 모드 없이 한 화면에 들어온다", async ({ page }) => {
  await open(page, "review-flowchart", { mission: "1", guideStep: 4 });
  const steps = page.getByRole("navigation", { name: "순서도 실습", exact: true }).getByRole("button");
  for (const index of [0, 1, 2, 3, 4]) {
    await steps.nth(index).click();
    await fits(page, `flowchart-${index + 1}`, async () => {
      expect(await page.getByLabel("실제 순서도 연결", { exact: true }).evaluate(element => element.clientHeight)).toBeGreaterThanOrEqual(page.viewportSize()!.height > 900 ? 480 : 240);
    });
  }
  const planner = page.getByRole("region", { name: "자연어 기획서", exact: true }), define = planner.getByRole("button", { name: "문제 정의", exact: true });
  await expect(define).toHaveAttribute("aria-expanded", "true");
  await planner.getByLabel("목표 상태", { exact: true }).fill(long); await define.click();
  await fits(page, "flowchart-plan", async () => { await expect(planner.getByRole("button", { name: "계획 카드 추가", exact: true })).toBeInViewport({ ratio: 1 }); });
  await planner.getByRole("button", { name: "✨ AI 도움·예시", exact: true }).click();
  const help = page.getByRole("dialog", { name: /AI 도움과 예시/ });
  await help.getByRole("button", { name: "비밀번호 5회 검증", exact: true }).click();
  await fits(page, "flowchart-help", async () => { for (const name of [/계획 제안받기/, "내 기획서에 넣기"]) await expect(help.getByRole("button", { name })).toBeInViewport({ ratio: 1 }); });
});

test("작은 창에서는 예전처럼 쪽 전체를 스크롤한다", async ({ page }) => {
  await open(page, "review-sandwich", {});
  for (const [width, height] of [[1000, 700], [1366, 560], [390, 740]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(async () => (await overflow(page)).page).toBeGreaterThan(100);
    expect((await overflow(page)).main).toBe(0);
  }
});
