import "server-only";
import { z } from "zod";
import { FieldPath, type Transaction } from "firebase-admin/firestore";
import { assessmentLessons } from "../classroom/assessment-items";
import { RELEASED_LESSONS, findLesson, lessonsFor } from "../classroom/catalog";
import { curriculumFor, curriculumOfClass, regularIdsOf, termOn, yearOfClass, type Curriculum } from "../classroom/curriculum";
import { dropStaleAnswers, emptyWork, practiceMatches, progressForItems, type ProgressItems, studentWorkSummary, submissionTimes } from "../classroom/progress";
import { isLessonMission, missionsFor, programmingProjectMatches } from "../classroom/programming-entry";
import type { AssessmentScales, ClassSettings, ExcusedAbsences, ExcusedLesson, ExcusedLogEntry, Lesson, StudentDashboard, StudentWorkSummary, TeacherAssessment, TeacherDashboard, Work, WorkSummary } from "../classroom/types";
import { EXCUSED_LOG_LIMIT, EXCUSED_MEMO_LIMIT, EXCUSED_REASONS, SCALE_LIMITS } from "../classroom/assessment";
import { isTrialStudentId, LEGACY_YEAR, SCHOOL_YEAR_LIMITS } from "../classroom/school-year.mjs";
import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { basicReviewCheck } from "../classroom/review/project";
import { admin } from "./firebase";
import { authorized, authorizedRead, identity, requireWritableYear, type Account } from "./auth";
import { requireCondition } from "./errors";
import { actionSchema, applyAction, draftSchema, revisionSchema, validateDraft } from "./learning";
import { reviewMissionIds, sameReviewProject } from "../classroom/review/project";
import { verifyCommands } from "./review-proof";

