import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { selectE2E, matchLesson, matchLessons, smokeRelatedTests } from "../scripts/e2e-scope.mjs";

test("shared progress, save and login files add the specs that pin them to automatic smoke", () => {
  const groups = [
    ["src/lib/classroom/catalog.ts", ["student-progress", "curriculum", "worksheet"]],
    ["src/lib/classroom/curriculum.ts", ["curriculum"]],
    ["src/lib/classroom/course-progress.ts", ["curriculum"]],
    ["src/lib/classroom/assessment.ts", ["curriculum"]],
    ["src/components/student/lesson-editor.tsx", ["curriculum", "worksheet"]],
    ["src/components/student/worksheet.tsx", ["worksheet"]],
    ["src/lib/server/learning.ts", ["worksheet"]],
    ["src/lib/classroom/achievements.ts", ["student-progress"]],
    ["src/components/student/progress-summary.tsx", ["student-progress"]],
    ["src/components/student/use-work.ts", ["manual-save", "work-action-recovery", "manual-save-entry"]],
    ["src/lib/classroom/client.ts", ["manual-save", "work-action-recovery", "manual-save-entry"]],
    ["src/lib/server/auth.ts", ["auth-security", "guest-login", "school-year"]],
    ["src/lib/classroom/school-year.mjs", ["school-year"]],
    ["src/lib/server/school-years.ts", ["school-year"]],
    ["src/components/settings/instructor-classes.tsx", ["school-year"]],
    ["scripts/student-roster.mjs", ["school-year", "ops", "student-roster"]],
    ["scripts/recover-account.mjs", ["school-year", "ops", "student-roster"]],
    ["scripts/lib/private-output.mjs", ["school-year", "ops", "student-roster"]],
    ["firestore.rules", ["classroom-api", "dashboard-pilot"]],
  ];
  for (const [file, specs] of groups) {
    assert.deepEqual(new Set(smokeRelatedTests([file])), new Set(specs.map(spec => `tests/${spec}.spec.ts`)), file);
    assert.equal(selectE2E([file]).mode, "full", "local manual selection remains required");
  }
});

test("teacher smoke groups cover management, previews, assessment and work review without narrowing local scope", () => {
  const groups = [
    ["dashboard.tsx", ["teacher-class-management", "classroom-api", "teacher-preparation", "ui-teacher-refinement", "teacher-review-workflow"]],
    ["lesson-preview.tsx", ["teacher-lesson-preview", "teacher-preview-api"]],
    ["use-preview-work.ts", ["teacher-lesson-preview", "teacher-preview-api"]],
    ["assessment.tsx", ["teacher-assessment"]],
    ["assessment.module.css", ["teacher-assessment"]],
    ["assessment-scale.tsx", ["teacher-assessment", "curriculum"]],
    ["assessment-excused.tsx", ["teacher-assessment", "curriculum"]],
    ["work-details.tsx", ["teacher-review-workflow", "ui-teacher-refinement", "worksheet"]],
  ];
  for (const [name, specs] of groups) {
    const file = `src/components/teacher/${name}`;
    assert.deepEqual(new Set(smokeRelatedTests([file])), new Set(specs.map(spec => `tests/${spec}.spec.ts`)), name);
    assert.equal(selectE2E([file]).mode, "full", "local manual selection remains required");
  }
  const shared = smokeRelatedTests(["src\\components\\teacher\\teacher.module.css", "src/components/teacher/teacher-toolbar.tsx"]);
  for (const spec of ["teacher-class-management", "teacher-assessment", "teacher-review-workflow"]) {
    assert.ok(shared.includes(`tests/${spec}.spec.ts`), spec);
  }
  assert.ok(smokeRelatedTests(["src/components/teacher/presentation.ts"]).includes("tests/teacher-assessment.spec.ts"));
  assert.deepEqual(smokeRelatedTests(["src/lib/server/classroom.ts", "src/app/api/classroom/[...path]/route.ts",
    "src/components/teacher/assessment-helper.ts", "src/components/teacher/dashboard.ts", "src/components/teacher/new-feature.tsx"]), []);
  assert.deepEqual(matchLessons("src/components/teacher/entry-project-preview.tsx"), ["programming-13", "conditionals", "loops", "functions", "brick-breaker", "hamster-robot", "hamster-board", "hamster-line", "hamster-pet"]);
});

