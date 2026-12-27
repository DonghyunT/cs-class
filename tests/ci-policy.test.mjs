import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, renameSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { changedFiles, classify, codeFingerprint, codeToRecord, findBaseline, findTestedRun, findVerifiedRun, gatePassed, ignoreBuild, selectScope } from "../scripts/ci-policy.mjs";

const sha = "a".repeat(40);
const env = { GITHUB_EVENT_NAME: "push", GITHUB_REF: "refs/heads/main", GITHUB_TOKEN: "test-only",
  GITHUB_REPOSITORY: "example/project", GITHUB_RUN_ID: "9", GITHUB_SHA: "b".repeat(40) };
// Main pushes look for a trusted pull_request record of the same code; these tests have none.
const unverified = async () => null;

const prEnv = { ...env, GITHUB_EVENT_NAME: "pull_request", GITHUB_REF: "refs/pull/5/merge", GITHUB_HEAD_REF: "fix/work" };
const passedRun = { id: 7, event: "pull_request", status: "completed", conclusion: "success", head_branch: "fix/work",
  head_repository: { full_name: "example/project" } };
const recorded = (code, conclusion = "success") => [{ name: "app", conclusion: "success", steps: [{ name: "Run npm run build", conclusion: "success" },
  { name: `Record tested code ${code}`, conclusion }] }];
// Answers the run list and the candidate run's jobs.
const ciApi = (runs, jobs) => async (url) => ({ ok: true, json: async () => url.includes("/jobs") ? { jobs } : { workflow_runs: runs } });

test("only explicit documentation paths are light checks", () => {
  assert.equal(classify(["README.md", "AGENTS.md", "docs/HANDOFF.md", "docs/archive/old.md"]), "docs");
  // Archive manifests, captures, lesson-material notes and the class decks are documents too.
  assert.equal(classify(["docs/archive/cs-class/2026-11-29-completed-plans/manifest.json", "docs/reference/capture.png",
    ".github/pull_request_template.md", "teaching-materials/festival-romance/README.md", "teaching-materials/hamster-board/말판길찾기.html",
    "teaching-materials/hamster-line/보물찾기.html", "teaching-materials/hamster-line/track-print.html", "teaching-materials/hamster-pet/반려로봇.html",
    "teaching-materials/instructor-guide/images/02-login.png", "teaching-materials/instructor-guide/guide.pdf"]), "docs");
  for (const file of ["src/app/page.tsx", "package-lock.json", ".github/workflows/verify.yml", ".gitattributes",
    "scripts/build.mjs", "docs/example.ts", "unknown.md", "vercel.json", "docs/reference/ui-component-lab/app.js",
    "teaching-materials/festival-romance/src/app.js", "teaching-materials/festival-romance/index.html",
    "teaching-materials/instructor-guide/capture.mjs", ".github/ISSUE_TEMPLATE.md"]) {
    assert.equal(classify(["README.md", file]), "full");
  }
  assert.equal(classify([]), "full");
  // --no-renames supplies both old and new paths, including movement out of docs.
  assert.equal(classify(["docs/old.md", "docs/new.md"]), "docs");
  assert.equal(classify(["docs/old.md", "src/new.md"]), "full");
});

test("only explicit manual CI runs select the full E2E suite", async () => {
  assert.equal((await selectScope({ ...env, GITHUB_EVENT_NAME: "workflow_dispatch" }, async () => {
    throw new Error("manual execution must not need a baseline");
  })).mode, "full");
  for (const automatic of [env, { ...env, GITHUB_EVENT_NAME: "pull_request" },
    { ...env, GITHUB_REF: "refs/heads/codex/work" }, { GITHUB_ACTIONS: "true" }]) {
    const plan = await selectScope(automatic, async () => null);
    assert.equal(plan.mode, "smoke");
    assert.deepEqual(plan.testFiles, ["tests/lesson-smoke.spec.ts"]);
  }
  for (const [baseline, diff] of [
    [async () => { throw new Error("API failure"); }],
    [async () => sha, () => { throw new Error("missing history"); }],
  ]) {
    const plan = await selectScope(env, baseline, diff);
    assert.equal(plan.mode, "smoke");
    assert.deepEqual(plan.testFiles, ["tests/lesson-smoke.spec.ts"]);
  }
});

test("scope compares all changes since last success, including failed code before docs push", async () => {
  const baseline = async () => sha;
  assert.equal((await selectScope(env, baseline, () => ["docs/HANDOFF.md"])).mode, "docs");
  assert.equal((await selectScope(env, baseline, (base) => {
    assert.equal(base, sha); return ["src/lib/save.ts", "docs/HANDOFF.md"];
  }, unverified)).mode, "smoke");

  // Single lesson affected scope
  const sandwichScope = await selectScope(env, baseline, () => ["src/components/student/review/sandwich.tsx"], unverified);
  assert.equal(sandwichScope.mode, "affected");
  assert.deepEqual(sandwichScope.lessonIds, ["review-sandwich"]);
  assert.ok(sandwichScope.testFiles.length > 0);
  assert.equal(sandwichScope.base, sha);
});

