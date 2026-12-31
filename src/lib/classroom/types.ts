import type { CurriculumId } from "./curriculum";
export type Role = "student" | "teacher" | "instructor";
export type Stage = "concept" | "quiz" | "practice";
export type LearningStatus = "not-started" | "in-progress" | "completed";

export interface Session {
  uid: string;
  nickname?: string;
  role: Role;
  studentId: string | null;
  classId: string | null;
  classIds: string[];
  // The school year this session works in and the one now operating. They differ only while a teacher looks at a past
  // year, which can be read but not changed.
  schoolYear: number;
  activeYear: number;
  mustChangePassword: boolean;
  lastActivityAt: number;
  /** Server-measured time since lastActivityAt; school PC clocks can be minutes off, so clients compare `Date.now() - idleMs`. */
  idleMs: number;
  idleTimeoutMs: number;
}
// csSettings/school as the teacher's settings screen reads it.
export interface SchoolYears {
  revision: number;
  activeYear: number;
  // The year this teacher looks at; the operating year unless another was chosen.
  viewYear: number;
  // Newest first. `locked` marks the year whose classes cannot be changed.
  years: { year: number; locked: boolean; grades: { grade: number; classCount: number; maxNumber: number }[] }[];
}
// The instructor's classes in the school year the teacher looks at. `exists` is false while there is no instructor account.
export interface InstructorClasses { year: number; exists: boolean; classes: { id: string; name: string }[]; assigned: string[] }
export interface ClassSettings {
  id: string;
  name: string;
  currentLessonId: string | null;
  openedLessonIds: string[];
  revision: number;
}
export interface Question {
  id: string;
  prompt: string;
  // Code lines shown with a quiz question, for reading a program before answering.
  scene?: string[];
  // Entry's own rendering of the scene (public/concepts/); then `scene` stays as its screen-reader text.
  captures?: { src: string; width: number; height: number }[];
  options: { id: string; label: string }[];
  // A concept check answered by assembling blocks under the fixed `head`; `options` stays empty and `slots` holds each slot's indent.
  // Labels may mark Entry's parts (see BLOCK_PARTS in assemble.ts).
  assemble?: { head: string; blocks: { id: string; label: string; kind: "flow" | "moving" | "looks" | "variable" }[]; slots: number[] };
  hint: string;
}
import type { ReviewProject } from "./review/project";
import type { Worksheet, WorksheetDef } from "./worksheet";
// "none": the lesson has no practice stage (see stagesOf).
export type PracticeType = "ordering" | "entryjs" | "programming" | "abstraction" | "sandwich" | "flowchart" | "festival" | "worksheet" | "none";

export interface PracticeBlock {
  id: string;
  label: string;
}

export interface PracticeCriterion {
  id: string;
  label: string;
}

export interface PracticeDef {
  type?: PracticeType;
  title: string;
  description: string;
  blocks: PracticeBlock[];
  criteria?: PracticeCriterion[];
  defaultProject?: string;
  // The questions of a "worksheet" practice.
  worksheet?: WorksheetDef;
}