function runRunner({ plan, planFile = "plan.json", args = [], event = "push", setup, shard } = {}) {
  const directory = mkdtempSync(path.join(tmpdir(), "cs-class-e2e-plan-"));
  assert.equal(path.dirname(directory), path.resolve(tmpdir()));
  try {
    const cli = path.join(directory, "node_modules/@playwright/test");
    mkdirSync(cli, { recursive: true });
    // Observe the real runner's command boundary without launching a browser or emulator.
    writeFileSync(path.join(cli, "cli.js"), 'console.log(JSON.stringify({args:process.argv.slice(2),smokeFilter:process.env.CS_SMOKE_LESSON_IDS??null}));');
    mkdirSync(path.join(directory, "tests"));
    for (const file of ["lesson-smoke.spec.ts", "review-sandwich.spec.ts"]) {
      writeFileSync(path.join(directory, "tests", file), "");
    }
    if (plan) {
      mkdirSync(path.dirname(path.join(directory, planFile)), { recursive: true });
      writeFileSync(path.join(directory, planFile), JSON.stringify(plan));
    }
    setup?.(directory);
    const env = { ...process.env, CS_SMOKE_LESSON_IDS: '["review-sandwich"]' };
    for (const key of ["GITHUB_ACTIONS", "GITHUB_EVENT_NAME", "CS_E2E_PLAN_PATH", "CS_E2E_SHARD"]) delete env[key];
    if (shard !== undefined) env.CS_E2E_SHARD = shard;
    if (event) Object.assign(env, { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: event });
    return spawnSync(process.execPath, [path.resolve("scripts/run-selected-e2e.mjs"), "--running", ...args], {
      cwd: directory, encoding: "utf8", timeout: 10_000, env,
    });
  } finally { rmSync(directory, { recursive: true, force: true }); }
}

function runPlan(plan, event = "push") {
  return runRunner({ plan, args: ["--plan", "plan.json"], event });
}

const stalePlan = { mode: "full", reason: "unmapped file: firestore.indexes.json", lessonIds: [], testFiles: [], base: "local" };

function observedArgs(result) {
  return JSON.parse(result.stdout.trim().split(/\r?\n/).at(-1)).args;
}

