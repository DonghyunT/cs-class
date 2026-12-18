import "server-only";
import { z } from "zod";
import { FieldValue } from "firebase-admin/firestore";
import { classIdFor, classIdsFor, classLabel, LEGACY_YEAR, SCHOOL_YEAR_COUNT_LIMIT, SCHOOL_YEAR_LIMITS, schoolYear, studentIdFor, studentYear, withYearClasses, type SchoolSettings } from "../classroom/school-year.mjs";
import type { ClassSettings, InstructorClasses, SchoolYears } from "../classroom/types";
import { authorized, authorizedRead, identity, requireWritableYear, type Account, type Member } from "./auth";
import { admin } from "./firebase";
import { requireCondition } from "./errors";
import { revisionSchema } from "./learning";
import { rememberSettings, schoolSettings, settingsRef } from "./school-year";

const range = ([low, high]: readonly number[]) => z.number().int().min(low).max(high);
const yearSchema = range(SCHOOL_YEAR_LIMITS.year);
const saveSchema = z.object({ revision: revisionSchema, year: yearSchema, grade: range(SCHOOL_YEAR_LIMITS.grade), classCount: range(SCHOOL_YEAR_LIMITS.classCount), maxNumber: range(SCHOOL_YEAR_LIMITS.maxNumber) }).strict();
const activateSchema = z.object({ revision: revisionSchema, year: yearSchema }).strict();
const viewSchema = z.object({ year: yearSchema }).strict();

// Only the teacher manages school years; an instructor works in the operating year alone.
function requireTeacher(account: Member, message = "학년도는 선생님 계정으로 관리해요.") {
  requireCondition(account.role === "teacher", 403, "TEACHER_ONLY", message);
}
function listing(settings: SchoolSettings, account: Member): SchoolYears {
  return {
    revision: settings.revision, activeYear: settings.activeYear, viewYear: account.schoolYear,
    years: Object.keys(settings.years).map(Number).sort((a, b) => b - a).map((year) => ({
      year, locked: year === LEGACY_YEAR,
      grades: Object.entries(settings.years[year].grades).map(([grade, classes]) => ({ grade: Number(grade), ...classes })).sort((a, b) => a.grade - b.grade),
    })),
  };
}
function requireRevision(settings: SchoolSettings, revision: number) {
  requireCondition(settings.revision === revision, 409, "REVISION_CONFLICT", "다른 화면에서 학년도 설정이 바뀌었어요. 최신 설정을 확인한 뒤 다시 시도해 주세요.");
}

export async function readSchoolYears(): Promise<SchoolYears> {
  return authorizedRead(await identity(), async (tx, account) => {
    requireTeacher(account);
    return listing(await schoolSettings(tx), account);
  });
}