test("shared changes retain related lesson tests and all registered lesson smoke checks", async () => {
  const plan = await selectScope({ ...env, GITHUB_EVENT_NAME: "pull_request" }, async () => sha,
    () => ["src/components/student/review/sandwich.tsx", "src/components/student/use-work.ts"]);
  assert.equal(plan.mode, "smoke");
  assert.equal(plan.base, sha);
  assert.deepEqual(plan.lessonIds, ["review-sandwich"]);
  assert.deepEqual(new Set(plan.testFiles), new Set(["tests/review-sandwich.spec.ts", "tests/sandwich-conversation.spec.ts",
    "tests/review-practice-ui.spec.ts", "tests/review-one-screen.spec.ts", "tests/lesson-feedback-workspace.spec.ts", "tests/teacher-lesson-preview.spec.ts",
    "tests/concept-steps.spec.ts", "tests/lesson-smoke.spec.ts", "tests/manual-save.spec.ts", "tests/work-action-recovery.spec.ts", "tests/manual-save-entry.spec.ts"]));
  const common = await selectScope(env, async () => sha, () => ["src/components/student/use-work.ts"], unverified);
  assert.equal(common.mode, "smoke");
  assert.deepEqual(common.testFiles, ["tests/manual-save.spec.ts", "tests/work-action-recovery.spec.ts", "tests/manual-save-entry.spec.ts", "tests/lesson-smoke.spec.ts"]);
  // Hosting the Entry workspace (with its unit test) needs only programming-classroom, not every Entry lesson.
  const hosting = await selectScope(env, async () => sha, () => ["scripts/entryjs-cdn.mjs", "tests/entryjs-cdn.test.mjs"], unverified);
  assert.equal(hosting.mode, "smoke");
  assert.deepEqual(hosting.testFiles, ["tests/programming-classroom.spec.ts", "tests/lesson-smoke.spec.ts"]);
});

test("automatic smoke runs the specs that pin session and polling timing", async () => {
  const timing = ["tests/classroom-api.spec.ts", "tests/manual-save-entry.spec.ts", "tests/read-polling.spec.ts"];
  for (const file of ["src/components/session-provider.tsx", "src/app/api/auth/[action]/route.ts", "src/lib/classroom/features.ts",
    "src/components/student/lesson-workspace.tsx", "src/components/student/dashboard.tsx", "src/components/dashboard/dashboard.tsx", "tests/read-polling.spec.ts"]) {
    const plan = await selectScope(env, async () => sha, () => [file], unverified);
    assert.equal(plan.mode, "smoke", file);
    assert.deepEqual(new Set(plan.testFiles), new Set([...timing, "tests/lesson-smoke.spec.ts"]), file);
  }
  // Locally these shared files still need the user's full-suite decision.
  assert.equal((await selectScope({}, undefined, () => ["src/components/session-provider.tsx"])).mode, "full");
});

test("automatic CI runs every changed spec file that still exists", async () => {
  for (const event of [env, prEnv]) {
    // No mapping or smoke group names first-entry; a removed or renamed spec has nothing left to run.
    const plan = await selectScope(event, async () => sha,
      () => ["tests/first-entry.spec.ts", "tests/removed-long-ago.spec.ts", "tests/client.test.ts"], unverified, unverified);
    assert.equal(plan.mode, "smoke");
    assert.deepEqual(plan.testFiles, ["tests/first-entry.spec.ts", "tests/lesson-smoke.spec.ts"]);
  }
  // Locally an unmapped spec still stops at the user's full-suite decision.
  assert.equal((await selectScope({}, undefined, () => ["tests/first-entry.spec.ts"])).mode, "full");
});

test("local common changes still require a full-suite decision by the user", async () => {
  assert.equal((await selectScope({}, undefined, () => ["src/components/student/use-work.ts"])).mode, "full");
});

