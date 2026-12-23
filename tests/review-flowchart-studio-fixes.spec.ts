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
    await page.getByRole("button", { name: "AI 설계 점검 열기", exact: true }).click();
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
    await expect(page.getByRole("status").filter({ hasText: "기존 화살표를 먼저 삭제" })).toBeVisible();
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

  test("백지에서는 문제 고르기부터 시작하고 예시·직접 쓰기로 채운 기획서를 저장한다", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1908, height: 943 });
    const blank = initialReviewProject("flowchart") as FlowchartProject;
    await prepare(page, { current: "", goal: "", conditions: [], nodes: blank.nodes, edges: [] });
    const planner = page.getByRole("region", { name: "자연어 기획서", exact: true }), palette = page.getByRole("region", { name: "자유 기호 보관함", exact: true });
    await expect(planner.getByRole("heading", { name: "무엇을 해결할까요?", exact: true })).toBeVisible();
    await expect(palette).toBeHidden(); expect((await planner.boundingBox())!.width).toBe(440);
    await expect(planner.getByRole("button", { name: /AI와 계획 만들기/ })).toBeDisabled();
    await page.screenshot({ path: testInfo.outputPath("plan-1-problem.png") });
    await planner.getByRole("button", { name: "비밀번호 5회 검증", exact: true }).click();
    await expect(planner.getByRole("heading", { name: "내 계획 확인하기", exact: true })).toBeFocused();
    await expect(planner.getByLabel("반복 지속 조건", { exact: true })).toHaveValue(/5.*동안/);
    await page.screenshot({ path: testInfo.outputPath("plan-2-plan.png") });
    // 고른 예시를 그대로 두었으면 묻지 않고, 한 글자라도 고쳤으면 묻는다.
    await planner.getByRole("button", { name: "문제", exact: true }).click(); await planner.getByRole("button", { name: "지각 방지 등교 작전", exact: true }).click();
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    await planner.getByLabel("현재 상태", { exact: true }).fill("내가 직접 정의한 문제");
    await planner.getByRole("button", { name: "문제", exact: true }).click(); await planner.getByRole("button", { name: "비밀번호 5회 검증", exact: true }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "그대로 두기", exact: true }).click();
    await expect(planner.getByLabel(/한 문장으로/)).toHaveValue("내가 직접 정의한 문제");
    await planner.getByRole("button", { name: "직접 쓰기", exact: true }).click();
    await planner.getByRole("button", { name: "이 계획으로 그리기", exact: true }).click();
    await expect(palette).toBeVisible(); expect((await planner.boundingBox())!.width).toBe(300);
    await page.screenshot({ path: testInfo.outputPath("plan-3-draw.png") });
    await saveDraft(page);
    await expect.poll(async () => (await readWork(page.request)).draft.reviewProject).toMatchObject({ current: "내가 직접 정의한 문제", goal: "8시 10분 등교 버스 탑승", nodes: blank.nodes, edges: [] });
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

  test("구조 점검은 AI 요청 없이 결손 기호로 이동한다", async ({ page }) => {
    await prepare(page);
    const node = page.getByRole("button", { name: "처리 기호: 준비하기", exact: true });
    await node.focus(); await page.keyboard.press("F2");
    await page.getByRole("textbox", { name: "처리 기호 문구 직접 편집", exact: true }).fill(""); await page.keyboard.press("Enter");
    let aiCalls = 0; page.on("request", request => { if (request.url().includes("/ai")) aiCalls++; });
    await page.getByRole("button", { name: "AI 설계 점검 열기", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: /Solar AI 설계 점검/ });
    await expect(dialog.getByRole("region", { name: "기본 구조 점검", exact: true })).toBeVisible();
    await dialog.getByRole("button", { name: /이 기호의 내용이 비어 있습니다/ }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('[data-flow-node="step"]')).toBeFocused();
    await page.keyboard.press("F2"); await expect(page.getByRole("textbox", { name: "처리 기호 문구 직접 편집", exact: true })).toBeFocused();
    expect(aiCalls).toBe(0);
  });

  test("문제 한 문장만으로 AI가 빈칸과 계획을 채우고 저장한 뒤에도 남는다", async ({ page }) => {
    await prepare(page);
    const before = (await readWork(page.request)).draft.reviewProject as FlowchartProject;
    let aiCalls = 0;
    page.on("request", request => { if (request.url().endsWith("/api/classroom/ai")) aiCalls++; });
    const planner = page.getByRole("region", { name: "자연어 기획서", exact: true });
    await page.getByRole("button", { name: "자연어 기획서 채우기", exact: true }).click();
    for (const label of ["목표 상태", "필수 조건", "핵심 요소"]) await planner.getByLabel(label, { exact: true }).fill("");
    await planner.getByRole("button", { name: "문제", exact: true }).click();
    await planner.getByLabel(/한 문장으로/).fill("아침 준비물을 빠뜨리는 문제");
    expect(aiCalls).toBe(0);
    await planner.getByRole("button", { name: /AI와 계획 만들기/ }).click();
    await expect(planner.getByRole("heading", { name: "내 계획 확인하기", exact: true })).toBeFocused();
    await expect(planner.getByText(/합성 AI 피드백/)).toBeVisible();
    await expect(planner.getByLabel("목표 상태", { exact: true })).toHaveValue("합성 목표: 문제 해결");
    await expect(planner.getByLabel("필수 조건", { exact: true })).toHaveValue("조건을 확인한다");
    await expect(planner.getByLabel("핵심 요소", { exact: true })).toHaveValue("필요한 정보");
    await expect(planner.getByLabel("실행 계획", { exact: true })).toHaveCount(3);
    await planner.getByRole("button", { name: "이 계획으로 그리기", exact: true }).click();
    await saveDraft(page);
    await expect.poll(async () => (await readWork(page.request)).draft.reviewProject).toMatchObject({ current: "아침 준비물을 빠뜨리는 문제", goal: "합성 목표: 문제 해결", conditions: ["조건을 확인한다"], core: ["필요한 정보"], nodes: before.nodes, edges: before.edges, cards: [{ text: "상태 확인" }, { text: "조건 확인" }, { text: "목표 실행" }] });
    await page.reload();
    await expect(page.getByLabel("실행 계획", { exact: true }).first()).toHaveValue("상태 확인");
    await expect(planner.getByRole("heading", { name: "🎯 합성 목표: 문제 해결" })).toBeVisible();
    expect(aiCalls).toBe(1);
  });

  test("문제만 있는 예시는 이전 계획을 비우고 새 AI 제안을 받는다", async ({ page }) => {
    await prepare(page);
    const requests: { planning: { current: string; goal: string; conditions: string[]; core: string[] } }[] = [];
    await page.route("**/api/classroom/ai", async route => {
      requests.push(route.request().postDataJSON());
      const response = await route.fetch(), reply = await response.json();
      reply.result.definition = { goal: "페트병을 올바르게 분리수거하기", conditions: ["라벨을 떼고 세척하기"], core: ["페트병", "라벨"] };
      await route.fulfill({ response, json: reply });
    });
    const planner = page.getByRole("region", { name: "자연어 기획서", exact: true }), problem = planner.getByRole("button", { name: "문제", exact: true });
    await problem.click(); await planner.getByRole("button", { name: "비밀번호 5회 검증", exact: true }).click();
    // 저장해 둔 문제 정의도 직접 쓴 내용이므로 바꾸기 전에 묻는다.
    await page.getByRole("alertdialog").getByRole("button", { name: "고른 내용으로 바꾸기", exact: true }).click();
    await expect(planner.getByLabel("필수 조건", { exact: true })).toHaveValue(/5회/);
    await problem.click(); await planner.getByRole("button", { name: "페트병 분리수거", exact: true }).click();
    await expect(planner.getByLabel("현재 상태", { exact: true })).toHaveValue(/페트병/);
    await expect(planner.getByLabel("필수 조건", { exact: true })).toHaveValue("");
    await expect(planner.getByLabel("핵심 요소", { exact: true })).toHaveValue("");
    await expect(planner.locator("fieldset")).toHaveCount(0);
    await planner.getByRole("button", { name: /AI 제안 받기/ }).click();
    await expect(planner.getByLabel("실행 계획", { exact: true })).toHaveCount(3);
    await expect(planner.getByLabel("필수 조건", { exact: true })).toHaveValue("라벨을 떼고 세척하기");
    await expect(planner.getByLabel("핵심 요소", { exact: true })).toHaveValue("페트병\n라벨");
    // 직접 고친 계획은 다른 문제를 고르기 전에 묻는다.
    await planner.getByLabel("실행 계획", { exact: true }).first().fill("내가 고친 계획");
    await problem.click(); await planner.getByRole("button", { name: "등교 버스", exact: true }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "그대로 두기", exact: true }).click();
    await planner.getByRole("button", { name: "계획", exact: true }).click();
    await expect(planner.getByLabel("실행 계획", { exact: true }).first()).toHaveValue("내가 고친 계획");
    expect(requests).toHaveLength(1);
    expect(requests[0].planning).toMatchObject({ current: expect.stringContaining("페트병"), conditions: [], core: [] });
  });

  test("추상화 처방전은 한 번에 계획까지 가져오고 기록이 없으면 안내하며 두 기록이 다르면 고르게 한다", async ({ page }) => {
    const abstractionId = "student-20101__review-abstraction", abstractionUrl = "/api/classroom/work/review-abstraction";
    await db.collection("csWork").doc(abstractionId).delete();
    await prepare(page);
    try {
      await db.collection("csClasses").doc("2-1").update({ openedLessonIds: ["review-flowchart", "review-abstraction"] });
      const planner = page.getByRole("region", { name: "자연어 기획서", exact: true }), problem = planner.getByRole("button", { name: "문제", exact: true });
      await problem.click();
      const read = planner.getByRole("button", { name: "내 추상화 처방전으로 시작", exact: true });
      await read.click();
      await expect(planner.getByText(/아직 쓴 문제가 없어요/)).toBeVisible();
      await expect(planner.getByRole("alert")).toHaveCount(0);
      const work = await (await page.request.get(abstractionUrl)).json() as Work;
      if (work.draft.reviewProject?.type !== "abstraction") throw Error("wrong lesson");
      Object.assign(work.draft.reviewProject, { current: "늦게 일어남", goal: "일찍 등교함", conditions: ["7시 기상"], core: ["현재 시각"], plans: ["알람 맞추기", "", "교복 입기"] });
      expect((await page.request.post(abstractionUrl, { headers, data: { revision: work.revision, draft: work.draft } })).status()).toBe(200);
      await read.click(); await page.getByRole("alertdialog").getByRole("button", { name: "고른 내용으로 바꾸기", exact: true }).click();
      await expect(planner.getByLabel("현재 상태", { exact: true })).toHaveValue("늦게 일어남");
      await expect(planner.getByLabel("필수 조건", { exact: true })).toHaveValue("7시 기상");
      expect(await planner.getByLabel("실행 계획", { exact: true }).evaluateAll(elements => elements.map(element => (element as HTMLTextAreaElement).value))).toEqual(["알람 맞추기", "교복 입기"]);
      await page.route(`**${abstractionUrl}`, async route => {
        const response = await route.fetch(), body = await response.json() as Work;
        await route.fulfill({ response, json: { ...body, submission: { reviewProject: { ...body.draft.reviewProject, goal: "제출한 목표" } } } });
      });
      await problem.click(); await read.click();
      await expect(planner.getByRole("button", { name: /최근 제출본.*제출한 목표/ })).toBeVisible();
      await planner.getByRole("button", { name: /지금 작성본.*일찍 등교함/ }).click();
      // 가져온 처방전도 학생이 쓴 내용이라 바꾸기 전에 묻는다.
      await page.getByRole("alertdialog").getByRole("button", { name: "고른 내용으로 바꾸기", exact: true }).click();
      await expect(planner.getByLabel("목표 상태", { exact: true })).toHaveValue("일찍 등교함");
    } finally { await page.unrouteAll({ behavior: "wait" }); await db.collection("csWork").doc(abstractionId).delete(); }
  });
});

test("비밀번호 5회 예시는 성공 또는 횟수 한도까지 반복한다", () => {
  const preset = flowchartPresets.find(item => item.id === "login")!;
  expect(preset.conditions.join(" ")).toContain("5회");
  expect(preset.cards.find(card => card.type === "loop")).toMatchObject({ text: expect.stringMatching(/5.*동안/), yes: expect.stringContaining("시도 횟수") });
  expect(preset.cards.at(-1)).toMatchObject({ type: "selection", text: expect.stringContaining("성공"), no: expect.stringContaining("잠금") });
});
