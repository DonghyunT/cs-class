import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { expect, test, type APIRequestContext, type APIResponse } from "@playwright/test";
import { FieldValue } from "firebase-admin/firestore";
import { testEnv } from "../scripts/local-test-env.mjs";
import { RELEASED_LESSONS } from "../src/lib/classroom/catalog";
import { passwordDigest } from "../src/lib/server/temporary-password.mjs";
import { auth, clearLoginLimit, db, headers, initialPassword, lessonId, localOnly, loginStudent, readyTeacher, resetStudent, studentPassword } from "./emulator";

// Every other spec runs in the world without a settings document: 2026 with its old IDs. These tests prepare 2027
// beside it and put that world back, through the API first so the server forgets the other year at once.
const run = promisify(execFile);
const settings = db.collection("csSettings").doc("school");
const years = "/api/classroom/school-years";
const studentId = "20318", oldUid = "student-20318", newUid = "student-2027-20318", oldClass = "2-3", newClass = "2027-2-3";
const newPassword = "next-year-pass-2027";
// The 2026 trial account of a class that 2027, with its three classes, does not have.
const trialUid = "student-20799", trialClass = "2-7";
const regular = RELEASED_LESSONS.find((lesson) => lesson.mode !== "review")!;
const code = async (response: APIResponse) => (await response.json()).code as string;
const listing = async (teacher: APIRequestContext) => (await teacher.get(years)).json();
async function prepare(teacher: APIRequestContext, classCount = 3, year = 2027) {
  const response = await teacher.post(years, { headers, data: { revision: (await listing(teacher)).revision, year, grade: 2, classCount, maxNumber: 30 } });
  expect(response.status()).toBe(200);
  return response.json();
}
async function activate(teacher: APIRequestContext, year: number) {
  const response = await teacher.post(`${years}/active`, { headers, data: { revision: (await listing(teacher)).revision, year } });
  expect(response.status()).toBe(200);
  return response.json();
}
const view = (teacher: APIRequestContext, year: number) => teacher.post(`${years}/view`, { headers, data: { year } });
const assignment = "/api/classroom/instructor-classes";
const instructorAccount = db.collection("csAccounts").doc("instructor");
const assign = (staff: APIRequestContext, year: number, expected: string[], classIds: string[]) => staff.post(assignment, { headers, data: { year, expected, classIds } });
// The teacher's account exists from the first Google sign-in on this emulator.
async function clearViewYear() {
  const teacher = await auth.getUserByEmail(testEnv.CS_TEACHER_EMAILS).catch(() => null);
  if (teacher) await db.collection("csAccounts").doc(teacher.uid).update({ viewYear: FieldValue.delete() }).catch(() => undefined);
}
async function removeAccount(uid: string) {
  await auth.deleteUser(uid).catch(() => undefined);
  for (const work of (await db.collection("csWork").where("uid", "==", uid).get()).docs) await work.ref.delete();
  await db.collection("csTodos").doc(uid).delete();
  await db.collection("csAccounts").doc(uid).delete();
  await clearLoginLimit(uid);
}
async function restore(request: APIRequestContext) {
  await localOnly(request);
  // A signed-in student follows the operating year this server remembers, so the server itself is told to go back.
  if ((await settings.get()).exists) { await readyTeacher(request); await activate(request, 2026); }
  await settings.delete();
  await clearViewYear();
  for (const staff of (await db.collection("csAccounts").where("role", "in", ["teacher", "instructor"]).get()).docs) await staff.ref.update({ classIds: (staff.data().classIds as string[]).filter((id) => !/^\d{4}-/.test(id)) });
  for (const account of (await db.collection("csAccounts").where("year", ">", 2026).get()).docs) await removeAccount(account.id);
  await removeAccount(oldUid);
  for (const uid of ["student-20325", trialUid]) await db.collection("csAccounts").doc(uid).delete();
  for (const year of [2027, 2028]) for (let classroom = 1; classroom <= 4; classroom++) {
    const classId = `${year}-2-${classroom}`;
    for (const name of ["csClasses", "csSchedules", "csFirstEntry", "csExcusedAbsences"]) await db.collection(name).doc(classId).delete();
    for (const question of (await db.collection("csQuestions").where("classId", "==", classId).get()).docs) await db.recursiveDelete(question.ref);
  }
  for (const name of ["csSchedules", "csFirstEntry", "csExcusedAbsences"]) await db.collection(name).doc(oldClass).delete();
  for (const question of (await db.collection("csQuestions").where("classId", "==", oldClass).get()).docs) await db.recursiveDelete(question.ref);
}
test.beforeEach(async ({ request }) => { await restore(request); });
test.afterEach(async ({ request }) => { await restore(request); });

test("학년도 설정 문서가 없으면 2026학년도와 기존 ID 그대로이고 읽기만으로는 문서가 생기지 않음", async ({ request }) => {
  const session = await readyTeacher(request);
  expect(session).toMatchObject({ schoolYear: 2026, activeYear: 2026, classIds: Array.from({ length: 11 }, (_, index) => `2-${index + 1}`) });
  expect(await listing(request)).toEqual({ revision: 0, activeYear: 2026, viewYear: 2026, years: [{ year: 2026, locked: true, grades: [{ grade: 2, classCount: 11, maxNumber: 27 }] }] });
  expect((await request.get("/api/classroom/teacher?classId=2-1")).status()).toBe(200);
  expect((await settings.get()).exists).toBe(false);
});

test("학년도 API는 교사만 쓰고 입력·판 번호·준비 여부를 엄격히 확인", async ({ request, playwright }) => {
  const contexts = await Promise.all([1, 2, 3].map(() => playwright.request.newContext({ baseURL: "http://localhost:3000" })));
  const [anonymous, instructor, student] = contexts;
  try {
    await readyTeacher(request);
    expect((await anonymous.get(years)).status()).toBe(401);
    expect((await instructor.post("/api/auth/login", { headers, data: { role: "instructor", studentId: "", password: testEnv.CS_TEST_INSTRUCTOR_PASSWORD } })).status()).toBe(200);
    await resetStudent(request, studentId);
    expect((await loginStudent(student, undefined, studentId)).status()).toBe(200);
    expect((await student.post("/api/auth/password", { headers, data: { password: studentPassword } })).status()).toBe(200);
    for (const other of [instructor, student]) {
      expect(await code(await other.get(years))).toBe("TEACHER_ONLY");
      for (const [route, data] of [[years, { revision: 0, year: 2027, grade: 2, classCount: 3, maxNumber: 30 }], [`${years}/active`, { revision: 0, year: 2026 }], [`${years}/view`, { year: 2026 }]] as const) {
        const response = await other.post(route, { headers, data });
        expect(response.status()).toBe(403); expect(await code(response)).toBe("TEACHER_ONLY");
      }
    }
    expect((await settings.get()).exists).toBe(false);

    const valid = { revision: 0, year: 2027, grade: 2, classCount: 3, maxNumber: 30 };
    expect((await request.post(years, { data: valid })).status()).toBe(403);
    for (const wrong of [{ year: 2025 }, { year: 2101 }, { year: "2027" }, { grade: 0 }, { grade: 4 }, { classCount: 0 }, { classCount: 21 }, { classCount: 2.5 }, { maxNumber: 0 }, { maxNumber: 51 }, { revision: -1 }, { extra: 1 }]) {
      expect((await request.post(years, { headers, data: { ...valid, ...wrong } })).status(), JSON.stringify(wrong)).toBe(400);
    }
    expect(await code(await request.post(years, { headers, data: { ...valid, year: 2026, classCount: 11, maxNumber: 27 } }))).toBe("YEAR_LOCKED");
    expect(await code(await request.post(years, { headers, data: { ...valid, revision: 7 } }))).toBe("REVISION_CONFLICT");
    expect(await code(await request.post(`${years}/active`, { headers, data: { revision: 0, year: 2027 } }))).toBe("YEAR_NOT_FOUND");
    expect(await code(await view(request, 2027))).toBe("YEAR_NOT_FOUND");
    expect((await request.post(`${years}/active`, { headers, data: { revision: 0, year: 2027, extra: 1 } })).status()).toBe(400);
    expect((await request.post(`${years}/view`, { headers, data: { year: 2027, revision: 0 } })).status()).toBe(400);
    expect((await settings.get()).exists).toBe(false);

    // A damaged settings document stops every request instead of quietly reopening 2026.
    await settings.set({ revision: 1, activeYear: 2027, years: { 2026: { grades: { 2: { classCount: 11, maxNumber: 27 } } } } });
    expect((await request.get(years)).status()).toBe(503);
    expect((await loginStudent(anonymous, studentPassword, studentId)).status()).toBe(503);
    await settings.delete();
    expect((await request.get(years)).status()).toBe(200);
  } finally { await Promise.all(contexts.map((context) => context.dispose())); }
});