test("teacher CI adds each role's specs and preserves student smoke for mixed and duplicate changes", async () => {
  for (const event of [env, prEnv]) {
    for (const [file, expected] of [["assessment.tsx", "teacher-assessment"], ["work-details.tsx", "teacher-review-workflow"],
      ["dashboard.tsx", "teacher-class-management"], ["lesson-preview.tsx", "teacher-preview-api"]]) {
      const plan = await selectScope(event, async () => sha, () => [`src/components/teacher/${file}`], unverified, unverified);
      assert.equal(plan.mode, "smoke");
      assert.ok(plan.testFiles.includes(`tests/${expected}.spec.ts`));
      assert.ok(plan.testFiles.includes("tests/lesson-smoke.spec.ts"));
    }
  }
  const files = ["src/components/teacher/assessment.tsx", "src/components/teacher/dashboard.tsx",
    "src/components/teacher/dialogs.tsx", "src/components/teacher/work-details.tsx", "src/components/teacher/lesson-preview.tsx",
    "src/components/student/review/sandwich.tsx", "src/lib/server/classroom.ts", "src/components/teacher/dashboard.tsx"];
  const plan = await selectScope(prEnv, async () => sha, () => files, unverified, unverified);
  assert.equal(plan.mode, "smoke");
  for (const spec of ["teacher-assessment", "teacher-review-workflow", "teacher-class-management", "teacher-lesson-preview",
    "teacher-preview-api", "classroom-api", "teacher-preparation", "ui-teacher-refinement", "review-sandwich", "lesson-smoke"]) {
    assert.ok(plan.testFiles.includes(`tests/${spec}.spec.ts`), spec);
  }
  assert.equal(plan.testFiles.length, new Set(plan.testFiles).size);
  assert.deepEqual(plan.lessonIds, ["review-sandwich"]);
});

test("baseline rejects failed/canceled/manual/current/nonancestor runs", async () => {
  const success = { id: 1, event: "push", head_branch: "main", head_sha: sha, conclusion: "success", status: "completed" };
  const runs = [{ ...success, conclusion: "cancelled" }, { ...success, conclusion: "failure" },
    { ...success, event: "workflow_dispatch" }, { ...success, id: 9 },
    { ...success, head_sha: env.GITHUB_SHA }, { ...success, head_sha: "c".repeat(40) }, success];
  assert.equal(await findBaseline(env, async () => ({ ok: true, json: async () => ({ workflow_runs: runs }) }),
    (candidate) => candidate === sha), sha);
  await assert.rejects(findBaseline(env, async () => ({ ok: false })));
  await assert.rejects(findBaseline(env, async () => ({ ok: true, json: async () => ({}) })));
  assert.equal(await findBaseline({}), null);
});

test("main reuses trusted successful records of the tested code, independent of the PR head tree", async () => {
  const code = "c".repeat(64);
  const lookup = (runs, jobs = recorded(code)) => findVerifiedRun(env, ciApi(runs, jobs), () => code);
  assert.equal(await lookup([passedRun]), 7);
  assert.equal(await lookup([{ ...passedRun, head_commit: { tree_id: "d".repeat(40) } }]), 7);
  assert.equal(await lookup([{ ...passedRun, head_commit: null }]), 7);
  for (const other of [{ conclusion: "failure" }, { conclusion: "cancelled" }, { status: "in_progress" }, { event: "push" },
    { event: "workflow_dispatch" }, { head_repository: { full_name: "someone/fork" } }, { head_repository: null }, { id: 9 }]) {
    assert.equal(await lookup([{ ...passedRun, ...other }]), null, JSON.stringify(other));
  }
  for (const jobs of [[], recorded("d".repeat(64)), recorded(code, "skipped"), recorded(code, "failure"),
    [{ ...recorded(code)[0], name: "another-job" }], [{ ...recorded(code)[0], conclusion: "failure" }],
    [{ name: "app", conclusion: "success", steps: [{ name: "Run npm run build", conclusion: "success" }] }]]) {
    assert.equal(await lookup([passedRun], jobs), null);
  }
  const urls = [];
  const request = async (url) => {
    urls.push(url);
    return { ok: true, json: async () => url.includes("/jobs")
      ? { jobs: recorded(url.includes("/runs/6/") ? "d".repeat(64) : code) }
      : { workflow_runs: [{ ...passedRun, id: 6 }, passedRun] } };
  };
  assert.equal(await findVerifiedRun(env, request, () => code), 7);
  assert.match(urls[0], /verify\.yml\/runs\?event=pull_request&status=success&per_page=100$/);
  assert.equal(urls.length, 3, "a newer different-code run does not hide a matching older run");
  assert.equal(await lookup([]), null);
  await assert.rejects(findVerifiedRun(env, async () => ({ ok: false }), () => code));
  await assert.rejects(findVerifiedRun(env, async (url) => url.includes("/jobs") ? { ok: false } : ciApi([passedRun], recorded(code))(url), () => code));
  assert.equal(await findVerifiedRun({}), null);

  const lesson = () => ["src/components/student/review/sandwich.tsx"];
  const reused = await selectScope(env, async () => sha, lesson, async () => 7);
  assert.equal(reused.mode, "verified");
  assert.match(reused.reason, /run 7/);
  assert.equal(reused.base, sha);
  assert.deepEqual(reused.testFiles, []);
  assert.equal((await selectScope(env, async () => sha, () => ["src/components/student/use-work.ts"], async () => 7)).mode, "verified");
  assert.equal((await selectScope({ ...env, GITHUB_EVENT_NAME: "pull_request" }, async () => sha, lesson, async () => 7)).mode, "affected");
  assert.equal((await selectScope(env, async () => sha, () => ["docs/HANDOFF.md"], async () => 7)).mode, "docs");
  const unavailable = (runEnv) => findVerifiedRun(runEnv, async () => ({ ok: false }), () => code);
  assert.equal((await selectScope(env, async () => sha, lesson, unavailable)).mode, "affected");
});