test("matchLesson matches lesson specific files accurately", () => {
  assert.equal(matchLesson("src/components/student/review/sandwich.tsx"), "review-sandwich");
  assert.equal(matchLesson("src/lib/classroom/review/sandwich-engine.mjs"), "review-sandwich");
  assert.equal(matchLesson("src/components/student/review/flowchart.tsx"), "review-flowchart");
  assert.equal(matchLesson("src/components/student/review/flow-diagram.tsx"), "review-flowchart");
  assert.equal(matchLesson("src/lib/classroom/review/flow-runner.mjs"), "review-flowchart");
  assert.equal(matchLesson("src/components/student/review/abstraction.tsx"), "review-abstraction");
  assert.equal(matchLesson("src/components/student/programming-lesson.tsx"), "programming-13");
  assert.equal(matchLesson("src/lib/classroom/entry-palette.ts"), "programming-13");
  assert.equal(matchLesson("src/lib/classroom/programming-entry.ts"), "programming-13");
  assert.equal(matchLesson("src/components/student/entry-practice-workspace.tsx"), "programming-13");
  assert.equal(matchLesson("public/entryjs/workspace.js"), "programming-13");
  assert.equal(matchLesson("tests/entry-palette.test.ts"), "programming-13");
  assert.equal(matchLesson("tests/fixtures/entry-legacy-keys.json"), "programming-13");
  assert.equal(matchLesson("src/lib/server/programming-grader.ts"), "programming-13");
  assert.deepEqual(matchLessons("src\\lib\\classroom\\programming-entry.ts"), ["programming-13", "conditionals", "loops", "functions", "brick-breaker", "hamster-robot", "hamster-board", "hamster-line", "hamster-pet"]);
  assert.deepEqual(matchLessons("src/components/teacher/entry-project-preview.tsx"), ["programming-13", "conditionals", "loops", "functions", "brick-breaker", "hamster-robot", "hamster-board", "hamster-line", "hamster-pet"]);
  assert.deepEqual(matchLessons("tests/programming-learning.spec.ts"), ["programming-13", "conditionals", "loops", "functions", "brick-breaker", "hamster-robot", "hamster-board", "hamster-line", "hamster-pet"]);
  for (const file of ["src/lib/classroom/entry-workspace-frame.ts", "src/lib/classroom/entry-workspace.json"]) {
    assert.deepEqual(matchLessons(file), ["programming-13", "conditionals", "loops", "functions", "brick-breaker", "hamster-robot", "hamster-board", "hamster-line", "hamster-pet"], file);
  }
  for (const file of ["scripts/entryjs-cdn.mjs", "scripts/entryjs-cdn.json", "cloudflare/entry-cdn/wrangler.jsonc", "next.config.ts", "src/proxy.ts"]) {
    assert.deepEqual(matchLessons(file), ["programming-13"], file);
  }
  assert.deepEqual(matchLessons("src/components/teacher/teacher.module.css"), []);
  assert.deepEqual(matchLessons("src/lib/classroom/conditionals-data.ts"), ["conditionals"]);
  assert.deepEqual(matchLessons("src/components/student/programming-steps.tsx"), ["programming-13"]);
  assert.deepEqual(matchLessons("src/components/student/use-work.ts"), []);
  assert.equal(matchLesson("src/components/student/use-work.ts"), null);
  assert.equal(matchLesson("src/components/student/lesson-editor.tsx"), null);
  for (const file of ["src/components/student/review/festival.tsx", "src/lib/classroom/review/festival-embed.ts", "src/lib/classroom/review/festival-report.ts",
    "public/festival-romance.html", "teaching-materials/festival-romance/src/app.js", "teaching-materials/festival-romance/src/chapters/ch1.cjs",
    "tests/festival-project.test.ts", "tests/review-festival.spec.ts"]) {
    assert.deepEqual(matchLessons(file), ["review-festival"], file);
  }
  // The original game lesson page is not the classroom's frame.
  assert.deepEqual(matchLessons("public/festival-lesson.html"), []);
});

test("selectE2E classifies empty or invalid inputs as full", () => {
  assert.deepEqual(selectE2E([]), { mode: "full", reason: "no changed files provided", lessonIds: [], testFiles: [] });
  assert.deepEqual(selectE2E(null), { mode: "full", reason: "no changed files provided", lessonIds: [], testFiles: [] });
});

test("selectE2E classifies documentation-only changes as docs", () => {
  const result = selectE2E(["README.md", "docs/DEVELOPMENT.md"]);
  assert.equal(result.mode, "docs");
  assert.deepEqual(result.lessonIds, []);
  assert.deepEqual(result.testFiles, []);
});

test("files only the review lessons share select each review lesson that uses them", () => {
  const all = ["review-abstraction", "review-flowchart", "review-sandwich"];
  for (const name of ["shared.tsx", "quiz-visuals.tsx"]) {
    assert.deepEqual(matchLessons(`src/components/student/review/${name}`).sort(), all, name);
  }
  for (const file of ["src/lib/classroom/review/lessons-data.ts", "src/lib/server/review-answers.ts"]) assert.deepEqual(matchLessons(file).sort(), all, file);
  assert.deepEqual(matchLessons("src/components/student/review/studio.module.css").sort(), ["review-abstraction", "review-sandwich"]);
  // The lesson editor uses this one for every lesson, so it keeps the full/smoke fallback.
  assert.deepEqual(matchLessons("src/components/student/review/review.module.css"), []);
  const shared = selectE2E(["src/components/student/review/shared.tsx"]);
  assert.equal(shared.mode, "affected");
  assert.deepEqual(shared.lessonIds, all);
  for (const spec of ["review-abstraction", "review-flowchart", "review-sandwich"]) {
    assert.ok(shared.testFiles.includes(`tests/${spec}.spec.ts`), spec);
  }
});

