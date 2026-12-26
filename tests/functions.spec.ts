import { expect, test, type Page } from "@playwright/test";
import { RELEASED_LESSONS } from "../src/lib/classroom/catalog";
import { buildProgrammingProject, missionStarter, missionsFor, parseProgrammingProject, type EntryNode, type ProgramFunction } from "../src/lib/classroom/programming-entry";
import type { Work } from "../src/lib/classroom/types";
import { db, headers, readyStudent, readyTeacher, entryReset, entryStart } from "./emulator";

const id = "functions", endpoint = `/api/classroom/work/${id}`;
const EDITING = "함수 편집 창에서 ‘저장’이나 ‘취소’를 먼저 눌러 주세요.";
const node = (type: string, ...params: unknown[]): EntryNode => ({ type, params });
const number = (v: string) => node("number", v);
const start = () => node("when_run_button_click", null);
const loopOf = (count: EntryNode, inner: EntryNode[]): EntryNode => ({ ...node("repeat_basic", count, null), statements: [inner] });
const square: EntryNode[] = [node("start_drawing", null), loopOf(number("4"), [node("move_direction", number("50"), null), node("direction_relative", node("angle", "90"), null)]), node("stop_drawing", null)];
// Missions start from their starter object; solutions replace its code and add functions.
const onStarter = (mission: string, threads: EntryNode[][], functions: ProgramFunction[]) => buildProgrammingProject(undefined, parseProgrammingProject(missionStarter(mission))!.added.map((o) => ({ ...o, threads })), -1, false, [], functions);
const windows = onStarter("windows", [[start(), node("func_win1", null), node("move_x", number("100"), null), node("func_win1", null)]], [{ id: "win1", name: "창문 그리기", body: square }]);
const keyLine = (key: string, move: string) => [node("when_some_key_pressed", null, key), node("move_x", number(move), null), node("func_cat1", null)];
// The broken-shapes starter with its two bugs fixed: the pentagon turns 72° and the hexagon is called.
function repairedShapes() {
  const p = parseProgrammingProject(missionStarter("fix-shapes"))!, [, pentagon, hexagon] = p.functions;
  const fixed = p.functions.map((f) => f === pentagon ? { ...f, body: [node("start_drawing", null), loopOf(number("5"), [node("move_direction", number("50"), null), node("direction_relative", node("angle", "72"), null)]), node("stop_drawing", null)] } : f);
  return buildProgrammingProject(undefined, [{ ...p.added[0], threads: [[...p.added[0].threads[0], node(`func_${hexagon.id}`, null)]] }], -1, false, [], fixed);
}
const solutions: Record<string, string> = {
  "cat-walk": onStarter("cat-walk", [keyLine("39", "10"), keyLine("37", "-10")], [{ id: "cat1", name: "고양이 걸음", body: [node("change_to_next_shape", "next", null)] }]),
  windows,
  "fix-shapes": repairedShapes(),
  flower: onStarter("flower", [[start(), loopOf(number("6"), [node("func_pet1", null), node("direction_relative", node("angle", "60"), null)])]], [{ id: "pet1", name: "꽃잎", body: square }]),
};

async function open(page: Page, lesson: string, mission: string, project = missionStarter(mission)) {
  await page.goto("about:blank");
  await readyStudent(page.request);
  await db.collection("csWork").doc(`student-20101__${lesson}`).delete();
  await db.collection("csClasses").doc("2-1").update({ currentLessonId: lesson, openedLessonIds: [lesson] });
  const path = `/api/classroom/work/${lesson}`, work: Work = await (await page.request.get(path)).json();
  expect((await page.request.post(path, { headers, data: { revision: work.revision, draft: { ...work.draft, stage: "practice", programming: { mission, projects: { [mission]: project }, reflection: "" } } } })).status()).toBe(200);
  await page.goto(`/classroom/${lesson}?from=dashboard`);
  await page.locator("iframe").scrollIntoViewIfNeeded();
  await expect(entryReset(page)).toBeEnabled({ timeout: 20000 });
  return page.frameLocator("iframe");
}
const workspaceFrame = (page: Page) => page.frames().find((frame) => frame.url().includes("/entryjs/workspace.html"))!;
const editing = (page: Page) => workspaceFrame(page).evaluate(() => (window as unknown as { Entry: { Func: { isEdit: boolean } } }).Entry.Func.isEdit);
const status = (page: Page) => page.locator("[data-lesson-shell] header [role=status]");
const EDITING_STATUS = "함수 편집 중 · 저장 전";
// Entry draws these buttons in SVG under an overlay, so press them where they are on screen.
async function press(page: Page, target: ReturnType<ReturnType<Page["frameLocator"]>["locator"]>) {
  const box = (await target.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

test("다른 엔트리 수업에는 함수 메뉴가 없다", async ({ page }) => {
  const frame = await open(page, "loops", "square");
  await expect(frame.locator("#entryCategorymoving")).toBeVisible();
  await expect(frame.locator("#entryCategoryfunc")).toHaveCount(0);
});

test("작업실 활동 메시지는 실제 조작만 초당 한 번 보내고 JavaScript 오류가 없다", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  const frame = await open(page, id, "cat-walk");
  await frame.locator("#entryCategoryfunc").click();
  await page.clock.install();
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 2000)));
  await page.evaluate(() => {
    const state = window as unknown as { activityMessages: number };
    state.activityMessages = 0;
    window.addEventListener("message", event => {
      if (event.data?.channel === "cs-class-entryjs" && event.data.type === "activity") state.activityMessages++;
    });
  });
  const count = () => page.evaluate(() => (window as unknown as { activityMessages: number }).activityMessages);
  for (let i = 0; i < 6; i++) await page.keyboard.press("Shift");
  await expect.poll(count).toBe(1);
  await page.clock.fastForward(1000);
  await workspaceFrame(page).evaluate(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift", bubbles: true })));
  expect(await count()).toBe(1);
  await page.keyboard.press("Shift");
  await expect.poll(count).toBe(2);
  expect(errors).toEqual([]);
});