test("main checks the latest record first, then batches older jobs with bounded concurrency", async () => {
  const code = "c".repeat(64);
  const runs = Array.from({ length: 21 }, (_, index) => ({ ...passedRun, id: 100 + index }));
  let active = 0, peak = 0;
  const requested = [];
  const request = async (url) => {
    if (!url.includes("/jobs")) return { ok: true, json: async () => ({ workflow_runs: runs }) };
    const id = Number(url.match(/runs\/(\d+)\/jobs/)[1]);
    requested.push(id);
    peak = Math.max(peak, ++active);
    await new Promise(resolve => setImmediate(resolve));
    active--;
    return { ok: true, json: async () => ({ jobs: recorded(id === 109 ? code : "d".repeat(64)) }) };
  };
  assert.equal(await findVerifiedRun(env, request, () => code), 109);
  assert.equal(peak, 10);
  assert.deepEqual(requested, Array.from({ length: 11 }, (_, index) => 100 + index));
  requested.length = 0;
  peak = 0;
  runs[0] = { ...passedRun, id: 109 };
  assert.equal(await findVerifiedRun(env, request, () => code), 109);
  assert.deepEqual(requested, [109], "the common latest-match case reads only one job");
  assert.equal(peak, 1);
});

test("a pull_request run reuses the last passed run of its branch only when that run recorded the same code", async () => {
  const code = "c".repeat(64);
  const lookup = (runs, jobs, runEnv = prEnv) => findTestedRun(runEnv, ciApi(runs, jobs), () => code);
  assert.equal(await lookup([passedRun], recorded(code)), 7);

  const urls = [];
  await findTestedRun(prEnv, async (url) => { urls.push(url); return ciApi([passedRun], recorded(code))(url); }, () => code);
  assert.match(urls[0], /verify\.yml\/runs\?branch=fix%2Fwork&event=pull_request&status=success&per_page=1$/);
  assert.match(urls[1], /actions\/runs\/7\/jobs$/);

  // No proof: each of these must leave E2E to run.
  assert.equal(await lookup([], recorded(code)), null);
  assert.equal(await lookup([passedRun], recorded("d".repeat(64))), null);
  assert.equal(await lookup([passedRun], recorded(code, "skipped")), null);
  assert.equal(await lookup([passedRun], [{ name: "app", steps: [{ name: "Run npm run build", conclusion: "success" }] }]), null);
  for (const other of [{ conclusion: "failure" }, { status: "in_progress" }, { event: "push" }, { event: "workflow_dispatch" },
    { head_branch: "fix/other" }, { head_repository: { full_name: "someone/fork" } }, { head_repository: null }, { id: 9 }]) {
    assert.equal(await lookup([{ ...passedRun, ...other }], recorded(code)), null, JSON.stringify(other));
  }
  // Nothing to ask with: these must not even reach the API.
  const noRequest = async () => { throw new Error("must not call the API"); };
  assert.equal(await findTestedRun({ ...prEnv, GITHUB_HEAD_REF: "" }, noRequest, () => code), null);
  assert.equal(await findTestedRun({ ...prEnv, GITHUB_TOKEN: "" }, noRequest, () => code), null);

  // Failed lookups reject here; selectScope turns that into its own E2E (below).
  await assert.rejects(findTestedRun(prEnv, async () => ({ ok: false }), () => code));
  await assert.rejects(findTestedRun(prEnv, async (url) => url.includes("/jobs") ? { ok: false } : ciApi([passedRun])(url), () => code));
  await assert.rejects(lookup([passedRun], undefined));
  await assert.rejects(findTestedRun(prEnv, ciApi([passedRun], recorded(code)), () => { throw new Error("no git"); }));
});