test("새 학년도 준비는 빈 반만 만들고 기존 반은 고치지 않으며, 학생이 있는 반은 줄이지 못하고 반이 빠지면 운영하지 못함", async ({ request }) => {
  await readyTeacher(request);
  const before = (await db.collection("csClasses").doc("2-1").get()).data();
  const first = await prepare(request);
  expect(first).toMatchObject({ revision: 1, activeYear: 2026, viewYear: 2026 });
  expect(first.years).toEqual([{ year: 2027, locked: false, grades: [{ grade: 2, classCount: 3, maxNumber: 30 }] }, { year: 2026, locked: true, grades: [{ grade: 2, classCount: 11, maxNumber: 27 }] }]);
  expect((await db.collection("csClasses").doc("2027-2-2").get()).data()).toEqual({ id: "2027-2-2", name: "2학년 2반", currentLessonId: null, openedLessonIds: [], revision: 0 });
  expect((await db.collection("csClasses").doc("2027-2-4").get()).exists).toBe(false);
  expect((await db.collection("csClasses").doc("2-1").get()).data()).toEqual(before);
  expect((await settings.get()).data()).toEqual({ revision: 1, activeYear: 2026, years: { 2026: { grades: { 2: { classCount: 11, maxNumber: 27 } } }, 2027: { grades: { 2: { classCount: 3, maxNumber: 30 } } } } });
  // The year's classes go to every teacher, beside the classes they already have; an instructor's are assigned separately.
  const teacher = (await auth.getUserByEmail(testEnv.CS_TEACHER_EMAILS)).uid;
  expect((await db.collection("csAccounts").doc(teacher).get()).data()!.classIds).toEqual([...Array.from({ length: 11 }, (_, index) => `2-${index + 1}`), "2027-2-1", "2027-2-2", "2027-2-3"]);
  expect((await db.collection("csAccounts").doc("guest-teacher").get()).data()!.classIds).toContain("2027-2-3");
  expect((await db.collection("csAccounts").doc("instructor").get()).data()!.classIds).toEqual(["2-10", "2-11"]);
  expect((await (await request.get("/api/auth/session")).json()).session.classIds).toHaveLength(11);

  // The same request again (a lost answer) changes nothing, even with the revision it was first sent with.
  const again = await request.post(years, { headers, data: { revision: 0, year: 2027, grade: 2, classCount: 3, maxNumber: 30 } });
  expect(again.status()).toBe(200); expect((await again.json()).revision).toBe(1);

  // Adding a class keeps what the existing classes hold.
  await db.collection("csClasses").doc("2027-2-2").update({ openedLessonIds: [lessonId], currentLessonId: lessonId, revision: 4 });
  expect((await prepare(request, 4)).revision).toBe(2);
  expect((await db.collection("csClasses").doc("2027-2-2").get()).data()).toMatchObject({ openedLessonIds: [lessonId], revision: 4 });
  expect((await db.collection("csClasses").doc("2027-2-4").get()).exists).toBe(true);

  // A second grade of the same year sits beside the first.
  const second = await request.post(years, { headers, data: { revision: 2, year: 2027, grade: 1, classCount: 1, maxNumber: 30 } });
  expect((await second.json()).years[0].grades).toEqual([{ grade: 1, classCount: 1, maxNumber: 30 }, { grade: 2, classCount: 4, maxNumber: 30 }]);
  expect((await db.collection("csClasses").doc("2027-1-1").get()).data()).toMatchObject({ name: "1학년 1반" });

  // A class leaves the year only while no account belongs to it, counting students taken off the list.
  await db.collection("csAccounts").doc("student-2027-20401").set({ uid: "student-2027-20401", role: "student", studentId: "20401", classId: "2027-2-4", classIds: [], year: 2027, mustChangePassword: true, disabled: true, authVersion: 0, authBusy: null, session: null });
  const shrink = await request.post(years, { headers, data: { revision: 3, year: 2027, grade: 2, classCount: 3, maxNumber: 30 } });
  expect(shrink.status()).toBe(409); expect(await code(shrink)).toBe("CLASS_IN_USE");
  await db.collection("csAccounts").doc("student-2027-20401").delete();
  expect((await prepare(request, 3)).revision).toBe(4);

  // Nor does a number leave while an account of this year has it. The 2026 account with such a number is another year's.
  const account = (uid: string, classId: string, year?: number) => ({ uid, role: "student", studentId: "20325", classId, classIds: [], ...(year ? { year } : {}), mustChangePassword: true, disabled: false, authVersion: 0, authBusy: null, session: null });
  await db.collection("csAccounts").doc("student-20325").set(account("student-20325", "2-3"));
  await db.collection("csAccounts").doc("student-2027-20325").set(account("student-2027-20325", "2027-2-3", 2027));
  const fewer = { year: 2027, grade: 2, classCount: 3, maxNumber: 24 };
  const numbered = await request.post(years, { headers, data: { revision: 4, ...fewer } });
  expect(numbered.status()).toBe(409); expect(await code(numbered)).toBe("NUMBER_IN_USE");
  expect((await request.post(years, { headers, data: { revision: 4, ...fewer, maxNumber: 25 } })).status()).toBe(200);
  await db.collection("csAccounts").doc("student-2027-20325").delete();
  expect((await (await request.post(years, { headers, data: { revision: 5, ...fewer } })).json()).years[0].grades[1]).toEqual({ grade: 2, classCount: 3, maxNumber: 24 });
  await db.collection("csAccounts").doc("student-20325").delete();
  expect((await prepare(request, 3)).revision).toBe(7);

  // Without all of its classes a year cannot start operating; saving the year again makes the missing one.
  await db.collection("csClasses").doc("2027-2-1").delete();
  const refused = await request.post(`${years}/active`, { headers, data: { revision: 7, year: 2027 } });
  expect(refused.status()).toBe(409); expect(await code(refused)).toBe("CLASS_NOT_FOUND");
  expect((await prepare(request, 3)).revision).toBe(8);
  expect((await activate(request, 2027)).activeYear).toBe(2027);
  await db.collection("csClasses").doc("2027-1-1").delete();
});

