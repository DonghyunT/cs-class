// Retakes the README's screenshots from the local demo site (never the production site), with the guest accounts only.
// Start a fresh `npm run dev:emulator`, then run once: node scripts/capture-readme.mjs
// Needs Playwright's Chromium (see docs/DEVELOPMENT.md, section 1.1).
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium, expect } from "@playwright/test";

const base = "http://localhost:3000", out = new URL("../docs/readme/", import.meta.url);
const headers = { "X-CS-Class": "1" };
// Check the demo target before signing in.
const config = await fetch(`${base}/api/auth/config`).then(response => response.json())
  .catch(() => { throw new Error("The local demo is not running. Start it first: npm run dev:emulator"); });
assert.equal(config.projectId, "demo-cs-class");
assert.equal(config.emulatorHost, "127.0.0.1:9099");

const browser = await chromium.launch();
const errors = [], shots = new Map();
// `next dev` compiles each route on its first visit.
const slow = expect.configure({ timeout: 20_000 });
async function signIn(role) {
  const context = await browser.newContext({ viewport: { width: 960, height: 600 }, locale: "ko-KR", timezoneId: "Asia/Seoul", colorScheme: "light" });
  // A fixed clock keeps the dashboards' dates from changing the pictures on every retake.
  await context.clock.setFixedTime(new Date("2026-12-01T10:00:00+09:00"));
  const page = await context.newPage();
  page.on("pageerror", error => errors.push(error.message));
  assert.equal((await page.request.post(`${base}/api/auth/guest`, { headers, data: { role } })).status(), 200);
  return page;
}
// `ready` proves the intended screen is showing, so a redirect or an error page is never saved as a screenshot.
async function shot(page, name, ready, top = null) {
  await slow(ready).toBeVisible();
  // Brings the part worth showing to the top of the picture when it sits below the first screen.
  if (top) await top.evaluate(element => element.scrollIntoView({ block: "start" }));
  await page.waitForLoadState("networkidle");
  // The site and GitHub's light theme are both near-white, so the picture carries its own edge.
  await page.addStyleTag({ content: "body::after{content:'';position:fixed;inset:0;border:1px solid #d0d7de;pointer-events:none;z-index:2147483647}" });
  shots.set(name, await page.screenshot({ animations: "disabled" }));
  console.log(`Captured ${name}`);
}
const workspaceReady = async page => {
  await page.frameLocator("iframe").getByRole("button", { name: "시작하기", exact: true }).waitFor({ timeout: 45000 });
  await expect(page.getByText("엔트리 작업실을 불러오는 중…", { exact: true })).toBeHidden();
};
try {
  const student = await signIn("student");
  await student.goto(`${base}/classroom/programming-13`);
  await slow(student.getByText("아직 학습 기록이 없어요"), "The demo already has saved work: restart npm run dev:emulator, then run this once.").toBeVisible();
  await shot(student, "concept", student.getByText("프로그래밍이란?").first());
  await student.getByRole("tab", { name: /퀴즈/ }).click();
  await shot(student, "quiz", student.locator("#panel-quiz"));
  await student.getByRole("tab", { name: /실습/ }).click();
  await workspaceReady(student);
  // Shows a finished mission instead of an empty workspace: the "move" mission's answer, saved through the same API the page uses.
  const endpoint = `${base}/api/classroom/work/programming-13`;
  const loaded = await student.request.get(endpoint);
  assert.equal(loaded.status(), 200);
  const work = await loaded.json();
  assert.ok(work.draft?.programming?.projects?.name, "The saved-work shape changed: update the practice step in capture-readme.mjs");
  const project = JSON.parse(work.draft.programming.projects.name);
  project.objects[0].script = [[{ type: "when_run_button_click", params: [null] }, { type: "direction_absolute", params: [{ type: "angle", params: [90] }, null] }, { type: "move_direction", params: [{ type: "number", params: [10] }, null] }]];
  Object.assign(work.draft, { stage: "practice" });
  Object.assign(work.draft.programming, { mission: "move", projects: { ...work.draft.programming.projects, move: JSON.stringify(project) } });
  assert.equal((await student.request.post(endpoint, { headers, data: { revision: work.revision, draft: work.draft } })).status(), 200);
  // The Entry workspace needs the wider screen to show its code area uncut; 1280x800 keeps the other shots' proportions.
  await student.setViewportSize({ width: 1280, height: 800 });
  await student.reload();
  await workspaceReady(student);
  await shot(student, "practice", student.getByRole("button", { name: "조건 검증", exact: true }), student.getByText("엔트리 작업실", { exact: true }));
  await student.setViewportSize({ width: 960, height: 600 });
  await student.getByRole("button", { name: "조건 검증", exact: true }).click();
  await student.getByRole("button", { name: "작품 제출", exact: true }).click();
  await expect(student.getByRole("button", { name: "이 작품 제출 완료", exact: true })).toBeVisible();
  await student.goto(`${base}/student`);
  await shot(student, "student", student.getByText("나의 학습 진도"));
  const teacher = await signIn("teacher");
  await teacher.goto(`${base}/teacher?classId=2-10`);
  await shot(teacher, "teacher", teacher.getByText("교사가 확인할 일"));
  assert.deepEqual(errors, []);
  for (const [name, image] of shots) writeFileSync(fileURLToPath(new URL(`${name}.png`, out)), image);
  console.log(`PASS: ${shots.size} local demo screenshots written; page errors 0.`);
} finally {
  await browser.close();
}
