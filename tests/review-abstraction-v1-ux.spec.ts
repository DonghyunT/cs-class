import { expect, test } from "@playwright/test";
import { db, headers, readyStudent, saveDraft } from "./emulator";
import type { Work } from "../src/lib/classroom/types";
import type { AbstractionProject } from "../src/lib/classroom/review/project";

const id = "review-abstraction";
let originalClass: FirebaseFirestore.DocumentData | undefined;
test.beforeEach(async () => { originalClass = (await db.collection("csClasses").doc("2-1").get()).data(); });
test.afterEach(async ({ page }) => {
  await page.goto("about:blank");
  if (originalClass) await db.collection("csClasses").doc("2-1").set(originalClass);
  await db.collection("csWork").doc(`student-20101__${id}`).delete();
});

async function openWorkbook(page: import("@playwright/test").Page, step = 2, topic = "과제", fields: Partial<AbstractionProject> = {}) {
  await readyStudent(page.request);
  await db.collection("csClasses").doc("2-1").update({ openedLessonIds: [id], currentLessonId: null });
  await db.collection("csWork").doc(`student-20101__${id}`).delete();
  await db.collection("csAiUsage").doc("student-20101").delete();
  const work = await (await page.request.get(`/api/classroom/work/${id}`)).json() as Work;
  if (work.draft.reviewProject?.type !== "abstraction") throw Error("wrong lesson");
  Object.assign(work.draft.reviewProject, { tutorialDone: true, view: "workbook", step, topic, current: "과제가 남았어요", goal: "마감 전에 제출함", conditions: ["밤 10시 이전", "직접 해결하기", ""], core: ["남은 과제", "현재 시각"], noise: ["노트 표지 색"], plans: ["내가 정한 계획"], ...fields });
  work.draft.stage = "practice";
  expect((await page.request.post(`/api/classroom/work/${id}`, { headers, data: { revision: work.revision, draft: work.draft } })).ok()).toBe(true);
  if (fields.tutorialDone === false) await db.collection("csWork").doc(`student-20101__${id}`).update({ submission: { id: "legacy-submission", order: [], submittedAt: 1, reviewProject: { ...work.draft.reviewProject, current: "제출한 현재 상태", plans: ["제출한 실천 계획"] } } });
  await page.goto(`/classroom/${id}`);
  if (fields.tutorialDone !== false) await expect(page.getByText(`${step}/4단계 · 나의 문제 해결 워크북`, { exact: false })).toBeVisible();
}

async function moveTo(page: import("@playwright/test").Page, from: number, to: number) {
  const headings = ["현재와 목표를 정의하기", "지킬 조건 찾기", "핵심과 노이즈 구분하기", "나의 추상화 처방전"];
  for (let step = from; step !== to;) {
    await page.getByRole("button", { name: step < to ? "다음 단계 →" : "이전 단계", exact: true }).click();
    step += step < to ? 1 : -1;
    await expect(page.getByRole("heading", { name: headings[step - 1], exact: true })).toBeFocused();
  }
}

test("미완료 옛 워크북은 맛보기 1회를 거친 뒤 원래 단계와 미완성 작품으로 돌아온다", async ({ page }) => {
  await openWorkbook(page, 4, "과제", { tutorialDone: false, current: "", plans: [""], adopted: [{ kind: "core", value: "현재 시각" }] });
  await expect(page.getByRole("heading", { name: /맛보기 1\/4/ })).toBeVisible();
  await expect(page.getByLabel("실천 계획 1", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "추상화 활동", exact: true })).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "워크북 단계", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "맛보기 다음", exact: true }).click();
  await page.getByRole("button", { name: "맛보기 다음", exact: true }).click();
  await page.getByRole("button", { name: "남김 · 마지막 연락 시간", exact: true }).click();
  await page.getByRole("button", { name: "맛보기 다음", exact: true }).click();
  await page.getByRole("button", { name: "나의 실전 워크북 시작", exact: true }).click();
  await expect(page.getByRole("heading", { name: "나의 추상화 처방전", exact: true })).toBeFocused();
  await expect(page.getByLabel("실천 계획 1", { exact: true })).toHaveValue("");
  await saveDraft(page); await expect(page.getByText("저장 완료", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("실천 계획 1", { exact: true })).toHaveValue("");
  const work = await (await page.request.get(`/api/classroom/work/${id}`)).json() as Work;
  expect(work.draft.reviewProject).toMatchObject({ tutorialDone: true, step: 4, current: "", core: ["남은 과제", "현재 시각"], plans: [""], adopted: [{ kind: "core", value: "현재 시각" }] });
  expect(work.submission).toMatchObject({ id: "legacy-submission", submittedAt: 1, reviewProject: { current: "제출한 현재 상태", plans: ["제출한 실천 계획"] } });
});