test("같은 학번의 2026·2027 계정은 비밀번호·작품·질문·일정이 서로 섞이지 않고, 학년도를 오가도 기록이 그대로 남음", async ({ request, playwright }) => {
  test.setTimeout(120_000);
  const contexts = await Promise.all([1, 2, 3].map(() => playwright.request.newContext({ baseURL: "http://localhost:3000" })));
  const [oldStudent, newStudent, fresh] = contexts;
  const directory = path.resolve("private", `school-year-test-${randomUUID()}`); await mkdir(directory, { recursive: true });
  const roster = path.join(directory, "roster.csv"), issued = path.join(directory, "issued.ndjson");
  const script = (args: string[]) => run(process.execPath, ["scripts/student-roster.mjs", "--csv", roster, "--year", "2027", ...args], { env: { ...process.env, ...testEnv } });
  const timetable = db.collection("csTimetables").doc("74022"), cachedTimetable = (await timetable.get()).data();
  try {
    // 2026: one student with a password, a saved lesson, a question and a class event.
    await readyTeacher(request);
    await resetStudent(request, studentId);
    expect((await loginStudent(oldStudent, undefined, studentId)).status()).toBe(200);
    expect((await oldStudent.post("/api/auth/password", { headers, data: { password: studentPassword } })).status()).toBe(200);
    const work = await (await oldStudent.get(`/api/classroom/work/${lessonId}`)).json();
    work.draft.conceptAnswers = { algorithm: "clear" };
    expect((await oldStudent.post(`/api/classroom/work/${lessonId}`, { headers, data: { revision: work.revision, draft: work.draft } })).status()).toBe(200);
    expect((await oldStudent.post("/api/classroom/todos", { headers, data: { revision: 0, items: [{ id: randomUUID(), text: "2026 할 일", completed: false }] } })).status()).toBe(200);
    const oldQuestion = randomUUID();
    expect((await oldStudent.post(`/api/classroom/community/${oldClass}`, { headers, data: { id: oldQuestion, title: "2026 질문", body: "작년 질문이에요.", lessonId: null } })).status()).toBe(200);
    const oldEvent = { id: randomUUID(), title: "2026 일정", date: "2026-12-24", lessonId: null };
    expect((await request.post(`/api/classroom/schedule/${oldClass}`, { headers, data: { revision: 0, items: [oldEvent] } })).status()).toBe(200);
    const kept = async () => ({
      work: (await db.collection("csWork").doc(`${oldUid}__${lessonId}`).get()).data(),
      todos: (await db.collection("csTodos").doc(oldUid).get()).data(),
      question: (await db.collection("csQuestions").doc(oldQuestion).get()).data(),
      schedule: (await db.collection("csSchedules").doc(oldClass).get()).data(),
      classroom: (await db.collection("csClasses").doc(oldClass).get()).data(),
    });
    const snapshot = await kept();
    expect(snapshot.work).toBeTruthy(); expect(snapshot.question).toMatchObject({ classId: oldClass });
    const newEvent = { id: randomUUID(), title: "2027 일정", date: "2027-03-04", lessonId: null };
    // What a teacher looking at 2027 from 2026 cannot do: change a 2026 class, or make a code or password for a 2027 student.
    const laterYearLimits = async () => {
      for (const [route, data] of [[`/api/classroom/classes/${oldClass}`, { revision: snapshot.classroom!.revision, currentLessonId: null, openedLessonIds: [] }], [`/api/classroom/schedule/${oldClass}`, { revision: 1, items: [] }], [`/api/classroom/students/${oldUid}/reset`, {}], [`/api/classroom/students/${oldUid}/roster`, { listed: false }]] as const) {
        const response = await request.post(route, { headers, data });
        expect(response.status(), route).toBe(403); expect(await code(response), route).toBe("FORBIDDEN");
      }
      for (const [route, data] of [[`/api/classroom/first-entry/${newClass}`, { action: "open" }], [`/api/classroom/first-entry/${newClass}`, { action: "close" }], [`/api/classroom/students/${newUid}/reset`, {}], [`/api/classroom/students/${newUid}/reset`, { pendingOnly: true }]] as const) {
        const response = await request.post(route, { headers, data });
        expect(response.status(), route).toBe(403); expect(await code(response), route).toBe("YEAR_NOT_OPERATING");
      }
      // The school timetable is one for all years: a later year may refresh it, so the request gets as far as the 5-minute limit.
      await timetable.set({ attemptedAt: Date.now() }, { merge: true });
      expect(await code(await request.post(`/api/classroom/timetable/${newClass}`, { headers, data: {} }))).toBe("TIMETABLE_COOLDOWN");
    };

    // The roster of a year that is not prepared, or wider than its classes, registers nobody.
    await writeFile(roster, `학년,반,번호,학번\n2,3,18,${studentId}\n`);
    await expect(script([])).rejects.toThrow(/not prepared/);
    await prepare(request);
    await writeFile(path.join(directory, "wide.csv"), "학년,반,번호,학번\n2,4,1,20401\n");
    await expect(run(process.execPath, ["scripts/student-roster.mjs", "--csv", path.join(directory, "wide.csv"), "--year", "2027"], { env: { ...process.env, ...testEnv } })).rejects.toThrow(/outside this school year/);
    await expect(script(["--class", oldClass])).rejects.toThrow(/class ID of 2027/);
    expect(JSON.parse((await script([])).stdout)).toMatchObject({ year: 2027, new: 1, existing: 0, counts: { [newClass]: 1 } });
    await script(["--mode", "register", "--apply", "--confirm-project", "demo-cs-class"]);
    expect((await db.collection("csAccounts").doc(newUid).get()).data()).toMatchObject({ uid: newUid, studentId, classId: newClass, year: 2027, roster: { year: 2027 }, disabled: false });
    expect((await auth.getUser(newUid)).email).toBe("s-2027-20318@cs-class.invalid");
    // The 2026 account with the same number is a different account: untouched, and still the one that signs in.
    expect((await db.collection("csAccounts").doc(oldUid).get()).data()).toMatchObject({ classId: oldClass, mustChangePassword: false });
    expect((await oldStudent.get("/api/classroom/student")).status()).toBe(200);
    expect((await loginStudent(fresh, studentPassword, studentId)).status()).toBe(200);
    expect((await (await fresh.get("/api/auth/session")).json()).session).toMatchObject({ uid: oldUid, classId: oldClass, schoolYear: 2026 });

    // 2027 before it operates: the teacher prepares its classes and schedule from 2026. The 2026 classes are not
    // this year's to change, and nothing is made that a 2027 student would sign in with.
    expect(await (await view(request, 2027)).json()).toMatchObject({ activeYear: 2026, viewYear: 2027 });
    expect((await (await request.get("/api/auth/session")).json()).session).toMatchObject({ schoolYear: 2027, activeYear: 2026, classIds: ["2027-2-1", "2027-2-2", "2027-2-3"] });
    expect((await request.post(`/api/classroom/classes/${newClass}`, { headers, data: { revision: 0, currentLessonId: regular.id, openedLessonIds: [regular.id] } })).status()).toBe(200);
    expect((await request.post(`/api/classroom/schedule/${newClass}`, { headers, data: { revision: 0, items: [newEvent] } })).status()).toBe(200);
    expect((await db.collection("csSchedules").doc(newClass).get()).data()).toMatchObject({ items: [newEvent], revision: 1 });
    for (const listed of [false, true]) expect((await request.post(`/api/classroom/students/${newUid}/roster`, { headers, data: { listed } })).status()).toBe(200);
    await laterYearLimits();
    await expect(script(["--mode", "issue", "--class", newClass, "--apply", "--confirm-project", "demo-cs-class", "--output", issued])).rejects.toThrow(/not the operating school year \(2026\)/);
    expect(await kept()).toEqual(snapshot);
    expect((await db.collection("csAccounts").doc(newUid).get()).data()).toMatchObject({ disabled: false, mustChangePassword: true, session: null });
    expect((await fresh.get("/api/classroom/student")).status()).toBe(200);

    // 2027 starts operating, from the screen that prepared it: open 2026 sessions end and the number now names the 2027 account.
    await activate(request, 2027);
    const closed = await oldStudent.get("/api/classroom/student");
    expect(closed.status()).toBe(401); expect(await code(closed)).toBe("SCHOOL_YEAR_CLOSED");
    expect((await (await oldStudent.get("/api/auth/session")).json()).reason).toBe("SCHOOL_YEAR_CLOSED");
    expect((await oldStudent.post(`/api/classroom/work/${lessonId}`, { headers, data: { revision: 1, draft: work.draft } })).status()).toBe(401);
    expect((await loginStudent(fresh, studentPassword, studentId)).status()).toBe(401);
    // The recovery script names the operating year's account unless told another year, and says which one it found.
    const recover = (extra: string[]) => run(process.execPath, ["scripts/recover-account.mjs", studentId, ...extra], { env: { ...process.env, ...testEnv } });
    await db.collection("csAccounts").doc(newUid).update({ authBusy: "interrupted-operation", authBusyAt: 1 });
    expect(JSON.parse((await recover([])).stdout)).toMatchObject({ year: 2027, uid: newUid, mode: "plan" });
    expect(JSON.parse((await recover(["--year", "2027"])).stdout)).toMatchObject({ year: 2027, uid: newUid });
    await expect(recover(["--year", "2026"])).rejects.toThrow(/No locked student account to recover in school year 2026/);
    await db.collection("csAccounts").doc(newUid).update({ authBusy: null, authBusyAt: null });
    await script(["--mode", "issue", "--class", newClass, "--apply", "--confirm-project", "demo-cs-class", "--output", issued]);
    const temporary = (await readFile(issued, "utf8")).trim().split("\n").map((line) => JSON.parse(line)).find((line) => line.status === "pending").password as string;
    const entered = await loginStudent(newStudent, temporary, studentId);
    expect(entered.status()).toBe(200);
    expect((await entered.json()).session).toMatchObject({ uid: newUid, classId: newClass, schoolYear: 2027, activeYear: 2027 });
    expect((await newStudent.post("/api/auth/password", { headers, data: { password: newPassword } })).status()).toBe(200);

    // The teacher now works in 2027, and the 2027 student's records get 2027 IDs.
    const session = (await (await request.get("/api/auth/session")).json()).session;
    expect(session).toMatchObject({ schoolYear: 2027, activeYear: 2027, classIds: ["2027-2-1", "2027-2-2", "2027-2-3"] });
    expect((await request.get(`/api/classroom/teacher?classId=${oldClass}`)).status()).toBe(403);
    // What was prepared is what the year starts with.
    expect((await db.collection("csClasses").doc(newClass).get()).data()).toMatchObject({ currentLessonId: regular.id, openedLessonIds: [regular.id], revision: 1 });
    // The sample lesson the other specs save is opened as they open it.
    await db.collection("csClasses").doc(newClass).update({ openedLessonIds: [regular.id, lessonId] });
    const newWork = await (await newStudent.get(`/api/classroom/work/${lessonId}`)).json();
    expect(newWork.revision).toBe(0); expect(newWork.draft.conceptAnswers).toEqual({});
    newWork.draft.conceptAnswers = { sequence: "save" };
    expect((await newStudent.post(`/api/classroom/work/${lessonId}`, { headers, data: { revision: 0, draft: newWork.draft } })).status()).toBe(200);
    expect((await (await newStudent.get("/api/classroom/todos")).json()).items).toEqual([]);
    const newQuestion = randomUUID();
    expect((await newStudent.post(`/api/classroom/community/${newClass}`, { headers, data: { id: newQuestion, title: "2027 질문", body: "올해 질문이에요.", lessonId: null } })).status()).toBe(200);
    expect((await newStudent.get(`/api/classroom/community/${oldQuestion}`)).status()).toBe(403);
    expect((await (await newStudent.get("/api/classroom/community")).json()).questions.map((item: { id: string }) => item.id)).toEqual([newQuestion]);
    expect((await (await newStudent.get("/api/classroom/schedule")).json()).items).toEqual([newEvent]);
    expect((await request.post(`/api/classroom/first-entry/${newClass}`, { headers, data: { action: "open" } })).status()).toBe(200);
    expect((await db.collection("csFirstEntry").doc(oldClass).get()).exists).toBe(false);
    expect((await db.collection("csWork").doc(`${newUid}__${lessonId}`).get()).data()).toMatchObject({ uid: newUid, classId: newClass });
    expect(await kept()).toEqual(snapshot);

    // Looking at 2026 from 2027, a past year: everything can be read, nothing can be changed.
    expect((await (await view(request, 2026)).json())).toMatchObject({ activeYear: 2027, viewYear: 2026 });
    expect((await (await request.get("/api/auth/session")).json()).session).toMatchObject({ schoolYear: 2026, activeYear: 2027, classIds: expect.arrayContaining([oldClass]) });
    const dashboard = await request.get(`/api/classroom/teacher?classId=${oldClass}&lessonId=${lessonId}`);
    expect(dashboard.status()).toBe(200);
    expect((await dashboard.json()).students.map((student: { uid: string }) => student.uid)).toEqual([oldUid]);
    // A 2026 trial account stays a trial account although 2027 has fewer classes than its class number.
    await db.collection("csAccounts").doc(trialUid).set({ uid: trialUid, role: "student", studentId: "20799", classId: trialClass, classIds: [], mustChangePassword: false, disabled: false, authVersion: 0, authBusy: null, session: null });
    const trialView = await (await request.get(`/api/classroom/teacher?classId=${trialClass}&lessonId=${lessonId}`)).json();
    expect(trialView.students.map((student: { uid: string }) => student.uid)).not.toContain(trialUid);
    expect(trialView.offList).toEqual(expect.arrayContaining([expect.objectContaining({ studentId: "20799", kind: "trial" })]));
    const report = (await (await request.get(`/api/classroom/assessment?classId=${trialClass}&lessons=${regular.id}`)).json()).report;
    expect(report.rows.map((row: { studentId: string }) => row.studentId)).not.toContain("20799");
    for (const read of [`/api/classroom/assessment?classId=${oldClass}`, `/api/classroom/schedule?classId=${oldClass}`, `/api/classroom/community?classId=${oldClass}`, `/api/classroom/community/${oldQuestion}`, `/api/classroom/students/${oldUid}/work/${lessonId}`]) {
      expect((await request.get(read)).status(), read).toBe(200);
    }
    expect((await request.get(`/api/classroom/teacher?classId=${newClass}`)).status()).toBe(403);
    const writes: [string, unknown][] = [
      [`/api/classroom/classes/${oldClass}`, { revision: snapshot.classroom!.revision, currentLessonId: null, openedLessonIds: [] }],
      [`/api/classroom/first-entry/${oldClass}`, { action: "open" }],
      [`/api/classroom/students/${oldUid}/reset`, {}],
      [`/api/classroom/students/${oldUid}/roster`, { listed: false }],
      [`/api/classroom/schedule/${oldClass}`, { revision: 1, items: [] }],
      [`/api/classroom/timetable/${oldClass}`, {}],
      [`/api/classroom/assessment/${oldClass}/excused`, { revision: 0, changes: [{ uid: oldUid, lessonId: regular.id, excused: true }], reason: null, memo: "" }],
      [`/api/classroom/students/${oldUid}/review/${lessonId}`, { requestId: randomUUID(), decision: "approve", message: "" }],
      [`/api/classroom/community/${oldClass}`, { id: randomUUID(), title: "뒤늦은 글", body: "쓸 수 없어요.", lessonId: null }],
      [`/api/classroom/community/${oldQuestion}/answers`, { id: randomUUID(), body: "뒤늦은 답변" }],
      [`/api/classroom/community/${oldQuestion}/resolve`, { resolved: true }],
      [`/api/classroom/community/${oldQuestion}/delete`, {}],
      // The operating year's classes are closed too while a past year is looked at.
      [`/api/classroom/classes/${newClass}`, { revision: 1, currentLessonId: null, openedLessonIds: [] }],
      [`/api/classroom/students/${newUid}/reset`, {}],
    ];
    for (const [route, data] of writes) {
      const response = await request.post(route, { headers, data });
      expect(response.status(), route).toBe(403); expect(await code(response), route).toBe("YEAR_READ_ONLY");
    }
    expect(await kept()).toEqual(snapshot);
    expect((await db.collection("csAccounts").doc(oldUid).get()).data()).toMatchObject({ disabled: false, mustChangePassword: false });
    expect((await db.collection("csExcusedAbsences").doc(oldClass).get()).exists).toBe(false);
    expect((await db.collection("csClasses").doc(newClass).get()).data()).toMatchObject({ currentLessonId: regular.id, revision: 1 });
    // The teacher's own settings still change, and the way back stays open.
    expect((await request.post("/api/auth/profile", { headers, data: { nickname: "" } })).status()).toBe(200);
    expect(await code(await view(request, 2030))).toBe("YEAR_NOT_FOUND");
    expect((await (await view(request, 2027)).json()).viewYear).toBe(2027);
    expect((await db.collection("csAccounts").doc(session.uid).get()).data()!.viewYear).toBeUndefined();

    // Back to 2026: the 2027 session ends, the 2026 student returns to what was left, and 2027 keeps its records.
    await view(request, 2026);
    expect((await activate(request, 2026))).toMatchObject({ activeYear: 2026, viewYear: 2026 });
    expect(await code(await newStudent.get("/api/classroom/student"))).toBe("SCHOOL_YEAR_CLOSED");
    expect((await loginStudent(fresh, newPassword, studentId)).status()).toBe(401);
    expect((await loginStudent(fresh, studentPassword, studentId)).status()).toBe(200);
    expect((await (await fresh.get(`/api/classroom/work/${lessonId}`)).json()).draft.conceptAnswers).toEqual({ algorithm: "clear" });
    expect((await (await fresh.get("/api/classroom/todos")).json()).items).toHaveLength(1);
    expect((await (await fresh.get("/api/classroom/community")).json()).questions.map((item: { id: string }) => item.id)).toEqual([oldQuestion]);
    expect((await (await fresh.get("/api/classroom/schedule")).json()).items).toEqual([oldEvent]);
    expect({ ...(await kept()), work: undefined }).toEqual({ ...snapshot, work: undefined });
    expect((await db.collection("csWork").doc(`${newUid}__${lessonId}`).get()).data()).toMatchObject({ uid: newUid, classId: newClass });
    expect((await db.collection("csQuestions").doc(newQuestion).get()).data()).toMatchObject({ classId: newClass });
    expect((await request.post(`/api/classroom/schedule/${oldClass}`, { headers, data: { revision: 1, items: [] } })).status()).toBe(200);

    // 2027 is a later year again: prepared as before, with the records it got while it operated.
    const back = await kept();
    expect(await (await view(request, 2027)).json()).toMatchObject({ activeYear: 2026, viewYear: 2027 });
    expect((await (await request.get(`/api/classroom/teacher?classId=${newClass}&lessonId=${lessonId}`)).json()).students.map((student: { uid: string }) => student.uid)).toEqual([newUid]);
    expect((await request.post(`/api/classroom/schedule/${newClass}`, { headers, data: { revision: 1, items: [] } })).status()).toBe(200);
    await laterYearLimits();
    expect((await loginStudent(newStudent, newPassword, studentId)).status()).toBe(401);
    expect((await db.collection("csAccounts").doc(newUid).get()).data()).toMatchObject({ disabled: false, mustChangePassword: false });
    expect(await kept()).toEqual(back);
    expect((await (await view(request, 2026)).json()).viewYear).toBe(2026);
  } finally {
    if (cachedTimetable) await timetable.set(cachedTimetable); else await timetable.delete();
    await Promise.all(contexts.map((context) => context.dispose()));
    if (!directory.startsWith(path.resolve("private") + path.sep) || !path.basename(directory).startsWith("school-year-test-")) throw Error("Unsafe cleanup path.");
    await rm(directory, { recursive: true, force: true });
  }
});

