import { expect, test } from "@playwright/test";
import { buildProgrammingProject, missionStarter, parseProgrammingProject, type EntryNode } from "../src/lib/classroom/programming-entry";
import type { Work } from "../src/lib/classroom/types";
import { next, playConcept } from "./concept-plays";
import { db, entryReset, headers, readyStudent, readyTeacher, saveDraft } from "./emulator";

test("programming-intro: 새 첫 개념은 옛 pc0~3 답안·제출을 보존하고 별도로 확인한다", async ({ page }, info) => {
  const id = "programming-13", endpoint = `/api/classroom/work/${id}`;
  const classRef = db.doc("csClasses/2-1"), workRef = db.doc(`csWork/student-20101__${id}`);
  const original = (await classRef.get()).data()!;
  const oldAnswers = { pc0: "0", pc1: "2", pc2: "1", pc3: "1" };
  try {
    await readyStudent(page.request); await workRef.delete();
    await classRef.update({ currentLessonId: id, openedLessonIds: [id] });
    const old: Work = await (await page.request.get(endpoint)).json();
    old.conceptSolved = ["pc0", "pc1", "pc2", "pc3"];
    old.draft.conceptAnswers = oldAnswers;
    const project = buildProgrammingProject([[{ type: "when_run_button_click", params: [null] }, { type: "move_direction", params: [{ type: "number", params: [10] }, null] }]]);
    old.draft.programming!.projects.move = project;
    old.draft.programming!.reflection = "이전 발견 기록";
    old.missions = { move: { validation: null, submission: { id: "legacy-move", order: [], entryProject: project, submittedAt: 1000 } } };
    await workRef.set({ ...old, uid: "student-20101", classId: "2-1" });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`/classroom/${id}`);
    await expect(page.locator("#concept-pc4")).toContainText("프로그래밍이란?");
    await page.screenshot({ path: info.outputPath("programming-intro.png"), fullPage: true });
    const list = page.getByRole("navigation", { name: "개념 목록", exact: true });
    await expect(list.getByRole("button")).toHaveCount(5);
    await expect(page.getByRole("tab", { name: "개념 80%", exact: true })).toBeVisible();
    await playConcept(page, id, "pc4");
    await page.getByRole("radio", { name: "프로그램을 만들고 실행해 보며 고치는 과정", exact: true }).check();
    await page.getByRole("button", { name: "정답 확인", exact: true }).click();
    await expect(page.getByRole("tab", { name: "개념 100%", exact: true })).toBeVisible();
    await expect(list.getByRole("button", { name: /프로그래밍이란/ })).toContainText("확인 완료");
    const saved: Work = await (await page.request.get(endpoint)).json();
    expect(saved.conceptSolved).toEqual(["pc0", "pc1", "pc2", "pc3", "pc4"]);
    expect(saved.draft.conceptAnswers).toEqual({ ...oldAnswers, pc4: "0" });
    expect(saved.missions?.move?.submission).toEqual(old.missions.move.submission);
    expect(saved.draft.programming?.reflection).toBe("이전 발견 기록");
    await list.getByRole("button", { name: /컴퓨터에게 전하는 말/ }).click();
    await expect(page.getByRole("radio", { name: "컴퓨터가 할 일을 명령으로 표현해요", exact: true })).toBeChecked();
    await page.reload();
    await expect(page.getByRole("tab", { name: "개념 100%", exact: true })).toBeVisible();
    await readyTeacher(page.request);
    const before = (await workRef.get()).data();
    await page.goto(`/teacher/preview/${id}?classId=2-1`);
    await expect(page.locator("#concept-pc4")).toContainText("프로그래밍이란?");
    // A teacher may pass the activities by.
    await next(page).click(); await next(page).click();
    await page.getByRole("radio", { name: "프로그램을 만들고 실행해 보며 고치는 과정", exact: true }).check();
    await page.getByRole("button", { name: "정답 확인", exact: true }).click();
    await expect(page.getByRole("tab", { name: "개념 20%", exact: true })).toBeVisible();
    expect((await workRef.get()).data()).toEqual(before);
  } finally { await workRef.delete(); await classRef.set(original); }
});