test("명시한 AI 생성은 최신 3단계의 요소 7개를 모두 남기고 클릭한 요소만 제자리에서 버린다", async ({ page }) => {
  await openWorkbook(page, 2, "과제", { core: [], noise: [], plans: [] });
  const requestStarted = page.waitForRequest(request => request.url().endsWith("/api/classroom/ai"));
  await page.getByRole("button", { name: "AI로 요소 만들고 다음", exact: true }).click();
  expect((await requestStarted).postDataJSON()).toMatchObject({ task: "abstraction-help" });
  await expect(page.getByRole("heading", { name: "핵심과 노이즈 구분하기", exact: true })).toBeFocused();
  const candidates = page.getByLabel("생각 다이어트 후보 단어", { exact: true });
  await expect(candidates.getByRole("button")).toHaveCount(7);
  const order = await candidates.getByRole("button").allTextContents();
  const word = order[1].replace("남김 · ", "");
  await candidates.getByRole("button", { name: `남김 · ${word}`, exact: true }).click();
  await expect(candidates.getByRole("button", { name: `버림 · ${word}`, exact: true })).toBeFocused();
  expect((await candidates.getByRole("button").allTextContents()).map(text => text.replace(/^(남김|버림) · /, ""))).toEqual(order.map(text => text.replace("남김 · ", "")));
  await expect(page.getByRole("region", { name: "버릴 노이즈", exact: true })).toContainText(word);
  await expect(page.getByRole("region", { name: "닥터 대화", exact: true })).toContainText("합성 AI 피드백");
  await saveDraft(page); await expect(page.getByText("저장 완료", { exact: true })).toBeVisible();
  const discarded = await (await page.request.get(`/api/classroom/work/${id}`)).json() as Work;
  expect(discarded.draft.reviewProject).toMatchObject({ step: 3, noise: [word] });
  await page.reload();
  await expect(candidates.getByRole("button")).toHaveCount(7);
  expect((await candidates.getByRole("button").allTextContents()).map(text => text.replace(/^(남김|버림) · /, ""))).toEqual(order.map(text => text.replace("남김 · ", "")));
  await candidates.getByRole("button", { name: `버림 · ${word}`, exact: true }).click();
  await page.getByRole("button", { name: "AI로 처방전 초안 만들기", exact: true }).click();
  await expect(page.getByLabel("실천 계획 1", { exact: true })).not.toHaveValue("");
  const plans = page.getByRole("list", { name: "실천 계획", exact: true }).locator("li");
  expect(await plans.count()).toBeGreaterThanOrEqual(3);
  expect(await plans.count()).toBeLessThanOrEqual(5);
  await moveTo(page, 4, 3);
  await saveDraft(page); await expect(page.getByText("저장 완료", { exact: true })).toBeVisible();
  const work = await (await page.request.get(`/api/classroom/work/${id}`)).json() as Work;
  if (work.draft.reviewProject?.type !== "abstraction") throw Error("wrong lesson");
  expect(work.draft.reviewProject.noise).toEqual([]);
  expect(work.draft.reviewProject.core).toHaveLength(7);
});