test("운영 학년도가 바뀐 것을 아직 모르는 서버도 지금 학년도 학생을 돌려보내지 않음", async ({ request, playwright }) => {
  const [oldStudent, newStudent] = await Promise.all([1, 2].map(() => playwright.request.newContext({ baseURL: "http://localhost:3000" })));
  try {
    await readyTeacher(request);
    await resetStudent(request, studentId);
    expect((await loginStudent(oldStudent, undefined, studentId)).status()).toBe(200);
    expect((await oldStudent.post("/api/auth/password", { headers, data: { password: studentPassword } })).status()).toBe(200);
    await prepare(request); await activate(request, 2027);
    await auth.createUser({ uid: newUid, email: "s-2027-20318@cs-class.invalid", password: initialPassword });
    await db.collection("csAccounts").doc(newUid).set({ uid: newUid, role: "student", studentId, classId: newClass, classIds: [], year: 2027, mustChangePassword: true, temporaryPassword: { hash: passwordDigest(initialPassword), expiresAt: Date.now() + 30 * 60_000 }, disabled: false, authVersion: 0, authBusy: null, session: null });
    expect((await loginStudent(newStudent, initialPassword, studentId)).status()).toBe(200);
    expect((await newStudent.post("/api/auth/password", { headers, data: { password: newPassword } })).status()).toBe(200);
    expect((await newStudent.get("/api/classroom/student")).status()).toBe(200);
    expect(await code(await oldStudent.get("/api/classroom/student"))).toBe("SCHOOL_YEAR_CLOSED");

    // Another server changes the operating year: this one still remembers 2027. The student of the year that now
    // operates is checked against the database instead of being refused on that memory,
    await settings.update({ activeYear: 2026, revision: FieldValue.increment(1) });
    expect((await oldStudent.get("/api/classroom/student")).status()).toBe(200);
    // and what that check read is what this server goes by from then on.
    expect(await code(await newStudent.get("/api/classroom/student"))).toBe("SCHOOL_YEAR_CLOSED");
    expect((await oldStudent.get("/api/classroom/student")).status()).toBe(200);
  } finally { await Promise.all([oldStudent, newStudent].map((context) => context.dispose())); }
});