// Adds a school year's grade or changes its class count and number limit, creates the classes it lacks and gives
// the grade's classes to every teacher. A class or a number that an account still has cannot be taken away. Classes are only ever created, never rewritten, so raising the count keeps
// what the existing classes hold. An instructor's classes are assigned separately.
export async function saveSchoolYear(payload: unknown): Promise<SchoolYears> {
  const input = saveSchema.parse(payload);
  requireCondition(input.year !== LEGACY_YEAR, 400, "YEAR_LOCKED", `${LEGACY_YEAR}학년도 설정은 바꿀 수 없어요.`);
  const { db } = admin();
  const result = await authorized(await identity(), async (tx, account) => {
    requireTeacher(account);
    const settings = await schoolSettings(tx);
    const previous = schoolYear(settings, input.year), before = previous?.grades[input.grade];
    const next: SchoolSettings = { revision: settings.revision + 1, activeYear: settings.activeYear, years: { ...settings.years, [input.year]: { grades: { ...previous?.grades, [input.grade]: { classCount: input.classCount, maxNumber: input.maxNumber } } } } };
    const classes = await tx.getAll(...Array.from({ length: input.classCount }, (_, index) => db.collection("csClasses").doc(classIdFor(input.year, input.grade, index + 1))));
    const same = before?.classCount === input.classCount && before.maxNumber === input.maxNumber && classes.every((snapshot) => snapshot.exists);
    // A lost acknowledgement can be retried: what is already saved saves nothing and keeps the revision.
    if (same) return { settings, account };
    requireRevision(settings, input.revision);
    requireCondition(previous || Object.keys(settings.years).length < SCHOOL_YEAR_COUNT_LIMIT, 400, "YEAR_LIMIT", `학년도는 ${SCHOOL_YEAR_COUNT_LIMIT}개까지 둘 수 있어요.`);
    // A class leaves the year only while no account belongs to it, counting students taken off the class list.
    for (let classroom = input.classCount + 1; classroom <= (before?.classCount ?? 0); classroom++) {
      const members = await tx.get(db.collection("csAccounts").where("classId", "==", classIdFor(input.year, input.grade, classroom)).limit(1));
      requireCondition(members.empty, 409, "CLASS_IN_USE", `${input.grade}학년 ${classroom}반에 등록된 학생 계정이 있어 반 수를 줄일 수 없어요.`);
    }
    // The same holds for a number: the roster script refuses a year whose accounts no longer fit its settings.
    // Other years' accounts share the numbers, so the year is told apart after the read.
    for (let classroom = 1; before && input.maxNumber < before.maxNumber && classroom <= Math.min(input.classCount, before.classCount); classroom++) {
      const numbered = await tx.get(db.collection("csAccounts").where("studentId", ">=", studentIdFor(input.grade, classroom, input.maxNumber + 1)).where("studentId", "<=", studentIdFor(input.grade, classroom, before.maxNumber)));
      requireCondition(!numbered.docs.some((account) => studentYear(account.data()) === input.year), 409, "NUMBER_IN_USE", `${input.grade}학년 ${classroom}반에 ${input.maxNumber}번보다 뒤 번호의 학생 계정이 있어 마지막 번호를 줄일 수 없어요.`);
    }
    const teachers = await tx.get(db.collection("csAccounts").where("role", "==", "teacher"));
    for (const teacher of teachers.docs) tx.update(teacher.ref, { classIds: FieldValue.arrayUnion(...classes.map((snapshot) => snapshot.id)) });
    for (const snapshot of classes) {
      if (!snapshot.exists) tx.create(snapshot.ref, { id: snapshot.id, name: classLabel(snapshot.id), currentLessonId: null, openedLessonIds: [], revision: 0 } satisfies ClassSettings);
    }
    tx.set(settingsRef(), next);
    return { settings: next, account };
  });
  rememberSettings(result.settings);
  return listing(result.settings, result.account);
}

// Changes which school year's students can sign in. Records of every year stay where they are, so it can be changed back.
export async function activateSchoolYear(payload: unknown): Promise<SchoolYears> {
  const input = activateSchema.parse(payload);
  const { db } = admin();
  const result = await authorized(await identity(), async (tx, account) => {
    requireTeacher(account);
    const settings = await schoolSettings(tx), config = schoolYear(settings, input.year);
    requireCondition(config, 404, "YEAR_NOT_FOUND", "준비되지 않은 학년도예요.");
    const ref = db.collection("csAccounts").doc(account.uid);
    if (settings.activeYear === input.year) {
      // The teacher who changes the year looks at it afterwards, also when a retry finds it already changed.
      if (account.viewYear !== undefined) tx.update(ref, { viewYear: FieldValue.delete() });
      return { settings, account: { ...account, schoolYear: input.year } };
    }
    requireRevision(settings, input.revision);
    const classes = await tx.getAll(...classIdsFor(input.year, config).map((id) => db.collection("csClasses").doc(id)));
    requireCondition(classes.every((snapshot) => snapshot.exists), 409, "CLASS_NOT_FOUND", "이 학년도의 반이 아직 모두 준비되지 않았어요. 학년도 설정을 다시 저장해 주세요.");
    const next: SchoolSettings = { ...settings, revision: settings.revision + 1, activeYear: input.year };
    tx.set(settingsRef(), next);
    if (account.viewYear !== undefined) tx.update(ref, { viewYear: FieldValue.delete() });
    return { settings: next, account: { ...account, schoolYear: input.year } };
  });
  rememberSettings(result.settings);
  return listing(result.settings, result.account);
}