test("계정 수업의 개념·퀴즈 오답 재도전과 재접속 · 교사의 미션 제출 화면", async ({ page }) => {
  test.setTimeout(60000);
  const id = "programming-13", endpoint = `/api/classroom/work/${id}`, classRef = db.collection("csClasses").doc("2-1"), workRef = db.collection("csWork").doc(`student-20101__${id}`);
  const original = (await classRef.get()).data()!;
  const errors: string[] = []; page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  try {
    await readyStudent(page.request); await workRef.delete();
    await classRef.update({ currentLessonId: id, openedLessonIds: [id] });
    await page.goto(`/classroom/${id}?from=dashboard`);
    await expect(page.getByRole("heading", { name: "프로그래밍의 기초", level: 1, exact: true })).toBeVisible();
    const conceptList = page.getByRole("navigation", { name: "개념 목록", exact: true });
    await expect(conceptList.getByRole("button")).toHaveCount(5);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const order = ["pc4", "pc0", "pc1", "pc2", "pc3"];
    const answers = ["프로그램을 만들고 실행해 보며 고치는 과정", "컴퓨터가 할 일을 명령으로 표현해요", "출력", "3", "오른쪽 화살표 키를 누를 때"];
    for (let i = 0; i < answers.length; i++) {
      await playConcept(page, id, order[i]);
      await page.getByRole("radio", { name: answers[i], exact: true }).check();
      if (i === 0) {
        let release!: () => void;
        const gate = new Promise<void>((resolve) => { release = resolve; });
        await page.route(`**${endpoint}/action`, async (route) => { const response = await route.fetch(); await gate; await route.fulfill({ response }); }, { times: 1 });
        const checking = page.waitForRequest((request) => request.url().endsWith(`${endpoint}/action`));
        await page.getByRole("button", { name: "정답 확인" }).click(); await checking;
        try { await expect(page.getByRole("button", { name: "확인 중…", exact: true })).toBeDisabled(); }
        finally { release(); }
      } else await page.getByRole("button", { name: "정답 확인" }).click();
      await expect(page.locator(`#concept-next-${order[i]}`)).toBeFocused();
      await expect(page.getByRole("button", { name: "정답 확인" })).toHaveCount(0);
      if (i < answers.length - 1) await page.getByRole("button", { name: "다음 개념", exact: true }).click();
    }
    await expect(page.getByRole("tab", { name: "개념 100%" })).toBeVisible();
    await page.getByRole("button", { name: "퀴즈로 이동" }).click();
    for (const [i, answer] of ["명령을 표현하는 방법", "수 입력 → 곱하기 → 결과 보여 주기", "6", "각 대답을 받은 직후 해당 변수에 저장하기", "90°"].entries()) {
      await page.getByRole("radio", { name: answer, exact: false }).check();
      if (i < 4) await page.getByRole("button", { name: "다음 문제", exact: true }).click();
    }
    await page.getByRole("button", { name: "이번 회차 결과 확인" }).click();
    await expect(page.getByRole("tab", { name: "퀴즈 80%" })).toBeVisible();
    await expect(page.locator("#quiz-next-action")).toHaveText("틀린 문제만 다시 풀기");
    await expect(page.locator("#quiz-next-action")).toBeFocused();
    await page.getByRole("button", { name: "틀린 문제만 다시 풀기" }).click();
    await expect(page.getByRole("radio")).toHaveCount(3);
    await expect(page.locator("#quiz-question-title")).toBeFocused();
    await page.getByRole("radio", { name: "3", exact: true }).check();
    await page.getByRole("button", { name: "이번 회차 결과 확인" }).click();
    await expect(page.getByRole("tab", { name: "퀴즈 100%" })).toBeVisible();
    // Once everything is solved the whole quiz is back, not only the last retry round.
    await expect(page.getByRole("navigation", { name: "퀴즈 문항 목록" }).getByRole("button")).toHaveCount(5);
    await expect(page.locator("#stage-heading-quiz + span")).toContainText("/ 5");
    await page.reload(); await expect(page.getByRole("tab", { name: "개념 100%" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "퀴즈 100%" })).toBeVisible();
    await page.getByRole("tab", { name: "개념 100%", exact: true }).click();
    await conceptList.getByRole("button", { name: /프로그래밍이란/ }).click();
    // A checked concept opens at its question, with the answer back and the summary one press away.
    await expect(page.getByRole("radio", { name: answers[0], exact: true })).toBeChecked();
    await page.getByText("개념 정리 보기", { exact: true }).click();
    await expect(page.getByText("프로그래밍 언어로 명령을 표현해 프로그램을 만드는 과정이 프로그래밍이에요.", { exact: true }).first()).toBeVisible();
    await page.getByRole("link", { name: "수업 나가기", exact: true }).click(); await expect(page).toHaveURL(/\/student$/);
    const current: Work = await (await page.request.get(endpoint)).json();
    const project = buildProgrammingProject([[{ type: "when_run_button_click", params: [null] }, { type: "move_direction", params: [{ type: "number", params: [10] }, null] }]]);
    current.draft.programming!.mission = "move"; current.draft.programming!.projects.move = project;
    let response = await page.request.post(endpoint, { headers, data: { revision: current.revision, draft: current.draft } }); expect(response.status()).toBe(200);
    for (const type of ["validate-practice", "submit-practice"]) { const work: Work = await response.json(); response = await page.request.post(`${endpoint}/action`, { headers, data: { revision: work.revision, action: { type, missionId: "move" } } }); expect(response.status()).toBe(200); }
    await readyTeacher(page.request);
    await page.goto(`/teacher/students?classId=2-1&lessonId=${id}`);
    await page.setViewportSize({ width: 1440, height: 900 });
    const open = page.getByRole("button", { name: "20101 제출 작품 보기", exact: true }); await open.click();
    const dialog = page.getByRole("dialog", { name: "20101 학생의 제출 작품", exact: true });
    await expect(dialog.locator("details")).toHaveCount(1);
    await expect(dialog.getByRole("group", { name: "오브젝트 요약" })).toContainText("강아지");
    await expect(dialog.getByText("시작 묶음 1", { exact: true })).toBeVisible();
    await expect(dialog.getByText("이동 방향으로 10만큼 움직이기", { exact: false })).toBeVisible();
    // The popup's open (zoom) animation can still be running here; wait for its final width.
    await expect.poll(async () => Math.round((await dialog.boundingBox())!.width)).toBe(860);
    const runToggle = dialog.getByRole("button", { name: "작업실에서 실행해 보기", exact: true });
    await runToggle.click();
    // Widened in the click's own commit, without a transition: the Entry iframe boot blocks frames (and a 5s poll) for seconds on slow runners.
    expect(await dialog.evaluate((el) => [Math.round(el.getBoundingClientRect().width), el.getAnimations().filter((a) => a instanceof CSSTransition).map((a) => (a as CSSTransition).transitionProperty)])).toEqual([1220, []]);
    await expect(dialog.getByRole("button", { name: "작업실 닫기", exact: true })).toBeVisible();
    await expect(dialog.locator('iframe[title*="교사 실행 작업실"]')).toBeVisible();
    await expect(dialog.getByRole("button", { name: "무대 처음 위치로", exact: true })).toBeEnabled({ timeout: 20000 });
    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('iframe[title*="교사 실행 작업실"]')).toHaveCount(0);
    await expect(runToggle).toBeFocused();
    // Escape inside the frame closes only the workspace too.
    await runToggle.click();
    await expect(dialog.getByRole("button", { name: "무대 처음 위치로", exact: true })).toBeEnabled({ timeout: 20000 });
    await dialog.frameLocator('iframe[title*="교사 실행 작업실"]').locator("body").press("Escape");
    await expect(dialog.locator('iframe[title*="교사 실행 작업실"]')).toHaveCount(0);
    await expect(dialog).toBeVisible();
    await expect(runToggle).toBeFocused();
    await expect.poll(async () => Math.round((await dialog.boundingBox())!.width)).toBe(860);
    await dialog.locator("summary").click();
    await expect(dialog.getByText("이동 방향으로 10만큼 움직이기", { exact: false })).toBeHidden();
    await dialog.locator("summary").click();
    await expect(dialog.getByText("이동 방향으로 10만큼 움직이기", { exact: false })).toBeVisible();
    for (const width of [320, 390, 768, 1440]) { await page.setViewportSize({ width, height: 900 }); await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); }
    await page.keyboard.press("Escape"); await expect(dialog).toBeHidden(); await expect(open).toBeFocused();
    expect(errors).toEqual([]);
  } finally { await workRef.delete(); await classRef.set(original); }
});