test("첫 입장 코드와 강사 계정도 운영 학년도만 따름", async ({ request, playwright }) => {
  const contexts = await Promise.all([1, 2].map(() => playwright.request.newContext({ baseURL: "http://localhost:3000" })));
  const [student, instructor] = contexts;
  try {
    await readyTeacher(request);
    await resetStudent(request, studentId);
    const opened = await request.post(`/api/classroom/first-entry/${oldClass}`, { headers, data: { action: "open" } });
    const entryCode = (await opened.json()).code as string;
    expect((await instructor.post("/api/auth/login", { headers, data: { role: "instructor", studentId: "", password: testEnv.CS_TEST_INSTRUCTOR_PASSWORD } })).status()).toBe(200);
    expect((await (await instructor.get("/api/auth/session")).json()).session.classIds).toEqual(["2-10", "2-11"]);
    await prepare(request);
    await activate(request, 2027);
    // The 2026 class's open code names a 2026 account, which no longer signs in.
    expect((await loginStudent(student, entryCode, studentId)).status()).toBe(401);
    expect((await db.collection("csAccounts").doc(oldUid).get()).data()).toMatchObject({ mustChangePassword: true, session: null });
    // An instructor keeps the stored classes of the operating year only: none of 2027 yet.
    expect((await (await instructor.get("/api/auth/session")).json()).session).toMatchObject({ schoolYear: 2027, classIds: [] });
    expect((await instructor.get("/api/classroom/teacher?classId=2-10")).status()).toBe(403);
    await db.collection("csAccounts").doc("instructor").update({ classIds: ["2-10", "2-11", "2027-2-2"] });
    expect((await (await instructor.get("/api/auth/session")).json()).session.classIds).toEqual(["2027-2-2"]);
    expect((await instructor.get("/api/classroom/teacher?classId=2027-2-2")).status()).toBe(200);
    await activate(request, 2026);
    expect((await (await instructor.get("/api/auth/session")).json()).session.classIds).toEqual(["2-10", "2-11"]);
    const entered = await loginStudent(student, entryCode, studentId);
    expect(entered.status()).toBe(200);
  } finally {
    await db.collection("csAccounts").doc("instructor").update({ classIds: ["2-10", "2-11"] });
    await Promise.all(contexts.map((context) => context.dispose()));
  }
});

test("강사 담당 반 API는 교사만 쓰고, 보는 학년도의 반만 바꾸며 다른 학년도 배정을 지킴", async ({ request, playwright }) => {
  const contexts = await Promise.all([1, 2, 3].map(() => playwright.request.newContext({ baseURL: "http://localhost:3000" })));
  const [anonymous, instructor, student] = contexts;
  const stored = async () => (await instructorAccount.get()).data()!.classIds as string[];
  const seen = async () => (await (await instructor.get("/api/auth/session")).json()).session.classIds as string[];
  try {
    await readyTeacher(request);
    expect((await anonymous.get(assignment)).status()).toBe(401);
    expect((await assign(anonymous, 2026, ["2-10", "2-11"], ["2-1"])).status()).toBe(401);
    const teacherClasses = async () => (await db.collection("csAccounts").doc((await auth.getUserByEmail(testEnv.CS_TEACHER_EMAILS)).uid).get()).data()!.classIds as string[];
    const ownClasses = await teacherClasses();
    expect((await instructor.post("/api/auth/login", { headers, data: { role: "instructor", studentId: "", password: testEnv.CS_TEST_INSTRUCTOR_PASSWORD } })).status()).toBe(200);
    await resetStudent(request, studentId);
    expect((await loginStudent(student, undefined, studentId)).status()).toBe(200);
    expect((await student.post("/api/auth/password", { headers, data: { password: studentPassword } })).status()).toBe(200);
    for (const other of [instructor, student]) {
      expect(await code(await other.get(assignment))).toBe("TEACHER_ONLY");
      const response = await assign(other, 2026, ["2-10", "2-11"], ["2-1"]);
      expect(response.status()).toBe(403); expect(await code(response)).toBe("TEACHER_ONLY");
    }

    const first = await (await request.get(assignment)).json();
    expect(first).toMatchObject({ year: 2026, exists: true, assigned: ["2-10", "2-11"] });
    expect(first.classes).toHaveLength(11);
    expect(first.classes[0]).toEqual({ id: "2-1", name: "2학년 1반" });

    const valid = { year: 2026, expected: ["2-10", "2-11"], classIds: ["2-1"] };
    expect((await request.post(assignment, { data: valid })).status()).toBe(403);
    for (const wrong of [{ year: "2026" }, { year: 2025 }, { classIds: "2-1" }, { classIds: [1] }, { classIds: ["2".repeat(21)] }, { classIds: Array.from({ length: 61 }, (_, index) => `x-${index}`) }, { classIds: ["2-1", "2-1"] }, { expected: ["2-10", "2-10"] }, { expected: null }, { extra: 1 }]) {
      expect((await request.post(assignment, { headers, data: { ...valid, ...wrong } })).status(), JSON.stringify(wrong)).toBe(400);
    }
    for (const classIds of [["2-12"], ["2027-2-1"], ["2-1", "3-1"], ["instructor"]]) expect(await code(await assign(request, 2026, valid.expected, classIds)), classIds.join()).toBe("INVALID_CLASS");
    // The screen showed another assignment than the stored one.
    const conflict = await assign(request, 2026, [], ["2-1"]);
    expect(conflict.status()).toBe(409); expect(await code(conflict)).toBe("REVISION_CONFLICT");
    // The year sent is not the one this teacher looks at.
    const moved = await assign(request, 2027, [], []);
    expect(moved.status()).toBe(409); expect(await code(moved)).toBe("YEAR_CHANGED");
    expect(await stored()).toEqual(["2-10", "2-11"]);

    // Saved in class order whatever order was sent, and the instructor's very next request follows.
    expect(await seen()).toEqual(["2-10", "2-11"]);
    const saved = await assign(request, 2026, ["2-11", "2-10"], ["2-3", "2-1"]);
    expect(saved.status()).toBe(200);
    expect((await saved.json()).assigned).toEqual(["2-1", "2-3"]);
    expect(await stored()).toEqual(["2-1", "2-3"]);
    expect(await teacherClasses()).toEqual(ownClasses);
    expect(await seen()).toEqual(["2-1", "2-3"]);
    expect((await instructor.get("/api/classroom/teacher?classId=2-10")).status()).toBe(403);
    expect((await instructor.get("/api/classroom/teacher?classId=2-1")).status()).toBe(200);
    // The same request again, as after a lost answer, changes nothing and is not a conflict.
    expect((await assign(request, 2026, ["2-11", "2-10"], ["2-3", "2-1"])).status()).toBe(200);
    expect(await stored()).toEqual(["2-1", "2-3"]);

    // The next year is assigned before it operates, beside the operating year's classes.
    await prepare(request);
    expect((await view(request, 2027)).status()).toBe(200);
    expect(await (await request.get(assignment)).json()).toEqual({ year: 2027, exists: true, classes: [1, 2, 3].map((classroom) => ({ id: `2027-2-${classroom}`, name: `2학년 ${classroom}반` })), assigned: [] });
    expect(await code(await assign(request, 2026, ["2-1", "2-3"], []))).toBe("YEAR_CHANGED");
    expect(await code(await assign(request, 2027, [], ["2-1"]))).toBe("INVALID_CLASS");
    expect((await assign(request, 2027, [], ["2027-2-3", "2027-2-2"])).status()).toBe(200);
    expect(await stored()).toEqual(["2-1", "2-3", "2027-2-2", "2027-2-3"]);
    expect(await seen()).toEqual(["2-1", "2-3"]);
    expect((await instructor.get("/api/classroom/teacher?classId=2027-2-2")).status()).toBe(403);
    // A class the year loses is hidden at once. It comes back with the class, like a teacher's, until that year's
    // assignment is saved again: a save keeps only what was chosen.
    await prepare(request, 2);
    expect((await (await request.get(assignment)).json()).assigned).toEqual(["2027-2-2"]);
    await prepare(request, 3);
    expect((await (await request.get(assignment)).json()).assigned).toEqual(["2027-2-2", "2027-2-3"]);
    await prepare(request, 2);
    // Saving the choice already shown still drops the class the year lost: the year's whole share is replaced.
    expect(await stored()).toEqual(["2-1", "2-3", "2027-2-2", "2027-2-3"]);
    expect((await assign(request, 2027, ["2027-2-2"], ["2027-2-2"])).status()).toBe(200);
    expect(await stored()).toEqual(["2-1", "2-3", "2027-2-2"]);
    // Two saves from the same assignment: one is told to look again. Only the outcome is checked, which is the same
    // whether the server took them together or one after the other.
    const both = await Promise.all([assign(request, 2027, ["2027-2-2"], ["2027-2-1", "2027-2-2"]), assign(request, 2027, ["2027-2-2"], [])]);
    expect(both.map((response) => response.status()).sort()).toEqual([200, 409]);
    if (both[0].status() !== 200) expect((await assign(request, 2027, [], ["2027-2-1", "2027-2-2"])).status()).toBe(200);
    expect(await stored()).toEqual(["2-1", "2-3", "2027-2-1", "2027-2-2"]);
    await prepare(request, 3);
    expect((await (await request.get(assignment)).json()).assigned).toEqual(["2027-2-1", "2027-2-2"]);
    await prepare(request, 2);

    // Once 2027 operates the instructor has its classes, and 2026 can only be read.
    await activate(request, 2027);
    expect(await seen()).toEqual(["2027-2-1", "2027-2-2"]);
    expect((await instructor.get("/api/classroom/teacher?classId=2027-2-2")).status()).toBe(200);
    expect((await instructor.get("/api/classroom/teacher?classId=2-1")).status()).toBe(403);
    expect((await view(request, 2026)).status()).toBe(200);
    expect(await (await request.get(assignment)).json()).toMatchObject({ year: 2026, assigned: ["2-1", "2-3"] });
    const past = await assign(request, 2026, ["2-1", "2-3"], []);
    expect(past.status()).toBe(403); expect(await code(past)).toBe("YEAR_READ_ONLY");
    expect((await view(request, 2027)).status()).toBe(200);
    expect((await assign(request, 2027, ["2027-2-1", "2027-2-2"], [])).status()).toBe(200);
    expect(await stored()).toEqual(["2-1", "2-3"]);
    expect(await seen()).toEqual([]);

    // Without the instructor account there is nothing to assign, and none is created.
    const account = (await instructorAccount.get()).data()!;
    await instructorAccount.delete();
    try {
      expect(await (await request.get(assignment)).json()).toMatchObject({ year: 2027, exists: false, assigned: [] });
      const missing = await assign(request, 2027, [], ["2027-2-1"]);
      expect(missing.status()).toBe(404); expect(await code(missing)).toBe("INSTRUCTOR_NOT_FOUND");
      expect((await instructorAccount.get()).exists).toBe(false);
    } finally { await instructorAccount.set(account); }
  } finally {
    await instructorAccount.update({ classIds: ["2-10", "2-11"] });
    await Promise.all(contexts.map((context) => context.dispose()));
  }
});