test("only pull_request events consult the tested-code lookup, and any failure runs E2E", async () => {
  const lesson = () => ["src/components/student/review/sandwich.tsx"];
  const refuse = async () => { throw new Error("must not be consulted"); };
  const reused = await selectScope(prEnv, async () => sha, lesson, refuse, async () => 7);
  assert.equal(reused.mode, "verified");
  assert.match(reused.reason, /run 7/);
  assert.equal(reused.base, sha);
  assert.deepEqual(reused.testFiles, []);
  assert.equal((await selectScope(prEnv, async () => sha, () => ["src/components/student/use-work.ts"], refuse, async () => 7)).mode, "verified");

  // No match or a failed lookup keeps today's scope.
  assert.equal((await selectScope(prEnv, async () => sha, lesson, refuse, async () => null)).mode, "affected");
  assert.equal((await selectScope(prEnv, async () => sha, lesson, refuse, refuse)).mode, "affected");
  const shared = await selectScope(prEnv, async () => sha, () => ["src/components/student/use-work.ts"], refuse, refuse);
  assert.equal(shared.mode, "smoke");
  assert.deepEqual(shared.testFiles, ["tests/manual-save.spec.ts", "tests/work-action-recovery.spec.ts", "tests/manual-save-entry.spec.ts", "tests/lesson-smoke.spec.ts"]);
  // A real lookup failing on the API also ends there, not in a crash or a skip.
  const unreachable = (runEnv) => findTestedRun(runEnv, async () => ({ ok: false }), () => "c".repeat(64));
  assert.equal((await selectScope(prEnv, async () => sha, lesson, refuse, unreachable)).mode, "affected");

  // These lookups would claim a match, so a wrong call to them shows up as `verified`.
  const match = async () => 7;
  assert.equal((await selectScope(prEnv, async () => sha, () => ["docs/HANDOFF.md"], match, match)).mode, "docs");
  assert.equal((await selectScope(prEnv, async () => sha, lesson, match, async () => null)).mode, "affected");
  assert.equal((await selectScope(env, async () => sha, lesson, async () => null, match)).mode, "affected");
  assert.equal((await selectScope({ GITHUB_ACTIONS: "true" }, async () => sha, lesson, match, match)).mode, "affected");
  assert.equal((await selectScope({ ...prEnv, GITHUB_EVENT_NAME: "workflow_dispatch" }, refuse, lesson, match, match)).mode, "full");
});

test("only a pull_request run on its normal scope leaves a record", async () => {
  const code = () => "c".repeat(64);
  for (const mode of ["affected", "smoke", "verified"]) assert.equal(codeToRecord(prEnv, { mode, base: sha }, code), code());
  assert.equal(codeToRecord(prEnv, { mode: "docs", base: sha }, code), "");
  assert.equal(codeToRecord(env, { mode: "affected", base: sha }, code), "");
  assert.equal(codeToRecord({ ...prEnv, GITHUB_EVENT_NAME: "workflow_dispatch" }, { mode: "full", base: null }, code), "");
  assert.equal(codeToRecord(prEnv, { mode: "smoke", base: sha }, () => { throw new Error("no git"); }), "");
  // Without a baseline, or when comparison fails, the run tried smoke alone and must not stand in for the real scope.
  for (const [baseline, diff] of [[async () => null], [async () => { throw new Error("API failure"); }],
    [async () => sha, () => { throw new Error("missing history"); }]]) {
    assert.equal(codeToRecord(prEnv, await selectScope(prEnv, baseline, diff), code), "");
  }
});

// verify.yml's jobs by id, each as its own text.
function workflowJobs() {
  const workflow = readFileSync(new URL("../.github/workflows/verify.yml", import.meta.url), "utf8").replaceAll("\r\n", "\n");
  const parts = workflow.slice(workflow.indexOf("\njobs:\n") + 7).split(/^ {2}(\w+):\n/m);
  return Object.fromEntries(parts.slice(1).flatMap((part, index, all) => index % 2 ? [] : [[part, all[index + 1]]]));
}

test("the gate passes only when every job succeeded, or a docs or verified plan skipped the app checks", () => {
  const passed = { PLAN_MODE: "smoke", PLAN_RESULT: "success", CHECKS_RESULT: "success", E2E_RESULT: "success" };
  const skipped = { ...passed, CHECKS_RESULT: "skipped", E2E_RESULT: "skipped" };
  for (const mode of ["smoke", "affected", "full"]) {
    assert.equal(gatePassed({ ...passed, PLAN_MODE: mode }), true);
    assert.equal(gatePassed({ ...skipped, PLAN_MODE: mode }), false);
  }
  for (const mode of ["docs", "verified"]) assert.equal(gatePassed({ ...skipped, PLAN_MODE: mode }), true);
  for (const key of ["PLAN_RESULT", "CHECKS_RESULT", "E2E_RESULT"]) {
    for (const result of ["failure", "cancelled", "skipped", "", undefined]) {
      assert.equal(gatePassed({ ...passed, [key]: result }), false, key + "=" + result);
    }
  }
  // A failed or cancelled plan job leaves no mode, and its dependents are skipped.
  for (const result of ["failure", "cancelled", "skipped"]) {
    assert.equal(gatePassed({ ...skipped, PLAN_MODE: "", PLAN_RESULT: result }), false);
    assert.equal(gatePassed({ ...skipped, PLAN_MODE: "docs", PLAN_RESULT: result }), false);
  }
  // One failed or cancelled shard fails the whole matrix result.
  for (const mode of ["docs", "verified"]) assert.equal(gatePassed({ ...skipped, PLAN_MODE: mode, E2E_RESULT: "failure" }), false);
});