test("review lesson changes also run the teacher preview checks that open those lessons", () => {
  // teacher-lesson-preview opens every lesson; teacher-preview-api submits the flowchart mission answers.
  for (const [file, api] of [["sandwich.tsx", false], ["abstraction.tsx", false], ["flowchart.tsx", true]]) {
    const plan = selectE2E([`src/components/student/review/${file}`]);
    assert.ok(plan.testFiles.includes("tests/teacher-lesson-preview.spec.ts"), file);
    assert.equal(plan.testFiles.includes("tests/teacher-preview-api.spec.ts"), api, file);
  }
  assert.ok(selectE2E(["src/lib/classroom/review/flowchart-data.mjs"]).testFiles.includes("tests/teacher-preview-api.spec.ts"));
});

test("selectE2E classifies single lesson changes as affected", () => {
  const sandwich = selectE2E(["src/components/student/review/sandwich.tsx"]);
  assert.equal(sandwich.mode, "affected");
  assert.deepEqual(sandwich.lessonIds, ["review-sandwich"]);
  assert.ok(sandwich.testFiles.includes("tests/review-sandwich.spec.ts"));
  assert.ok(sandwich.testFiles.includes("tests/sandwich-conversation.spec.ts"));

  const flowchart = selectE2E(["src/components/student/review/flowchart.tsx", "docs/DESIGN.md"]);
  assert.equal(flowchart.mode, "affected");
  assert.deepEqual(flowchart.lessonIds, ["review-flowchart"]);
  assert.ok(flowchart.testFiles.includes("tests/review-flowchart.spec.ts"));
  assert.ok(flowchart.testFiles.includes("tests/review-practice-ui.spec.ts"));

  const festival = selectE2E(["src/components/student/review/festival.tsx", "teaching-materials/festival-romance/src/app.js"]);
  assert.equal(festival.mode, "affected");
  assert.deepEqual(festival.lessonIds, ["review-festival"]);
  assert.deepEqual(festival.testFiles, ["tests/review-festival.spec.ts", "tests/teacher-lesson-preview.spec.ts"]);

  // The shared Entry practice screen selects every Entry lesson's tests.
  const programming = selectE2E(["src/components/student/programming-lesson.tsx"]);
  assert.equal(programming.mode, "affected");
  assert.deepEqual(programming.lessonIds, ["brick-breaker", "conditionals", "functions", "hamster-board", "hamster-line", "hamster-pet", "hamster-robot", "loops", "programming-13"]);
  assert.ok(programming.testFiles.includes("tests/conditionals.spec.ts"));
  assert.ok(programming.testFiles.includes("tests/programming-classroom.spec.ts"));
  assert.ok(programming.testFiles.includes("tests/entryjs-ui.spec.ts"));

  // Where production serves the workspace is checked once, not through every Entry lesson's missions.
  const hosting = selectE2E(["scripts/entryjs-cdn.mjs", "next.config.ts", "src/proxy.ts"]);
  assert.equal(hosting.mode, "affected");
  assert.deepEqual(hosting.lessonIds, ["programming-13"]);
  assert.deepEqual(hosting.testFiles, ["tests/programming-classroom.spec.ts"]);
  assert.deepEqual(selectE2E(["next.config.ts", "public/entryjs/workspace.js"]).testFiles, programming.testFiles);
});

test("selectE2E classifies multiple lesson changes as affected union", () => {
  const result = selectE2E([
    "src/components/student/review/sandwich.tsx",
    "src/components/student/review/abstraction.tsx"
  ]);
  assert.equal(result.mode, "affected");
  assert.deepEqual(result.lessonIds, ["review-abstraction", "review-sandwich"]);
  assert.ok(result.testFiles.includes("tests/review-sandwich.spec.ts"));
  assert.ok(result.testFiles.includes("tests/review-abstraction.spec.ts"));
});

test("timetable changes add its spec to the smoke fallback without narrowing local scope", () => {
  for (const file of ["src/lib/classroom/timetable.ts", "src/lib/server/timetable.ts", "src/lib/server/timetable-protocol.ts", "scripts/timetable-fixture.mjs"]) {
    assert.deepEqual(smokeRelatedTests([file]), ["tests/timetable.spec.ts"], file);
    assert.equal(selectE2E([file]).mode, "full", file);
  }
});

test("the flowchart line router maps to the flowchart lesson", () => {
  const result = selectE2E(["src/lib/classroom/review/flow-route.ts"]);
  assert.equal(result.mode, "affected");
  assert.deepEqual(result.lessonIds, ["review-flowchart"]);
});