test("설정 화면: 교사가 강사 담당 반을 학년도마다 정하고, 저장 전에는 학년도를 바꾸지 못하며 지난 학년도는 읽기만 함", async ({ page, playwright }) => {
  const instructor = await playwright.request.newContext({ baseURL: "http://localhost:3000" });
  try {
    await readyTeacher(page.request);
    await prepare(page.request);
    expect((await instructor.post("/api/auth/login", { headers, data: { role: "instructor", studentId: "", password: testEnv.CS_TEST_INSTRUCTOR_PASSWORD } })).status()).toBe(200);
    await page.goto("/teacher/settings");
    await expect(page.getByRole("heading", { name: "내 계정과 학년도를 관리해요." })).toBeVisible();
    const panel = page.getByRole("region", { name: "강사 담당 반", exact: true });
    const years = page.getByRole("region", { name: "학년도", exact: true });
    const group = panel.getByRole("group", { name: "2026학년도에서 강사가 맡을 반" });
    await expect(group.getByRole("checkbox")).toHaveCount(11);
    await expect(group.getByRole("checkbox", { checked: true })).toHaveCount(2);
    await expect(group.getByRole("checkbox", { name: "2학년 10반" })).toBeChecked();
    await expect(panel.getByText("저장하면 강사의 다음 조작부터 적용돼요.")).toBeVisible();
    const save = panel.getByRole("button", { name: "담당 반 저장" });
    await expect(save).toHaveAttribute("aria-disabled", "true");
    await expect(panel.getByRole("button", { name: "되돌리기" })).toHaveCount(0);

    // An unsaved choice holds the navigation and the year, and undoing lets both go.
    await group.getByRole("checkbox", { name: "2학년 1반", exact: true }).check();
    await expect(save).toHaveAttribute("aria-disabled", "false");
    await page.getByRole("link", { name: "수행평가" }).click();
    const guard = page.getByText("변경한 내용을 저장하거나 입력을 되돌린 뒤 이동해 주세요.");
    await expect(guard).toBeVisible();
    await years.getByRole("button", { name: "2027학년도 보기" }).click();
    const hold = years.getByText("강사 담당 반에서 바꾼 내용을 저장하거나 되돌린 뒤 학년도를 바꿔 주세요.");
    await expect(hold).toBeVisible();
    await years.getByRole("button", { name: "2027학년도를 운영 학년도로 바꾸기" }).click();
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    await expect(page.getByRole("banner").getByText("2026학년도", { exact: true })).toBeVisible();
    await panel.getByRole("button", { name: "되돌리기" }).click();
    await expect(group.getByRole("checkbox").first()).toBeFocused();
    await expect(hold).toHaveCount(0);
    await expect(guard).toHaveCount(0);
    await expect(group.getByRole("checkbox", { name: "2학년 1반", exact: true })).not.toBeChecked();

    await group.getByRole("checkbox", { name: "2학년 1반", exact: true }).check();
    await group.getByRole("checkbox", { name: "2학년 10반" }).uncheck();
    await save.click();
    await expect(panel.getByRole("status")).toHaveText("2026학년도 강사 담당 반을 2학년 1반, 2학년 11반으로 정했어요.");
    await expect(save).toHaveAttribute("aria-disabled", "true");
    expect((await (await instructor.get("/api/auth/session")).json()).session.classIds).toEqual(["2-1", "2-11"]);

    // Another screen changed the assignment meanwhile: the newest one is fetched before choosing again.
    await instructorAccount.update({ classIds: ["2-5"] });
    await group.getByRole("checkbox", { name: "2학년 2반", exact: true }).check();
    await save.click();
    await expect(panel.getByRole("alert")).toContainText("다른 화면에서 강사 담당 반이 바뀌었어요.");
    await panel.getByRole("button", { name: "최신 배정 불러오기" }).click();
    await expect(group.getByRole("checkbox", { checked: true })).toHaveCount(1);
    await expect(group.getByRole("checkbox", { name: "2학년 5반" })).toBeChecked();
    await expect(panel.getByRole("alert")).toHaveCount(0);
    // Leaving the instructor with no class says so on the button and afterwards.
    await group.getByRole("checkbox", { name: "2학년 5반" }).uncheck();
    await panel.getByRole("button", { name: "담당 반 없이 저장" }).click();
    await expect(panel.getByRole("status")).toHaveText("2026학년도 강사 담당 반을 모두 뺐어요.");
    expect((await instructorAccount.get()).data()!.classIds).toEqual([]);
    await group.getByRole("checkbox", { name: "2학년 10반" }).check();
    await group.getByRole("checkbox", { name: "2학년 11반" }).check();
    await save.click();
    await expect(panel.getByRole("status")).toHaveText("2026학년도 강사 담당 반을 2학년 10반, 2학년 11반으로 정했어요.");

    // The year being prepared gets its own classes, which the instructor sees once it operates.
    await years.getByRole("button", { name: "2027학년도 보기" }).click();
    const next = panel.getByRole("group", { name: "2027학년도에서 강사가 맡을 반" });
    await expect(next.getByRole("checkbox")).toHaveCount(3);
    await expect(next.getByRole("checkbox", { checked: true })).toHaveCount(0);
    await expect(panel.getByText("운영 학년도를 2027학년도로 바꾸면 그때부터 강사가 여기에서 고른 반을 봐요.")).toBeVisible();
    await next.getByRole("checkbox", { name: "2학년 2반" }).check();
    await panel.getByRole("button", { name: "담당 반 저장" }).click();
    await expect(panel.getByRole("status")).toHaveText("2027학년도 강사 담당 반을 2학년 2반으로 정했어요.");
    expect((await instructorAccount.get()).data()!.classIds).toEqual(["2-10", "2-11", "2027-2-2"]);
    expect((await (await instructor.get("/api/auth/session")).json()).session.classIds).toEqual(["2-10", "2-11"]);
    await years.getByRole("button", { name: "2027학년도를 운영 학년도로 바꾸기" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "2027학년도로 바꾸기" }).click();
    await expect(years.getByRole("status")).toHaveText("운영 학년도를 2027학년도로 바꿨어요.");
    expect((await (await instructor.get("/api/auth/session")).json()).session.classIds).toEqual(["2027-2-2"]);
    await expect(next.getByRole("checkbox", { name: "2학년 2반" })).toBeChecked();
    await expect(panel.getByText("저장하면 강사의 다음 조작부터 적용돼요.")).toBeVisible();

    // A past year shows what was assigned as a sentence, with nothing to change.
    await years.getByRole("button", { name: "2026학년도 보기" }).click();
    await expect(panel.getByText("2026학년도에 강사가 맡은 반은 2학년 10반, 2학년 11반이에요. 지난 학년도라서 보기만 할 수 있어요.")).toBeVisible();
    await expect(panel.getByRole("checkbox")).toHaveCount(0);
    await expect(panel.getByRole("button")).toHaveCount(0);
  } finally {
    await instructorAccount.update({ classIds: ["2-10", "2-11"] });
    await instructor.dispose();
  }
});