for (const keysOnly of [false, true]) test(`${keysOnly ? "실행 중 방향키만 눌러도" : "함수 편집 창에서 블록만 움직여도"} 활동을 전달하고, 멈추면 자동 로그아웃한다`, async ({ page }) => {
  const frame = await open(page, id, "cat-walk", keysOnly ? solutions["cat-walk"] : missionStarter("cat-walk"));
  await page.clock.install();
  await page.reload();
  await expect(entryReset(page)).toBeEnabled({ timeout: 20000 });
  if (keysOnly) {
    await entryStart(page).click();
  } else {
    await frame.locator("#entryCategoryfunc").click();
    await frame.locator("g.block").filter({ hasText: "함수 만들기" }).click();
    await expect.poll(() => editing(page)).toBe(true);
  }
  const touches: number[] = [];
  const session = (await (await page.request.get("/api/auth/session")).json()).session;
  // Keep the emulator's real clock from refreshing the page's virtual idle time.
  await page.route("**/api/auth/session", route => route.fulfill({ json: { session: { ...session, idleMs: 9 * 60_000 }, configured: true } }));
  await page.route("**/api/auth/activity", route => {
    touches.push(route.request().postDataJSON().idleForMs);
    return route.fulfill({ json: { session: { ...session, idleMs: 0 } } });
  });
  const block = frame.locator("g.block").filter({ hasText: "함수 정의하기" });
  for (let minute = 0; minute < 11; minute++) {
    if (keysOnly) await page.keyboard.press("ArrowRight");
    else {
      const box = (await block.boundingBox())!;
      await page.mouse.move(box.x + 20, box.y + 12);
      await page.mouse.down();
      await page.mouse.move(box.x + 20 + (minute % 2 ? -10 : 10), box.y + 12, { steps: 3 });
      await page.mouse.up();
    }
    await page.clock.fastForward(30_000);
    await page.clock.fastForward(30_000);
    await expect(page.getByText("곧 자동 로그아웃돼요.")).toBeHidden();
    await expect(page.getByText("오랫동안 사용하지 않아 로그아웃됐어요.", { exact: false })).toBeHidden();
    if (!keysOnly) expect(await editing(page)).toBe(true);
  }
  expect(touches.length).toBeGreaterThan(0);
  expect(touches.length).toBeLessThanOrEqual(4);
  for (let minute = 0; minute < 11; minute++) await page.clock.fastForward(60_000);
  await expect(page.getByText("오랫동안 사용하지 않아 로그아웃됐어요.", { exact: false })).toBeVisible();
});

test("함수 편집 중에는 저장·검증·이동이 멈추고, 편집 창을 닫으면 바로 된다", async ({ page }) => {
  const frame = await open(page, id, "cat-walk");
  await frame.locator("#entryCategoryfunc").click();
  await press(page, frame.locator("tspan", { hasText: "함수 만들기" }));
  await expect.poll(() => editing(page)).toBe(true);
  // The editor menu offers only plain functions: no parameter fields, no properties panel.
  for (const hidden of ["문자/숫자값", "판단값", "함수 속성 보기"]) await expect(frame.getByText(hidden, { exact: true }), hidden).not.toBeVisible();
  // The save below is refused, so the header must not keep saying the work is saved.
  await expect(status(page)).toHaveText(EDITING_STATUS);
  const revision = async () => ((await (await page.request.get(endpoint)).json()) as Work).revision;
  const saved = await revision();

  // Ctrl+S inside the workspace comes back as the frame's save request; it is the first attempt, so the notice proves it was refused.
  await frame.locator("#entryCategoryfunc").click();
  await page.keyboard.press("Control+s");
  await expect(page.getByText(EDITING).first()).toBeVisible();
  await expect(status(page)).toHaveText(EDITING_STATUS);
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(status(page)).toHaveText(EDITING_STATUS);
  // Leaving by link stops at reading the work, so the page stays.
  await page.getByRole("link", { name: /수업 나가기/ }).click();
  await expect(page).toHaveURL(new RegExp(`/classroom/${id}`));
  await page.getByRole("button", { name: "조건 검증", exact: true }).click();
  await expect(page.getByText(EDITING).first()).toBeVisible();
  // Mission and stage switches keep the editor open.
  await page.getByRole("button", { name: /창문 두 개/ }).click();
  await expect(page.getByRole("heading", { name: "고양이 걸음" })).toBeVisible();
  await page.getByRole("tab", { name: /개념/ }).click();
  await expect(page.getByRole("tab", { name: /실습/ })).toHaveAttribute("aria-selected", "true");
  expect(await editing(page)).toBe(true);
  expect(await revision()).toBe(saved);

  // After the function editor saves, Save and validation work without a retry.
  await press(page, frame.locator("text.entryFunctionButton", { hasText: "저장" }));
  await expect.poll(() => editing(page)).toBe(false);
  await expect(page.getByText(EDITING)).toHaveCount(0);
  // The function editor's own button only closes the editor; the work still needs the lesson's save.
  await expect(status(page)).toHaveText("저장하지 않은 변경 있음");
  // Ctrl+S from the workspace saves once the editor is closed.
  await frame.locator("#entryCategoryfunc").click();
  await page.keyboard.press("Control+s");
  await expect(status(page)).toHaveText("저장 완료");
  const stored = ((await (await page.request.get(endpoint)).json()) as Work).draft.programming!.projects["cat-walk"];
  expect(parseProgrammingProject(stored)!.functions).toHaveLength(1);
  await page.getByRole("button", { name: "조건 검증", exact: true }).click();
  await expect(page.getByText(/키마다 10만큼 움직이고/)).toBeVisible();
});