test("selectE2E elevates to full if unmapped or shared code is modified", () => {
  const shared = selectE2E([
    "src/components/student/review/sandwich.tsx",
    "src/components/student/use-work.ts"
  ]);
  assert.equal(shared.mode, "full");
  assert.ok(shared.reason.includes("unmapped file: src/components/student/use-work.ts"));

  const server = selectE2E(["src/lib/server/classroom.ts"]);
  assert.equal(server.mode, "full");
});

test("a spec mapped to a lesson is among that lesson's tests, so changing it runs it", () => {
  // Automatic CI adds changed specs only to the smoke fallback (scripts/ci-policy.mjs); a mapped one must come from here.
  for (const name of readdirSync("tests").filter(name => name.endsWith(".spec.ts"))) {
    const plan = selectE2E([`tests/${name}`]);
    if (plan.mode === "affected") assert.ok(plan.testFiles.includes(`tests/${name}`), name);
  }
});

test("selectE2E maps concept pictures, Entry specs and logic-only tests", () => {
  assert.deepEqual(matchLessons("src/components/student/concept-visual.module.css"), ["conditionals", "loops", "functions", "brick-breaker", "hamster-robot", "hamster-board", "hamster-line", "hamster-pet"]);
  assert.deepEqual(matchLessons("public/concepts/loops-repeat-triangle.png"), ["loops"]);
  assert.deepEqual(matchLessons("public/concepts/conditionals-nested-if.png"), ["conditionals"]);
  assert.deepEqual(matchLessons("public/concepts/hamster-robot-input.png"), ["hamster-robot"]);
  assert.deepEqual(matchLessons("public/concepts/hamster-board-quiz-path.png"), ["hamster-board"]);
  assert.deepEqual(matchLessons("public/concepts/hamster-line-track.png"), ["hamster-line"]);
  assert.deepEqual(matchLessons("src/lib/classroom/hamster-pet-data.ts"), ["hamster-pet"]);
  assert.deepEqual(matchLessons("tests/hamster-pet.spec.ts"), ["hamster-pet"]);
  assert.deepEqual(matchLessons("public/concepts/other.png"), []);
  assert.deepEqual(matchLessons("tests/ui-workspace-refinement.spec.ts"), ["programming-13"]);
  assert.deepEqual(matchLessons("tests/programming-name-mission.spec.ts"), ["programming-13"]);

  const picture = selectE2E(["src/components/student/concept-visual.tsx", "public/concepts/loops-repeat-until.png", "tests/lesson-feedback.test.ts"]);
  assert.equal(picture.mode, "affected");
  assert.deepEqual(picture.lessonIds, ["brick-breaker", "conditionals", "functions", "hamster-board", "hamster-line", "hamster-pet", "hamster-robot", "loops"]);
  assert.deepEqual(picture.testFiles, ["tests/brick-breaker.spec.ts", "tests/concept-steps.spec.ts", "tests/conditionals.spec.ts", "tests/functions.spec.ts", "tests/hamster-board.spec.ts", "tests/hamster-line.spec.ts", "tests/hamster-pet.spec.ts", "tests/hamster-robot.spec.ts", "tests/loops.spec.ts", "tests/teacher-lesson-preview.spec.ts"]);
  assert.deepEqual(matchLessons("src/lib/classroom/brick-breaker-data.ts"), ["brick-breaker"]);
  assert.deepEqual(matchLessons("public/concepts/brick-quiz-ball.png"), ["brick-breaker"]);
  // The manifest pins the Entry library version, and the answers file grades every Entry lesson's concept checks and quizzes.
  for (const file of ["scripts/entryjs-assets.json", "src/lib/server/lesson-answers.ts"]) {
    assert.deepEqual(matchLessons(file), ["programming-13", "conditionals", "loops", "functions", "brick-breaker", "hamster-robot", "hamster-board", "hamster-line", "hamster-pet"], file);
  }
  assert.ok(selectE2E(["src/components/student/review/flow-execution.tsx"]).testFiles.includes("tests/review-flowchart-execution-fixes.spec.ts"));
  assert.deepEqual(matchLessons("src/lib/classroom/brick-breaker-lesson.ts"), ["brick-breaker"]);
  assert.deepEqual(matchLessons("tests/brick-breaker.spec.ts"), ["brick-breaker"]);
  assert.deepEqual(matchLessons("src/lib/classroom/functions-data.ts"), ["functions"]);
  assert.deepEqual(matchLessons("src/components/student/function-editing.ts"), ["functions"]);
  assert.deepEqual(matchLessons("src/components/student/functions-steps.tsx"), ["functions"]);
  assert.deepEqual(matchLessons("src/components/student/functions-steps.module.css"), ["functions"]);
  assert.deepEqual(matchLessons("tests/fixtures/entry-function-export.json"), ["functions"]);

  // The step-by-step concept frame belongs to every lesson that has screens in it, and each lesson's screens to that lesson.
  const hamsters = ["hamster-robot", "hamster-board", "hamster-line", "hamster-pet"], stepLessons = ["review-sandwich", "review-flowchart", "review-abstraction", "programming-13", "conditionals", "loops", "functions", "brick-breaker", ...hamsters];
  for (const file of ["src/components/student/concept-step-screen.tsx", "src/components/student/concept-steps.tsx", "src/components/student/concept-steps.module.css", "tests/concept-steps.spec.ts", "tests/concept-plays.ts"]) assert.deepEqual(matchLessons(file), stepLessons, file);
  for (const [file, lesson] of [["review/sandwich-steps.tsx", "review-sandwich"], ["review/flowchart-steps.module.css", "review-flowchart"], ["review/abstraction-steps.tsx", "review-abstraction"], ["programming-steps.module.css", "programming-13"], ["loops-steps.tsx", "loops"], ["conditionals-steps.tsx", "conditionals"], ["conditionals-steps.module.css", "conditionals"], ["functions-steps.tsx", "functions"], ["brick-breaker-steps.tsx", "brick-breaker"], ["brick-breaker-steps.module.css", "brick-breaker"], ...hamsters.map((id) => [`${id}-steps.tsx`, id])]) {
    assert.deepEqual(matchLessons(`src/components/student/${file}`), [lesson], file);
    assert.ok(selectE2E([`src/components/student/${file}`]).testFiles.includes("tests/concept-steps.spec.ts"), file);
  }

  for (const file of ["hamster-parts.tsx", "hamster-steps.module.css"]) assert.deepEqual(matchLessons(`src/components/student/${file}`), hamsters, file);

  // A logic test alone selects no lesson, so it stays on the conservative full path.
  assert.equal(selectE2E(["tests/lesson-feedback.test.ts"]).mode, "full");
});