test("길이 1인 빈 요소와 계획은 AI가 덮지 않고 단계 왕복과 재접속 뒤 보존한다", async ({ page }) => {
  await openWorkbook(page, 2, "과제", { core: [""], noise: [], plans: [""] });
  const requests: string[] = [];
  page.on("request", request => { if (request.url().endsWith("/api/classroom/ai")) requests.push(request.url()); });
  await expect(page.getByRole("button", { name: "AI로 요소 만들고 다음", exact: true })).toHaveCount(0);
  await moveTo(page, 2, 3);
  await expect(page.getByRole("button", { name: "AI로 처방전 초안 만들기", exact: true })).toHaveCount(0);
  await moveTo(page, 3, 4);
  await expect(page.getByLabel("실천 계획 1", { exact: true })).toHaveValue("");
  await saveDraft(page); await expect(page.getByText("저장 완료", { exact: true })).toBeVisible();
  await page.reload();
  // 읽기 단계만 바꾼 경우 저장된 2단계로 돌아오며 빈 답안은 그대로 유지됩니다.
  await moveTo(page, 2, 4);
  await expect(page.getByLabel("실천 계획 1", { exact: true })).toHaveValue("");
  await moveTo(page, 4, 3);
  await page.getByText("후보 단어 직접 편집", { exact: true }).click();
  await expect(page.getByLabel("핵심 요소", { exact: true })).toHaveValue("");
  const work = await (await page.request.get(`/api/classroom/work/${id}`)).json() as Work;
  expect(work.draft.reviewProject).toMatchObject({ core: [""], noise: [], plans: [""] });
  expect(requests).toEqual([]);
});

test("최초 요소 생성의 늦은 응답은 기다리며 직접 입력한 핵심을 덮지 않는다", async ({ page }) => {
  await openWorkbook(page, 2, "fixture-slow", { core: [], noise: [], plans: [] });
  const started = page.waitForRequest(request => request.url().endsWith("/api/classroom/ai"));
  await page.getByRole("button", { name: "AI로 요소 만들고 다음", exact: true }).click();
  await started;
  await page.getByLabel("핵심 요소", { exact: true }).fill("직접 쓴 핵심\n");
  await expect(page.getByRole("region", { name: "닥터 대화", exact: true }).getByRole("alert")).toContainText(/작품이 바뀌|보존/);
  await expect(page.getByLabel("핵심 요소", { exact: true })).toHaveValue("직접 쓴 핵심\n");
  await saveDraft(page); await expect(page.getByText("저장 완료", { exact: true })).toBeVisible();
  await page.reload();
  await page.getByText("후보 단어 직접 편집", { exact: true }).click();
  await expect(page.getByLabel("핵심 요소", { exact: true })).toHaveValue("직접 쓴 핵심\n");
});

test("빈 계획 제안 실패와 재시도는 기존 계획과 상담 입력을 보존한다", async ({ page }) => {
  await openWorkbook(page, 4, "fixture-whitespace-plan");
  const chat = page.getByRole("region", { name: "닥터 대화", exact: true });
  const input = page.getByLabel("처방전 상담 질문", { exact: true });
  await input.fill("이미 작성하던 상담 질문");
  await page.getByRole("button", { name: "해결 계획 추천 받기", exact: true }).click();
  await expect(chat.getByRole("alert")).toContainText("빈 단계");
  await expect(page.getByLabel("실천 계획 1", { exact: true })).toHaveValue("내가 정한 계획");
  await expect(input).toHaveValue("이미 작성하던 상담 질문");
  await expect(chat.getByRole("button", { name: "추천 계획 모두 채택", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "이 요청 다시 시도", exact: true }).click();
  await expect(chat.getByRole("alert")).toHaveCount(2);
  await expect(input).toHaveValue("이미 작성하던 상담 질문");
  await saveDraft(page); await expect(page.getByText("저장 완료", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("실천 계획 1", { exact: true })).toHaveValue("내가 정한 계획");
});

test("네 단계 닥터의 Enter·줄바꿈·한글 조합과 단계별 입력 초안을 유지한다", async ({ page }) => {
  await openWorkbook(page, 1);
  const requests: string[] = [];
  page.on("request", request => { if (request.url().endsWith("/api/classroom/ai")) requests.push(request.url()); });
  const doctor = page.getByRole("complementary", { name: "추상화 닥터", exact: true });
  for (let step = 1; step <= 4; step++) {
    const input = doctor.getByRole("textbox");
    await input.fill(`${step}단계 질문`);
    await input.press("Shift+Enter");
    await expect(input).toHaveValue(`${step}단계 질문\n`);
    await input.evaluate(element => { element.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true })); element.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 229, isComposing: true, bubbles: true })); element.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true })); });
    expect(requests).toHaveLength(step - 1);
    const sent = page.waitForRequest(request => request.url().endsWith("/api/classroom/ai"));
    await input.press("Enter");
    await sent;
    await expect(doctor.getByRole("region", { name: "닥터 대화", exact: true })).toContainText("합성 AI 피드백");
    await expect(input).toHaveValue("");
    await input.fill(`${step}단계 다음 입력`);
    await expect(doctor.getByRole("button", { name: step === 4 ? "처방전 상담하기" : "전송", exact: true })).toBeEnabled();
    if (step < 4) await moveTo(page, step, step + 1);
  }
  await moveTo(page, 4, 1);
  await expect(doctor.getByRole("textbox")).toHaveValue("1단계 다음 입력");
  await expect(doctor.getByRole("region", { name: "닥터 대화", exact: true })).toContainText("1단계 질문");
  expect(requests).toHaveLength(4);
});