test("교사 작품 실행기: 그린 작품은 정지 전까지 선을 남기고 그리기 안내를 보이며, 정지하면 안내를 뗀다", async ({ page }) => {
  test.setTimeout(90000);
  const id = "loops", endpoint = `/api/classroom/work/${id}`, classRef = db.doc("csClasses/2-1"), workRef = db.doc(`csWork/student-20101__${id}`);
  const original = (await classRef.get()).data()!;
  const node = (type: string, ...params: unknown[]): EntryNode => ({ type, params });
  const square = [node("when_run_button_click", null), node("start_drawing", null), { ...node("repeat_basic", node("number", "4"), null), statements: [[node("move_direction", node("number", "100"), null), node("direction_relative", node("angle", "90"), null)]] }];
  const project = buildProgrammingProject(undefined, parseProgrammingProject(missionStarter("square"))!.added.map((o) => ({ ...o, entity: { ...o.entity, x: -50, y: 20 }, threads: [square] })), -1);
  try {
    await readyStudent(page.request); await workRef.delete();
    await classRef.update({ currentLessonId: id, openedLessonIds: [id] });
    const current: Work = await (await page.request.get(endpoint)).json();
    current.draft.programming = { mission: "square", projects: { ...current.draft.programming?.projects, square: project }, reflection: "" };
    let response = await page.request.post(endpoint, { headers, data: { revision: current.revision, draft: current.draft } }); expect(response.status()).toBe(200);
    for (const type of ["validate-practice", "submit-practice"]) { const work: Work = await response.json(); response = await page.request.post(`${endpoint}/action`, { headers, data: { revision: work.revision, action: { type, missionId: "square" } } }); expect(response.status(), type).toBe(200); }
    await readyTeacher(page.request);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/teacher/students?classId=2-1&lessonId=${id}`);
    await page.getByRole("button", { name: "20101 제출 작품 보기", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "20101 학생의 제출 작품", exact: true });
    await dialog.getByRole("button", { name: "작업실에서 실행해 보기", exact: true }).click();
    await expect(dialog.getByRole("button", { name: "무대 처음 위치로", exact: true })).toBeEnabled({ timeout: 20000 });
    const runner = page.frameLocator('iframe[title*="교사 실행 작업실"]');
    await runner.getByRole("button", { name: "시작하기", exact: true }).click();
    const status = dialog.getByRole("status").filter({ hasText: "실행을 마쳤어요." });
    await expect(status).toContainText("그린 결과를 다 봤으면 무대 아래 ‘정지하기’를 눌러 주세요. 정지하면 무대가 처음 상태로 돌아가요.", { timeout: 10000 });
    await expect(status).not.toContainText("키를 누르거나");
    await runner.getByRole("button", { name: "정지하기", exact: true }).click();
    await expect(runner.getByRole("button", { name: "시작하기", exact: true })).toBeVisible();
    await expect(status).toContainText("실행을 멈췄어요.");
    await expect(status).not.toContainText("그린 결과를 다 봤으면");
    // The first place here is where the student left the object, not the mission's.
    const native = page.frames().find((frame) => frame.url().includes("/entryjs/workspace.html"))!;
    const place = () => native.evaluate(() => { const { entity } = (window as unknown as { Entry: { container: { getObject: (id: string) => { entity: { getX: () => number; getY: () => number } } } } }).Entry.container.getObject("bot"); return [entity.getX(), entity.getY()]; });
    await native.evaluate(() => (window as unknown as { Entry: { container: { getObject: (id: string) => { entity: { setX: (x: number) => void } } } } }).Entry.container.getObject("bot").entity.setX(120));
    expect(await place()).toEqual([120, 20]);
    await dialog.getByRole("button", { name: "무대 처음 위치로", exact: true }).click();
    await expect.poll(place).toEqual([-50, 20]);
  } finally { await workRef.delete(); await classRef.set(original); }
});

type VariablesWindow = { Entry: { getMainWS: () => { board: { code: { createThread: (blocks: unknown[]) => void } } }; variableContainer: { variables_: { id_: string; name_: string }[]; removeVariable: (variable: unknown) => void }; do: (command: string, ...args: unknown[]) => void } };
test("변수 직접 만들기: 속성 탭에서 만든 변수로 조립·저장·복원 · 수업 변수 보호 · 서버 변수 옵션 숨김", async ({ page }) => {
  const id = "programming-13", endpoint = `/api/classroom/work/${id}`;
  const classRef = db.doc("csClasses/2-1"), workRef = db.doc(`csWork/student-20101__${id}`);
  const original = (await classRef.get()).data()!;
  const node = (type: string, ...params: unknown[]): EntryNode => ({ type, params });
  const variable = (name: string) => node("get_variable", `cs-${name}`), ask = () => node("ask_and_wait", node("text", "숫자는?"), null);
  const math = buildProgrammingProject([[node("when_run_button_click", null), ask(), node("set_variable", "cs-A", node("get_canvas_input_value", null), null), ask(), node("set_variable", "cs-B", node("get_canvas_input_value", null), null),
    node("dialog", node("calc_basic", variable("A"), "MULTI", variable("B")), "speak", null)]]);
  try {
    await readyStudent(page.request); await workRef.delete();
    await classRef.update({ currentLessonId: id, openedLessonIds: [id] });
    const work: Work = await (await page.request.get(endpoint)).json();
    expect((await page.request.post(endpoint, { headers, data: { revision: work.revision, draft: { ...work.draft, stage: "practice", programming: { mission: "multiply", projects: { multiply: math }, reflection: "" } } } })).status()).toBe(200);
    await page.goto(`/classroom/${id}?from=dashboard`);
    await expect(entryReset(page)).toBeEnabled({ timeout: 20000 });
    const frame = page.frameLocator("iframe");
    await frame.locator("#entryVariableTab").click();
    await frame.locator(".entryVariableSelectButtonWorkspace.variable").click();
    await frame.getByRole("button", { name: "변수 추가하기" }).click();
    await expect(frame.getByText("공유 변수로 사용")).toBeHidden();
    await frame.getByPlaceholder("변수의 이름을 입력해주세요.").fill("곱");
    await frame.getByText("변수 추가", { exact: true }).click();
    const created = () => frame.locator("body").evaluate(() => (window as unknown as VariablesWindow).Entry.variableContainer.variables_.filter((v) => !v.id_.startsWith("cs-")).map((v) => [v.id_, v.name_]));
    await expect.poll(async () => (await created()).map(([, name]) => name)).toEqual(["곱"]);
    const [[gop]] = await created();
    // A·B keep storing the two inputs; a loose line stores the product in the student's variable.
    await frame.locator("body").evaluate((_, gop) => {
      (window as unknown as VariablesWindow).Entry.getMainWS().board.code.createThread([{ type: "set_variable", params: [gop, { type: "calc_basic", params: [{ type: "get_variable", params: ["cs-A"] }, "MULTI", { type: "get_variable", params: ["cs-B"] }] }, null] }]);
      document.dispatchEvent(new MouseEvent("mouseup"));
    }, gop);
    // A default typed in the attribute tab arrives as text; Entry reloads it as a number.
    await frame.locator("body").evaluate((_, gop) => (window as unknown as VariablesWindow).Entry.do("variableSetDefaultValue", gop, "60"), gop);
    await expect(page.locator("[data-lesson-shell] header [role=status]")).toHaveText("저장하지 않은 변경 있음");
    await saveDraft(page);
    expect(parseProgrammingProject(((await (await page.request.get(endpoint)).json()) as Work).draft.programming!.projects.multiply)!.variables.map((v) => [v.id, v.name, v.value])).toEqual([[gop, "곱", 60]]);
    await page.reload();
    await expect(entryReset(page)).toBeEnabled({ timeout: 20000 });
    await expect.poll(created).toEqual([[gop, "곱"]]);
    await frame.locator("body").evaluate(() => { const { variableContainer } = (window as unknown as VariablesWindow).Entry; variableContainer.removeVariable(variableContainer.variables_.find((v) => v.id_ === "cs-A")); });
    await expect(page.getByRole("status").filter({ hasText: "수업에서 준비한 변수는 지우거나 이름을 바꿀 수 없어요." })).toBeVisible();
    await page.getByRole("button", { name: "조건 검증", exact: true }).click();
    await expect(page.locator("#practice-feedback")).toHaveText("목표 조건을 확인했어요. 작품을 제출하면 이 미션이 완료돼요.");
    // The validation still matches after a reload.
    await page.reload();
    await expect(entryReset(page)).toBeEnabled({ timeout: 20000 });
    await page.getByRole("button", { name: "작품 제출", exact: true }).click();
    await expect(page.getByRole("button", { name: "이 작품 제출 완료" })).toBeDisabled();
  } finally {
    await workRef.delete();
    await classRef.set(original);
  }
});