export interface Lesson {
  id: string;
  title: string;
  description: string;
  category?: string;
  mode?: "review";
  concepts: { id: string; title: string; explanation: string; keyPoint?: string; example: string; question: Question }[];
  quiz: Question[];
  practice: PracticeDef;
}
export interface WorkDraft {
  stage: Stage;
  conceptAnswers: Record<string, string>;
  quizAnswers: Record<string, string>;
  practiceOrder: string[];
  entryProject?: string | null;
  programming?: { mission: string; projects: Record<string, string>; reflection: string };
  reviewProject?: ReviewProject;
  worksheet?: Worksheet;
}
export interface Feedback { correct: boolean; message: string }
export interface Submission {
  id: string;
  order: string[];
  entryProject?: string | null;
  submittedAt: number;
  // Carried over on every resubmission. Missing on submissions made before 2026-10-28 (see submissionTimes).
  firstSubmittedAt?: number;
  reviewProject?: ReviewProject;
  worksheet?: Worksheet;
  approvedByTeacher?: boolean;
}
export interface ValidationResult {
  passed: boolean;
  message: string;
  order: string[];
  entryProject?: string | null;
  criteriaResults?: { id: string; passed: boolean; message: string }[];
  reviewProject?: ReviewProject;
}
export interface Work {
  lessonId: string;
  revision: number;
  draft: WorkDraft;
  conceptSolved: string[];
  conceptFeedback: Record<string, Feedback>;
  quizSolved: string[];
  quizRound: number;
  quizRoundIds: string[];
  quizRoundGraded: boolean;
  quizFeedback: Record<string, Feedback>;
  validation: ValidationResult | null;
  submission: Submission | null;
  missions?: Record<string, { validation: ValidationResult | null; submission: Submission | null }>;
  updatedAt: number | null;
  review?: { id: string; missionId?: string; project: ReviewProject; status: "pending" | "approved" | "changes" | "replaced"; message: string; requestedAt: number; decidedAt?: number };
  // Retain only the most recent teacher response while its successor awaits review.
  lastReviewDecision?: { id: string; missionId?: string; status: "approved" | "changes"; message: string; decidedAt?: number };
  aiReview?: { project: ReviewProject; missionId?: string; verdict: "pass" | "needs-changes" | "uncertain"; message: string };
}
export interface Progress {
  concept: { completed: number; total: number; percent: number };
  quiz: { completed: number; total: number; percent: number };
  practice: { completed: number; total: number; percent: number };
  status: LearningStatus;
}
export interface StudentDashboard {
  classroom: ClassSettings;
  // The class's opened lessons as its school year's curriculum edition lists them (order, and which are optional reviews).
  lessons: Lesson[];
  work: Record<string, StudentWorkSummary>;
  // The edition of the class's school year. Screens go by this, not by the session's year, which can lag.
  curriculum: CurriculumId;
  // The term of the school year on the server's day in Korea.
  term: 1 | 2;
}
export type StudentWorkSummary = Pick<Work, "lessonId" | "revision" | "conceptSolved" | "quizSolved" | "quizRound" | "updatedAt"> & {
  stage: Stage;
  mission?: string;
  hasReflection?: boolean;
  validated: boolean;
  submission: Pick<Submission, "id"> | null;
  missions?: Record<string, { submission: Pick<Submission, "id"> | null }>;
};
export interface StudentRow {
  uid: string;
  nickname?: string;
  lastActiveAt?: number | null;
  studentId: string;
  mustChangePassword: boolean;
  temporaryExpiresAt?: number;
  work: WorkSummary | null;
}
export type WorkSummary = Pick<Work, "lessonId" | "revision" | "conceptSolved" | "quizSolved" | "updatedAt"> & {
  edited: boolean;
  validated: boolean;
  submission: Pick<Submission, "id" | "submittedAt" | "firstSubmittedAt"> | null;
  missions?: Record<string, { submission: Pick<Submission, "id" | "submittedAt" | "firstSubmittedAt"> | null }>;
  review?: Pick<NonNullable<Work["review"]>, "id" | "status" | "requestedAt" | "missionId">;
};
export interface TeacherDashboard {
  classrooms: ClassSettings[];
  lessons: Lesson[];
  classroom: ClassSettings;
  curriculum: CurriculumId;
  selectedLessonId: string | null;
  students: StudentRow[];
  // The server's clock when it read the class. Ages of `lastActiveAt` and `temporaryExpiresAt` are told against this, so a
  // wrong clock on the teacher's PC changes nothing.
  checkedAt: number;
  // Accounts kept out of the class list and its counts: approved trial accounts, and students the teacher took off the list.
  offList: OffListAccount[];
}
export interface OffListAccount { uid: string; studentId: string; nickname?: string; kind: "trial" | "removed" }
export interface AssessmentLesson { id: string; title: string; opened: boolean }
export interface AssessmentRow { uid: string; studentId: string; nickname?: string; progress: Record<string, Pick<Progress, Stage>> }
export type ExcusedReason = "illness" | "official" | "field-trip" | "other";
// A lesson the teacher took out of one student's assessment, such as one missed through an excused absence.
export interface ExcusedLesson { uid: string; lessonId: string; reason: ExcusedReason | null; memo: string; excusedAt: number; byRole: Role }
export interface ExcusedLogEntry { id: string; at: number; uid: string; studentId: string; lessonId: string; action: "excuse" | "restore"; reason: ExcusedReason | null; memo: string; byRole: Role }
// csExcusedAbsences/{classId}: the class's excused lessons and the newest changes first.
export interface ExcusedAbsences { revision: number; items: ExcusedLesson[]; log: ExcusedLogEntry[] }
export interface ExcusedChange { uid: string; lessonId: string; excused: boolean }
export interface StoredScale { max: number; step: number; deduct: number; floor: number }
// csAssessmentScales/{year}: teacher-defined course scales for one school year.
export interface AssessmentScales { revision: number; courses: Record<string, StoredScale> }
export interface TeacherAssessment {
  classrooms: ClassSettings[];
  classroom: ClassSettings;
  curriculum: CurriculumId;
  // The regular lessons of the class's school year; its review lessons are left out of grades.
  lessons: AssessmentLesson[];
  scales: AssessmentScales;
  // Read only when the teacher asks for chosen lessons, so opening the page reads no student work.
  report: { lessonIds: string[]; rows: AssessmentRow[]; checkedAt: number; excused: ExcusedAbsences } | null;
}
export type WorkAction =
  | { type: "check-concept"; conceptId: string }
  | { type: "grade-quiz" }
  | { type: "retry-quiz" }
  | { type: "validate-practice"; missionId?: string }
  | { type: "submit-practice"; missionId?: string }
  | { type: "request-review"; missionId?: string; expected?: Pick<NonNullable<Work["review"]>, "id" | "status"> };