test("긴 닥터 대화는 내부에서 읽고 과거를 읽는 중 새 요청과 실패 뒤 위치를 유지한다", async ({ page }) => {
  await openWorkbook(page, 4);
  const doctor = page.getByRole("complementary", { name: "추상화 닥터", exact: true });
  const chat = doctor.getByRole("region", { name: "닥터 대화", exact: true });
  const input = page.getByLabel("처방전 상담 질문", { exact: true });
  await page.setViewportSize({ width: 1366, height: 657 });
  const initialHeight = (await doctor.boundingBox())!.height;
  for (let i = 0; i < 4; i++) {
    await input.fill(`상담 ${i}: ${"현재 계획을 어떻게 실행할까요? ".repeat(30)}`);
    await input.press("Enter");
    await expect(chat.getByText("합성 AI 피드백", { exact: true })).toHaveCount(i + 1);
  }
  await expect.poll(() => chat.evaluate(element => element.scrollHeight > element.clientHeight)).toBe(true);
  expect((await doctor.boundingBox())!.height).toBe(initialHeight);
  // On a low window the card once ended above its last lines, such as the count of AI requests left.
  expect(await doctor.evaluate(element => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1);
  await chat.focus();
  await chat.press("Home");
  await expect.poll(() => chat.evaluate(element => element.scrollTop)).toBe(0);
  await input.fill("fixture-network");
  await input.press("Enter");
  await expect(chat.getByRole("alert")).toBeVisible();
  expect(await chat.evaluate(element => element.scrollTop)).toBe(0);
  await expect(input).toHaveValue("fixture-network");
  await moveTo(page, 4, 3);
  await moveTo(page, 3, 4);
  expect(await chat.evaluate(element => element.scrollTop)).toBe(0);
  await expect(input).toHaveValue("fixture-network");
  await expect(chat.getByText("합성 AI 피드백", { exact: true })).toHaveCount(4);
  await chat.focus();
  await chat.press("End");
  await expect.poll(() => chat.evaluate(element => element.scrollHeight - element.clientHeight - element.scrollTop < 2)).toBe(true);
  await expect(page.getByRole("button", { name: "처방전 상담하기", exact: true })).toBeVisible();
});

test("추상화 조건·태그·처방전 카드를 직접 편집하고 미완성 값을 복원한다", async ({ page }) => {
  await openWorkbook(page);
  const requests: string[] = []; page.on("request", request => { if (request.url().endsWith("/api/classroom/ai")) requests.push(request.url()); });
  const conditions = page.getByRole("list", { name: "조건 목록", exact: true });
  await expect(conditions.locator("li")).toHaveCount(3);
  await page.getByLabel("조건 2", { exact: true }).fill("직접 생각하고 해결하기");
  await page.getByRole("button", { name: "조건 1 삭제", exact: true }).click();
  await expect(page.getByLabel("조건 1", { exact: true })).toBeFocused();
  await moveTo(page, 2, 3);
  await page.getByRole("button", { name: "남김 · 현재 시각", exact: true }).click();
  await expect(page.getByRole("button", { name: "버림 · 현재 시각", exact: true })).toBeFocused();
  await expect(page.getByRole("region", { name: "버릴 노이즈", exact: true })).toContainText("현재 시각");
  await page.getByRole("button", { name: "버림 · 현재 시각", exact: true }).click();
  await expect(page.getByRole("button", { name: "남김 · 현재 시각", exact: true })).toBeFocused();
  await expect(page.getByRole("button", { name: "생각 다이어트 단어 받기", exact: true })).toBeVisible();
  await moveTo(page, 3, 4);
  const prescription = page.getByRole("region", { name: "추상화 처방전", exact: true });
  await expect(prescription).toContainText("과제가 남았어요");
  await expect(prescription).toContainText("직접 생각하고 해결하기");
  await page.getByLabel("실천 계획 1", { exact: true }).fill("남은 과제를 먼저 확인한다");
  await page.getByRole("button", { name: "실천 단계 추가", exact: true }).click();
  await expect(page.getByLabel("실천 계획 2", { exact: true })).toBeFocused();
  await page.getByText("문제 상태와 생각 다이어트 수정", { exact: true }).click();
  await page.getByLabel("현재 상태", { exact: true }).fill("과제가 아직 두 개 남았어요");
  await expect(prescription).toContainText("과제가 아직 두 개 남았어요");
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "처방전 복사", exact: true }).click();
  await expect(page.getByText("처방전을 복사했어요.", { exact: true })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("현재: 과제가 아직 두 개 남았어요");
  expect(copied).toContain("1. 남은 과제를 먼저 확인한다");
  await expect(page.getByRole("button", { name: "인쇄 / PDF", exact: true })).toBeVisible();
  await saveDraft(page); await expect(page.getByText("저장 완료", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("실천 계획 1", { exact: true })).toHaveValue("남은 과제를 먼저 확인한다");
  await expect(page.getByLabel("실천 계획 2", { exact: true })).toHaveValue("");
  const work = await (await page.request.get(`/api/classroom/work/${id}`)).json() as Work;
  if (work.draft.reviewProject?.type !== "abstraction") throw Error("wrong lesson");
  expect(work.draft.reviewProject.conditions).toEqual(["직접 생각하고 해결하기", ""]);
  expect(work.draft.reviewProject.core).toEqual(["남은 과제", "현재 시각"]);
  expect(requests).toEqual([]);
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("complementary", { name: "추상화 닥터", exact: true })).toBeHidden();
  const printedPlan = prescription.getByRole("list", { name: "실천 계획", exact: true }).locator("p").first();
  await expect(printedPlan).toBeVisible();
  await expect(printedPlan).toHaveText("남은 과제를 먼저 확인한다");
  expect((await prescription.boundingBox())?.width).toBeGreaterThan((page.viewportSize()?.width ?? 1280) * 0.8);
});

