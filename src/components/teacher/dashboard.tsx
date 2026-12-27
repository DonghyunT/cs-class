"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Toast } from "@base-ui/react/toast";
import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, ChevronDown, ClipboardCheck, DoorOpen, KeyRound, LayoutGrid, List, Search, ShieldCheck, UserMinus, Users } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { HelpRequests } from "@/components/classroom/help-requests";
import { DashboardArt } from "@/components/dashboard-art";
import { useSession, useTeacherClass, useYearLock } from "@/components/session-provider";
import { ActivityProgressRing } from "@/components/student/activity-progress-ring";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { SuccessToasts } from "@/components/ui/toast";
import { classroomApi } from "@/lib/classroom/client";
import { CLASSROOM_HELP_ENABLED } from "@/lib/classroom/features";
import { progressFor, STATUS_LABELS, submissionCountFor } from "@/lib/classroom/progress";
import { missionsFor, requiredMissionsFor } from "@/lib/classroom/programming-entry";
import type { ClassSettings, Lesson, OffListAccount, Progress, Stage, StudentRow, TeacherDashboard, WorkSummary } from "@/lib/classroom/types";
import { BulkIssuePasswords, FirstEntry, ManageLessons, RemoveFromList, ResetPassword, SubmissionViewer } from "./dialogs";
import { dateLabel, problemMessage } from "./presentation";
import { TeacherToolbar } from "./teacher-toolbar";
import { ClassPreparationTable } from "./class-preparation-table";
import styles from "./teacher.module.css";

type TeacherView = { view: "classes" | "students"; classId?: string; lessonId?: string; studentId?: string; q?: string; password?: "required"; review?: "pending"; status?: string; manage?: boolean };
type StudentDialog = { kind: "submission" | "reset" | "remove"; student: StudentRow; classId: string; lesson?: Lesson; trigger: HTMLButtonElement };
export function TeacherDashboardView(props: TeacherView) {
  const { session } = useSession();
  return <AppShell title={props.view === "classes" ? "수업 관리" : "학생 현황·계정"} teacher>{session && session.role !== "student" && (session.classIds.length ? <TeacherWorkspace key={`${session.uid}:${props.classId}:${props.lessonId}:${props.studentId}:${props.q}:${props.password}:${props.review}:${props.status}`} instructor={session.role === "instructor"} {...props} /> : <div className={styles.empty}><Users size={28} aria-hidden="true" /><h1>아직 담당 반이 없어요.</h1><p>{session.role === "instructor" ? "선생님이 설정 화면에서 강사 담당 반을 정하면 수업과 학생 기록을 확인할 수 있어요." : "담당 반이 연결되면 수업과 학생 기록을 확인할 수 있어요."}</p></div>)}</AppShell>;
}

