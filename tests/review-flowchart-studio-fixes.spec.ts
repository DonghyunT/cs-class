import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { db, headers, readyStudent, saveDraft } from "./emulator";
import type { Work } from "../src/lib/classroom/types";
import { initialReviewProject, type FlowchartProject } from "../src/lib/classroom/review/project";
import { flowNodeSize } from "../src/lib/classroom/review/flow-experience";
import { flowchartPresets } from "../src/components/student/review/flowchart-presets";

const workUrl = "/api/classroom/work/review-flowchart";
const workId = "student-20101__review-flowchart";
async function readWork(request: APIRequestContext): Promise<Work> {
  const response = await request.get(workUrl);
  expect(response.status()).toBe(200);
  return await response.json() as Work;
}
async function prepare(page: Page, patch: Partial<FlowchartProject> = {}) {
  await readyStudent(page.request);
  await db.collection("csClasses").doc("2-1").update({ currentLessonId: null, openedLessonIds: ["review-flowchart"] });
  await db.collection("csWork").doc(workId).delete();
  const work = await readWork(page.request);
  if (work.draft.reviewProject?.type !== "flowchart") throw Error("wrong project");
  Object.assign(work.draft.reviewProject, {
    mission: "free", current: "준비 전", goal: "준비 완료", conditions: ["빠짐없이 준비"],
    nodes: [{ id: "start", shape: "terminal", text: "시작", x: 120, y: 40 }, { id: "step", shape: "process", text: "준비하기", x: 120, y: 190 }, { id: "end", shape: "terminal", text: "종료", x: 120, y: 340 }],
    edges: [{ from: "start", to: "step", label: "" }, { from: "step", to: "end", label: "" }],
  } satisfies Partial<FlowchartProject>, patch);
  expect((await page.request.post(workUrl, { headers, data: { revision: work.revision, draft: work.draft } })).status()).toBe(200);
  await page.goto("/classroom/review-flowchart?from=lessons");
  await page.getByRole("tab", { name: /실습/ }).click();
}