test("함수 안에서만 그린 선이 실행 뒤 남는다", async ({ page }) => {
  await open(page, id, "windows", windows);
  await entryStart(page).click();
  await expect(page.getByText("정지하면 무대가 처음 상태로 돌아가고", { exact: false }).first()).toBeVisible({ timeout: 15000 });
  // keepsDrawing reads a function body through its Code's block list.
  expect(await workspaceFrame(page).evaluate(() => typeof (window as unknown as { Entry: { variableContainer: { functions_: Record<string, { content: { getBlockList?: unknown } }> } } }).Entry.variableContainer.functions_.win1.content.getBlockList)).toBe("function");
  const drawn = await workspaceFrame(page).evaluate(() => {
    const entry = (window as unknown as { Entry: { container: { getAllObjects: () => { entity: { shapes: unknown[] } }[] } } }).Entry;
    return entry.container.getAllObjects().some((object) => object.entity.shapes.length > 0);
  });
  expect(drawn).toBe(true);
});

test("함수 수업은 공개되어 미션 네 개(필수 셋·도전 하나)를 보여 준다", () => {
  expect(RELEASED_LESSONS.some((lesson) => lesson.id === id)).toBe(true);
  expect(missionsFor(id).map((mission) => [mission.id, !!mission.optional])).toEqual([["cat-walk", false], ["windows", false], ["fix-shapes", false], ["flower", true]]);
});

for (const mission of Object.keys(solutions)) test(`${mission}: 안내대로 만든 작품은 검증·제출되고 새로고침 뒤에도 함수가 남는다`, async ({ page }) => {
  await open(page, id, mission, solutions[mission]);
  await page.getByRole("button", { name: "조건 검증", exact: true }).click();
  await expect(page.locator("#practice-feedback")).toContainText("목표 조건을 확인했어요");
  await page.getByRole("button", { name: "작품 제출", exact: true }).click();
  await expect.poll(async () => !!((await (await page.request.get(endpoint)).json()) as Work).missions?.[mission]?.submission).toBe(true);
  const expected = parseProgrammingProject(solutions[mission])!.functions.length;
  await page.reload();
  await expect(entryReset(page)).toBeEnabled({ timeout: 20000 });
  await expect.poll(() => workspaceFrame(page).evaluate(() => Object.keys((window as unknown as { Entry: { variableContainer: { functions_: Record<string, unknown> } } }).Entry.variableContainer.functions_).length)).toBe(expected);
});

test("교사 작품 보기에 함수 정의와 호출이 보이고, 실행하면 함수 안에서 그린 선이 남는다", async ({ page }) => {
  const classRef = db.doc("csClasses/2-1"), workRef = db.doc(`csWork/student-20101__${id}`), original = (await classRef.get()).data()!;
  try {
    await readyStudent(page.request); await workRef.delete();
    await classRef.update({ currentLessonId: id, openedLessonIds: [id] });
    const current: Work = await (await page.request.get(endpoint)).json();
    current.draft.programming = { mission: "windows", projects: { windows }, reflection: "" };
    let response = await page.request.post(endpoint, { headers, data: { revision: current.revision, draft: current.draft } }); expect(response.status()).toBe(200);
    for (const type of ["validate-practice", "submit-practice"]) { const work: Work = await response.json(); response = await page.request.post(`${endpoint}/action`, { headers, data: { revision: work.revision, action: { type, missionId: "windows" } } }); expect(response.status()).toBe(200); }
    await readyTeacher(page.request);
    await page.goto(`/teacher/students?classId=2-1&lessonId=${id}`);
    await page.getByRole("button", { name: "20101 제출 작품 보기", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "20101 학생의 제출 작품", exact: true });
    await expect(dialog.getByText("함수 ‘창문 그리기’", { exact: true })).toBeVisible();
    await expect(dialog.getByText("‘창문 그리기’ 부르기", { exact: true })).toHaveCount(2);
    await dialog.getByRole("button", { name: "작업실에서 실행해 보기", exact: true }).click();
    await expect(dialog.getByRole("button", { name: "무대 처음 위치로", exact: true })).toBeEnabled({ timeout: 20000 });
    await page.frameLocator('iframe[title*="교사 실행 작업실"]').getByRole("button", { name: "시작하기", exact: true }).click();
    await expect(dialog.getByRole("status").filter({ hasText: "실행을 마쳤어요." })).toContainText("그린 결과를 다 봤으면", { timeout: 10000 });
  } finally { await workRef.delete(); await classRef.set(original); }
});

test("1,024px에서 작업실과 함수 편집 창의 저장·취소 버튼이 보인다", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  const frame = await open(page, id, "cat-walk");
  await frame.locator("#entryCategoryfunc").click();
  await press(page, frame.locator("tspan", { hasText: "함수 만들기" }));
  await expect.poll(() => editing(page)).toBe(true);
  const iframe = (await page.locator("iframe").boundingBox())!;
  for (const label of ["저장", "취소"]) {
    const button = (await frame.locator("text", { hasText: label }).filter({ hasText: new RegExp(`^${label}$`) }).last().boundingBox())!;
    expect(button.x + button.width, label).toBeLessThanOrEqual(iframe.x + iframe.width);
    expect(button.y + button.height, label).toBeLessThanOrEqual(iframe.y + iframe.height);
    expect(button.x + button.width, label).toBeLessThanOrEqual(1024);
  }
});

test("함수 편집 중에 브라우저 뒤로 가기를 해도 수업 화면과 편집 창이 남는다", async ({ page }) => {
  await open(page, id, "cat-walk");
  // Arrive by an in-app link so Back stays inside the app's history.
  await page.goto("/student");
  await page.locator(`a[href*="/classroom/${id}"]`).first().click();
  await expect(entryReset(page)).toBeEnabled({ timeout: 20000 });
  const frame = page.frameLocator("iframe");
  await frame.locator("#entryCategoryfunc").click();
  await press(page, frame.locator("tspan", { hasText: "함수 만들기" }));
  await expect.poll(() => editing(page)).toBe(true);
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`/classroom/${id}`));
  await expect(entryReset(page)).toBeVisible();
  expect(await editing(page)).toBe(true);
});

