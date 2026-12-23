"use client";
import type { AssessmentScales, ClassSettings, ExcusedAbsences, ExcusedChange, ExcusedReason, InstructorClasses, SchoolYears, Session, StoredScale, StudentDashboard, TeacherAssessment, TeacherDashboard, Work, WorkAction, WorkDraft } from "./types";
import type { AiReply, AiTask, DoctorHistory, FlowPlanning } from "./review/ai";

export class ApiError extends Error {
  constructor(public code: string, message: string, public status: number) { super(message); }
}
let expectedUser: string | null = null;
let sessionEpoch = 0;
// Re-confirming the same account (계속 사용하기) must not abort its own requests in flight, such as a save.
export function setExpectedUser(uid: string | null) { if (uid !== expectedUser) sessionEpoch += 1; expectedUser = uid; }
export async function api<T>(path: string, body?: unknown, method = body === undefined ? "GET" : "POST", boundUid?: string): Promise<T> {
  if (boundUid && boundUid !== expectedUser) throw new ApiError("SESSION_REPLACED", "계정이 바뀌어 이전 작업의 전송을 중단했어요.", 401);
  if (path.startsWith("classroom/") && !expectedUser) throw new ApiError("SIGNED_OUT", "다시 로그인해 주세요.", 401);
  const requestingUser = expectedUser;
  const requestingEpoch = sessionEpoch;
  let response: Response, payload;
  try {
    // Classroom handlers can run for 60 seconds; keep the deadline through reading the body too.
    response = await fetch(`/api/${path}`, { method, signal: AbortSignal.timeout(path === "classroom/ai" ? 50_000 : 65_000), cache: "no-store", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-CS-Class": "1", ...(expectedUser ? { "X-CS-User": expectedUser } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    payload = await response.json().catch((error) => { if (response.ok) throw error; return {}; });
  } catch { throw new ApiError("NETWORK", "서버에 연결하지 못했어요. 연결을 확인하고 다시 시도해 주세요.", 0); }
  if (requestingUser !== expectedUser || requestingEpoch !== sessionEpoch) throw new ApiError("SESSION_REPLACED", "계정이 바뀌어 이전 요청을 중단했어요.", 401);
  if (!response.ok) {
    const error = new ApiError(payload.code ?? "SERVER", payload.message ?? "처리하지 못했어요. 잠시 후 다시 시도해 주세요.", response.status);
    if (response.status === 401 && requestingUser === expectedUser && requestingEpoch === sessionEpoch && !path.startsWith("auth/login") && path !== "auth/google" && path !== "auth/guest") window.dispatchEvent(new CustomEvent("cs-session-ended", { detail: error.message }));
    throw error;
  }
  return payload as T;
}
export const classroomApi = {
  session: () => api<{ session: Session | null; configured: boolean; reason?: string }>("auth/session"),
  login: (role: "student" | "instructor", studentId: string, password: string) => api<{ session: Session }>("auth/login", { role, studentId, password }),
  guest: (role: "student" | "teacher") => api<{ session: Session }>("auth/guest", { role }),
  google: (idToken: string) => api<{ session: Session }>("auth/google", { idToken }),
  changePassword: (password: string) => api<{ session: Session }>("auth/password", { password }),
  touch: (idleForMs = 0) => api<{ session: Session }>("auth/activity", { idleForMs }),
  logout: () => api<{ ok: boolean }>("auth/logout", {}),
  student: () => api<StudentDashboard>("classroom/student"),
  studentClassroom: () => api<Pick<StudentDashboard, "classroom" | "lessons">>("classroom/student/class"),
  teacher: (classId?: string, lessonId?: string) => api<TeacherDashboard>(`classroom/teacher?${new URLSearchParams({ ...(classId ? { classId } : {}), ...(lessonId ? { lessonId } : {}) })}`),
  assessment: (classId?: string, lessonIds?: string[]) => api<TeacherAssessment>(`classroom/assessment?${new URLSearchParams({ ...(classId ? { classId } : {}), ...(lessonIds ? { lessons: lessonIds.join(",") } : {}) })}`),
  saveExcused: (classId: string, revision: number, changes: ExcusedChange[], reason: ExcusedReason | null, memo: string, expectedUid?: string) => api<ExcusedAbsences>(`classroom/assessment/${encodeURIComponent(classId)}/excused`, { revision, changes, reason, memo }, "POST", expectedUid),
  saveAssessmentScale: (year: number, revision: number, courseId: string, scale: StoredScale | null, expectedUid?: string) => api<AssessmentScales>("classroom/assessment/scales", { year, revision, courseId, scale }, "POST", expectedUid),
  updateClass: (classId: string, revision: number, currentLessonId: string | null, openedLessonIds: string[], expectedUid?: string) => api<ClassSettings>(`classroom/classes/${encodeURIComponent(classId)}`, { revision, currentLessonId, openedLessonIds }, "POST", expectedUid),
  firstEntry: (classId: string, action: "open" | "extend" | "close", expectedUid?: string) => api<{ code: string | null; remainingMs: number | null }>(`classroom/first-entry/${encodeURIComponent(classId)}`, { action }, "POST", expectedUid),
  setListed: (uid: string, listed: boolean, expectedUid?: string) => api<{ listed: boolean }>(`classroom/students/${encodeURIComponent(uid)}/roster`, { listed }, "POST", expectedUid),
  resetPassword: (uid: string, expectedUid?: string, pendingOnly = false) => api<{ password: string; expiresAt: number }>(`classroom/students/${encodeURIComponent(uid)}/reset`, pendingOnly ? { pendingOnly: true } : {}, "POST", expectedUid),
  schoolYears: (expectedUid?: string) => api<SchoolYears>("classroom/school-years", undefined, "GET", expectedUid),
  saveSchoolYear: (revision: number, value: { year: number; grade: number; classCount: number; maxNumber: number }, expectedUid?: string) => api<SchoolYears>("classroom/school-years", { revision, ...value }, "POST", expectedUid),
  activateSchoolYear: (revision: number, year: number, expectedUid?: string) => api<SchoolYears>("classroom/school-years/active", { revision, year }, "POST", expectedUid),
  viewSchoolYear: (year: number, expectedUid?: string) => api<SchoolYears>("classroom/school-years/view", { year }, "POST", expectedUid),
  instructorClasses: (expectedUid?: string) => api<InstructorClasses>("classroom/instructor-classes", undefined, "GET", expectedUid),
  saveInstructorClasses: (year: number, expected: string[], classIds: string[], expectedUid?: string) => api<InstructorClasses>("classroom/instructor-classes", { year, expected, classIds }, "POST", expectedUid),
  work: (lessonId: string, expectedUid?: string) => api<Work>(`classroom/work/${encodeURIComponent(lessonId)}`, undefined, "GET", expectedUid),
  previewEvaluate: (lessonId: string, classId: string, work: Work, action: WorkAction, expectedUid: string) => api<Work>(`teacher-preview/${encodeURIComponent(lessonId)}/evaluate`, { classId, work, action }, "POST", expectedUid),
  saveWork: (lessonId: string, revision: number, draft: WorkDraft, expectedUid?: string, supersedePending = false) =>
    api<Work>(`classroom/work/${encodeURIComponent(lessonId)}`, { revision, draft, ...(supersedePending ? { supersedePending } : {}) }, "POST", expectedUid),
  act: (lessonId: string, revision: number, action: WorkAction, expectedUid?: string) => api<Work>(`classroom/work/${encodeURIComponent(lessonId)}/action`, { revision, action }, "POST", expectedUid),
  ai: (lessonId: string, revision: number, task: AiTask, input: string, requestId: string, missionId?: string, expectedUid?: string, planning?: FlowPlanning, history?: DoctorHistory) => api<AiReply>("classroom/ai", { lessonId, revision, task, input, requestId, ...(missionId ? { missionId } : {}), ...(planning ? { planning } : {}), ...(history?.length ? { history } : {}) }, "POST", expectedUid),
  detail: (uid: string, lessonId: string) => api<Work>(`classroom/students/${encodeURIComponent(uid)}/work/${encodeURIComponent(lessonId)}`),
  decideReview: (uid: string, lessonId: string, requestId: string, decision: "approve" | "changes", message: string, expectedUid?: string) => api<Work>(`classroom/students/${encodeURIComponent(uid)}/review/${encodeURIComponent(lessonId)}`, { requestId, decision, message }, "POST", expectedUid),
};