test.describe("순서도 자유 공방 복원 보강", () => {
  let originalClass: FirebaseFirestore.DocumentData | undefined;
  test.beforeEach(async ({ page }) => { await page.goto("about:blank"); originalClass = (await db.collection("csClasses").doc("2-1").get()).data(); });
  test.afterEach(async ({ page }) => { await page.goto("about:blank"); if (originalClass) await db.collection("csClasses").doc("2-1").set(originalClass); await db.collection("csWork").doc(workId).delete(); });

  test("AI 준비 저장 중 추가한 기호 문구는 AI 응답으로 덮지 않는다", async ({ page }) => {
    await prepare(page, { cards: [{ id: "plan", type: "sequence", text: "준비하기", yes: "", no: "" }] });
    const step = page.locator('[data-flow-node="step"]');
    await step.focus(); await page.keyboard.press("F2");
    await page.getByRole("textbox", { name: "처리 기호 문구 직접 편집", exact: true }).fill("준비 snapshot A"); await page.keyboard.press("Enter");
    let started!: () => void, release!: () => void;
    const pending = new Promise<void>(resolve => { started = resolve; }), gate = new Promise<void>(resolve => { release = resolve; });
    await page.route(`**${workUrl}`, async route => {
      if (route.request().method() !== "POST") return route.continue();
      const response = await route.fetch(); started(); await gate; await route.fulfill({ response });
    });
    await page.getByRole("button", { name: "AI 설계 점검·제출 열기", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: /Solar AI 설계 점검/ });
    const aiResponse = page.waitForResponse(response => new URL(response.url()).pathname === "/api/classroom/ai" && response.request().method() === "POST");
    try {
      await dialog.getByRole("button", { name: "AI 설계 리뷰 받기" }).click(); await Promise.race([pending, new Promise((_, reject) => setTimeout(() => reject(Error("저장 준비 요청 없음")), 10000))]);
      await dialog.press("Escape"); await step.focus(); await page.keyboard.press("F2");
      await page.getByRole("textbox", { name: "처리 기호 문구 직접 편집", exact: true }).fill("추가 편집 B"); await page.keyboard.press("Enter");
    } finally { release(); }
    expect((await aiResponse).status()).toBe(200);
    await expect(page.getByRole("button", { name: "저장", exact: true })).toBeEnabled();
    await expect(page.locator('[data-lesson-shell] header [role=status]')).toHaveText("저장하지 않은 변경 있음");
    await expect(step).toContainText("추가 편집 B");
    expect(((await readWork(page.request)).draft.reviewProject as FlowchartProject).nodes.find(node => node.id === "step")?.text).toBe("준비 snapshot A");
  });

  test("기존 출구를 덮어쓰지 않고 빠진 시작 기호를 다시 추가한다", async ({ page }) => {
    await prepare(page);
    await expect(page.getByText("키보드 편집 · 기호와 연결 설정", { exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "시작 다음 연결점", exact: true }).focus(); await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "종료 연결 받기", exact: true }).focus(); await page.keyboard.press("Enter");
    await expect(page.getByRole("status").filter({ hasText: "기존 화살표를 두 번 눌러 지운 뒤" })).toBeVisible();
    expect((await readWork(page.request)).draft.reviewProject).toMatchObject({ edges: [{ from: "start", to: "step", label: "" }, { from: "step", to: "end", label: "" }] });
    await page.getByRole("button", { name: "시작·종료 기호: 시작", exact: true }).focus(); await page.keyboard.press("Delete");
    await page.getByRole("button", { name: "시작·종료 기호 추가", exact: true }).click();
    await saveDraft(page);
    await expect.poll(async () => { const p = (await readWork(page.request)).draft.reviewProject as FlowchartProject; return p.nodes.filter(n => n.shape === "terminal").map(n => n.text).sort(); }).toEqual(["시작", "종료"]);
    await page.getByRole("button", { name: "시작·종료 기호 추가", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "시작과 종료 기호가 이미" })).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("실제 순서도 연결", { exact: true }).locator('[data-flow-node][data-shape="terminal"]')).toHaveCount(2);
  });

  test("백지에서는 문제와 계획을 바로 직접 쓰고 AI 없이 저장한다", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1908, height: 943 });
    const blank = initialReviewProject("flowchart") as FlowchartProject;
    let aiCalls = 0; page.on("request", request => { if (request.url().endsWith("/api/classroom/ai")) aiCalls++; });
    const errors: string[] = []; page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
    await prepare(page, { current: "", goal: "", conditions: [], nodes: blank.nodes, edges: [] });
    const planner = page.getByRole("region", { name: "자연어 기획서", exact: true }), define = planner.getByRole("button", { name: "문제 정의", exact: true });
    await expect(define).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("region", { name: "자유 기호 보관함", exact: true })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("plan-1-blank.png") });
    await planner.getByLabel("현재 상태", { exact: true }).fill("내가 직접 정의한 문제");
    await planner.getByLabel("목표 상태", { exact: true }).fill("내가 정한 목표");
    await planner.getByRole("button", { name: "계획 카드 추가", exact: true }).click(); await page.keyboard.type("내가 쓴 첫 계획");
    await define.click(); await expect(planner.getByText("🎯 내가 정한 목표")).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("plan-2-written.png") });
    await saveDraft(page);
    await expect.poll(async () => (await readWork(page.request)).draft.reviewProject).toMatchObject({ current: "내가 직접 정의한 문제", goal: "내가 정한 목표", cards: [{ text: "내가 쓴 첫 계획" }], nodes: blank.nodes, edges: [] });
    await page.reload(); await expect(define).toHaveAttribute("aria-expanded", "false");
    expect(aiCalls).toBe(0); expect(errors).toEqual([]);
  });

  test("예시는 살펴본 뒤 넣고 직접 쓴 내용이 바뀔 때만 알린다", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1908, height: 943 });
    const blank = initialReviewProject("flowchart") as FlowchartProject;
    await prepare(page, { current: "", goal: "", conditions: [], nodes: blank.nodes, edges: [] });
    const planner = page.getByRole("region", { name: "자연어 기획서", exact: true }), open = planner.getByRole("button", { name: "✨ AI 도움·예시", exact: true });
    const help = page.getByRole("dialog", { name: /AI 도움과 예시/ }), put = help.getByRole("button", { name: "내 기획서에 넣기", exact: true }), warning = help.getByText(/이 예시로 바뀌어요/);
    await open.click(); await help.getByRole("button", { name: "비밀번호 5회 검증", exact: true }).click();
    await expect(help.getByRole("list", { name: "제안한 계획", exact: true })).toContainText("시도 횟수가 5 미만"); await expect(warning).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath("plan-3-example.png") });
    await put.click(); await expect(planner.getByLabel("반복 지속 조건", { exact: true })).toHaveValue(/5.*동안/);
    // 넣은 예시를 그대로 두었으면 알리지 않고, 고쳤으면 알린다.
    await open.click(); await help.getByRole("button", { name: "지각 방지 등교 작전", exact: true }).click(); await expect(warning).toHaveCount(0); await put.click();
    await planner.getByLabel("실행 계획", { exact: true }).first().fill("내가 고친 계획");
    await open.click(); await help.getByRole("button", { name: "비밀번호 5회 검증", exact: true }).click(); await expect(warning).toBeVisible();
    await help.press("Escape"); await expect(planner.getByLabel("실행 계획", { exact: true }).first()).toHaveValue("내가 고친 계획");
  });

  test("새 기호는 서로 겹치지 않게 아래에 놓이고 정렬은 화살표 차례를 따른다", async ({ page }) => {
    await page.setViewportSize({ width: 1908, height: 943 }); await prepare(page);
    for (const name of ["처리", "판단", "처리"]) await page.getByRole("button", { name: `${name} 기호 추가`, exact: true }).click();
    await saveDraft(page);
    const nodes = async () => ((await readWork(page.request)).draft.reviewProject as FlowchartProject).nodes;
    await expect.poll(async () => (await nodes()).length).toBe(6);
    const placed = (await nodes()).toSorted((a, b) => a.y - b.y);
    for (let i = 1; i < placed.length; i++) expect(placed[i].y).toBeGreaterThanOrEqual(placed[i - 1].y + flowNodeSize(placed[i - 1]).height);
    await expect(page.locator(`[data-flow-node="${placed.at(-1)!.id}"]`)).toBeInViewport();
    await page.getByRole("button", { name: "기호 세로 정렬", exact: true }).click(); await saveDraft(page);
    await expect.poll(async () => (await nodes()).toSorted((a, b) => a.y - b.y).at(-1)!.id).toBe("end");
    expect((await nodes()).toSorted((a, b) => a.y - b.y).slice(0, 2).map(node => node.id)).toEqual(["start", "step"]);
  });

  test("비우기 뒤 시작·종료가 화면에 보이고, 기호 문구를 쓴 한 번은 한 번에 되돌린다", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 650 });
    await prepare(page, { nodes: [{ id: "start", shape: "terminal", text: "시작", x: 120, y: 40 }, { id: "low", shape: "process", text: "먼 곳", x: 120, y: 1500 }, { id: "end", shape: "terminal", text: "종료", x: 120, y: 1700 }], edges: [] });
    const node = page.getByRole("button", { name: /^처리 기호:/ });
    await node.focus(); await page.keyboard.press("Enter"); await page.keyboard.press("Enter");
    const editor = page.getByRole("textbox", { name: "처리 기호 문구 직접 편집", exact: true });
    await expect(editor).toBeFocused(); await page.keyboard.type("new text"); await page.keyboard.press("Enter");
    await expect(node).toHaveAttribute("aria-label", "처리 기호: new text");
    await page.getByRole("button", { name: "편집 되돌리기", exact: true }).click();
    await expect(node).toHaveAttribute("aria-label", "처리 기호: 먼 곳");
    await page.getByRole("button", { name: "캔버스 초기화", exact: true }).click(); await page.getByRole("button", { name: "기호와 화살표 비우기", exact: true }).click();
    for (const text of ["시작", "종료"]) await expect(page.getByRole("button", { name: `시작·종료 기호: ${text}`, exact: true })).toBeInViewport();
  });

  test("기호 한가운데에 놓아도 화살표가 이어지고, 끌어 놓은 새 기호에서 바로 글을 쓸 수 있다", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 }); await prepare(page, { edges: [] });
    const box = async (name: string) => (await page.getByRole("button", { name, exact: true }).boundingBox())!;
    const from = await box("시작 다음 연결점"), to = await box("처리 기호: 준비하기");
    // 끄는 중에 Escape를 누르면 놓아도 이어지지 않는다.
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2); await page.mouse.down(); await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 }); await page.keyboard.press("Escape"); await page.mouse.up();
    await expect(page.getByRole("button", { name: "시작에서 준비하기 다음 연결선 삭제", exact: true })).toHaveCount(0);
    await expect(page.locator("[data-pending-edge]")).toHaveCount(0);
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2); await page.mouse.down(); await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 }); await page.mouse.up();
    await expect(page.getByRole("button", { name: "시작에서 준비하기 다음 연결선 삭제", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "처리 기호 추가", exact: true }).dragTo(page.getByLabel("실제 순서도 연결", { exact: true }), { targetPosition: { x: 520, y: 260 } });
    const added = page.getByRole("button", { name: "처리 기호: 내용 입력", exact: true });
    await expect(added).toBeFocused(); await page.keyboard.press("Enter"); await page.keyboard.type("new step"); await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "처리 기호: new step", exact: true })).toBeVisible();
  });

  test("바짝 붙인 두 기호 사이에서도 위 기호의 나가는 점으로 화살표를 그린다", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const gap of [6, 14]) {
      await prepare(page, { nodes: [{ id: "start", shape: "terminal", text: "시작", x: 120, y: 40 }, { id: "check", shape: "decision", text: "비가 오나?", x: 88, y: 160 }, { id: "step", shape: "process", text: "준비하기", x: 120, y: 276 + gap }, { id: "end", shape: "terminal", text: "종료", x: 120, y: 520 }], edges: [] });
      const exit = (await page.getByRole("button", { name: "비가 오나? 예 연결점", exact: true }).locator("circle").last().boundingBox())!, body = (await page.getByRole("button", { name: "처리 기호: 준비하기", exact: true }).boundingBox())!;
      await page.mouse.move(exit.x + exit.width / 2, exit.y + exit.height / 2); await page.mouse.down(); await page.mouse.move(body.x + 60, body.y + body.height / 2, { steps: 8 }); await page.mouse.up();
      await expect(page.getByRole("button", { name: "비가 오나?에서 준비하기 예 연결선 삭제", exact: true })).toBeVisible();
      await expect(page.locator("[data-pending-edge]")).toHaveCount(0);
    }
  });

  test("AI 리뷰가 오면 검증을 다시 누르지 않아도 안내가 리뷰 결과로 바뀐다", async ({ page }) => {
    await prepare(page, { cards: [{ id: "c", type: "sequence", text: "준비하기", yes: "", no: "" }] });
    await page.getByRole("button", { name: "AI 설계 점검·제출 열기", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: /Solar AI 설계 점검/ }), feedback = dialog.locator("#review-action-feedback");
    await dialog.getByRole("button", { name: "작품 검증", exact: true }).click();
    await expect(feedback).toContainText("AI 설계 리뷰를 받아 주세요");
    await dialog.getByRole("button", { name: "AI 설계 리뷰 받기" }).click();
    await expect(feedback).toContainText("AI 리뷰가 보완할 점을 알려 줬으니");
    await expect(dialog.getByText(/현재 작품 리뷰 · 보완해 보세요/)).toBeVisible();
  });

  test("카드 종류를 바꿔도 행동은 행동 칸에 남고, AI 계획 뒤에도 내가 쓴 문제를 바꾸기 전에 묻는다", async ({ page }) => {
    await prepare(page, { cards: [{ id: "c", type: "sequence", text: "가방을 챙긴다", yes: "", no: "" }] });
    const planner = page.getByRole("region", { name: "자연어 기획서", exact: true });
    await planner.getByLabel("구조", { exact: true }).selectOption("loop");
    await expect(planner.getByLabel("반복할 행동", { exact: true })).toHaveValue("가방을 챙긴다"); await expect(planner.getByLabel("반복 지속 조건", { exact: true })).toHaveValue("");
    await planner.getByLabel("구조", { exact: true }).selectOption("sequence");
    await expect(planner.getByLabel("실행 계획", { exact: true })).toHaveValue("가방을 챙긴다");
    const open = page.getByRole("button", { name: /AI 도움·예시/ }), help = page.getByRole("dialog"), insert = help.getByRole("button", { name: "내 기획서에 넣기", exact: true });
    await open.click(); await help.getByRole("button", { name: /AI에게 계획 제안받기/ }).click(); await insert.click(); await expect(help).toBeHidden();
    await open.click(); await help.getByRole("button", { name: /지각 방지 등교 작전/ }).click();
    await expect(help.getByText("지금 적어 둔 문제와 계획이 이 예시로 바뀌어요.")).toBeVisible();
  });

  test("낮은 창의 예시 공방에서도 예와 아니오가 모두 보인다", async ({ page }) => {
    for (const size of [{ width: 1366, height: 650 }, { width: 1024, height: 650 }]) {
      await page.setViewportSize(size); await prepare(page);
      await page.getByRole("navigation", { name: "순서도 실습", exact: true }).getByRole("button", { name: /4\. 예시 공방/ }).click();
      await page.getByRole("button", { name: /전체 완성/ }).click(); await page.getByRole("button", { name: "자동 실행", exact: true }).click();
      const no = page.getByRole("button", { name: /아니오로 진행/ });
      await expect(no).toBeVisible({ timeout: 15000 }); await expect(no).toBeInViewport({ ratio: 1 });
      await expect(page.getByRole("button", { name: /예로 진행/ })).toBeInViewport({ ratio: 1 });
      // Enter를 한 번 더 눌러도 자동 실행이 멈추지 않는다.
      await no.focus(); await page.keyboard.press("Enter"); await page.keyboard.press("Enter");
      await expect(page.getByRole("button", { name: /^(자동 실행 일시정지|다시 실행)$/ })).toBeVisible();
    }
  });

  test("구조 점검은 AI 요청 없이 결손 기호로 이동한다", async ({ page }) => {
    await prepare(page);
    const node = page.getByRole("button", { name: "처리 기호: 준비하기", exact: true });
    await node.focus(); await page.keyboard.press("F2");
    await page.getByRole("textbox", { name: "처리 기호 문구 직접 편집", exact: true }).fill(""); await page.keyboard.press("Enter");
    let aiCalls = 0; page.on("request", request => { if (request.url().includes("/ai")) aiCalls++; });
    await page.getByRole("button", { name: "AI 설계 점검·제출 열기", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: /Solar AI 설계 점검/ });
    await expect(dialog.getByRole("region", { name: "기본 구조 점검", exact: true })).toBeVisible();
    await dialog.getByRole("button", { name: /처리 기호의 내용이 비어 있어요/ }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('[data-flow-node="step"]')).toBeFocused();
    await page.keyboard.press("F2"); await expect(page.getByRole("textbox", { name: "처리 기호 문구 직접 편집", exact: true })).toBeFocused();
    expect(aiCalls).toBe(0);
  });

  test("현재와 목표만 적어도 AI가 조건·핵심과 계획을 제안하고 넣은 뒤 저장된다", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1908, height: 943 });
    const blank = initialReviewProject("flowchart") as FlowchartProject;
    await prepare(page, { current: "", goal: "", conditions: [], nodes: blank.nodes, edges: [] });
    let aiCalls = 0; page.on("request", request => { if (request.url().endsWith("/api/classroom/ai")) aiCalls++; });
    const planner = page.getByRole("region", { name: "자연어 기획서", exact: true });
    await planner.getByRole("button", { name: "✨ AI 도움·예시", exact: true }).click();
    const help = page.getByRole("dialog", { name: /AI 도움과 예시/ }), ask = help.getByRole("button", { name: /AI에게 계획 제안받기/ }), offer = help.getByRole("region", { name: "제안 살펴보기", exact: true });
    await expect(ask).toBeDisabled(); await expect(help.getByLabel("필수 조건", { exact: true })).toBeHidden();
    await help.getByLabel("현재 상태", { exact: true }).fill("아침 준비물을 빠뜨림"); await help.getByLabel("목표 상태", { exact: true }).fill("준비물을 모두 챙겨 등교함");
    await ask.click();
    await expect(offer.getByText(/합성 AI 피드백/)).toBeVisible(); await expect(offer.getByText("조건을 확인한다", { exact: true })).toBeVisible();
    await expect(offer.getByText("AI 제안", { exact: true })).toHaveCount(2); // 조건과 핵심만 AI가 채웠다.
    await page.screenshot({ path: testInfo.outputPath("plan-4-ai.png") });
    await offer.getByRole("button", { name: "내 기획서에 넣기", exact: true }).click();
    await expect(planner.getByText("🎯 준비물을 모두 챙겨 등교함")).toBeVisible(); await expect(planner.getByText("조건 1개")).toBeVisible();
    await saveDraft(page);
    await expect.poll(async () => (await readWork(page.request)).draft.reviewProject).toMatchObject({ current: "아침 준비물을 빠뜨림", goal: "준비물을 모두 챙겨 등교함", conditions: ["조건을 확인한다"], core: ["필요한 정보"], nodes: blank.nodes, edges: [], cards: [{ text: "상태 확인" }, { text: "조건 확인" }, { text: "목표 실행" }] });
    await page.reload(); await expect(page.getByLabel("실행 계획", { exact: true }).first()).toHaveValue("상태 확인");
    expect(aiCalls).toBe(1);
  });

  test("문제만 있는 예시로 시작하면 창에 남아 이전 조건 없이 AI 제안을 받는다", async ({ page }) => {
    await prepare(page, { cards: [{ id: "old", type: "sequence", text: "이전 계획", yes: "", no: "" }] });
    const planner = page.getByRole("region", { name: "자연어 기획서", exact: true }), help = page.getByRole("dialog", { name: /AI 도움과 예시/ });
    await planner.getByRole("button", { name: "✨ AI 도움·예시", exact: true }).click(); await help.getByRole("button", { name: "페트병 분리수거", exact: true }).click();
    await expect(help.getByText(/이 예시로 바뀌어요/)).toBeVisible();
    await help.getByRole("button", { name: "이 문제로 시작하기", exact: true }).click();
    await expect(help.getByLabel("현재 상태", { exact: true })).toHaveValue(/페트병/); await expect(help.getByRole("heading", { name: /AI 도움과 예시/ })).toBeFocused();
    const requested = page.waitForRequest(request => request.url().endsWith("/api/classroom/ai"));
    await help.getByRole("button", { name: /AI에게 계획 제안받기/ }).click();
    expect((await requested).postDataJSON().planning).toMatchObject({ current: expect.stringContaining("페트병"), conditions: [], core: [] });
    await help.getByRole("button", { name: "내 기획서에 넣기", exact: true }).click();
    await expect(planner.getByLabel("실행 계획", { exact: true })).toHaveCount(3);
  });

  test("추상화 처방전은 한 번에 계획까지 가져오고 기록이 없으면 안내하며 두 기록이 다르면 고르게 한다", async ({ page }) => {
    const abstractionId = "student-20101__review-abstraction", abstractionUrl = "/api/classroom/work/review-abstraction";
    await db.collection("csWork").doc(abstractionId).delete();
    await prepare(page);
    try {
      await db.collection("csClasses").doc("2-1").update({ openedLessonIds: ["review-flowchart", "review-abstraction"] });
      const planner = page.getByRole("region", { name: "자연어 기획서", exact: true }), define = planner.getByRole("button", { name: "문제 정의", exact: true });
      const read = planner.getByRole("button", { name: "📋 추상화에서 가져오기", exact: true });
      await read.click();
      await expect(planner.getByText(/아직 쓴 문제가 없어요/)).toBeVisible();
      await expect(planner.getByRole("alert")).toHaveCount(0);
      const work = await (await page.request.get(abstractionUrl)).json() as Work;
      if (work.draft.reviewProject?.type !== "abstraction") throw Error("wrong lesson");
      Object.assign(work.draft.reviewProject, { current: "늦게 일어남", goal: "일찍 등교함", conditions: ["7시 기상"], core: ["현재 시각"], plans: ["알람 맞추기", "", "교복 입기"] });
      expect((await page.request.post(abstractionUrl, { headers, data: { revision: work.revision, draft: work.draft } })).status()).toBe(200);
      await read.click(); await page.getByRole("alertdialog").getByRole("button", { name: "가져온 내용으로 바꾸기", exact: true }).click();
      await expect(planner.getByText("🎯 일찍 등교함")).toBeVisible(); await expect(define).toBeFocused(); await define.click();
      await expect(planner.getByLabel("현재 상태", { exact: true })).toHaveValue("늦게 일어남");
      await expect(planner.getByLabel("필수 조건", { exact: true })).toHaveValue("7시 기상");
      expect(await planner.getByLabel("실행 계획", { exact: true }).evaluateAll(elements => elements.map(element => (element as HTMLTextAreaElement).value))).toEqual(["알람 맞추기", "교복 입기"]);
      await page.route(`**${abstractionUrl}`, async route => {
        const response = await route.fetch(), body = await response.json() as Work;
        await route.fulfill({ response, json: { ...body, submission: { reviewProject: { ...body.draft.reviewProject, goal: "제출한 목표" } } } });
      });
      await read.click();
      await expect(planner.getByRole("button", { name: /최근 제출본.*제출한 목표/ })).toBeVisible();
      await planner.getByRole("button", { name: /지금 작성본.*일찍 등교함/ }).click();
      // 가져온 처방전도 학생이 쓴 내용이라 바꾸기 전에 묻는다.
      await page.getByRole("alertdialog").getByRole("button", { name: "가져온 내용으로 바꾸기", exact: true }).click();
      await expect(planner.getByText("🎯 일찍 등교함")).toBeVisible();
    } finally { await page.unrouteAll({ behavior: "wait" }); await db.collection("csWork").doc(abstractionId).delete(); }
  });
});

test("비밀번호 5회 예시는 성공 또는 횟수 한도까지 반복한다", () => {
  const preset = flowchartPresets.find(item => item.id === "login")!;
  expect(preset.conditions.join(" ")).toContain("5회");
  expect(preset.cards.find(card => card.type === "loop")).toMatchObject({ text: expect.stringMatching(/5.*동안/), yes: expect.stringContaining("시도 횟수") });
  expect(preset.cards.at(-1)).toMatchObject({ type: "selection", text: expect.stringContaining("성공"), no: expect.stringContaining("잠금") });
});