test("selectE2E normalizes Windows path separators", () => {
  const winPath = selectE2E(["src\\components\\student\\review\\sandwich.tsx"]);
  assert.equal(winPath.mode, "affected");
  assert.deepEqual(winPath.lessonIds, ["review-sandwich"]);
});

test("automatic runners reject a stale full plan and unknown modes before starting tests", () => {
  for (const mode of ["full", "unknown"]) {
    const result = runPlan({ mode, testFiles: [] });
    assert.equal(result.status, 1);
    assert.doesNotMatch(result.stdout, /"args"/);
  }
  assert.equal(runPlan({ mode: "full", testFiles: [] }, "workflow_dispatch").status, 0);
});

test("smoke runners pass explicit targets once and clear inherited lesson restrictions", () => {
  const result = runPlan({ mode: "smoke", lessonIds: ["review-sandwich"],
    testFiles: ["tests/review-sandwich.spec.ts", "tests/lesson-smoke.spec.ts"] });
  assert.equal(result.status, 0);
  const observed = JSON.parse(result.stdout.trim().split(/\r?\n/).at(-1));
  assert.deepEqual(observed, { args: ["test", "tests/review-sandwich.spec.ts", "tests/lesson-smoke.spec.ts"], smokeFilter: null });
});

test("a CI shard hands its share to Playwright and rejects a malformed one", () => {
  const plan = { mode: "smoke", lessonIds: [], testFiles: ["tests/review-sandwich.spec.ts"] };
  const result = runRunner({ plan, args: ["--plan", "plan.json"], shard: "2/3" });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(observedArgs(result), ["test", "tests/review-sandwich.spec.ts", "tests/lesson-smoke.spec.ts", "--shard=2/3"]);
  for (const shard of ["2", "0/3", "2/0", "1/3 --grep x", "a/b"]) {
    const refused = runRunner({ plan, args: ["--plan", "plan.json"], shard });
    assert.equal(refused.status, 1, shard);
    assert.doesNotMatch(refused.stdout, /"args"/);
  }
});