function TeacherWorkspace({ instructor, view, classId, lessonId, studentId, q, password, review, status, manage }: { instructor: boolean } & TeacherView) {
  const { classId: selectedClassId, setClassId } = useTeacherClass(classId);
  const lock = useYearLock();
  const query = useSearchParams();
  const [data, setData] = useState<TeacherDashboard | null>(null);
  // The lesson the shown data was requested for; the server may answer with another lesson when that one was closed.
  const [loadedFor, setLoadedFor] = useState<string | undefined>();
  const [selectedLessonId, setSelectedLessonId] = useState(lessonId);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState("");
  const [toastManager] = useState(() => Toast.createToastManager());
  const [search, setSearch] = useState(q ?? studentId ?? "");
  const [passwordOnly, setPasswordOnly] = useState(password === "required");
  const [statusFilter, setStatusFilter] = useState(status ?? "all");
  const [pendingOnly, setPendingOnly] = useState(review === "pending");
  const [studentDialog, setStudentDialog] = useState<StudentDialog | null>(null);
  const [bulkIssue, setBulkIssue] = useState(false);
  const [firstEntry, setFirstEntry] = useState(false);
  const pendingFilter = useRef<HTMLInputElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const workspaceHeading = useRef<HTMLHeadingElement>(null);
  const [layout, setLayout] = useState<"list" | "grid">("list");
  const [filterClassId, setFilterClassId] = useState(selectedClassId);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const request = useRef(0);
  const inFlight = useRef<{ key: string; version: number; promise: Promise<TeacherDashboard | null> } | null>(null);
  const mutating = useRef(false);
  const issuedMessage = useRef("");
  if (filterClassId !== selectedClassId) {
    setFilterClassId(selectedClassId); setSelectedLessonId(undefined); setSearch(""); setStatusFilter("all"); setPendingOnly(false); setPasswordOnly(false);
  }

  const load = useCallback((): Promise<TeacherDashboard | null> => {
    if (mutating.current) return Promise.resolve(null);
    const key = `${selectedClassId}:${selectedLessonId ?? ""}`;
    if (inFlight.current?.key === key && inFlight.current.version === request.current) return inFlight.current.promise;
    const version = ++request.current;
    const promise = classroomApi.teacher(selectedClassId, selectedLessonId).then((result) => {
      if (version !== request.current) return null;
      setData(result); setLoadedFor(selectedLessonId); setError("");
      setUpdatedAt(Date.now());
      return result;
    }, (problem: unknown) => {
      if (version === request.current) setError(problemMessage(problem));
      return null;
    }).finally(() => {
      if (version === request.current) setFetching(false);
      if (inFlight.current?.version === version) inFlight.current = null;
    });
    inFlight.current = { key, version, promise };
    return promise;
  }, [selectedClassId, selectedLessonId]);

  useEffect(() => {
    void load();
    return () => { request.current += 1; };
  }, [load]);

  const lockMutation = useCallback((locked: boolean) => {
    mutating.current = locked;
    if (locked) { request.current += 1; setFetching(false); }
  }, []);

  const matching = data && (!selectedClassId || selectedClassId === data.classroom.id) && (!selectedLessonId || selectedLessonId === data.selectedLessonId || selectedLessonId === loadedFor);
  const active = matching ? data : null;
  const manageRequested = !!manage && query.getAll("manage").length === 1 && query.get("manage") === "1" && query.getAll("classId").length === 1 && query.get("classId") === active?.classroom.id;
  const lesson = active?.lessons.find((item) => item.id === active.selectedLessonId);
  const regularLesson = lesson && lesson.mode !== "review";
  const current = active?.lessons.find((item) => item.id === active.classroom.currentLessonId);
  const openedLessons = active?.lessons.filter((item) => active.classroom.openedLessonIds.includes(item.id)) ?? [];
  const keyword = search.trim().toLowerCase();
  const filtered = active?.students.filter((student) => (student.studentId.toLowerCase().includes(keyword) || (student.nickname ?? "").toLowerCase().includes(keyword)) && (!passwordOnly || student.mustChangePassword) && (!lesson || !pendingOnly || student.work?.review?.status === "pending") && (!lesson || !regularLesson || statusFilter === "all" || progressFor(lesson, student.work).status === statusFilter)) ?? [];
  const pendingCount = active?.students.filter(student => student.work?.review?.status === "pending").length ?? 0;
  const completed = active && lesson && regularLesson ? active.students.filter((student) => progressFor(lesson, student.work).status === "completed").length : 0;
  const submitted = active && lesson ? active.students.filter((student) => submissionCountFor(lesson, student.work) > 0).length : 0;

  function setUrlConditions(values: Record<string, string | null>) {
    const url = new URL(location.href);
    for (const [key, value] of Object.entries(values)) {
      if (value) url.searchParams.set(key, value); else url.searchParams.delete(key);
    }
    history.replaceState(history.state, "", url.pathname + url.search + url.hash);
  }
  function resetFilters() {
    setSearch(""); setStatusFilter("all"); setPendingOnly(false); setPasswordOnly(false);
    setUrlConditions({ q: null, studentId: null, password: null, review: null, status: null });
  }
  function finalDialogFocus() {
    const trigger = studentDialog?.trigger;
    // Asked before the closing dialog's row unfolds, so a trigger still folded away here is fine: focus moves after that.
    return trigger?.isConnected && !trigger.disabled ? trigger : pendingFilter.current && !pendingFilter.current.disabled ? pendingFilter.current : workspaceHeading.current;
  }
  // The opened student's context stays fixed even if polling or filters remove their row.
  const context = `${selectedClassId}:${selectedLessonId ?? active?.selectedLessonId}`;
  const selectedContext = useRef(context);
  useEffect(() => { selectedContext.current = context; }, [context]);
  function refreshOpenedStudent() {
    if (!studentDialog || selectedContext.current !== `${studentDialog.classId}:${studentDialog.lesson?.id}`) return;
    setFetching(true); void load();
  }
  function resetOpenedStudent(expiresAt: number) {
    if (!studentDialog || selectedContext.current.split(":")[0] !== studentDialog.classId) return;
    const student = studentDialog.student;
    setData(previous => previous?.classroom.id === studentDialog.classId ? { ...previous, students: previous.students.map(item => item.uid === student.uid ? { ...item, mustChangePassword: true, temporaryExpiresAt: expiresAt, lastActiveAt: null } : item) } : previous);
    issuedMessage.current = `${student.studentId} 학생의 비밀번호를 초기화했어요. 다음 입장 시 변경이 필요해요.`;
  }

  // Said once the password dialog closes: behind the open dialog it would be gone before anyone could read it.
  function announceIssued() {
    if (issuedMessage.current) toastManager.add({ id: "issued", title: issuedMessage.current, priority: "low" });
    issuedMessage.current = "";
  }

  function selectClass(classId: string) {
    if (data && !data.classrooms.some((item) => item.id === classId) || classId === selectedClassId) return;
    selectedContext.current = "";
    toastManager.close();
    request.current += 1; setFetching(true); setClassId(classId); setSelectedLessonId(undefined); resetFilters(); setError("");
  }

  function updateSettings(settings: ClassSettings) {
    setData((previous) => previous ? { ...previous, classroom: settings, classrooms: previous.classrooms.map((item) => item.id === settings.id ? settings : item) } : null);
    toastManager.add({ id: "class-settings", title: `${settings.name} 수업 설정을 저장했어요.`, priority: "low" });
    setFetching(true);
    void load();
  }

  return <div className={styles.page}>
    <SuccessToasts manager={toastManager} />
    <div className={styles.heading}>
      <div><p className={styles.kicker}>선생님 공간</p><h1 ref={workspaceHeading} tabIndex={-1}>{view === "classes" ? "우리 반 수업을 준비해요." : "우리 반 학생을 살펴봐요."}</h1><p>{view === "classes" ? "이번 수업을 정하고, 학생에게 열어 줄 수업을 골라요." : "학생이 어디까지 해냈는지 확인하고, 계정을 관리해요."}</p></div>
      <span className={styles.role}><ShieldCheck size={16} aria-hidden="true" />{instructor ? "강사 · 담당 반 관리" : "교사 · 수업 관리"}</span>
    </div>
    <TeacherToolbar classId={selectedClassId ?? data?.classroom.id} classrooms={data?.classrooms} onClassChange={selectClass} onRefresh={() => { setFetching(true); void load(); }} refreshing={fetching} updatedAt={active ? updatedAt : null}>
      {view === "classes" && active && <Button variant="outline" nativeButton={false} render={<Link href={`/teacher/preview/${active.selectedLessonId ?? "programming-13"}?classId=${encodeURIComponent(active.classroom.id)}`} />}>수업 미리보기</Button>}
      {view === "classes" && active && <ManageLessons key={active.classroom.id} classroom={active.classroom} lessons={active.lessons} onSaved={updateSettings} onLock={lockMutation} onRefresh={load} initialOpen={manageRequested && !lock.locked} onClosed={() => setUrlConditions({ manage: null })} />}
    </TeacherToolbar>
    {error && <div className={styles.error} role="alert"><p>{error}</p><Button variant="outline" disabled={fetching} onClick={() => { setFetching(true); void load(); }}>다시 불러오기</Button>{active && <span>마지막으로 확인한 기록을 표시하고 있어요.</span>}</div>}
    {!active && !error && <div className={styles.loading} role="status"><span className={styles.loadingBar} /><p>반과 학습 기록을 불러오고 있어요.</p></div>}
    {active && <>
      {view === "classes" && <ClassPreparationTable classrooms={active.classrooms} lessons={active.lessons} locked={lock.locked} />}
      {view === "classes" && <section className={styles.currentLesson} aria-labelledby="current-lesson-title">
        <div className={styles.currentCopy}><p className={styles.kicker}><span className={styles.dot} />{active.classroom.name} · 이번 수업</p><h2 id="current-lesson-title">{current?.title ?? "이번 수업을 지정해 주세요."}</h2><p>{current?.description ?? "수업을 열고 지정하면 학생 대시보드에 먼저 보여요."}</p><span className={styles.currentMeta}>열린 수업 {openedLessons.length}개 · 기존 수업은 계속 복습할 수 있어요.</span></div>
        <DashboardArt variant="teacher" className={styles.heroArt} />
      </section>}
      {view === "classes" && <section className={styles.openedLessons} aria-labelledby="opened-lessons-title">
        <div className={styles.sectionHeading}><div><h2 id="opened-lessons-title">열린 수업</h2><p>학생이 학습하고 복습할 수 있는 수업이에요.</p></div><span className={styles.openedCount}>{openedLessons.length}개</span></div>
        {openedLessons.length ? <ul className={styles.lessonList}>{openedLessons.map((item) => {
          const isCurrent = item.id === active.classroom.currentLessonId;
          return <li key={item.id} className={`${styles.lessonCard} ${isCurrent ? styles.currentCard : ""}`}>
            <span className={`${styles.lessonBadge} ${isCurrent ? styles.currentBadge : ""}`}>{isCurrent ? "이번 수업" : "복습 가능"}</span>
            <h3>{item.title}</h3><p>{item.description}</p>
          </li>;
        })}</ul> : <div className={styles.empty}><h3>아직 열린 수업이 없어요.</h3><p>위의 수업 관리에서 학생에게 열어 줄 수업을 선택해 주세요.</p></div>}
      </section>}
      {CLASSROOM_HELP_ENABLED && view === "students" && <HelpRequests classId={active.classroom.id} lessonId={active.selectedLessonId ?? undefined} />}
      {view === "students" && <section className={styles.students} aria-labelledby="students-title">
        <div className={styles.sectionHeading}><div><h2 id="students-title">학생별 학습 현황</h2><p>개념·퀴즈·실습의 진행과 제출된 작품을 확인해요.</p></div><label className={styles.lessonPicker}>확인할 수업<Select label="확인할 수업" value={active.selectedLessonId ?? ""} disabled={!openedLessons.length} onValueChange={(value) => { selectedContext.current = ""; request.current += 1; setFetching(true); setSelectedLessonId(value); resetFilters(); setUrlConditions({ lessonId: value }); setError(""); }} options={[...(!active.selectedLessonId ? [{ value: "", label: "열린 수업이 없어요" }] : []), ...openedLessons.map((item) => ({ value: item.id, label: item.title }))]} /></label></div>
        <div className={styles.summary}>
          <div><Users size={19} aria-hidden="true" /><span>등록 학생</span><strong>{active.students.length}<small>명</small></strong></div>
          <div><CheckCircle2 size={19} aria-hidden="true" /><span>수업 완료</span><strong>{regularLesson ? completed : "—"}<small>{regularLesson ? "명" : ""}</small></strong></div>
          <div><ClipboardCheck size={19} aria-hidden="true" /><span>실습 제출</span><strong>{lesson ? submitted : "—"}<small>{lesson ? "명" : ""}</small></strong></div>
        </div>
        {!lesson && (lock.locked ? <p className={styles.inlineNote}>이 반에는 열린 수업이 없어요.</p> : <p className={styles.inlineNote}>아직 열린 수업이 없어요. <Link href={`/teacher/classes?classId=${active.classroom.id}`}>수업 관리에서 수업을 열어 주세요.</Link> 학생 계정은 아래에서 관리할 수 있어요.</p>)}
        <div className={styles.listToolbar}><span>{lesson ? `${lesson.title} · 확인 요청 ${pendingCount}명` : "학생 계정 관리"}</span><div className={styles.filters}>
          <label className={styles.pendingFilter}><input ref={pendingFilter} type="checkbox" checked={!!lesson && pendingOnly} disabled={!lesson} onChange={event => { setPendingOnly(event.target.checked); setUrlConditions({ review: event.target.checked ? "pending" : null }); }} />확인 요청만</label>
          <label className={styles.pendingFilter}><input type="checkbox" checked={passwordOnly} onChange={event => { setPasswordOnly(event.target.checked); setUrlConditions({ password: event.target.checked ? "required" : null }); }} />비밀번호 변경 필요만</label>
          <Select label="진행 상태" value={statusFilter} disabled={!regularLesson} onValueChange={(value) => { setStatusFilter(value); setUrlConditions({ status: value === "all" ? null : value }); }} options={[{ value: "all", label: "모든 진행" }, ...Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }))]} />
          <label className={styles.search}><Search size={17} aria-hidden="true" /><span className="sr-only">학번·닉네임 검색</span><Input placeholder="학번·닉네임 검색" ref={searchInput} type="search" value={search} onChange={(event) => { setSearch(event.target.value); setUrlConditions({ q: event.target.value.trim() || null, studentId: null }); }} /></label>
        </div></div>
        <div className={styles.resultToolbar}><p className={styles.resultCount} role="status">{filtered.length}명 표시 · 전체 {active.students.length}명</p>{active.students.some(student => student.mustChangePassword) && <><Button variant="outline" disabled={lock.signInLocked} aria-describedby={lock.signInDescribedBy} onClick={() => setFirstEntry(true)}><DoorOpen size={15} aria-hidden="true" />첫 입장 열기</Button><Button variant="outline" disabled={lock.signInLocked} aria-describedby={lock.signInDescribedBy} onClick={() => setBulkIssue(true)}><KeyRound size={15} aria-hidden="true" />임시 비밀번호 한꺼번에 발급</Button></>}<div className={styles.viewToggle} role="group" aria-label="학생 현황 보기"><Button variant="ghost" aria-label="목록 보기" title="목록 보기" aria-pressed={layout === "list"} onClick={() => setLayout("list")}><List size={17} aria-hidden="true" /></Button><Button variant="ghost" aria-label="격자 보기" title="격자 보기" aria-pressed={layout === "grid"} onClick={() => setLayout("grid")}><LayoutGrid size={17} aria-hidden="true" /></Button></div></div>
        {active.students.length === 0 ? <div className={styles.empty}><Users size={28} aria-hidden="true" /><h3>등록된 학생이 없어요.</h3><p>이 반에 학생 계정이 등록되면 학습 현황을 볼 수 있어요.</p></div> : filtered.length === 0 ? <div className={styles.empty}><Search size={28} aria-hidden="true" /><h3>조건에 맞는 학생이 없어요.</h3><p>학번·닉네임 검색이나 진행·확인 요청·계정 조건을 바꿔 확인해 주세요.</p><Button variant="outline" onClick={() => { resetFilters(); searchInput.current?.focus(); }}>검색·필터 초기화</Button></div> : <div className={styles.tableFrame} data-layout={layout}>
          <table className={styles.table} data-layout={layout}><caption className="sr-only">{active.classroom.name} {lesson?.title ?? "계정"} 학생별 현황</caption><thead><tr><th scope="col">학생</th><th scope="col">수업 상태</th><th scope="col">개념·퀴즈·실습</th><th scope="col">계정·작품</th></tr></thead><tbody>{filtered.map((student) => <TeacherStudentRow key={`${active.classroom.id}:${active.selectedLessonId}:${student.uid}`} student={student} lesson={lesson} layout={layout} dialogOpen={studentDialog?.student.uid === student.uid} onOpen={(kind, trigger) => setStudentDialog({ kind, trigger, student, lesson, classId: active.classroom.id })} />)}</tbody></table>
        </div>}
        <div className={styles.listFooter}><span>{lesson?.mode === "review" ? "선택 복습은 수업 완료율에 포함하지 않아요." : "상세 보기에서 완료 개수와 실습 제출 상태를 확인할 수 있어요."}</span><span>비밀번호 초기화 후에도 학습 기록은 유지돼요.</span></div>
        <OffList accounts={active.offList} onLock={lockMutation} onChanged={load} />
      </section>}
    </>}
    {studentDialog?.kind === "submission" && studentDialog.lesson && <SubmissionViewer student={studentDialog.student} lesson={studentDialog.lesson} lessons={openedLessons} onLock={lockMutation} onComplete={refreshOpenedStudent} onClose={() => setStudentDialog(null)} finalFocus={finalDialogFocus} />}
    {bulkIssue && active && <BulkIssuePasswords classroomName={active.classroom.name} students={active.students} checkedAt={active.checkedAt} onLock={lockMutation} onComplete={issued => { if (!issued.length) return; const expires = new Map(issued.map(item => [item.uid, item.expiresAt])); setData(previous => previous?.classroom.id === active.classroom.id ? { ...previous, students: previous.students.map(item => expires.has(item.uid) ? { ...item, temporaryExpiresAt: expires.get(item.uid), lastActiveAt: null } : item) } : previous); issuedMessage.current = `${issued.length}명에게 임시 비밀번호를 발급했어요. 다음 입장 시 변경이 필요해요.`; }} onClose={() => { setBulkIssue(false); announceIssued(); }} />}
    {firstEntry && active && <FirstEntry key={active.classroom.id} classroomId={active.classroom.id} classroomName={active.classroom.name} students={active.students} onRefresh={load} onClose={() => setFirstEntry(false)} />}
    {studentDialog?.kind === "remove" && <RemoveFromList student={studentDialog.student} onLock={lockMutation} onComplete={() => { setStudentDialog(null); void load().then(() => workspaceHeading.current?.focus()); }} onClose={() => setStudentDialog(null)} finalFocus={finalDialogFocus} />}
    {studentDialog?.kind === "reset" && <ResetPassword student={studentDialog.student} onLock={lockMutation} onComplete={resetOpenedStudent} onClose={() => { setStudentDialog(null); announceIssued(); }} finalFocus={finalDialogFocus} />}
  </div>;
}