type StoredWork = Work & { uid: string; classId: string };
export function workRef(uid: string, lessonId: string) { return admin().db.collection("csWork").doc(`${uid}__${lessonId}`); }
export function toWork(data: StoredWork | undefined, lessonId: string): Work {
  const lesson = findLesson(lessonId)!;
  if (!data) return emptyWork(lesson);
  // A mission that left the lesson opens as the first current one; its saved project stays.
  const programming = data.draft.programming;
  const draft = programming && !isLessonMission(lessonId, programming.mission) ? { ...data.draft, programming: { ...programming, mission: missionsFor(lessonId)[0].id } } : data.draft;
  return dropStaleAnswers(lesson, { lessonId: data.lessonId, revision: data.revision, draft, conceptSolved: data.conceptSolved, conceptFeedback: data.conceptFeedback, quizSolved: data.quizSolved, quizRound: data.quizRound, quizRoundIds: data.quizRoundIds, quizRoundGraded: data.quizRoundGraded, quizFeedback: data.quizFeedback, validation: data.validation, submission: data.submission, updatedAt: data.updatedAt, ...(data.missions ? { missions: data.missions } : {}), ...(data.review ? { review: data.review } : {}), ...(data.lastReviewDecision ? { lastReviewDecision: data.lastReviewDecision } : {}), ...(data.aiReview ? { aiReview: data.aiReview } : {}) });
}
export async function studentClass(tx: Transaction, account: Account) {
  requireCondition(account.role === "student" && account.classId, 403, "FORBIDDEN", "학생 계정으로 입장해 주세요.");
  const classroom = (await tx.get(admin().db.collection("csClasses").doc(account.classId))).data() as ClassSettings | undefined;
  requireCondition(classroom, 404, "CLASS_NOT_FOUND", "아직 반이 준비되지 않았어요. 선생님께 알려 주세요.");
  openLessons.set(account.classId, { ids: classroom.openedLessonIds, at: Date.now() });
  return classroom;
}
// Every save and work read checks that the lesson is open, which cost a class read each time. This server's last read
// of the class may allow one for 30 seconds; a refusal always reads again, so only a lesson closed on another server
// stays open here that long.
const OPEN_LESSONS_MS = 30_000;
const openLessons = new Map<string, { ids: string[]; at: number }>();
async function requireOpenLesson(tx: Transaction, account: Account, lessonId: string) {
  requireCondition(account.role === "student" && account.classId, 403, "FORBIDDEN", "학생 계정으로 입장해 주세요.");
  const known = openLessons.get(account.classId);
  if (known && Date.now() - known.at < OPEN_LESSONS_MS && known.ids.includes(lessonId)) return;
  requireCondition((await studentClass(tx, account)).openedLessonIds.includes(lessonId), 403, "LESSON_CLOSED", "우리 반에 아직 열리지 않은 수업이에요.");
}
export async function studentDashboard(): Promise<StudentDashboard> {
  return authorizedRead(await identity(), async (tx, account) => {
    const classroom = await studentClass(tx, account);
    const curriculum = curriculumOfClass(classroom.id);
    const lessons = lessonsFor(curriculum).filter((lesson) => classroom.openedLessonIds.includes(lesson.id));
    const work: Record<string, StudentWorkSummary> = {};
    // Only what dashboard cards, badges and resume labels read: a work document's drafts alone can reach 160KB.
    const snapshots = lessons.length ? await tx.getAll(...lessons.map((lesson) => workRef(account.uid, lesson.id)), { fieldMask: studentDashboardFieldPaths(lessons) }) : [];
    lessons.forEach((lesson, index) => { work[lesson.id] = studentWorkSummary(lesson, snapshots[index].data() as Partial<StoredWork> | undefined); });
    // The term is told by this server's clock in Korean time, so a wrong clock on a student's device changes nothing.
    const today = new Date(Date.now() + 9 * 60 * 60_000).toISOString().slice(0, 10);
    return { classroom, lessons, work, curriculum: curriculum.id, term: termOn(yearOfClass(classroom.id), today) };
  });
}
export async function studentClassroom(): Promise<Pick<StudentDashboard, "classroom" | "lessons" | "curriculum">> {
  return authorizedRead(await identity(), async (tx, account) => {
    const classroom = await studentClass(tx, account);
    const curriculum = curriculumOfClass(classroom.id);
    return { classroom, lessons: lessonsFor(curriculum).filter(lesson => classroom.openedLessonIds.includes(lesson.id)), curriculum: curriculum.id };
  });
}
export async function getWork(lessonId: string) {
  requireCondition(findLesson(lessonId), 404, "NOT_FOUND", "수업을 찾을 수 없어요.");
  return authorizedRead(await identity(), async (tx, account) => {
    await requireOpenLesson(tx, account, lessonId);
    return toWork((await tx.get(workRef(account.uid, lessonId))).data() as StoredWork | undefined, lessonId);
  });
}
export async function mutateWork(lessonId: string, payload: unknown, actionRequest: boolean) {
  const lesson = findLesson(lessonId); requireCondition(lesson, 404, "NOT_FOUND", "수업을 찾을 수 없어요.");
  const save = actionRequest ? null : z.object({ revision: revisionSchema, draft: draftSchema, supersedePending: z.literal(true).optional() }).strict().parse(payload);
  const act = actionRequest ? z.object({ revision: revisionSchema, action: actionSchema }).strict().parse(payload) : null;
  if (save) save.draft = validateDraft(save.draft, lesson);
  // Checked before the idempotent submit reply below, so a retired mission cannot be re-submitted.
  const missionId = act && "missionId" in act.action ? act.action.missionId : undefined;
  if (lesson.practice.type === "programming" && missionId) requireCondition(isLessonMission(lesson.id, missionId), 400, "MISSION_REQUIRED", "확인할 미션을 선택해 주세요.");
  return authorized(await identity(), async (tx, account) => {
    await requireOpenLesson(tx, account, lessonId);
    const ref = workRef(account.uid, lessonId);
    const previous = toWork((await tx.get(ref)).data() as StoredWork | undefined, lessonId);
    const project = save?.draft.reviewProject ?? previous.draft.reviewProject;
    if (project?.type === "sandwich") verifyCommands(account.uid, project);
    // Claim the old revision even on undo so a late first POST cannot overwrite it.
    // If that POST already won, identical drafts still need no second write.
    const claimRevision = save?.supersedePending && save.revision === previous.revision;
    if (save && !claimRevision && isDeepStrictEqual(
      { ...save.draft, entryProject: save.draft.entryProject ?? null },
      { ...previous.draft, entryProject: previous.draft.entryProject ?? null },
    )) return previous;
    if (act?.action.type === "submit-practice" && previous.submission && previous.validation?.passed && practiceMatches(previous.draft, previous.validation) && practiceMatches(previous.draft, previous.submission)) return previous;
    if (act?.action.type === "submit-practice" && lesson.practice.type === "worksheet" && !act.action.missionId && previous.submission && practiceMatches(previous.draft, previous.submission)) return previous;
    if (act?.action.type === "submit-practice" && act.action.missionId) {
      const mission = previous.missions?.[act.action.missionId];
      if (mission?.submission && mission.validation?.passed && (lesson.practice.type === "flowchart" ? sameReviewProject(previous.draft.reviewProject, mission.submission.reviewProject, act.action.missionId) && sameReviewProject(mission.validation.reviewProject, mission.submission.reviewProject, act.action.missionId) : programmingProjectMatches(previous.draft.programming?.projects[act.action.missionId], mission.submission.entryProject) && programmingProjectMatches(mission.validation.entryProject, mission.submission.entryProject))) return previous;
    }
    requireCondition(previous.revision === (save?.revision ?? act?.revision), 409, "REVISION_CONFLICT", "다른 탭에서 작업이 바뀌었어요. 현재 내용을 보관한 뒤 최신 기록을 확인해 주세요.");
    let next: Work;
    if (save) {
      next = { ...previous, draft: save.draft, revision: previous.revision + 1, updatedAt: Date.now(), validation: practiceMatches(save.draft, previous.validation) ? previous.validation : null };
      next.conceptFeedback = { ...previous.conceptFeedback };
      if (previous.missions) next.missions = Object.fromEntries(Object.entries(previous.missions).map(([id, record]) => [id, { ...record, validation: (lesson.practice.type === "flowchart" ? sameReviewProject(save.draft.reviewProject, record.validation?.reviewProject, id) : programmingProjectMatches(save.draft.programming?.projects[id], record.validation?.entryProject)) ? record.validation : null }]));
      for (const id of Object.keys(next.conceptFeedback)) {
        if (previous.draft.conceptAnswers[id] !== save.draft.conceptAnswers[id]) delete next.conceptFeedback[id];
      }
    } else next = applyAction(previous, act!.action, lesson);
    tx.set(ref, { ...next, uid: account.uid, classId: account.classId });
    return next;
  });
}
export async function teacherDashboard(classId?: string, lessonId?: string): Promise<TeacherDashboard> {
  return authorizedRead(await identity(), async (tx, account) => {
    requireCondition(account.role !== "student", 403, "FORBIDDEN", "선생님 계정으로 입장해 주세요.");
    const selectedClassId = classId ?? account.classIds[0];
    requireCondition(account.classIds.includes(selectedClassId), 403, "FORBIDDEN", "담당 반만 확인할 수 있어요.");
    const classSnapshots = await tx.getAll(...account.classIds.map((id) => admin().db.collection("csClasses").doc(id)));
    const classrooms = classSnapshots.map((snap) => snap.data() as ClassSettings | undefined).filter((value): value is ClassSettings => !!value);
    const classroom = classrooms.find((c) => c.id === selectedClassId);
    requireCondition(classroom, 404, "CLASS_NOT_FOUND", "아직 준비되지 않은 반이에요.");
    const curriculum = curriculumOfClass(classroom.id), lessons = lessonsFor(curriculum), listed = lessons.map((lesson) => lesson.id);
    // The default lesson is the first open one: in the order the lessons were opened where the dashboard lists lessons
    // (2026, as it always was), in course order where it lists courses.
    const openedReleased = curriculum.layout === "courses" ? listed.filter((id) => classroom.openedLessonIds.includes(id)) : classroom.openedLessonIds.filter((id) => listed.includes(id));
    // A lesson can be closed after a link to it was made, so fall back to the default lesson instead of failing.
    const selectedLessonId = lessonId && classroom.openedLessonIds.includes(lessonId) ? lessonId : classroom.currentLessonId && openedReleased.includes(classroom.currentLessonId) ? classroom.currentLessonId : openedReleased[0] ?? null;
    const roster = await tx.get(admin().db.collection("csAccounts").where("classId", "==", selectedClassId));
    const accounts = roster.docs.map((doc) => doc.data() as Account).filter((student): student is Account & { studentId: string } => student.role === "student" && !!student.studentId);
    // An account still mid-registration (disabled and busy) is neither listed nor taken off the list.
    const offList = accounts.filter((student) => student.disabled ? !student.authBusy : isTrialStudentId(student.studentId))
      .map((student) => ({ uid: student.uid, studentId: student.studentId, ...(student.nickname ? { nickname: student.nickname } : {}), kind: student.disabled ? "removed" as const : "trial" as const }))
      .sort((a, b) => a.studentId.localeCompare(b.studentId));
    const students = accounts.filter((student) => !student.disabled && !isTrialStudentId(student.studentId));
    const workSnapshots = selectedLessonId && students.length ? await tx.getAll(...students.map((student) => workRef(student.uid, selectedLessonId))) : [];
    const records = students.map((student, index) => ({ uid: student.uid, studentId: student.studentId, ...(student.nickname ? { nickname: student.nickname } : {}), lastActiveAt: student.session?.lastActivityAt ?? null, mustChangePassword: student.mustChangePassword, ...(student.mustChangePassword && student.temporaryPassword ? { temporaryExpiresAt: student.temporaryPassword.expiresAt } : {}), work: selectedLessonId ? workSummary(toWork(workSnapshots[index].data() as StoredWork | undefined, selectedLessonId)) : null }));
    records.sort((a, b) => a.studentId.localeCompare(b.studentId));
    return { classrooms, lessons, classroom, selectedLessonId, students: records, checkedAt: Date.now(), offList, curriculum: curriculum.id };
  });
}
function addMissionSubmissionPaths(paths: Map<string, string | FieldPath>, lessons: readonly Lesson[]) {
  for (const lesson of lessons) {
    const missionIds = lesson.practice.type === "programming"
      ? missionsFor(lesson.id).map((mission) => mission.id)
      : lesson.practice.type === "flowchart" ? reviewMissionIds : [];
    for (const id of missionIds) paths.set(`missions/${id}`, new FieldPath("missions", id, "submission", "id"));
  }
}
export function studentDashboardFieldPaths(lessons: readonly Lesson[]): (string | FieldPath)[] {
  const paths = new Map<string, string | FieldPath>([
    ["lessonId", "lessonId"],
    ["revision", "revision"],
    ["conceptSolved", "conceptSolved"],
    ["quizSolved", "quizSolved"],
    ["quizRound", "quizRound"],
    ["updatedAt", "updatedAt"],
    ["draft.stage", new FieldPath("draft", "stage")],
    ["draft.programming.mission", new FieldPath("draft", "programming", "mission")],
    ["draft.programming.reflection", new FieldPath("draft", "programming", "reflection")],
    ["validation.passed", new FieldPath("validation", "passed")],
    ["submission.id", new FieldPath("submission", "id")],
  ]);
  addMissionSubmissionPaths(paths, lessons);
  return [...paths.values()];
}
// The fields of a work document that progressFor reads for these lessons: the answers solved, the one submission, and
// the submission of each mission a programming or flowchart practice counts.
export function progressFieldPaths(lessons: readonly ProgressItems[]): (string | FieldPath)[] {
  const paths = new Map<string, string | FieldPath>([["conceptSolved", "conceptSolved"], ["quizSolved", "quizSolved"], ["submission.id", "submission.id"]]);
  for (const { practice } of lessons) {
    if (typeof practice === "string") continue;
    for (const id of practice) paths.set(`missions/${id}`, new FieldPath("missions", id, "submission", "id"));
  }
  return [...paths.values()];
}
const EMPTY_SCALES: AssessmentScales = { revision: 0, courses: {} };
function scalesRef(year: number) { return admin().db.collection("csAssessmentScales").doc(String(year)); }
function fixedScales(curriculum: Curriculum): AssessmentScales {
  return { revision: 0, courses: Object.fromEntries(curriculum.courses.flatMap((course) => course.scale ? [[course.id, { max: course.scale.max, step: course.scale.step, deduct: course.scale.deduct ?? 2, floor: course.scale.floor }]] : [])) };
}
export async function teacherAssessment(classId?: string, lessonsParam?: string): Promise<TeacherAssessment> {
  const lessonIds = lessonsParam === undefined ? null : [...new Set(lessonsParam.split(","))];
  requireCondition(!lessonIds || lessonIds.length <= 60, 400, "INVALID_LESSON", "평가할 정규 수업을 골라 주세요.");
  const { classrooms, classroom, scales } = await authorizedRead(await identity(), async (tx, account) => {
    requireCondition(account.role !== "student", 403, "FORBIDDEN", "선생님 계정으로 입장해 주세요.");
    const selectedClassId = classId ?? account.classIds[0];
    requireCondition(account.classIds.includes(selectedClassId), 403, "FORBIDDEN", "담당 반만 확인할 수 있어요.");
    const classrooms = (await tx.getAll(...account.classIds.map((id) => admin().db.collection("csClasses").doc(id)))).map((snap) => snap.data() as ClassSettings | undefined).filter((value): value is ClassSettings => !!value);
    const classroom = classrooms.find((c) => c.id === selectedClassId);
    requireCondition(classroom, 404, "CLASS_NOT_FOUND", "아직 준비되지 않은 반이에요.");
    const year = yearOfClass(classroom.id), curriculum = curriculumFor(year);
    const scales = curriculum.id === "2026" ? fixedScales(curriculum) : ((await tx.get(scalesRef(year))).data() as AssessmentScales | undefined ?? EMPTY_SCALES);
    return { classrooms, classroom, scales };
  });
  // Which lessons are regular is the choice of the class's school year: a review of 2026 is a regular lesson of 2027.
  const curriculum = curriculumOfClass(classroom.id), regularIds = regularIdsOf(curriculum);
  requireCondition(!lessonIds || lessonIds.every((id) => regularIds.includes(id)), 400, "INVALID_LESSON", "평가할 정규 수업을 골라 주세요.");
  const criteria = assessmentLessons(curriculum);
  const lessons = criteria.map((lesson) => ({ id: lesson.id, title: lesson.title, opened: classroom.openedLessonIds.includes(lesson.id) }));
  if (!lessonIds) return { classrooms, classroom, lessons, curriculum: curriculum.id, scales, report: null };
  // Read after the session check, outside its transaction: a read-write transaction would lock every student's work while they save.
  const { db } = admin();
  const chosen = lessonIds.map((id) => criteria.find(lesson => lesson.id === id)!);
  const roster = (await db.collection("csAccounts").where("classId", "==", classroom.id).get()).docs.map((doc) => doc.data() as Account)
    .filter((student): student is Account & { studentId: string } => student.role === "student" && !!student.studentId && !student.disabled && !isTrialStudentId(student.studentId))
    .sort((a, b) => a.studentId.localeCompare(b.studentId));
  // Only what progress counts: a work document's drafts alone can reach 160KB.
  const paths = progressFieldPaths(chosen);
  const refs = roster.flatMap((student) => chosen.map((lesson) => workRef(student.uid, lesson.id)));
  const snapshots = refs.length ? await db.getAll(...refs, { fieldMask: paths }) : [];
  const excused = await db.collection("csExcusedAbsences").doc(classroom.id).get();
  const rows = roster.map((student, index) => ({
    uid: student.uid, studentId: student.studentId, ...(student.nickname ? { nickname: student.nickname } : {}),
    progress: Object.fromEntries(chosen.map((lesson, offset) => {
      const data = snapshots[index * chosen.length + offset].data() as Partial<StoredWork> | undefined;
      const { concept, quiz, practice } = progressForItems(lesson, data && { conceptSolved: data.conceptSolved ?? [], quizSolved: data.quizSolved ?? [], updatedAt: null, submission: data.submission ?? null, missions: data.missions });
      return [lesson.id, { concept, quiz, practice }];
    })),
  }));
  return { classrooms, classroom, lessons, curriculum: curriculum.id, scales, report: { lessonIds, rows, checkedAt: Date.now(), excused: (excused.data() as ExcusedAbsences | undefined) ?? EMPTY_EXCUSED } };
}
const range = ([low, high]: readonly [number, number]) => z.number().int().min(low).max(high);
const scaleValueSchema = z.object({
  max: range(SCALE_LIMITS.max),
  step: range(SCALE_LIMITS.step),
  deduct: range(SCALE_LIMITS.deduct),
  floor: range(SCALE_LIMITS.floor),
}).strict().refine((value) => value.floor <= value.max && value.deduct <= value.max);
const scaleSchema = z.object({
  year: z.number().int().min(SCHOOL_YEAR_LIMITS.year[0]).max(SCHOOL_YEAR_LIMITS.year[1]),
  revision: revisionSchema,
  courseId: z.string().min(1).max(60),
  scale: scaleValueSchema.nullable(),
}).strict();
export async function saveAssessmentScale(payload: unknown): Promise<AssessmentScales> {
  const input = scaleSchema.parse(payload);
  return authorized(await identity(), async (tx, account) => {
    requireCondition(account.role === "teacher", 403, "TEACHER_ONLY", "배점은 선생님 계정으로 정해요.");
    requireWritableYear(account);
    requireCondition(account.schoolYear === input.year, 409, "YEAR_CHANGED", "보는 학년도가 바뀌었어요. 최신 배점을 불러온 뒤 다시 정해 주세요.");
    requireCondition(input.year !== LEGACY_YEAR, 400, "YEAR_LOCKED", "2026학년도 배점은 바꿀 수 없어요.");
    const curriculum = curriculumFor(input.year);
    requireCondition(curriculum.courses.some((course) => course.id === input.courseId), 400, "INVALID_COURSE", "이 학년도에 없는 강좌예요.");
    const ref = scalesRef(input.year);
    const previous = ((await tx.get(ref)).data() as AssessmentScales | undefined) ?? EMPTY_SCALES;
    if (isDeepStrictEqual(previous.courses[input.courseId] ?? null, input.scale)) return previous;
    requireCondition(previous.revision === input.revision, 409, "REVISION_CONFLICT", "다른 화면에서 배점이 바뀌었어요. 최신 배점을 불러온 뒤 다시 정해 주세요.");
    const courses = { ...previous.courses };
    if (input.scale) courses[input.courseId] = input.scale;
    else delete courses[input.courseId];
    const saved: AssessmentScales = { revision: previous.revision + 1, courses };
    tx.set(ref, saved);
    return saved;
  });
}
const EMPTY_EXCUSED: ExcusedAbsences = { revision: 0, items: [], log: [] };
const excusedSchema = z.object({
  revision: revisionSchema,
  changes: z.array(z.object({ uid: z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/), lessonId: z.string().max(80), excused: z.boolean() }).strict()).min(1).max(60),
  reason: z.enum(EXCUSED_REASONS).nullable(),
  memo: z.string().trim().max(EXCUSED_MEMO_LIMIT),
}).strict();
// One document per class, like csSchedules: the teacher takes a lesson out of one student's assessment or puts it back.
export async function saveExcusedAbsences(classId: string, payload: unknown): Promise<ExcusedAbsences> {
  const input = excusedSchema.parse(payload);
  requireCondition(new Set(input.changes.map((change) => `${change.uid}__${change.lessonId}`)).size === input.changes.length, 400, "INVALID", "같은 학생·수업을 두 번 바꿀 수 없어요.");
  return authorized(await identity(), async (tx, account) => {
    requireCondition(account.role !== "student" && account.classIds.includes(classId), 403, "FORBIDDEN", "담당 반만 바꿀 수 있어요.");
    // Which lessons are regular depends on the class's edition, so the class is settled first.
    const regular = regularIdsOf(curriculumOfClass(classId));
    requireCondition(input.changes.every((change) => regular.includes(change.lessonId)), 400, "INVALID_LESSON", "평가할 정규 수업만 뺄 수 있어요.");
    const ref = admin().db.collection("csExcusedAbsences").doc(classId);
    const uids = [...new Set(input.changes.map((change) => change.uid))];
    const [snapshot, ...students] = await tx.getAll(ref, ...uids.map((uid) => admin().db.collection("csAccounts").doc(uid)));
    const accounts = new Map(students.map((student) => [student.id, student.data() as Account | undefined]));
    requireCondition(uids.every((uid) => { const student = accounts.get(uid); return student?.role === "student" && student.classId === classId && !!student.studentId; }), 403, "FORBIDDEN", "담당 반 학생만 바꿀 수 있어요.");
    const previous = (snapshot.data() as ExcusedAbsences | undefined) ?? EMPTY_EXCUSED;
    const find = (uid: string, lessonId: string) => previous.items.find((item) => item.uid === uid && item.lessonId === lessonId);
    const pending = input.changes.filter((change) => {
      const current = find(change.uid, change.lessonId);
      return change.excused ? !current || current.reason !== input.reason || current.memo !== input.memo : !!current;
    });
    // A lost acknowledgement can be retried: changes that already hold save nothing and keep the revision.
    if (!pending.length) return previous;
    requireCondition(previous.revision === input.revision, 409, "REVISION_CONFLICT", "다른 화면에서 인정결석 기록이 바뀌었어요. 진행률을 다시 불러온 뒤 처리해 주세요.");
    const now = Date.now();
    const key = (uid: string, lessonId: string) => `${uid}__${lessonId}`;
    const items = new Map(previous.items.map((item) => [key(item.uid, item.lessonId), item]));
    const entries: ExcusedLogEntry[] = pending.map((change) => {
      if (change.excused) items.set(key(change.uid, change.lessonId), { uid: change.uid, lessonId: change.lessonId, reason: input.reason, memo: input.memo, excusedAt: now, byRole: account.role } satisfies ExcusedLesson);
      else items.delete(key(change.uid, change.lessonId));
      return { id: randomUUID(), at: now, uid: change.uid, studentId: accounts.get(change.uid)!.studentId!, lessonId: change.lessonId, action: change.excused ? "excuse" : "restore", reason: change.excused ? input.reason : null, memo: change.excused ? input.memo : "", byRole: account.role };
    });
    const saved: ExcusedAbsences = { revision: previous.revision + 1, items: [...items.values()], log: [...entries, ...previous.log].slice(0, EXCUSED_LOG_LIMIT) };
    tx.set(ref, saved);
    return saved;
  });
}
function workSummary(work: Work): WorkSummary {
  const edited = work.draft.programming ? Object.entries(work.missions ?? {}).some(([id, record]) => isLessonMission(work.lessonId, id) && record.submission && !programmingProjectMatches(work.draft.programming?.projects[id], record.submission.entryProject)) : work.draft.reviewProject?.type === "flowchart" ? Object.entries(work.missions ?? {}).some(([id, record]) => record.submission && !sameReviewProject(work.draft.reviewProject, record.submission.reviewProject, id)) : !!work.submission && !practiceMatches(work.draft, work.submission);
  const summary = { edited, validated: !!work.validation?.passed };
  const submission = (value: Work["submission"]) => value ? { id: value.id, submittedAt: value.submittedAt, firstSubmittedAt: value.firstSubmittedAt } : null;
  return { ...summary, lessonId: work.lessonId, revision: work.revision, conceptSolved: work.conceptSolved, quizSolved: work.quizSolved, updatedAt: work.updatedAt, submission: submission(work.submission), ...(work.missions ? { missions: Object.fromEntries(Object.entries(work.missions).map(([id, record]) => [id, { submission: submission(record.submission) }])) } : {}), ...(work.review ? { review: { id: work.review.id, status: work.review.status, requestedAt: work.review.requestedAt, ...(work.review.missionId ? { missionId: work.review.missionId } : {}) } } : {}) };
}
export async function teacherWork(uid: string, lessonId: string) {
  requireCondition(findLesson(lessonId), 404, "NOT_FOUND", "수업을 찾을 수 없어요.");
  return authorizedRead(await identity(), async (tx, account) => {
    const student = (await tx.get(admin().db.collection("csAccounts").doc(uid))).data() as Account | undefined;
    requireCondition(account.role !== "student" && student?.role === "student" && student.classId && account.classIds.includes(student.classId), 403, "FORBIDDEN", "담당 반의 학생 작품만 확인할 수 있어요.");
    return toWork((await tx.get(workRef(uid, lessonId))).data() as StoredWork | undefined, lessonId);
  });
}
export async function decideReview(uid: string, lessonId: string, payload: unknown) {
  const input = z.object({ requestId: z.string().uuid(), decision: z.enum(["approve", "changes"]), message: z.string().max(1000) }).strict().parse(payload);
  requireCondition(findLesson(lessonId), 404, "NOT_FOUND", "수업을 찾을 수 없어요.");
  return authorized(await identity(), async (tx, account) => {
    const student = (await tx.get(admin().db.collection("csAccounts").doc(uid))).data() as Account | undefined;
    requireCondition(account.role !== "student" && student?.role === "student" && student.classId && account.classIds.includes(student.classId), 403, "FORBIDDEN", "담당 반의 확인 요청만 처리할 수 있어요.");
    const ref = workRef(uid, lessonId), work = toWork((await tx.get(ref)).data() as StoredWork | undefined, lessonId), request = work.review;
    requireCondition(request?.id === input.requestId && request.status === "pending", 409, "REVIEW_REPLACED", "학생이 요청을 바꾸거나 제출했어요. 최신 요청을 다시 확인해 주세요.");
    requireCondition(input.decision !== "changes" || input.message.trim(), 400, "MESSAGE_REQUIRED", "학생에게 수정할 내용을 알려 주세요.");
    requireCondition(basicReviewCheck(request.project, request.missionId).passed, 409, "BASIC_CHECK_REQUIRED", "요청본의 필수 내용을 확인해 주세요.");
    delete work.lastReviewDecision;
    work.review = { ...request, status: input.decision === "approve" ? "approved" : "changes", message: input.message.trim() || "선생님이 요청한 작품을 확인하고 승인했어요.", decidedAt: Date.now() };
    if (input.decision === "approve") {
      const submission = { id: randomUUID(), order: [], reviewProject: request.project, ...submissionTimes(request.missionId ? work.missions?.[request.missionId]?.submission : work.submission), approvedByTeacher: true };
      if (request.missionId) work.missions = { ...work.missions, [request.missionId]: { validation: work.missions?.[request.missionId]?.validation ?? null, submission } };
      else work.submission = submission;
    }
    // Revision guards the student's draft; a decision leaves the draft alone, so an open student screen keeps saving.
    work.updatedAt = Date.now(); tx.set(ref, { ...work, uid, classId: student.classId }); return work;
  });
}
export async function updateClass(classId: string, payload: unknown) {
  const change = z.object({ revision: revisionSchema, currentLessonId: z.string().max(80).nullable(), openedLessonIds: z.array(z.string().max(80)).max(60) }).strict().parse(payload);
  requireCondition(new Set(change.openedLessonIds).size === change.openedLessonIds.length && change.openedLessonIds.every((id) => findLesson(id)) && (!change.currentLessonId || change.openedLessonIds.includes(change.currentLessonId)), 400, "INVALID_LESSON", "열린 수업 중에서 이번 수업을 선택해 주세요.");
  const saved = await authorized(await identity(), async (tx, account) => {
    requireCondition(account.role !== "student" && account.classIds.includes(classId), 403, "FORBIDDEN", "담당 반만 변경할 수 있어요.");
    const ref = admin().db.collection("csClasses").doc(classId); const previous = (await tx.get(ref)).data() as ClassSettings | undefined;
    requireCondition(previous, 404, "CLASS_NOT_FOUND", "반을 찾을 수 없어요.");
    requireCondition(previous.revision === change.revision, 409, "REVISION_CONFLICT", "수업 설정이 변경됐어요. 최신 설정을 불러와 주세요.");
    requireCondition(change.openedLessonIds.every(id => previous.openedLessonIds.includes(id) || RELEASED_LESSONS.some(lesson => lesson.id === id)), 400, "LESSON_NOT_RELEASED", "아직 공개 준비가 끝나지 않은 수업이에요.");
    const next = { ...previous, ...change, revision: previous.revision + 1 };
    tx.set(ref, next); return next;
  });
  openLessons.delete(classId);
  return saved;
}