// Chooses the school year this teacher looks at. A past year is read-only and a later one can be prepared (see authorized).
export async function viewSchoolYear(payload: unknown): Promise<SchoolYears> {
  const input = viewSchema.parse(payload);
  return authorized(await identity(), async (tx, account) => {
    requireTeacher(account);
    const settings = await schoolSettings(tx);
    requireCondition(schoolYear(settings, input.year), 404, "YEAR_NOT_FOUND", "준비되지 않은 학년도예요.");
    tx.update(admin().db.collection("csAccounts").doc(account.uid), { viewYear: input.year === settings.activeYear ? FieldValue.delete() : input.year });
    return listing(settings, { ...account, schoolYear: input.year });
  });
}

// The one instructor account signs in with the staff password (see loginPassword).
const INSTRUCTOR_UID = "instructor";
const instructorOnly = "강사 담당 반은 선생님 계정으로 정해요.";
const classList = z.array(z.string().max(20)).max(SCHOOL_YEAR_LIMITS.grade[1] * SCHOOL_YEAR_LIMITS.classCount[1]).refine((ids) => new Set(ids).size === ids.length);
const instructorSchema = z.object({ year: yearSchema, expected: classList, classIds: classList }).strict();
const instructorRef = () => admin().db.collection("csAccounts").doc(INSTRUCTOR_UID);
// The classes of the year the teacher looks at, and which of them the instructor holds.
function instructorClasses(settings: SchoolSettings, year: number, stored: Account | undefined): InstructorClasses {
  const classes = classIdsFor(year, schoolYear(settings, year)!), exists = stored?.role === "instructor";
  return { year, exists, classes: classes.map((id) => ({ id, name: classLabel(id) })), assigned: exists ? classes.filter((id) => stored.classIds.includes(id)) : [] };
}
export async function readInstructorClasses(): Promise<InstructorClasses> {
  return authorizedRead(await identity(), async (tx, account) => {
    requireTeacher(account, instructorOnly);
    return instructorClasses(await schoolSettings(tx), account.schoolYear, (await tx.get(instructorRef())).data() as Account | undefined);
  });
}
// Gives the instructor the chosen classes of the school year the teacher looks at; the instructor's classes of
// other years stay as stored. The account has no revision, so `expected` (the assignment the screen showed) stands in
// for one.
export async function saveInstructorClasses(payload: unknown): Promise<InstructorClasses> {
  const input = instructorSchema.parse(payload);
  return authorized(await identity(), async (tx, account) => {
    requireTeacher(account, instructorOnly);
    requireWritableYear(account);
    requireCondition(account.schoolYear === input.year, 409, "YEAR_CHANGED", "보는 학년도가 바뀌었어요. 최신 배정을 불러온 뒤 다시 정해 주세요.");
    const settings = await schoolSettings(tx), classes = classIdsFor(input.year, schoolYear(settings, input.year)!);
    requireCondition(input.classIds.every((id) => classes.includes(id)), 400, "INVALID_CLASS", "이 학년도에 있는 반만 고를 수 있어요.");
    const stored = (await tx.get(instructorRef())).data() as Account | undefined;
    requireCondition(stored?.role === "instructor", 404, "INSTRUCTOR_NOT_FOUND", "강사 계정이 아직 없어요.");
    const held = (ids: readonly string[]) => classes.filter((id) => ids.includes(id)).join();
    const classIds = withYearClasses(stored.classIds, input.year, classes.filter((id) => input.classIds.includes(id)));
    // A lost acknowledgement can be retried: what is already stored saves nothing. A class the year lost that is still
    // stored is not "already stored", so the same choice then writes once and drops it.
    if (classIds.join() === stored.classIds.join()) return instructorClasses(settings, input.year, stored);
    requireCondition(held(stored.classIds) === held(input.expected), 409, "REVISION_CONFLICT", "다른 화면에서 강사 담당 반이 바뀌었어요. 최신 배정을 불러온 뒤 다시 정해 주세요.");
    tx.update(instructorRef(), { classIds });
    return instructorClasses(settings, input.year, { ...stored, classIds });
  });
}