test("설정 화면: 교사만 학년도를 준비·전환하고, 다음 학년도는 미리 준비하되 로그인 수단은 못 만들고 지난 학년도는 보기만 함", async ({ page }) => {
  await readyTeacher(page.request);
  await page.goto("/teacher/settings");
  await expect(page.getByRole("heading", { name: "내 계정과 학년도를 관리해요." })).toBeVisible();
  const panel = page.getByRole("region", { name: "학년도", exact: true });
  const list = panel.getByRole("list", { name: "학년도 목록" });
  await expect(list.getByRole("listitem")).toHaveText([/2026학년도운영 중보는 중2학년 11개 반 · 번호 27번까지/]);
  await expect(panel.getByRole("button", { name: /2026학년도/ })).toHaveCount(0);

  // A wrong number is named before anything is sent, and an unsaved form holds the navigation.
  await panel.getByRole("textbox", { name: "반 수", exact: true }).fill("21");
  await panel.getByRole("button", { name: "학년도 준비" }).click();
  await expect(panel.getByRole("alert")).toHaveText("반 수는 1부터 20까지 넣을 수 있어요.");
  await expect(panel.getByRole("textbox", { name: "반 수", exact: true })).toBeFocused();
  await expect(panel.getByRole("textbox", { name: "반 수", exact: true })).toHaveAttribute("aria-invalid", "true");
  await expect(panel.getByRole("textbox", { name: "반 수", exact: true })).toHaveAccessibleDescription(/^반 수는 1부터 20까지 넣을 수 있어요\./);
  await page.getByRole("link", { name: "수행평가" }).click();
  const guard = page.getByText("변경한 내용을 저장하거나 입력을 되돌린 뒤 이동해 주세요.");
  await expect(guard).toBeVisible();
  await expect(page).toHaveURL(/\/teacher\/settings/);
  await expect(panel.getByRole("textbox", { name: "학년도", exact: true })).toHaveValue("2027");
  // Typing on takes the notice away, as it does for the nickname and the password.
  await panel.getByRole("textbox", { name: "반 수", exact: true }).fill("3");
  await expect(guard).toHaveCount(0);
  await page.getByRole("link", { name: "수행평가" }).click();
  await expect(guard).toBeVisible();
  await panel.getByRole("button", { name: "학년도 준비" }).click();
  await expect(panel.getByRole("status")).toHaveText("2027학년도 2학년을 3개 반으로 준비했어요.");
  await expect(guard).toHaveCount(0);
  await expect(page.getByRole("banner").getByText("2026학년도", { exact: true })).toBeVisible();
  await expect(list.getByRole("listitem")).toHaveCount(2);
  await expect(list.getByRole("listitem").first()).toContainText("2학년 3개 반 · 번호 30번까지");

  // Changing the class count of a prepared year. Cancelling returns to the button that opened the form.
  await panel.getByRole("button", { name: "2027학년도 2학년 반 수 바꾸기" }).click();
  await panel.getByRole("button", { name: "취소", exact: true }).click();
  await expect(panel.getByRole("button", { name: "2027학년도 2학년 반 수 바꾸기" })).toBeFocused();
  await panel.getByRole("button", { name: "2027학년도 2학년 반 수 바꾸기" }).click();
  await expect(panel.getByRole("textbox", { name: "반 수", exact: true })).toBeFocused();
  await expect(panel.getByRole("textbox", { name: "학년도", exact: true })).toHaveAttribute("readonly", "");
  await panel.getByRole("textbox", { name: "반 수", exact: true }).fill("2");
  await panel.getByRole("button", { name: "반 수 저장" }).click();
  await expect(list.getByRole("listitem").first()).toContainText("2학년 2개 반");

  // Looking at 2027 while 2026 operates: a notice on every teacher screen. Its classes can be prepared,
  // but what a student signs in with waits until the year operates.
  await db.collection("csAccounts").doc("student-2027-20101").set({ uid: "student-2027-20101", role: "student", studentId: "20101", classId: "2027-2-1", classIds: [], year: 2027, mustChangePassword: true, disabled: false, authVersion: 0, authBusy: null, session: null });
  await panel.getByRole("button", { name: "2027학년도 보기" }).click();
  await expect(panel.getByRole("status")).toHaveText("2027학년도를 보고 있어요. 운영 전이라 학생은 아직 로그인할 수 없고, 수업과 일정은 미리 준비할 수 있어요.");
  await expect(panel.getByRole("status")).toBeFocused(); // The pressed button is gone.
  const notice = page.locator("#school-year-notice");
  await expect(notice).toHaveText("2027학년도를 준비하고 있어요. 운영 학년도는 2026학년도라서 이 학년도 학생은 아직 로그인할 수 없어요. 수업과 일정은 미리 준비할 수 있어요.");
  await expect(page.getByRole("banner").getByText("2027학년도", { exact: true })).toBeVisible();
  await expect(list.getByRole("listitem").first()).toContainText("보는 중");
  // Going back replaces the screen, so it waits for unsaved input like any other way out.
  await page.getByRole("textbox", { name: "닉네임" }).fill("저장 전");
  await page.getByRole("button", { name: "운영 학년도로 돌아가기" }).click();
  await expect(guard).toBeVisible();
  await expect(notice).toBeVisible();
  await page.getByRole("button", { name: "되돌리기" }).click();
  await expect(guard).toHaveCount(0);
  await page.getByRole("link", { name: "수업 관리" }).click();
  await expect(page).toHaveURL(/\/teacher\/classes/);
  await expect(notice).toBeVisible();
  await expect(page.getByRole("combobox", { name: "담당 반" })).toContainText("2학년 1반");
  const manage = page.getByRole("button", { name: "수업 관리", exact: true });
  await expect(manage).toBeEnabled();
  await expect(manage).not.toHaveAttribute("aria-describedby", "school-year-notice");
  const preparation = page.getByRole("table", { name: "담당 반 수업 준비" });
  await expect(preparation.getByRole("link", { name: "2학년 1반 설정 열기" })).toBeVisible();
  await expect(preparation).not.toContainText("보기 전용");
  await page.goto("/teacher/students?classId=2027-2-1");
  for (const name of ["첫 입장 열기", "임시 비밀번호 한꺼번에 발급", "20101 비밀번호 초기화"]) {
    const button = page.getByRole("button", { name, exact: true });
    await expect(button).toBeDisabled();
    await expect(button).toHaveAttribute("aria-describedby", "school-year-notice");
  }
  await expect(page.getByRole("button", { name: "20101 명단에서 빼기" })).toBeEnabled();
  await page.getByRole("button", { name: "운영 학년도로 돌아가기" }).click();
  await expect(notice).toHaveCount(0);
  await expect(page.getByRole("combobox", { name: "담당 반" })).toContainText("2학년 1반");

  // Switching the operating year asks first and says what it does to signed-in students.
  await page.getByRole("link", { name: "설정" }).first().click();
  await panel.getByRole("button", { name: "2027학년도를 운영 학년도로 바꾸기" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText("운영 학년도를 2027학년도로 바꿀까요?");
  await expect(dialog).toContainText("접속해 있던 2026학년도 학생은 1분 안에 로그아웃돼요.");
  await expect(dialog.getByRole("button", { name: "취소" })).toBeFocused();
  await dialog.getByRole("button", { name: "취소" }).click();
  expect((await settings.get()).data()!.activeYear).toBe(2026);
  await panel.getByRole("button", { name: "2027학년도를 운영 학년도로 바꾸기" }).click();
  await dialog.getByRole("button", { name: "2027학년도로 바꾸기" }).click();
  await expect(panel.getByRole("status")).toHaveText("운영 학년도를 2027학년도로 바꿨어요.");
  await expect(list.getByRole("listitem").first()).toContainText("운영 중");
  await expect(notice).toHaveCount(0);
  expect((await settings.get()).data()!.activeYear).toBe(2027);
  // The first-entry and password buttons work again now that the year operates.
  await page.goto("/teacher/students?classId=2027-2-1");
  await expect(page.getByRole("button", { name: "20101 비밀번호 초기화" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "첫 입장 열기", exact: true })).toBeEnabled();

  // Looking at 2026 from 2027, a past year: the same notice band says so, and nothing can be changed there.
  await page.getByRole("link", { name: "설정" }).first().click();
  await panel.getByRole("button", { name: "2026학년도 보기" }).click();
  await expect(panel.getByRole("status")).toHaveText("2026학년도를 보고 있어요. 지난 학년도라서 반과 학생 기록은 보기만 할 수 있어요.");
  await expect(notice).toHaveText("2026학년도를 보고 있어요. 지난 학년도라서 반과 학생 기록은 보기만 할 수 있어요. 운영 학년도는 2027학년도예요.");
  await page.getByRole("link", { name: "수업 관리" }).click();
  await expect(page).toHaveURL(/\/teacher\/classes/);
  await expect(manage).toBeDisabled();
  await expect(manage).toHaveAttribute("aria-describedby", "school-year-notice");
  await expect(preparation.getByRole("row", { name: /2학년 1반/ })).toContainText("보기 전용");
  await expect(preparation.getByRole("link")).toHaveCount(0);
  await page.getByRole("button", { name: "운영 학년도로 돌아가기" }).click();
  await expect(notice).toHaveCount(0);
  await expect(manage).toBeEnabled();
  await expect(preparation.getByRole("link", { name: "2학년 1반 설정 열기" })).toBeVisible();
});

test("강사와 학생의 설정 화면에는 학년도와 강사 담당 반이 없음", async ({ page }) => {
  await localOnly(page.request);
  expect((await page.request.post("/api/auth/login", { headers, data: { role: "instructor", studentId: "", password: testEnv.CS_TEST_INSTRUCTOR_PASSWORD } })).status()).toBe(200);
  await page.goto("/teacher/settings");
  await expect(page.getByRole("heading", { name: "내 계정을 관리해요." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "닉네임" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "학년도" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "강사 담당 반" })).toHaveCount(0);
});

test("학생 로그인 화면은 서버와 같이 1~3학년 학번을 받음", async ({ page }) => {
  await page.goto("/login/student");
  const input = page.getByLabel("학번");
  for (const [value, valid] of [["10101", true], ["20101", true], ["30101", true], ["40101", false], ["2010", false]] as const) {
    await input.fill(value);
    expect(await input.evaluate((node: HTMLInputElement) => node.validity.valid), value).toBe(valid);
  }
});

// A class with one listed student and one open regular lesson, put back as it was afterwards.
async function withListedStudent(classId: string, listedId: string, run: () => Promise<void>) {
  const classRef = db.collection("csClasses").doc(classId), account = db.collection("csAccounts").doc(`stale-${listedId}`);
  const original = await classRef.get();
  await classRef.set({ id: classId, name: `2학년 ${classId.split("-")[1]}반`, revision: 0, currentLessonId: regular.id, openedLessonIds: [regular.id] });
  await account.set({ uid: account.id, role: "student", studentId: listedId, classId, classIds: [], mustChangePassword: false, disabled: false, authVersion: 0, authBusy: null, session: null });
  try { await run(); } finally {
    await account.delete();
    if (original.exists) await classRef.set(original.data()!); else await classRef.delete();
  }
}
// The page asks the server who it is every three minutes; this is how a screen left open hears of a change made elsewhere.
const SESSION_CHECK_MS = 3 * 60_000 + 1000;

test("열어 둔 교사 화면: 다른 곳에서 학년도를 바꾸면 그 반의 기록을 비우고 지금 학년도의 반을 다시 읽음", async ({ page }) => {
  test.slow();
  await readyTeacher(page.request);
  await prepare(page.request);
  await withListedStudent(oldClass, "20330", async () => {
    await page.clock.install({ time: new Date() });
    // The menu always puts the class in the address, so that is the screen left open.
    await page.goto(`/teacher/assessment?classId=${oldClass}`);
    await expect(page.getByRole("heading", { level: 1, name: "수행평가 진행률" })).toBeVisible();
    await page.getByRole("button", { name: "진행률 불러오기", exact: true }).click();
    const table = page.getByRole("table", { name: "2학년 3반 수행평가 진행률" });
    await page.getByRole("checkbox", { name: "학번·닉네임 보기" }).check();
    await expect(table.getByRole("rowheader", { name: "20330" })).toBeVisible();
    await expect(page.getByRole("button", { name: "엑셀 내려받기" })).toBeEnabled();

    // Another tab of this browser looks at 2027. This screen follows at its next session check: no 2026 row or
    // download is left under the 2027 heading, and it reads that year's first class (the picker's list is that answer's).
    expect((await view(page.request, 2027)).status()).toBe(200);
    await page.clock.fastForward(SESSION_CHECK_MS);
    await expect(page.getByText("2027학년도", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "수행평가 진도율" })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "담당 반" })).toHaveText("2학년 1반");
    await expect(page.getByRole("table")).toHaveCount(0);
    await expect(page.getByText("20330")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "엑셀 내려받기" })).toHaveCount(0);
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
    // The address follows as it does for a picked class, so a reload opens the same class.
    await expect(page).toHaveURL(/\/teacher\/assessment\?classId=2027-2-1$/);

    // Back in 2026 it moves the same way: to a class of that year, with nothing of the class before brought back.
    expect((await view(page.request, 2026)).status()).toBe(200);
    await page.clock.fastForward(SESSION_CHECK_MS);
    await expect(page.getByText("2026학년도", { exact: true })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "담당 반" })).toHaveText("2학년 1반");
    await expect(page).toHaveURL(/\/teacher\/assessment\?classId=2-1$/);
    await expect(page.getByRole("heading", { level: 1, name: "수행평가 진행률" })).toBeVisible();
    await expect(page.getByRole("button", { name: "진행률 불러오기", exact: true })).toBeVisible();
    await expect(page.getByRole("table")).toHaveCount(0);

    // The student list shares the class choice, here across the change of the operating year.
    await page.goto(`/teacher/students?classId=${oldClass}`);
    await expect(page.getByText("20330").first()).toBeVisible();
    await activate(page.request, 2027);
    await page.clock.fastForward(SESSION_CHECK_MS);
    await expect(page.getByText("2027학년도", { exact: true })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "담당 반" })).toHaveText("2학년 1반");
    await expect(page.getByText("20330")).toHaveCount(0);
  });
});