test("app is the last job, always runs the gate over every job, and records tested code last", () => {
  const jobs = workflowJobs();
  assert.deepEqual(Object.keys(jobs), ["plan", "checks", "e2e", "app"]);
  const { app } = jobs;
  // always(): without it a failed or cancelled job would leave the deploy gate's check skipped instead of failed.
  assert.match(app, /^ {4}needs: \[plan, checks, e2e\]\n {4}if: always\(\)\n/);
  for (const line of ["PLAN_MODE: ${{ needs.plan.outputs.mode }}", "PLAN_RESULT: ${{ needs.plan.result }}",
    "CHECKS_RESULT: ${{ needs.checks.result }}", "E2E_RESULT: ${{ needs.e2e.result }}"]) assert.ok(app.includes(line), line);
  const gate = app.indexOf("run: node scripts/ci-policy.mjs gate");
  const step = app.indexOf("- name: Record tested code ${{ needs.plan.outputs.code }}");
  assert.ok(gate > 0 && step > gate, "must run after the gate");
  assert.doesNotMatch(app.slice(step + 1), /^\s+- /m, "must be the last step");
  // No status function on a step: a failed gate skips the record.
  assert.deepEqual(app.match(/^ {6,}if: .*$/gm), ["        if: needs.plan.outputs.code != ''"]);
});