test("고장 난 도형의 함수 블록을 두 번 누르면 그 함수의 편집 창이 열린다", async ({ page }) => {
  await open(page, id, "fix-shapes");
  // The second block of the start line calls ‘사각형 그리기’.
  const rect = await workspaceFrame(page).evaluate(() => {
    const entry = (window as unknown as { Entry: { getMainWS: () => { board: { code: { getThreads: () => { getBlockList: () => { view: { svgGroup: Element } }[] }[] } } } } }).Entry;
    const box = entry.getMainWS().board.code.getThreads()[0].getBlockList()[1].view.svgGroup.getBoundingClientRect();
    // A block's group also holds the blocks below it, so press its first row.
    return { x: box.x + 12, y: box.y + 10 };
  });
  const frameBox = (await page.locator("iframe").boundingBox())!;
  await page.mouse.dblclick(frameBox.x + rect.x, frameBox.y + rect.y);
  await expect.poll(() => editing(page)).toBe(true);
  expect(await workspaceFrame(page).evaluate(() => (window as unknown as { Entry: { Func: { targetFunc: { id: string } } } }).Entry.Func.targetFunc.id)).toBe("fsq1");
  // A stage reset keeps saying how to finish the editor, and closing the editor ends that line.
  await entryReset(page).click();
  await expect(page.getByText("무대를 처음 위치로 돌렸어요. 함수 안에 블록을 연결한 뒤 편집 창의 ‘저장’을 눌러 주세요.")).toBeVisible();
  await press(page, page.frameLocator("iframe").locator("text.entryFunctionButton", { hasText: "저장" }));
  await expect.poll(() => editing(page)).toBe(false);
  await expect(page.getByText("무대를 처음 위치로 돌렸어요.")).toHaveCount(0);
});

type FunctionsWindow = { Entry: { variableContainer: { functions_: Record<string, unknown> }; Func: { edit: (func: unknown) => void; targetFunc: { content: { removeBlocksByType: (type: string) => void } } } } };
const undoCount = (page: Page) => workspaceFrame(page).evaluate(() => (window as unknown as { Entry: { stateManager: { undoStack_: unknown[] } } }).Entry.stateManager.undoStack_.length);
const functionCount = (page: Page) => workspaceFrame(page).evaluate(() => Object.keys((window as unknown as FunctionsWindow).Entry.variableContainer.functions_).length);
const LIMIT = "함수는 10개까지 만들 수 있어요. ‘속성’ 탭의 ‘함수’에서 ✕를 누르면 그 함수를 부르는 블록 수를 보고 지울지 고를 수 있어요.";

test("함수가 10개면 ‘함수 만들기’·‘함수 추가하기’는 새 함수를 만들지 않고 지울 곳을 알려 주며, 하나 지우면 다시 만들 수 있다", async ({ page }) => {
  // A school PC's short screen leaves the notice line below the workspace until it is brought into view.
  await page.setViewportSize({ width: 1366, height: 768 });
  // The last two keep Entry's default name, as new functions do.
  const ten = onStarter("windows", [[start()]], Array.from({ length: 10 }, (_, i) => ({ id: `ten${i}`, name: i < 8 ? `함수 ${i + 1}` : "함수", body: [] })));
  const frame = await open(page, id, "windows", ten);
  await frame.locator("#entryCategoryfunc").click();
  const undoAtStart = await undoCount(page);
  await press(page, frame.locator("tspan", { hasText: "함수 만들기" }));
  await expect(page.getByText(LIMIT)).toBeInViewport();
  expect(await undoCount(page)).toBe(undoAtStart);
  expect(await editing(page)).toBe(false);
  expect(await functionCount(page)).toBe(10);
  // Nothing changed: the work stays saved and readable, with no offer to start over.
  await expect(status(page)).toHaveText("저장 완료");
  await expect(page.getByRole("button", { name: "시작 블록으로 다시 만들기" })).toHaveCount(0);
  // The attribute tab has its own add button, and its function list is where the notice sends the student.
  await frame.locator("#entryVariableTab").click();
  await frame.locator(".entryVariableSelectButtonWorkspace.func").click();
  await frame.getByRole("button", { name: "함수 추가하기" }).click();
  await expect(page.getByText(LIMIT)).toBeVisible();
  expect(await editing(page)).toBe(false);
  expect(await functionCount(page)).toBe(10);
  // The sandboxed workspace cannot open dialogs; the lesson page asks instead, and ‘취소’ keeps the function.
  const remove = frame.locator(".entryVariableSplitterWorkspace.func a.del").first();
  const asked: string[] = [];
  page.once("dialog", (dialog) => { asked.push(dialog.message()); void dialog.dismiss(); });
  await press(page, remove);
  // The question names the row whose ✕ was pressed.
  await expect.poll(() => asked).toEqual(["‘함수 1’ 함수를 지울까요?\n이 함수를 부르는 블록은 없어요."]);
  expect(await functionCount(page)).toBe(10);
  // The ‘전체’ list shows the same rows and ✕ (after the lesson's two variables); a shared name also gives the row.
  await frame.locator(".entryVariableSelectButtonWorkspace.all").click();
  page.once("dialog", (dialog) => { asked.push(dialog.message()); void dialog.dismiss(); });
  const tenth = frame.locator(".default_func a.del").nth(9);
  await tenth.scrollIntoViewIfNeeded();
  await press(page, tenth);
  await expect.poll(() => asked.at(-1)).toMatch(/^함수 중 위에서 10번째\(‘함수’\)를 지울까요\?/);
  asked.length = 1;
  await frame.locator(".entryVariableSelectButtonWorkspace.func").click();
  await remove.scrollIntoViewIfNeeded();
  page.once("dialog", (dialog) => void dialog.accept());
  await press(page, remove);
  await expect.poll(() => functionCount(page)).toBe(9);
  await expect(status(page)).toHaveText("저장하지 않은 변경 있음");
  // The limit notice gives way once it no longer holds, and the new editor clears it.
  const removed = page.getByText("함수를 지웠어요. 이제 새 함수를 만들 수 있어요.");
  await expect(removed).toBeVisible();
  await expect(page.getByText(LIMIT)).toHaveCount(0);
  await frame.getByRole("button", { name: "함수 추가하기" }).click();
  await expect.poll(() => editing(page)).toBe(true);
  await expect(removed).toHaveCount(0);
  await expect(page.getByText("함수 안에 블록을 연결한 뒤 편집 창의 ‘저장’을 눌러 주세요.")).toBeVisible();
  expect(await functionCount(page)).toBe(10);
  // The attribute tab's button opens the blocks too, as the palette's does.
  expect(await workspaceFrame(page).evaluate(() => (window as unknown as { Entry: { playground: { getViewMode: () => string } } }).Entry.playground.getViewMode())).toBe("code");
  // With a function open, both buttons first ask to close it: Entry would cancel the open edit before deleting.
  await frame.locator("#entryVariableTab").click();
  const undoBefore = await undoCount(page);
  await frame.getByRole("button", { name: "함수 추가하기" }).click();
  await expect(page.getByText(EDITING)).toBeInViewport();
  // The refusal leaves nothing to undo: Ctrl+Z must not cancel the open function.
  expect(await undoCount(page)).toBe(undoBefore);
  page.once("dialog", (dialog) => { asked.push(dialog.message()); void dialog.dismiss(); });
  await remove.scrollIntoViewIfNeeded();
  await press(page, remove);
  await expect(page.getByText(EDITING)).toBeVisible();
  expect(asked).toHaveLength(1);
  expect(await editing(page)).toBe(true);
  expect(await functionCount(page)).toBe(10);
});