test("담당이 아닌 반의 주소로 들어온 강사는 모든 화면에서 자기 반을 골라 이어감", async ({ page }) => {
  await instructorAccount.update({ classIds: ["2-10", "2-11"] });
  expect((await page.request.post("/api/auth/login", { headers, data: { role: "instructor", studentId: "", password: testEnv.CS_TEST_INSTRUCTOR_PASSWORD } })).status()).toBe(200);
  for (const path of ["", "/classes", "/students", "/assessment", "/schedule", "/community"]) await test.step(path || "대시보드", async () => {
    await page.goto(`/teacher${path}?classId=2-1`);
    await expect(page.getByRole("main").getByRole("alert").first()).toBeVisible();
    const picker = page.getByRole("combobox", { name: "담당 반" });
    await expect(picker).toHaveText("2학년 1반");
    await picker.click();
    await page.getByRole("option", { name: "2학년 11반" }).click();
    await expect(page).toHaveURL(/classId=2-11/);
    await expect(picker).toHaveText("2학년 11반");
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  });
});

test("열어 둔 강사 화면: 보던 반이 담당에서 빠지면 그 반의 기록을 비우고 남은 담당 반을 보여 줌", async ({ page, playwright }) => {
  test.slow();
  const teacher = await playwright.request.newContext({ baseURL: "http://localhost:3000" });
  try {
    await readyTeacher(teacher);
    await instructorAccount.update({ classIds: ["2-10", "2-11"] });
    expect((await page.request.post("/api/auth/login", { headers, data: { role: "instructor", studentId: "", password: testEnv.CS_TEST_INSTRUCTOR_PASSWORD } })).status()).toBe(200);
    await withListedStudent("2-11", "21130", async () => {
      await page.clock.install({ time: new Date() });
      await page.goto("/teacher/students?classId=2-11");
      await expect(page.getByRole("combobox", { name: "담당 반" })).toHaveText("2학년 11반");
      await expect(page.getByText("21130").first()).toBeVisible();

      expect((await assign(teacher, 2026, ["2-10", "2-11"], ["2-10"])).status()).toBe(200);
      await page.clock.fastForward(SESSION_CHECK_MS);
      await expect(page.getByRole("combobox", { name: "담당 반" })).toHaveText("2학년 10반");
      await expect(page).toHaveURL(/\/teacher\/students\?classId=2-10$/);
      await expect(page.getByText("21130")).toHaveCount(0);
      await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);

      // With no class left there is nothing to move to.
      expect((await assign(teacher, 2026, ["2-10"], [])).status()).toBe(200);
      await page.clock.fastForward(SESSION_CHECK_MS);
      await expect(page.getByRole("heading", { name: "아직 담당 반이 없어요." })).toBeVisible();
    });
  } finally {
    await instructorAccount.update({ classIds: ["2-10", "2-11"] });
    await teacher.dispose();
  }
});