test("docs and verified skip the app check jobs while policy stays, and every shard runs the plan job's plan", () => {
  const { plan, checks, e2e } = workflowJobs();
  for (const job of [checks, e2e]) {
    assert.match(job, /^ {4}needs: plan\n(?: {4}#.*\n)* {4}if: needs\.plan\.outputs\.mode != 'docs' && needs\.plan\.outputs\.mode != 'verified'\n/);
    assert.doesNotMatch(job, /^ {6,}if: /m);
  }
  for (const command of ["ci", "run lint", "run typecheck", "run test:review", "run build"]) assert.ok(checks.includes("- run: npm " + command + "\n"), command);
  assert.doesNotMatch(plan, /^\s+if: /m);
  const policy = plan.slice(plan.indexOf("name: Verify policy and documentation"));
  assert.ok(policy.includes("node --test"));
  assert.ok(policy.includes("node scripts/check-docs.mjs"));
  assert.ok(plan.includes("e2e: ${{ steps.scope.outputs.plan }}"));
  assert.ok(e2e.includes("CS_E2E_PLAN: ${{ needs.plan.outputs.e2e }}"));
  assert.ok(e2e.includes("CS_E2E_SHARD: ${{ matrix.shard }}/3"));
  assert.match(e2e, /shard: \[1, 2, 3\]/);
  // Without this file the runner would work out its own scope, and shards could disagree.
  const write = e2e.indexOf("printf '%s' \"$CS_E2E_PLAN\" > scratch/ci/e2e-plan.json");
  assert.ok(write > 0 && e2e.indexOf("npm run test:e2e:scope") > write);
});

test("the cache workflow saves on main the same caches verify.yml's jobs restore", () => {
  const warm = readFileSync(new URL("../.github/workflows/cache.yml", import.meta.url), "utf8").replaceAll("\r\n", "\n");
  const { checks, e2e } = workflowJobs();
  // A step differing in path, key or action version restores nothing, and nothing fails to say so.
  const cacheSteps = (text, action) => text.split(/(?=^ {6}- )/m).filter(step => step.includes(`uses: ${action}@`))
    .map(step => step.replace(/^\s*#.*\n/gm, "").replace(action, "actions/cache").trimEnd());
  const saved = cacheSteps(warm, "actions/cache");
  assert.equal(saved.length, 2);
  assert.match(saved[0], /path: ~\/\.npm$/m);
  assert.match(saved[1], /path: \.next\/cache$/m);
  assert.deepEqual(cacheSteps(checks, "actions/cache"), saved);
  assert.deepEqual(cacheSteps(e2e, "actions/cache/restore"), saved);
  const setupNode = text => text.match(/^ {6}- uses: actions\/setup-node@.*\n {8}with:\n {10}node-version: .*$/m)?.[0];
  assert.ok(setupNode(warm));
  assert.equal(setupNode(warm), setupNode(checks));
  // Only main's caches reach every pull request, and the deploy gate's job name must stay verify.yml's alone.
  assert.match(warm, /^on:\n {2}push:\n {4}branches: \['main'\]\n/m);
  assert.doesNotMatch(warm, /^ {2}app:/m);
  const install = warm.indexOf("- run: npm ci\n"), build = warm.indexOf("- run: npm run build\n");
  assert.ok(install > warm.lastIndexOf("uses: actions/cache@") && build > install);
  // Every job that installs uses one npm version, set before `npm ci`: a job left on Node's own npm would skip the
  // allowScripts check, and a different version would install differently from the jobs beside it.
  const npmStep = text => text.match(/^ {6}- run: npm install -g npm@\d+\.\d+\.\d+\n/m);
  for (const job of [warm, checks, e2e]) {
    assert.equal(npmStep(job)?.[0], npmStep(checks)[0]);
    assert.ok(npmStep(job).index < job.indexOf("- run: npm ci\n"));
  }
  // Vercel installs with the same npm: without installCommand it uses Node's own, which runs unapproved scripts.
  const vercel = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  const pinned = vercel.installCommand?.match(/^npx -y (npm@\d+\.\d+\.\d+) install$/)?.[1];
  assert.equal(`      - run: npm install -g ${pinned}\n`, npmStep(checks)[0]);
});

test("the fingerprint changes with every non-document file and with nothing else", () => {
  const root = mkdtempSync(path.join(tmpdir(), "cs-class-code-"));
  const previous = process.cwd();
  const runGit = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const commit = () => {
    runGit("add", "-A");
    runGit("-c", "user.name=CI test", "-c", "user.email=ci@example.invalid", "-c", "commit.gpgsign=false", "commit", "-qm", "fixture");
  };
  const write = (file, text) => { mkdirSync(path.dirname(path.join(root, file)), { recursive: true }); writeFileSync(path.join(root, file), text); };
  try {
    runGit("init", "--quiet");
    write("src/app.ts", "one\n"); write("docs/guide.md", "one\n"); commit();
    process.chdir(root);
    const first = codeFingerprint();
    assert.match(first, /^[a-f0-9]{64}$/);

    write("docs/guide.md", "two\n"); write("docs/new/deep.md", "new\n"); write("README.md", "new\n"); write("AGENTS.md", "new\n"); commit();
    assert.equal(codeFingerprint(), first);
    rmSync(path.join(root, "docs/new/deep.md")); commit();
    assert.equal(codeFingerprint(), first);

    // What classify treats as code stays code, wherever it lives.
    for (const file of ["docs/example.ts", "notes.md", "src/README.md", "docs/guide.md.bak", ".github/workflows/verify.yml"]) {
      write(file, "x\n"); commit();
      assert.notEqual(codeFingerprint(), first, file);
      rmSync(path.join(root, file)); commit();
      assert.equal(codeFingerprint(), first, file);
    }
    write("src/app.ts", "two\n"); commit();
    assert.notEqual(codeFingerprint(), first);
    write("src/app.ts", "one\n"); commit();
    assert.equal(codeFingerprint(), first);
    renameSync(path.join(root, "src/app.ts"), path.join(root, "src/moved.ts")); commit();
    assert.notEqual(codeFingerprint(), first, "same content under a new path");
    renameSync(path.join(root, "src/moved.ts"), path.join(root, "src/app.ts")); commit();
    assert.equal(codeFingerprint(), first);
    runGit("update-index", "--chmod=+x", "src/app.ts");
    runGit("-c", "user.name=CI test", "-c", "user.email=ci@example.invalid", "-c", "commit.gpgsign=false", "commit", "-qm", "mode");
    assert.notEqual(codeFingerprint(), first, "mode change");
  } finally { process.chdir(previous); rmSync(root, { recursive: true, force: true }); }
});

test("a chain of pull_request runs stays tied to the code that last passed E2E", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "cs-class-chain-"));
  const previous = process.cwd();
  const runGit = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const identity = ["-c", "user.name=CI test", "-c", "user.email=ci@example.invalid", "-c", "commit.gpgsign=false"];
  const commitFile = (file, text) => {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), text);
    runGit("add", "-A");
    runGit(...identity, "commit", "-qm", file);
    return runGit("rev-parse", "HEAD");
  };
  const commitOn = (branch, file, text) => { runGit("checkout", "-q", branch); return commitFile(file, text); };
  // GitHub checks out a throwaway merge of the pull request into main's tip; pull_request runs see that.
  let last = null;
  const prRun = async ({ pass = true } = {}) => {
    runGit("checkout", "-q", "--detach", "main");
    runGit(...identity, "merge", "-q", "--no-ff", "-m", "test merge", "work");
    const lookup = (runEnv) => findTestedRun(runEnv, ciApi(last ? [passedRun] : [], last));
    const plan = await selectScope(prEnv, async () => base, changedFiles, unverified, lookup);
    // The API filters on success, so a failed run leaves the previous record as the latest.
    if (pass) {
      const code = codeToRecord(prEnv, plan);
      assert.ok(code, "a normal scope records its code");
      last = recorded(code);
    }
    return plan.mode;
  };
  let base;
  try {
    runGit("init", "--quiet", "-b", "main");
    base = commitFile("src/main.ts", "main\n");
    commitFile("docs/guide.md", "guide\n");
    runGit("checkout", "-q", "-b", "work");
    process.chdir(root);

    const firstCode = commitOn("work", "src/work.ts", "one\n");
    assert.equal(await prRun(), "smoke", "nothing recorded yet");
    assert.equal(await prRun(), "verified", "same commit again");

    commitOn("work", "docs/guide-work.md", "docs\n");
    assert.equal(await prRun(), "verified", "docs commit");
    commitOn("work", "docs/guide-more.md", "more docs\n");
    assert.equal(await prRun(), "verified", "second docs commit reads the record of a run that skipped E2E");
    commitOn("main", "README.md", "main moved by documents\n");
    assert.equal(await prRun(), "verified", "main moved by documents only");

    commitOn("work", "src/work.ts", "two\n");
    assert.equal(await prRun({ pass: false }), "smoke", "code after a verified run still runs E2E");
    commitOn("work", "docs/after-failure.md", "docs\n");
    assert.equal(await prRun(), "smoke", "docs on top of failed code do not inherit the older pass");
    commitOn("work", "docs/after-pass.md", "docs\n");
    assert.equal(await prRun(), "verified", "that E2E pass counts for the next docs commit");

    commitOn("main", "src/main.ts", "main moved by code\n");
    commitOn("work", "docs/after-move.md", "docs\n");
    assert.equal(await prRun(), "smoke", "main moved by code: the merged files are new");
    assert.equal(await prRun(), "verified", "then that merge has passed");

    // A force-push back to older code differs from the last record even if that code once passed.
    runGit("checkout", "-q", "work");
    runGit("reset", "-q", "--hard", firstCode);
    assert.equal(await prRun(), "smoke", "force-push to older code");

    runGit("checkout", "-q", "main");
    runGit(...identity, "merge", "-q", "--squash", "work");
    runGit(...identity, "commit", "-qm", "squash");
    commitFile("docs/after-squash.md", "main-only documents\n");
    const verified = () => findVerifiedRun(env, ciApi([passedRun], last));
    assert.equal((await selectScope(env, async () => base, changedFiles, verified)).mode, "verified", "main matches the actual merge's code after squash and docs");
    commitFile("src/main.ts", "untested code\n");
    assert.equal((await selectScope(env, async () => base, changedFiles, verified)).mode, "smoke", "a new main code tree runs its own checks");
  } finally { process.chdir(previous); rmSync(root, { recursive: true, force: true }); }
});