const stages: readonly { stage: Stage; label: string; unit: string }[] = [{ stage: "concept", label: "개념", unit: "개" }, { stage: "quiz", label: "퀴즈", unit: "문항" }, { stage: "practice", label: "실습", unit: "개" }];

function StageProgress({ value, stage, label, unit, studentId }: { value: Progress["concept"]; stage: Stage; label: string; unit: string; studentId: string }) {
  return <div className={`${styles.progress} ${styles[stage]}`}><span>{label}</span><div className={styles.track} role="progressbar" aria-label={`${studentId} ${label} 진도`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value.percent} aria-valuetext={`${value.completed}/${value.total}${unit} 완료, ${value.percent}%`}><span style={{ width: `${value.percent}%` }} /></div><strong aria-hidden="true">{value.percent}%</strong></div>;
}

// The width at which teacher.module.css stacks the list.
const STACKED = "(max-width: 1260px)";

function TeacherStudentRow({ student, lesson, layout, dialogOpen, onOpen }: { student: StudentRow; lesson?: Lesson; layout: "list" | "grid"; dialogOpen: boolean; onOpen: (kind: StudentDialog["kind"], trigger: HTMLButtonElement) => void }) {
  const [expanded, setExpanded] = useState(false);
  const [dialogWasOpen, setDialogWasOpen] = useState(dialogOpen);
  const lock = useYearLock();
  const row = useRef<HTMLTableRowElement>(null);
  const progress = lesson && lesson.mode !== "review" ? progressFor(lesson, student.work) : null;
  const lastActiveAt = student.lastActiveAt ?? student.work?.updatedAt;
  const detailId = `student-detail-${student.uid}`;
  // Work from a mission that left the lesson is not counted but can still be opened.
  const available = !!lesson && (submissionCountFor(lesson, student.work) > 0 || Object.values(student.work?.missions ?? {}).some((record) => record.submission)) || student.work?.review?.status === "pending";
  if (dialogWasOpen !== dialogOpen) {
    setDialogWasOpen(dialogOpen);
    // Focus goes back to the action, which a resize behind the dialog may have folded away.
    if (!dialogOpen && layout === "list" && window.matchMedia(STACKED).matches) setExpanded(true);
  }
  useEffect(() => {
    const media = window.matchMedia(STACKED);
    const onResize = () => {
      // The action in use must not fold away.
      if (media.matches && row.current?.querySelector('[data-row-detail]:focus-within')) setExpanded(true);
    };
    media.addEventListener("change", onResize);
    return () => media.removeEventListener("change", onResize);
  }, []);
  return <tr ref={row} className={styles.studentRow} data-expanded={expanded} onClickCapture={(event) => {
    // Only the stacked list hides the actions when folded; elsewhere they stay in place and the row need not open.
    if (layout === "list" && window.matchMedia(STACKED).matches && (event.target as HTMLElement).closest("[data-row-detail]")) setExpanded(true);
  }}>
    <th scope="row" className={styles.studentIdentity}><div className={styles.identityCopy}><span className={styles.avatar}>{Number(student.studentId.slice(-2))}</span><span><strong>{student.nickname || student.studentId}</strong><small>{student.nickname && `${student.studentId} · `}{student.mustChangePassword ? "비밀번호 변경 필요" : "비밀번호 변경 완료"}</small></span></div><Button variant="ghost" className={styles.detailToggle} aria-label={`${student.studentId} 상세 보기`} title={expanded ? "상세 접기" : "상세 보기"} aria-expanded={expanded} aria-controls={`${detailId}-details ${detailId}-actions`} onClick={() => setExpanded(previous => !previous)}><ChevronDown size={17} aria-hidden="true" /></Button></th>
    <td className={styles.rowSummary}><span className={`${styles.status} ${progress?.status === "completed" ? styles.complete : ""}`}>{progress ? STATUS_LABELS[progress.status] : lesson?.mode === "review" ? "선택 복습" : "수업 미지정"}</span>{student.work?.edited && <span className={styles.practiceNote}>수정 중</span>}{student.work?.review?.status === "pending" && <span className={styles.practiceNote}>확인 대기</span>}</td>
    <td className={styles.stageCell}>
      {progress ? layout === "grid" ? <ActivityProgressRing parts={stages.map(({ stage, label }) => ({ stage, label, ...progress[stage] }))} label={`${student.studentId} 필수 활동 완료율`} size="compact" interactive={false} /> : <div className={styles.stageGroup}>{stages.map(({ stage, label, unit }) => <StageProgress key={stage} value={progress[stage]} stage={stage} label={label} unit={unit} studentId={student.studentId} />)}</div> : <span className={styles.noRecord}>{lesson?.mode === "review" ? "완료율에 포함하지 않는 복습이에요." : "수업 미지정"}</span>}
      <div id={`${detailId}-details`} className={styles.stageDetails} hidden={!expanded}>{progress && stages.map(({ stage, label, unit }) => <span key={stage}>{label} {progress[stage].completed}/{progress[stage].total}{unit} 완료</span>)}{lesson && <span className={styles.practiceState}>{practiceLabel(lesson, student.work)}</span>}<span>최근 활동 {lastActiveAt ? dateLabel(lastActiveAt) : "없음"}</span></div>
    </td>
    <td id={`${detailId}-actions`} data-row-detail className={styles.rowActions}>
      {lesson && <Button variant="outline" disabled={!available} aria-label={`${student.studentId} 제출 작품 보기`} onClick={event => onOpen("submission", event.currentTarget)}><ClipboardCheck size={15} aria-hidden="true" />{student.work?.review?.status === "pending" ? "확인 요청" : available ? "제출 작품" : "미제출"}</Button>}
      <Button variant="ghost" disabled={lock.signInLocked} aria-describedby={lock.signInDescribedBy} aria-label={`${student.studentId} 비밀번호 초기화`} onClick={event => onOpen("reset", event.currentTarget)}><KeyRound size={15} aria-hidden="true" />비밀번호 초기화</Button>
      <Button variant="ghost" disabled={lock.locked} aria-describedby={lock.describedBy} aria-label={`${student.studentId} 명단에서 빼기`} onClick={event => onOpen("remove", event.currentTarget)}><UserMinus size={15} aria-hidden="true" />명단에서 빼기</Button>
    </td>
  </tr>;
}