test("지운 함수를 Ctrl+Z로 되살리거나 다시 실행으로 또 지우면 안내가 실제 함수 개수를 따른다", async ({ page }) => {
  const ten = onStarter("windows", [[start()]], Array.from({ length: 10 }, (_, i) => ({ id: `ten${i}`, name: `함수 ${i + 1}`, body: [] })));
  const frame = await open(page, id, "windows", ten);
  await frame.locator("#entryVariableTab").click();
  await frame.locator(".entryVariableSelectButtonWorkspace.func").click();
  await frame.getByRole("button", { name: "함수 추가하기" }).click();
  await expect(page.getByText(LIMIT)).toBeVisible();
  page.once("dialog", (dialog) => void dialog.accept());
  await press(page, frame.locator(".entryVariableSplitterWorkspace.func a.del").first());
  const removed = page.getByText("함수를 지웠어요. 이제 새 함수를 만들 수 있어요.");
  await expect(removed).toBeVisible();
  // Entry's undo restores the function itself (not its calls).
  const box = (await page.locator("iframe").boundingBox())!;
  await page.mouse.click(box.x + box.width - 200, box.y + 400);
  await page.keyboard.press("Control+z");
  await expect.poll(() => functionCount(page)).toBe(10);
  await expect(removed).toHaveCount(0);
  // Redo deletes it again without the ✕, and the limit notice gives way again.
  await frame.getByRole("button", { name: "함수 추가하기" }).click();
  await expect(page.getByText(LIMIT)).toBeVisible();
  await page.mouse.click(box.x + box.width - 200, box.y + 400);
  await page.keyboard.press("Control+Shift+z");
  await expect.poll(() => functionCount(page)).toBe(9);
  await expect(removed).toBeVisible();
});

test("작업실 머리줄의 블록 수는 함수 안 블록까지 세고, 함수를 고쳐 저장하면 바로 바뀐다", async ({ page }) => {
  const frame = await open(page, id, "windows", windows);
  // Start line 4 (start, two calls, move) + the square inside ‘창문 그리기’ 5; Entry alone showed 4.
  const count = frame.locator(".blockCountView");
  await expect(count).toHaveText("작품 전체 블록 9 개");
  await workspaceFrame(page).evaluate(() => {
    const { Func, variableContainer } = (window as unknown as FunctionsWindow).Entry;
    Func.edit(variableContainer.functions_.win1);
    Func.targetFunc.content.removeBlocksByType("stop_drawing");
  });
  await press(page, frame.locator("text.entryFunctionButton", { hasText: "저장" }));
  await expect.poll(() => editing(page)).toBe(false);
  await expect(count).toHaveText("작품 전체 블록 8 개");
  // ‘취소’ puts the body back, and the count with it. Entry keeps the body to restore once the editor has opened.
  await workspaceFrame(page).evaluate(() => { const { Func, variableContainer } = (window as unknown as FunctionsWindow).Entry; Func.edit(variableContainer.functions_.win1); });
  await expect.poll(() => workspaceFrame(page).evaluate(() => typeof (window as unknown as { Entry: { Func: { _backupContent?: unknown } } }).Entry.Func._backupContent)).toBe("string");
  await workspaceFrame(page).evaluate(() => (window as unknown as FunctionsWindow).Entry.Func.targetFunc.content.removeBlocksByType("start_drawing"));
  await expect(count).toHaveText("작품 전체 블록 7 개");
  await press(page, frame.locator("text", { hasText: "취소" }).filter({ hasText: /^취소$/ }).last());
  await expect.poll(() => editing(page)).toBe(false);
  await expect(count).toHaveText("작품 전체 블록 8 개");
  // Deleting a function also drops the blocks that call it, as the question says (with how many): start and move are left.
  await frame.locator("#entryVariableTab").click();
  await frame.locator(".entryVariableSelectButtonWorkspace.func").click();
  let question = "";
  page.once("dialog", (dialog) => { question = dialog.message(); void dialog.accept(); });
  await press(page, frame.locator(".entryVariableSplitterWorkspace.func a.del").first());
  await expect(count).toHaveText("작품 전체 블록 2 개");
  expect(question).toBe("‘창문 그리기’ 함수를 지울까요?\n이 함수를 부르는 블록 2개도 함께 지워지고, 그 블록들은 되돌릴 수 없어요.");
  // Ctrl+Z brings the function's 4 blocks back (stop_drawing went earlier; its calls stay gone), and redo takes them away again.
  const box = (await page.locator("iframe").boundingBox())!;
  await page.mouse.click(box.x + box.width - 200, box.y + 400);
  await page.keyboard.press("Control+z");
  await expect(count).toHaveText("작품 전체 블록 6 개");
  await page.keyboard.press("Control+Shift+z");
  await expect(count).toHaveText("작품 전체 블록 2 개");
});