test("추상화 닥터 중복 요청은 한 번만 보내고 늦은 응답은 새 계획을 덮지 않는다", async ({ page }) => {
  await openWorkbook(page, 4, "fixture-slow");
  const requests: string[] = [];
  page.on("request", request => { if (request.url().endsWith("/api/classroom/ai")) requests.push(request.url()); });
  const requestStarted = page.waitForRequest(request => request.url().endsWith("/api/classroom/ai"));
  await page.getByRole("button", { name: "해결 계획 추천 받기", exact: true }).evaluate(button => {
    (button as HTMLButtonElement).click(); (button as HTMLButtonElement).click();
  });
  await requestStarted;
  await page.getByLabel("실천 계획 1", { exact: true }).fill("응답을 기다리며 직접 수정한 계획");
  const chat = page.getByRole("region", { name: "닥터 대화", exact: true });
  await expect(chat.getByRole("alert")).toContainText(/작품이 바뀌|보존/);
  await expect(page.getByLabel("실천 계획 1", { exact: true })).toHaveValue("응답을 기다리며 직접 수정한 계획");
  await expect(chat.getByRole("button", { name: "추천 계획 모두 채택", exact: true })).toHaveCount(0);
  expect(requests).toHaveLength(1);
  await saveDraft(page); await expect(page.getByText("저장 완료", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("실천 계획 1", { exact: true })).toHaveValue("응답을 기다리며 직접 수정한 계획");
  expect(requests).toHaveLength(1);
});

test("추상화 닥터의 단계별 대화와 실패 전 제안을 유지하고 기존 계획에 선택해 더한다", async ({ page }) => {
  await openWorkbook(page, 4);
  await page.getByRole("button", { name: "해결 계획 추천 받기", exact: true }).click();
  const chat = page.getByRole("region", { name: "닥터 대화", exact: true });
  await expect(chat).toContainText("조건을 지키기");
  await expect(page.getByRole("button", { name: "해결 계획 다시 추천 받기", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "추천 계획 모두 채택", exact: true }).click();
  await expect(page.getByLabel("실천 계획 1", { exact: true })).toHaveValue("내가 정한 계획");
  await expect(page.getByLabel("실천 계획 2", { exact: true })).toHaveValue("조건을 지키기");
  await moveTo(page, 4, 2);
  await page.getByRole("button", { name: "조건 추천 받기", exact: true }).click();
  await expect(chat).toContainText("조건을 지키기");
  await chat.getByRole("button", { name: "이 제안 채택", exact: true }).first().click();
  await page.getByRole("tab", { name: /^개념 / }).click();
  await page.getByRole("tab", { name: /^실습 / }).click();
  await expect(chat).toContainText("조건을 지키기");
  await expect(page.getByRole("button", { name: "조건 다시 추천 받기", exact: true })).toBeVisible();
  await moveTo(page, 2, 4);
  await expect(chat).toContainText("목표에 도달하기");
  await page.getByLabel("처방전 상담 질문", { exact: true }).fill("fixture-network");
  await page.getByRole("button", { name: "처방전 상담하기", exact: true }).click();
  await expect(chat.getByRole("alert")).toBeVisible();
  await expect(chat).toContainText("목표에 도달하기");
  await expect(page.getByLabel("처방전 상담 질문", { exact: true })).toHaveValue("fixture-network");
  await expect(page.getByLabel("실천 계획 1", { exact: true })).toHaveValue("내가 정한 계획");
  await page.getByRole("button", { name: "이 요청 다시 시도", exact: true }).click();
  await expect(chat.getByRole("alert")).toHaveCount(2);
  await expect(chat).toContainText("목표에 도달하기");
  await expect(page.getByLabel("처방전 상담 질문", { exact: true })).toHaveValue("fixture-network");
  await saveDraft(page); await expect(page.getByText("저장 완료", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "해결 계획 다시 추천 받기", exact: true })).toBeVisible();
  await expect(chat).not.toContainText("fixture-network");
  await moveTo(page, 4, 2);
  await expect(page.getByRole("button", { name: "조건 다시 추천 받기", exact: true })).toBeVisible();
});

test("글로 쓴 질문은 상담으로 보내 입력창에서 사라지고 다음 요청에 앞 대화를 담는다", async ({ page }) => {
  await openWorkbook(page, 2);
  // 같은 질문의 답은 24시간 저장되므로 다시 돌려도 새 요청이 되게 한다.
  const question = `조건이 왜 필요해요? ${Date.now()}`;
  const doctor = page.getByRole("complementary", { name: "추상화 닥터", exact: true }), input = doctor.getByRole("textbox"), chat = doctor.getByRole("region", { name: "닥터 대화", exact: true });
  const send = async (action: () => Promise<void>) => { const response = page.waitForResponse(item => item.url().endsWith("/api/classroom/ai")); await action(); const done = await response; return { sent: done.request().postDataJSON(), status: done.status(), reply: await done.json() }; };
  await input.fill(question);
  const first = await send(() => input.press("Enter"));
  expect(first.sent).toMatchObject({ task: "abstraction-chat", input: question }); expect(first.sent).not.toHaveProperty("history");
  await expect(chat).toContainText("합성 AI 피드백"); await expect(input).toHaveValue("");
  const recommend = await send(() => doctor.getByRole("button", { name: "조건 추천 받기", exact: true }).click());
  expect(recommend.sent.history).toEqual([{ student: question, doctor: "합성 AI 피드백" }]);
  // 다시 받기는 저장해 둔 같은 답을 돌려주지 않고, 앞서 준 후보를 알려 새로 받는다.
  const again = await send(() => doctor.getByRole("button", { name: "조건 다시 추천 받기", exact: true }).click());
  expect(again.sent.history.at(-1)).toEqual({ student: "후보를 추천해 주세요.", doctor: "합성 AI 피드백\n- 조건을 지키기\n- 핵심을 확인하기\n- 목표에 도달하기" });
  expect(again.reply.reused).toBe(false); expect(again.reply.remaining).toBe(67);
  await expect(chat.getByRole("button", { name: "이 제안 채택", exact: true })).toHaveCount(6);
  // 답을 받지 못한 질문은 다시 보낼 수 있게 입력창으로 돌아온다.
  await input.fill("fixture-network"); await input.press("Enter");
  await expect(chat.getByRole("alert")).toBeVisible(); await expect(input).toHaveValue("fixture-network");
});

test("닥터와 상담한 뒤에도 처방전 리뷰를 받고 리뷰는 상담 내용에 흔들리지 않는다", async ({ page }) => {
  await openWorkbook(page, 4, "과제", { conditions: ["밤 10시 이전", "직접 해결하기"] });
  const doctor = page.getByRole("complementary", { name: "추상화 닥터", exact: true }), input = doctor.getByRole("textbox");
  const send = async (action: () => Promise<void>) => { const response = page.waitForResponse(item => item.url().endsWith("/api/classroom/ai")); await action(); const done = await response; return { sent: done.request().postDataJSON(), status: done.status() }; };
  await input.fill("제 계획 어때요?");
  expect((await send(() => input.press("Enter"))).status).toBe(200);
  const review = await send(() => page.getByRole("button", { name: "AI 처방전 리뷰", exact: true }).click());
  expect(review.status).toBe(200); expect(review.sent.task).toBe("abstraction-review"); expect(review.sent).not.toHaveProperty("history");
  await input.fill("그럼 무엇부터 고쳐요?");
  const next = await send(() => input.press("Enter"));
  expect(next.status).toBe(200);
  expect(next.sent.history.map((turn: { student: string }) => turn.student)).toEqual(["제 계획 어때요?", "처방전의 상태·조건·계획을 검토해 주세요."]);
});

test("고민 종류는 키워드만 채우고 AI는 후보 받기를 눌러야 답한다", async ({ page }) => {
  await openWorkbook(page, 1, "");
  const sent: { task: string; input: string }[] = [];
  page.on("request", request => { if (request.url().endsWith("/api/classroom/ai")) sent.push(request.postDataJSON()); });
  const doctor = page.getByRole("complementary", { name: "추상화 닥터" });
  await page.getByRole("button", { name: "학교·행사" }).click();
  await expect(page.getByLabel("고민 키워드")).toHaveValue("학교·행사");
  // 직접 쓰는 동안에도 AI가 끼어들지 않는다.
  await page.getByLabel("현재 상태", { exact: true }).fill("축제 준비를 혼자 하고 있음");
  await expect(doctor.getByRole("article")).toHaveCount(0);
  expect(sent).toEqual([]);
  await doctor.getByRole("button", { name: "현재·목표 후보 받기", exact: true }).click();
  await expect(doctor.getByRole("button", { name: "이 제안 채택" }).first()).toBeVisible();
  expect(sent.map(({ task, input }) => ({ task, input }))).toEqual([{ task: "abstraction-help", input: "학교·행사" }]);
  await expect(page.getByLabel("현재 상태", { exact: true })).toHaveValue("축제 준비를 혼자 하고 있음");
});

test("고민 종류는 직접 쓴 키워드를 지우지 않고 앞의 종류만 바꾼다", async ({ page }) => {
  await openWorkbook(page, 1, "축제 준비가 늦음");
  await page.getByRole("button", { name: "학교·행사" }).click();
  await expect(page.getByLabel("고민 키워드")).toHaveValue("학교·행사: 축제 준비가 늦음");
  await page.getByRole("button", { name: "일상·습관" }).click();
  await expect(page.getByLabel("고민 키워드")).toHaveValue("일상·습관: 축제 준비가 늦음");
});

test("현재·목표가 비면 뒤 단계에서 AI를 막고 1단계로 안내하며 빈 단어 상자 대신 적는 칸을 연다", async ({ page }) => {
  await openWorkbook(page, 3, "과제", { goal: "", core: [], noise: [], plans: [] });
  const doctor = page.getByRole("complementary", { name: "추상화 닥터" });
  await expect(doctor.getByRole("button", { name: "생각 다이어트 단어 받기" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "AI로 처방전 초안 만들기" })).toBeDisabled();
  await expect(page.getByLabel("생각 다이어트 후보 단어")).toBeHidden();
  await expect(page.locator("details", { has: page.getByText("후보 단어 직접 편집", { exact: true }) })).toHaveAttribute("open", "");
  await page.getByRole("button", { name: "현재·목표 적으러 가기" }).click();
  await expect(page.getByLabel("목표 상태", { exact: true })).toBeFocused();
});