function practiceLabel(lesson: Lesson, work: WorkSummary | null) {
  if (lesson.practice.type === "programming") {
    const required = requiredMissionsFor(lesson.id);
    const submitted = required.filter((mission) => work?.missions?.[mission.id]?.submission).length;
    const edited = work?.edited;
    const extra = missionsFor(lesson.id).find((mission) => mission.optional && work?.missions?.[mission.id]?.submission);
    return `기본 ${submitted}/${required.length} 제출${extra ? extra.explore ? " · 탐구 제출" : " · 도전 제출" : ""}${edited ? " · 수정 중" : ""}`;
  }
  if (work?.submission) return work.edited ? "제출 완료 · 수정 중" : "제출 완료";
  if (lesson.practice.type === "flowchart") return `${Object.values(work?.missions ?? {}).filter(record => record.submission).length}/4 작품 제출${work?.review?.status === "pending" ? " · 확인 대기" : ""}`;
  if (work?.validated) return "검증 통과 · 제출 전";
  return "아직 제출하지 않았어요";
}

// Trial accounts and students taken off the list, out of the class counts; removed students can be put back.
function OffList({ accounts, onLock, onChanged }: { accounts: OffListAccount[]; onLock: (value: boolean) => void; onChanged: () => Promise<unknown> }) {
  const { session } = useSession();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const summary = useRef<HTMLElement>(null);
  const lock = useYearLock();
  if (!accounts.length) return null;
  async function restore(account: OffListAccount) {
    if (busy) return;
    setBusy(account.uid); setError(""); onLock(true);
    // The restored row leaves this group, so focus its summary once the list is reloaded.
    try { await classroomApi.setListed(account.uid, true, session?.uid); onLock(false); await onChanged(); summary.current?.focus(); }
    catch (problem) { onLock(false); setError(problemMessage(problem)); }
    finally { setBusy(null); }
  }
  return <details className={styles.offList}>
    <summary ref={summary}>명단에서 뺀 계정 {accounts.length}개</summary>
    <p className={styles.dialogNote}>반 통계와 학생 목록에 넣지 않는 계정이에요.</p>
    {error && <p role="alert" className={styles.dialogError}>{error}</p>}
    <ul>{accounts.map(account => <li key={account.uid}>
      <span><strong>{account.studentId}</strong>{account.nickname && ` · ${account.nickname}`}<small>{account.kind === "trial" ? "체험 계정 · 로그인 가능" : "명단에서 뺌 · 로그인 막힘"}</small></span>
      {account.kind === "removed" && <Button variant="outline" disabled={busy !== null || lock.locked} aria-describedby={lock.describedBy} aria-label={`${account.studentId} 다시 넣기`} onClick={() => void restore(account)}>{busy === account.uid ? "넣는 중…" : "다시 넣기"}</Button>}
    </li>)}</ul>
  </details>;
}