const functionTypes = (page: Page) => workspaceFrame(page).evaluate(() => Object.values((window as unknown as { Entry: { variableContainer: { functions_: Record<string, { type: string }> } } }).Entry.variableContainer.functions_).map((item) => item.type));
const cancelButton = (frame: ReturnType<Page["frameLocator"]>) => frame.locator("text", { hasText: "취소" }).filter({ hasText: /^취소$/ }).last();
// Clicks the board so the workspace has the keyboard, as a student's last drag would.
async function focusBoard(page: Page) {
  const box = (await page.locator("iframe").boundingBox())!;
  await page.mouse.click(box.x + box.width - 200, box.y + 400);
}

test("새 함수를 만들다 취소하면 빈 함수가 남지 않고, 저장한 함수는 다시 열어 취소해도 남는다", async ({ page }) => {
  const frame = await open(page, id, "windows", windows);
  await frame.locator("#entryCategoryfunc").click();
  await press(page, frame.locator("tspan", { hasText: "함수 만들기" }));
  await expect.poll(() => editing(page)).toBe(true);
  // Entry saves the new function as soon as its editor opens; before, ‘취소’ left it in the work as an empty ‘함수’.
  expect(await functionCount(page)).toBe(2);
  await press(page, cancelButton(frame));
  await expect.poll(() => editing(page)).toBe(false);
  expect(await functionCount(page)).toBe(1);
  // Nothing is left to save: the work is what it was before the button.
  await expect(status(page)).toHaveText("저장 완료");
  // Ctrl+Z takes the cancel back: the same new function opens again, as a plain function the work can still be read with.
  await focusBoard(page);
  await page.keyboard.press("Control+z");
  await expect.poll(() => editing(page)).toBe(true);
  expect(await functionCount(page)).toBe(2);
  expect(await functionTypes(page)).toEqual(["normal", "normal"]);
  // Ctrl+Z again undoes making it, which removes it like ‘취소’, and redo makes it once more.
  await page.keyboard.press("Control+z");
  await expect.poll(() => editing(page)).toBe(false);
  expect(await functionCount(page)).toBe(1);
  await focusBoard(page);
  await page.keyboard.press("Control+Shift+z");
  await expect.poll(() => editing(page)).toBe(true);
  expect(await functionCount(page)).toBe(2);
  // Once saved it is the student's function: opening it again and cancelling only drops that edit.
  await press(page, frame.locator("text.entryFunctionButton", { hasText: "저장" }));
  await expect.poll(() => editing(page)).toBe(false);
  await expect(status(page)).toHaveText("저장하지 않은 변경 있음");
  await expect(page.getByRole("button", { name: "시작 블록으로 다시 만들기" })).toHaveCount(0);
  await workspaceFrame(page).evaluate(() => { const { Func, variableContainer } = (window as unknown as FunctionsWindow).Entry; Func.edit(Object.values(variableContainer.functions_).at(-1)); });
  await expect.poll(() => editing(page)).toBe(true);
  await press(page, cancelButton(frame));
  await expect.poll(() => editing(page)).toBe(false);
  expect(await functionCount(page)).toBe(2);
  // The attribute tab's button makes one the same way, and Ctrl+Z while it is open removes it too.
  await frame.locator("#entryVariableTab").click();
  await frame.locator(".entryVariableSelectButtonWorkspace.func").click();
  await frame.getByRole("button", { name: "함수 추가하기" }).click();
  await expect.poll(() => editing(page)).toBe(true);
  expect(await functionCount(page)).toBe(3);
  await focusBoard(page);
  await page.keyboard.press("Control+z");
  await expect.poll(() => editing(page)).toBe(false);
  expect(await functionCount(page)).toBe(2);
});

test("속성 탭 함수 목록은 줄마다 그 함수를 부르는 블록 수를 보여 주고, 함수 속성 상자는 보이지 않는다", async ({ page }) => {
  // ‘창문 두 개’ calls ‘창문 그리기’ twice more; nothing calls it or ‘안 쓰는 함수’.
  const called = onStarter("windows", [[start(), node("func_win1", null), node("move_x", number("100"), null), node("func_win1", null)]],
    [{ id: "win1", name: "창문 그리기", body: square }, { id: "win2", name: "창문 두 개", body: [node("func_win1", null), node("func_win1", null)] }, { id: "win3", name: "안 쓰는 함수", body: [] }]);
  const frame = await open(page, id, "windows", called);
  await frame.locator("#entryVariableTab").click();
  await frame.locator(".entryVariableSelectButtonWorkspace.func").click();
  const counts = frame.locator(".entryVariableSplitterWorkspace.func .default_func .csCallCount");
  // Calls in the object's code and in other functions both count, as in the delete question.
  await expect(counts).toHaveText(["부르는 블록 4개", "부르는 블록 없음", "부르는 블록 없음"]);
  // Taking a call block off the board changes the number at once, and Ctrl+Z puts it back.
  await workspaceFrame(page).evaluate(() => {
    const { Entry } = window as unknown as { Entry: { do: (command: string, block: unknown) => void; playground: { object: { script: { getBlockList: (excludePrimitive: boolean, type: string) => unknown[] } } } } };
    Entry.do("destroyBlock", Entry.playground.object.script.getBlockList(false, "func_win1")[0]);
  });
  await expect(counts.first()).toHaveText("부르는 블록 3개");
  await focusBoard(page);
  await page.keyboard.press("Control+z");
  await expect(counts.first()).toHaveText("부르는 블록 4개");
  // The ‘전체’ list shows the same rows.
  await frame.locator(".entryVariableSelectButtonWorkspace.all").click();
  await expect(frame.locator(".default_func .csCallCount")).toHaveText(["부르는 블록 4개", "부르는 블록 없음", "부르는 블록 없음"]);
  await frame.locator(".entryVariableSelectButtonWorkspace.func").click();
  // Opening a row shows where it is used, but not Entry's ‘함수 속성’: one click on ‘지역변수를 사용’ or ‘결괏값을 가짐’
  // made a function the lesson cannot read, so the work could no longer be saved.
  await frame.locator(".entryVariableSplitterWorkspace.func .default_func .inpt_box").nth(2).click();
  await expect.poll(() => editing(page)).toBe(true);
  await expect(frame.locator(".default_func.selected .use_block")).toBeVisible();
  await expect(frame.locator(".default_func.selected .func_attr")).toBeHidden();
  // The number is the one the delete question gives.
  await press(page, cancelButton(frame));
  await expect.poll(() => editing(page)).toBe(false);
  let question = "";
  page.once("dialog", (dialog) => { question = dialog.message(); void dialog.dismiss(); });
  await press(page, frame.locator(".entryVariableSplitterWorkspace.func a.del").first());
  await expect.poll(() => question).toBe("‘창문 그리기’ 함수를 지울까요?\n이 함수를 부르는 블록 4개도 함께 지워지고, 그 블록들은 되돌릴 수 없어요.");
});