test("local runs ignore a leftover default plan and recompute the scope", () => {
  const git = (directory, ...args) => execFileSync("git", ["-c", "user.name=test", "-c", "user.email=test@example.com", ...args], { cwd: directory, stdio: "ignore" });
  const expected = selectE2E(["src/components/student/review/sandwich.tsx"]);
  const result = runRunner({ plan: stalePlan, planFile: "scratch/ci/e2e-plan.json", event: null, setup(directory) {
    for (const file of expected.testFiles) writeFileSync(path.join(directory, file), "");
    const lesson = path.join(directory, "src/components/student/review/sandwich.tsx");
    mkdirSync(path.dirname(lesson), { recursive: true });
    writeFileSync(lesson, "export {};");
    git(directory, "init", "-q");
    git(directory, "add", "-A");
    git(directory, "commit", "-q", "-m", "base");
    writeFileSync(lesson, "export const changed = true;");
  } });
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stdout, /firestore\.indexes\.json/);
  assert.match(result.stdout, /Mode: affected/);
  assert.deepEqual(observedArgs(result), ["test", ...new Set([...expected.testFiles, "tests/lesson-smoke.spec.ts"])]);
});

test("local scope counts new files git does not track yet, but not ignored ones", () => {
  const git = (directory, ...args) => execFileSync("git", ["-c", "user.name=test", "-c", "user.email=test@example.com", ...args], { cwd: directory, stdio: "ignore" });
  const lesson = "src/components/student/review/sandwich.tsx";
  const runWith = (newFile) => runRunner({ event: null, setup(directory) {
    writeFileSync(path.join(directory, ".gitignore"), "scratch/\n");
    mkdirSync(path.join(directory, path.dirname(lesson)), { recursive: true });
    writeFileSync(path.join(directory, lesson), "export {};");
    for (const file of selectE2E([lesson]).testFiles) writeFileSync(path.join(directory, file), "");
    git(directory, "init", "-q");
    git(directory, "add", "-A");
    git(directory, "commit", "-q", "-m", "base");
    writeFileSync(path.join(directory, lesson), "export const changed = true;");
    mkdirSync(path.join(directory, path.dirname(newFile)), { recursive: true });
    writeFileSync(path.join(directory, newFile), "export {};");
  } });
  const shared = runWith("src/lib/server/새 파일.ts");
  assert.equal(shared.status, 1, shared.stdout);
  assert.match(shared.stderr, /unmapped file: src\/lib\/server\/새 파일\.ts/);

  const ignored = runWith("scratch/notes.ts");
  assert.equal(ignored.status, 0, ignored.stderr);
  assert.match(ignored.stdout, /Mode: affected/);
});

test("local full scope stops before testing unless --full is given", () => {
  // Outside a git repository the local diff is empty, which resolves to full.
  const refused = runRunner({ event: null });
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /full E2E \(no changed files provided\)/);
  assert.match(refused.stderr, /--full/);
  assert.doesNotMatch(refused.stdout, /"args"/);

  const explicitFull = runRunner({ plan: stalePlan, args: ["--plan", "plan.json"], event: null });
  assert.equal(explicitFull.status, 1);
  assert.doesNotMatch(explicitFull.stdout, /"args"/);

  const approved = runRunner({ plan: stalePlan, args: ["--plan", "plan.json", "--full"], event: null });
  assert.equal(approved.status, 0, approved.stderr);
  assert.deepEqual(observedArgs(approved), ["test"]);
});

test("local runs read an explicit plan and reject a missing one", () => {
  const explicit = runRunner({ plan: { mode: "affected", lessonIds: ["review-sandwich"], testFiles: ["tests/review-sandwich.spec.ts"] },
    args: ["--plan", "plan.json"], event: null });
  assert.equal(explicit.status, 0, explicit.stderr);
  assert.deepEqual(observedArgs(explicit), ["test", "tests/review-sandwich.spec.ts", "tests/lesson-smoke.spec.ts"]);

  const missing = runRunner({ args: ["--plan", "missing.json"], event: null });
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /Plan file not found/);
});
