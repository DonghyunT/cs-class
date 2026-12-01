// Retakes the README's screenshots from the local demo site (never the production site), with the guest accounts only.
// Run `npm run dev:emulator` first, then: node scripts/capture-readme.mjs
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { chromium, expect } from "@playwright/test";

const base = "http://localhost:3000", out = new URL("../docs/readme/", import.meta.url);
// Check the demo target before signing in.
const config = await (await fetch(`${base}/api/auth/config`)).json();
assert.equal(config.projectId, "demo-cs-class");
assert.equal(config.emulatorHost, "127.0.0.1:9099");

const browser = await chromium.launch();
const errors = [];
async function signIn(role) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  page.on("pageerror", error => errors.push(error.message));
  const login = await page.request.post(`${base}/api/auth/guest`, { headers: { "X-CS-Class": "1" }, data: { role } });
  assert.equal(login.status(), 200);
  return page;
}
async function shot(page, name) {
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, out)), animations: "disabled" });
  console.log(`Captured ${name}`);
}
try {
  const student = await signIn("student");
  await student.goto(`${base}/student`);
  await shot(student, "student");
  await student.goto(`${base}/classroom/programming-13`);
  await shot(student, "concept");
  await student.getByRole("tab", { name: /퀴즈/ }).click();
  await shot(student, "quiz");
  await student.getByRole("tab", { name: /실습/ }).click();
  await student.frameLocator("iframe").getByRole("button", { name: "시작하기", exact: true }).waitFor({ timeout: 45000 });
  await expect(student.getByText("엔트리 작업실을 불러오는 중…", { exact: true })).toBeHidden();
  await shot(student, "practice");
  const teacher = await signIn("teacher");
  await teacher.goto(`${base}/teacher?classId=2-10`);
  await shot(teacher, "teacher");
  assert.deepEqual(errors, []);
  console.log("PASS: 5 local demo screenshots; page errors 0.");
} finally {
  await browser.close();
}