test("함수를 지우고 새로 만든 뒤 Ctrl+Z를 거듭 눌러도 11번째 함수는 되살아나지 않는다", async ({ page }) => {
  const ten = onStarter("windows", [[start()]], Array.from({ length: 10 }, (_, i) => ({ id: `ten${i}`, name: `함수 ${i + 1}`, body: [] })));
  const frame = await open(page, id, "windows", ten);
  await frame.locator("#entryVariableTab").click();
  await frame.locator(".entryVariableSelectButtonWorkspace.func").click();
  page.once("dialog", (dialog) => void dialog.accept());
  await press(page, frame.locator(".entryVariableSplitterWorkspace.func a.del").first());
  await expect.poll(() => functionCount(page)).toBe(9);
  await frame.getByRole("button", { name: "함수 추가하기" }).click();
  await expect.poll(() => editing(page)).toBe(true);
  await press(page, frame.locator("text.entryFunctionButton", { hasText: "저장" }));
  await expect.poll(() => editing(page)).toBe(false);
  expect(await functionCount(page)).toBe(10);
  // Undo reopens the new function, then closes it (it was saved, so it stays), then would bring the deleted one back as
  // the 11th. Undo skips the add buttons' refusal, and the parser cannot read 11, so that step is taken back.
  await focusBoard(page);
  await page.keyboard.press("Control+z");
  await expect.poll(() => editing(page)).toBe(true);
  await page.keyboard.press("Control+z");
  await expect.poll(() => editing(page)).toBe(false);
  expect(await functionCount(page)).toBe(10);
  await focusBoard(page);
  await page.keyboard.press("Control+z");
  await expect(page.getByText(LIMIT)).toBeInViewport();
  expect(await functionCount(page)).toBe(10);
  await expect(page.getByRole("button", { name: "시작 블록으로 다시 만들기" })).toHaveCount(0);
});

// Each concept is a hands-on experience; finishing it offers the check question and moves focus there.
async function openConcepts(page: Page) {
  await page.goto("about:blank");
  await readyStudent(page.request);
  await db.collection("csWork").doc(`student-20101__${id}`).delete();
  await db.collection("csClasses").doc("2-1").update({ currentLessonId: id, openedLessonIds: [id] });
  await page.goto(`/classroom/${id}?from=dashboard`);
  return page.getByRole("region", { name: "함수 개념 체험" });
}
async function toCheck(page: Page, conceptId: string) {
  const experience = page.getByRole("region", { name: "함수 개념 체험" });
  await experience.getByRole("button", { name: "확인 문제로" }).click();
  await expect(page.locator(`#concept-${conceptId} input[type=radio]`).first()).toBeFocused();
}