test("Vercel skips only proven docs; missing baseline/history builds", () => {
  assert.equal(ignoreBuild({ VERCEL_GIT_PREVIOUS_SHA: sha }, () => ["docs/HANDOFF.md"]), true);
  assert.equal(ignoreBuild({ VERCEL_GIT_PREVIOUS_SHA: sha }, () => ["src/app/page.tsx"]), false);
  assert.equal(ignoreBuild({}, () => { throw new Error("no baseline"); }), false);
});

test("real Git diff includes cumulative code and both sides of a rename", () => {
  const root = mkdtempSync(path.join(tmpdir(), "cs-class-ci-"));
  const previous = process.cwd();
  const runGit = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const commit = () => {
    runGit("add", ".");
    runGit("-c", "user.name=CI test", "-c", "user.email=ci@example.invalid", "-c", "commit.gpgsign=false", "commit", "-qm", "fixture");
    return runGit("rev-parse", "HEAD");
  };
  try {
    runGit("init", "--quiet");
    mkdirSync(path.join(root, "docs")); mkdirSync(path.join(root, "src"));
    writeFileSync(path.join(root, "docs/old.md"), "original\n");
    const base = commit();
    writeFileSync(path.join(root, "src/save.ts"), "export const save = true;\n");
    const code = commit();
    writeFileSync(path.join(root, "README.md"), "documentation\n"); commit();
    process.chdir(root);
    assert.equal(classify(changedFiles(base)), "full");
    assert.equal(classify(changedFiles(code)), "docs");
    assert.equal(ignoreBuild({ VERCEL_GIT_PREVIOUS_SHA: "f".repeat(40) }), false);
    renameSync(path.join(root, "docs/old.md"), path.join(root, "src/old.md")); commit();
    const files = changedFiles(code);
    assert.ok(files.includes("docs/old.md")); assert.ok(files.includes("src/old.md"));
    assert.equal(classify(files), "full");
    assert.throws(() => changedFiles("invalid"));
    // Vercel removes ignored files before running the skip command. Keep commit
    // objects/refs, but remove authentication configuration, hooks and reflogs.
    rmSync(path.join(root, ".git/config"));
    rmSync(path.join(root, ".git/hooks"), { recursive: true, force: true });
    rmSync(path.join(root, ".git/logs"), { recursive: true, force: true });
    assert.deepEqual(changedFiles(code), files);
    assert.equal(ignoreBuild({ VERCEL_GIT_PREVIOUS_SHA: code }), false);
  } finally { process.chdir(previous); rmSync(root, { recursive: true, force: true }); }
});