test("함수 개념 다섯 개는 직접 해 보는 체험이고, 체험을 마치면 확인 문제로 초점이 이어진다", async ({ page }) => {
  test.setTimeout(90_000);
  const experience = await openConcepts(page);
  const status = experience.getByRole("status").first();
  // 1 · A beat chosen by the student plays in order, and its Entry blocks follow the choice.
  await expect(experience.getByRole("button", { name: "확인 문제로" })).toHaveCount(0);
  await experience.getByRole("button", { name: "3번째 동작 짝, 눌러서 바꾸기" }).click();
  await expect(experience.getByText("쿵 말하기")).toHaveCount(3);
  await experience.getByRole("button", { name: "“비트!” 부르기" }).click();
  await expect(status).toContainText("쿵·쿵·쿵");
  // Finishing the experience hands focus to the next step instead of dropping it.
  await expect(experience.getByRole("button", { name: "확인 문제로" })).toBeFocused();
  await toCheck(page, "fc0");
  await page.getByRole("button", { name: "다음 개념" }).click();
  // 2 · Make the function like in Entry (create, fill, save); then a definition alone runs nothing, a call runs it.
  await expect(experience.getByRole("button", { name: "‘비트’ 블록 끼우기" })).toBeDisabled();
  await experience.getByRole("button", { name: "함수 만들기" }).click();
  await expect(experience.getByRole("button", { name: "쿵 말하기 넣기" })).toBeFocused();
  await experience.getByRole("button", { name: "쿵 말하기 넣기" }).click();
  await experience.getByRole("button", { name: "쿵 말하기 넣기" }).click();
  await experience.getByRole("button", { name: "짝 말하기 넣기" }).click();
  await experience.getByRole("button", { name: "저장", exact: true }).click();
  await expect(experience.getByRole("button", { name: "시작하기 실행" })).toBeFocused();
  // The call opens only after seeing that a saved definition alone runs nothing.
  await expect(experience.getByRole("button", { name: "‘비트’ 블록 끼우기" })).toBeDisabled();
  await experience.getByRole("button", { name: "시작하기 실행" }).click();
  await expect(status).toContainText("아무것도 실행되지 않았어요");
  await experience.getByRole("button", { name: "‘비트’ 블록 끼우기" }).click();
  await experience.getByRole("button", { name: "시작하기 실행" }).click();
  await expect(status).toContainText("쿵·쿵·짝");
  await toCheck(page, "fc1");
  await page.getByRole("button", { name: "다음 개념" }).click();
  // 3 · A score with a loop and separate calls, next to the one definition every call runs.
  await expect(experience.getByText("함수 정의하기")).toBeVisible();
  await experience.getByRole("button", { name: "연주하기" }).click();
  await expect(status).toContainText("비트를 5번 불렀어요");
  await experience.getByRole("button", { name: "비트 더하기" }).click();
  await experience.getByRole("button", { name: "연주하기" }).click();
  await expect(status).toContainText("비트를 6번 불렀어요");
  // Removing a block with the keyboard keeps focus on a neighbouring control.
  await experience.getByRole("button", { name: "4번째 블록 빼기" }).press("Enter");
  await expect(experience.getByRole("button", { name: "3번째 블록 빼기" })).toBeFocused();
  await toCheck(page, "fc2");
  await page.getByRole("button", { name: "다음 개념" }).click();
  // 4 · Run first, then edit, then re-run: the edit shows at both calls.
  await expect(experience.getByRole("button", { name: "짝 하나 더하기" })).toBeDisabled();
  await experience.getByRole("button", { name: "실행", exact: true }).click();
  await experience.getByRole("button", { name: "짝 하나 더하기" }).click();
  await expect(experience.getByText("고치기 전 연주예요")).toBeVisible();
  await experience.getByRole("button", { name: "다시 실행", exact: true }).click();
  await expect(status).toContainText("두 곳 모두 쿵·쿵·짝·짝");
  await toCheck(page, "fc3");
  await page.getByRole("button", { name: "다음 개념" }).click();
  // 5 · Run, see the open shape, change one value, run again. The pen blocks are part of the code.
  await expect(experience.getByText("그리기 시작하기")).toBeVisible();
  await experience.getByRole("button", { name: "실행", exact: true }).click();
  await expect(status).toContainText("열린 모양");
  for (let i = 0; i < 3; i++) await experience.getByRole("button", { name: "각도 늘리기" }).click();
  await expect(status).toContainText("다시 실행");
  await experience.getByRole("button", { name: "다시 실행", exact: true }).click();
  await expect(status).toContainText("정삼각형");
  await toCheck(page, "fc4");
  // Extra strokes after the triangle are named as overlaps, not as an open shape.
  await experience.getByRole("button", { name: "반복 늘리기" }).click();
  await experience.getByRole("button", { name: "다시 실행", exact: true }).click();
  await expect(status).toContainText("더 그려 겹쳤어요");
  await expect(experience.getByRole("img", { name: /겹/ })).toBeVisible();
  for (let i = 0; i < 2; i++) await experience.getByRole("button", { name: "반복 늘리기" }).click();
  await experience.getByRole("button", { name: "다시 실행", exact: true }).click();
  await expect(status).toContainText("두 번 겹쳐");
});

test("체험 초기화는 체험만 처음으로 되돌리고, 이미 푼 개념에서는 확인 문제로가 다음 개념 버튼으로 이어진다", async ({ page }) => {
  const experience = await openConcepts(page);
  await experience.getByRole("button", { name: "1번째 동작 쿵, 눌러서 바꾸기" }).click();
  await expect(experience.getByText("짝 말하기")).toHaveCount(2);
  await page.getByRole("button", { name: "체험 초기화" }).click();
  await expect(experience.getByText("짝 말하기")).toHaveCount(1);
  // A student who moves to the answers during the run keeps that focus when the run ends.
  await experience.getByRole("button", { name: "“비트!” 부르기" }).click();
  const firstAnswer = page.locator("#concept-fc0 input[type=radio]").first();
  await firstAnswer.focus();
  await expect(experience.getByRole("button", { name: "확인 문제로" })).toBeVisible();
  await expect(firstAnswer).toBeFocused();
  // Solve the check, then the experience's shortcut lands on the next button instead of the locked choices.
  await page.locator("#concept-fc0").getByRole("radio", { name: "4번" }).check();
  await page.getByRole("button", { name: "정답 확인" }).click();
  await expect(page.locator("#concept-next-fc0")).toBeFocused();
  await experience.getByRole("button", { name: "“비트!” 부르기" }).click();
  await experience.getByRole("button", { name: "확인 문제로" }).click();
  await expect(page.locator("#concept-next-fc0")).toBeFocused();
});

test("퀴즈 코드에 같은 줄이 여러 번 나와도 줄이 빠지지 않고 화면 오류가 없다", async ({ page }) => {
  const keyErrors: string[] = [];
  page.on("console", (message) => { if (message.type() === "error" && message.text().includes("same key")) keyErrors.push(message.text()); });
  await page.goto("about:blank");
  await readyStudent(page.request);
  await db.collection("csWork").doc(`student-20101__${id}`).delete();
  await db.collection("csClasses").doc("2-1").update({ currentLessonId: id, openedLessonIds: [id] });
  const work: Work = await (await page.request.get(endpoint)).json();
  expect((await page.request.post(endpoint, { headers, data: { revision: work.revision, draft: { ...work.draft, stage: "quiz" } } })).status()).toBe(200);
  await page.goto(`/classroom/${id}?from=dashboard`);
  const scene = page.getByRole("group", { name: "읽어 볼 코드" });
  let stars = 0;
  for (let i = 0; i < 5; i++) {
    await expect(scene).toBeVisible();
    // Students read Entry's own blocks; the code lines stay for screen readers only.
    const pictures = scene.locator("img");
    expect(await pictures.count()).toBeGreaterThan(0);
    for (const img of await pictures.all()) await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBeGreaterThan(0);
    expect(await scene.locator("code").first().evaluate((el) => el.getBoundingClientRect().width)).toBeLessThanOrEqual(1);
    if (await page.getByRole("heading", { name: "스페이스 키를 한 번 누르면 도장은 몇 번 찍힐까요?" }).isVisible()) stars = await scene.getByText("└ 별 찍기").count();
    // The last question shows another button instead of ‘다음 문제’.
    const next = page.getByRole("button", { name: "다음 문제" });
    if (!await next.count()) break;
    await next.click();
  }
  expect(stars).toBe(3);
  expect(keyErrors).toEqual([]);
});
