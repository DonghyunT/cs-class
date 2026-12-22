"use client";

import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { CalendarCheck, CalendarX2, CheckCircle2, ClipboardCheck, Download, Gauge, SlidersHorizontal, Users } from "lucide-react";
import { Toast } from "@base-ui/react/toast";
import { AppShell } from "@/components/app-shell";
import { useSession, useTeacherClass, useYearLock } from "@/components/session-provider";
import { Button } from "@/components/ui/button";
import { SuccessToasts } from "@/components/ui/toast";
import { ASSESSMENT_STAGES, EXCUSED_REASON_LABELS, courseResult, courseSheet, formatScale } from "@/lib/classroom/assessment";
import { courseOf, coursesOf, curriculumById, curriculumOfClass, yearOfClass, type Course, type Scale } from "@/lib/classroom/curriculum";
import { ApiError, classroomApi } from "@/lib/classroom/client";
import { xlsx } from "@/lib/classroom/xlsx";
import type { AssessmentRow, ExcusedAbsences, ExcusedChange, ExcusedLesson, ExcusedReason, StoredScale, TeacherAssessment } from "@/lib/classroom/types";
import { ExcusedBulkDialog, ExcusedEditor, ProgressWord, lessonProgressText } from "./assessment-excused";
import { ScaleEditorDialog } from "./assessment-scale";
import { problemMessage } from "./presentation";
import { TeacherToolbar } from "./teacher-toolbar";
import teacher from "./teacher.module.css";
import styles from "./assessment.module.css";

export function TeacherAssessmentView({ classId }: { classId?: string }) {
  const { session } = useSession();
  // The loaded class names its edition. Until it arrives the class in the address does, or any class of the member:
  // they all belong to the school year in view.
  const [loaded, setLoaded] = useState<string>();
  const word = (loaded ? curriculumById(loaded) : curriculumOfClass(classId && session?.classIds.includes(classId) ? classId : session?.classIds[0])).rule === "lesson-mean" ? "진도율" : "진행률";
  return <AppShell title={`수행평가 ${word}`} teacher>{session && session.role !== "student" && (session.classIds.length ? <ProgressWord.Provider value={word}><Assessment key={`${session.uid}:${classId}`} classId={classId} onEdition={setLoaded} /></ProgressWord.Provider> : <div className={teacher.empty}><Users size={28} aria-hidden="true" /><h1>아직 담당 반이 없어요.</h1><p>{session.role === "instructor" ? "선생님이 설정 화면에서 강사 담당 반을 정하면 수행평가 진행률을 확인할 수 있어요." : "담당 반이 연결되면 수행평가 진행률을 확인할 수 있어요."}</p></div>)}</AppShell>;
}

function Assessment({ classId, onEdition }: { classId?: string; onEdition: (edition: string | undefined) => void }) {
  const { session, refresh } = useSession(), word = useContext(ProgressWord);
  const { classId: selectedClassId, setClassId } = useTeacherClass(classId);
  const lock = useYearLock();
  const [data, setData] = useState<TeacherAssessment | null>(null);
  // Starts as the class's open lessons, the ones its students' dashboards add up.
  const [chosen, setChosen] = useState<string[] | null>(null);
  // Which course's assessment the lesson choices and table show; starts on the one the class's current lesson belongs to.
  const [part, setPart] = useState<string | null>(null);
  const [area, setArea] = useState<"portfolio" | "exam">("portfolio");
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState("");
  // Names start hidden so the table can be opened in front of a class.
  const [showNames, setShowNames] = useState(false);
  const [unfinishedOnly, setUnfinishedOnly] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [scaleOpen, setScaleOpen] = useState(false);
  const [toastManager] = useState(() => Toast.createToastManager());
  const bulkButton = useRef<HTMLButtonElement>(null);
  const scaleButton = useRef<HTMLButtonElement>(null);
  const tabRefs = useRef<{ portfolio: HTMLButtonElement | null; exam: HTMLButtonElement | null }>({ portfolio: null, exam: null });
  const request = useRef(0);
  // The class changes from the picker and also when the session loses the class on screen (another school year, an
  // instructor's class taken away): either way nothing read for the class before stays.
  const [shownClassId, setShownClassId] = useState(selectedClassId);
  if (shownClassId !== selectedClassId) { setShownClassId(selectedClassId); setData(null); setChosen(null); setPart(null); setArea("portfolio"); setError(""); setFetching(true); setBulkOpen(false); setScaleOpen(false); }
  // An answer still on its way for the class before is dropped before that screen is painted, not a moment after.
  useLayoutEffect(() => () => { request.current += 1; }, [selectedClassId]);

  // Callers mark the request as fetching; the effect below starts from the initial fetching state.
  const load = useCallback((lessonIds?: string[]) => {
    const version = ++request.current;
    return classroomApi.assessment(selectedClassId, lessonIds).then((result) => {
      if (version !== request.current) return;
      // Saves that finished while this read was on its way are newer than the scales or excusals the read carries.
      setData((previous) => {
        if (!previous || previous.classroom.id !== result.classroom.id) return result;
        const scales = previous.scales.revision > result.scales.revision ? previous.scales : result.scales;
        const report = previous.report && result.report && previous.report.excused.revision > result.report.excused.revision
          ? { ...result.report, excused: previous.report.excused } : result.report;
        return { ...result, scales, report };
      });
      setError("");
      setChosen((previous) => previous ?? result.lessons.filter((lesson) => lesson.opened).map((lesson) => lesson.id));
    }, (problem: unknown) => {
      if (version === request.current) setError(problemMessage(problem));
    }).finally(() => { if (version === request.current) setFetching(false); });
  }, [selectedClassId]);

  useEffect(() => {
    void load();
    return () => { request.current += 1; };
  }, [load]);

  function selectClass(next: string) {
    if (data && !data.classrooms.some((item) => item.id === next) || next === selectedClassId) return;
    setClassId(next);
  }
  function reload(lessonIds?: string[]) {
    setFetching(true); void load(lessonIds);
  }

  const report = data?.report ?? null;
  // The assessments are the courses of the class's curriculum edition, which the response names: the session's
  // school year can lag behind a class picked in another tab.
  const curriculum = data ? curriculumById(data.curriculum) : curriculumOfClass(selectedClassId), courses = coursesOf(curriculum), meanRule = curriculum.rule === "lesson-mean";
  useEffect(() => onEdition(data?.curriculum), [data?.curriculum, onEdition]);
  // Without a current lesson of a course: the first course where courses are fixed assessments (2026, as before
  // editions), otherwise the latest course the class has an open lesson in.
  const fallback = curriculum.layout === "courses" ? [...courses].reverse().find((course) => data?.lessons.some((lesson) => lesson.opened && course.lessonIds.includes(lesson.id))) : undefined;
  const activeCourse = courses.find((course) => course.id === part) ?? courseOf(curriculum, data?.classroom.currentLessonId) ?? fallback ?? courses[0];
  const activePart = activeCourse.id, partLabel = activeCourse.name;
  const scaleFor = (course: Course): Scale | undefined => data?.curriculum === "2026" ? course.scale : data?.scales.courses[course.id];
  const scale = scaleFor(activeCourse);
  const anyScale = courses.some((course) => !!scaleFor(course));
  const hasTabs = !!data && curriculum.id !== "2026";
  const inPart = (id: string, course = activeCourse) => course.lessonIds.includes(id);
  const result = (row: AssessmentRow, ids: readonly string[], excusedItems: readonly ExcusedLesson[]) => courseResult(row, ids, excusedItems, curriculum.rule, scale);
  const partChoices = data?.lessons.filter((lesson) => inPart(lesson.id)) ?? [];
  // One read covers every assessment; the part only decides which of the loaded lessons are added up.
  const partIds = report?.lessonIds.filter((id) => inPart(id)) ?? [];
  const reportLessons = partIds.map((id) => data!.lessons.find((lesson) => lesson.id === id)!);
  const stale = !!report && !!chosen && (chosen.length !== report.lessonIds.length || chosen.some((id) => !report.lessonIds.includes(id)));
  const excused = report?.excused.items.filter((item) => partIds.includes(item.lessonId)) ?? [];
  const scored = report?.rows.map((row, index) => ({ row, index, result: result(row, partIds, excused) })) ?? [];
  // Whether the lessons the table adds up (those loaded, or those chosen before a first load) are exactly the course's
  // open ones as this same response reports them: that is what the student's course card adds up.
  const basis = report && !stale ? partIds : chosen?.filter((id) => inPart(id)) ?? [];
  const chosenOpen = partChoices.every((lesson) => lesson.opened === basis.includes(lesson.id));
  // A student whose every chosen lesson is excused has no percent; the teacher still needs to see them.
  const shown = unfinishedOnly ? scored.filter(({ result }) => result.percent === null || result.percent < 100) : scored;
  const uncounted = scored.filter(({ result }) => result.percent === null).length;
  const excusedStudents = new Set(excused.map((item) => item.uid)).size;
  const labelFor = (uid: string, studentId: string) => {
    const index = report?.rows.findIndex((row) => row.uid === uid) ?? -1;
    if (showNames) return [studentId, report?.rows[index]?.nickname].filter(Boolean).join(" ");
    return index < 0 ? "명단 밖 학생" : `학생 ${index + 1}`;
  };

  // Saves to csExcusedAbsences and recalculates in place: the progress already on screen does not change.
  async function saveExcused(changes: ExcusedChange[], reason: ExcusedReason | null, memo: string): Promise<string | null> {
    if (!data || !report) return `${word}을 먼저 불러와 주세요.`;
    try {
      const saved: ExcusedAbsences = await classroomApi.saveExcused(data.classroom.id, report.excused.revision, changes, reason, memo, session?.uid);
      setData((previous) => previous?.report ? { ...previous, report: { ...previous.report, excused: saved } } : previous);
      const lessonTitle = (id: string) => reportLessons.find((lesson) => lesson.id === id)?.title ?? "";
      const one = changes.length === 1 ? changes[0] : null;
      const title = one ? `${labelFor(one.uid, report.rows.find((row) => row.uid === one.uid)?.studentId ?? "")} · ${lessonTitle(one.lessonId)} 수업을 ${one.excused ? "인정결석으로 뺐어요" : `다시 ${word}에 넣었어요`}.` : `${lessonTitle(changes[0].lessonId)} 수업의 인정결석 처리를 저장했어요.`;
      toastManager.close(); toastManager.add({ id: "excused", title, priority: "low" });
      return null;
    } catch (problem) { return problemMessage(problem); }
  }

  async function saveScale(nextScale: StoredScale | null): Promise<{ error: string | null; stale?: boolean }> {
    if (!data) return { error: "반 정보를 먼저 불러와 주세요." };
    try {
      const saved = await classroomApi.saveAssessmentScale(yearOfClass(data.classroom.id), data.scales.revision, activePart, nextScale, session?.uid);
      setData((previous) => previous && yearOfClass(previous.classroom.id) === yearOfClass(data.classroom.id) ? { ...previous, scales: saved } : previous);
      toastManager.close();
      toastManager.add({
        id: "scale",
        title: nextScale ? `${partLabel} 강좌 배점을 저장했어요.` : `${partLabel} 강좌 배점을 비웠어요.`,
        priority: "low",
      });
      return { error: null };
    } catch (problem) {
      return { error: problemMessage(problem), stale: problem instanceof ApiError && problem.status === 409 };
    }
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    let next: "portfolio" | "exam" | null = null;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") next = area === "portfolio" ? "exam" : "portfolio";
    else if (event.key === "Home") next = "portfolio";
    else if (event.key === "End") next = "exam";
    if (!next) return;
    event.preventDefault();
    setArea(next);
    tabRefs.current[next]?.focus();
  }

  function download() {
    if (!data || !report) return;
    const checkedAt = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Seoul" }).format(report.checkedAt);
    // The class's own school year: the next year has a class of the same name, and a past year's file is saved later.
    const year = yearOfClass(data.classroom.id);
    // One workbook holds every assessment, a sheet for each course that has loaded lessons.
    const sheets = courses.flatMap((course) => {
      const lessons = report.lessonIds.filter((id) => inPart(id, course)).map((id) => data.lessons.find((lesson) => lesson.id === id)!);
      return lessons.length ? [courseSheet(year, data.classroom.name, checkedAt, lessons, report.rows, report.excused.items, { name: course.name, scale: scaleFor(course) }, curriculum.rule)] : [];
    });
    const url = URL.createObjectURL(new Blob([xlsx(sheets)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const link = document.createElement("a");
    link.href = url; link.download = `${year}학년도-수행평가-${word}-${data.classroom.name}-${checkedAt.replace(/\D/g, "")}.xlsx`;
    // Attached for the click: some browsers (older Firefox) ignore clicks on a detached link.
    document.body.append(link);
    try { link.click(); } finally { link.remove(); URL.revokeObjectURL(url); }
    toastManager.close(); toastManager.add({ id: "download", title: `${data.classroom.name} 수행평가 엑셀 파일을 내려받기 시작했어요.`, priority: "low" });
  }

  const portfolioBody = <>
    {data && chosen && <section className={styles.lessons} aria-labelledby="assessment-lessons-title">
      <div className={teacher.sectionHeading}><div><h2 id="assessment-lessons-title">평가할 수업</h2><p>{!data.lessons.some((lesson) => lesson.opened) ? "지금 열린 수업이 없어서 골라 둔 수업이 없어요. 평가할 수업을 직접 골라 주세요." : meanRule ? "처음에는 지금 열린 수업을 골라 두었어요. 선택 복습은 넣지 않아요." : "처음에는 지금 열린 정규 수업을 골라 두었어요. 복습 수업은 성적에 넣지 않아요."}</p></div></div>
      <div className={styles.parts} role="group" aria-label="수행평가 구분">{courses.map((item) => <button key={item.id} type="button" aria-pressed={item.id === activePart} onClick={() => setPart(item.id)}>{item.name}<small>{chosen.filter((id) => inPart(id, item)).length}개 선택</small></button>)}</div>
      {data.curriculum !== "2026" && (
        <div className={styles.scaleBar}>
          <p className={styles.scaleSummary}>
            <strong>{partLabel} 배점</strong>
            <span>{scale ? formatScale(scale) : "미정 · 점수는 비워 두어요."}</span>
          </p>
          {session?.role === "teacher" ? (
            <Button ref={scaleButton} type="button" variant="outline" disabled={lock.locked} aria-describedby={lock.describedBy} onClick={() => setScaleOpen(true)}>
              <SlidersHorizontal size={15} aria-hidden="true" />
              {scale ? "배점 수정" : "배점 설정"}
            </Button>
          ) : (
            <span className={styles.scaleRoleNote}>배점은 선생님 계정에서 정해요.</span>
          )}
        </div>
      )}
      {partChoices.length ? <fieldset className={styles.lessonChoices}><legend className="sr-only">{partLabel} 수행평가에 넣을 수업</legend>{partChoices.map((lesson) => <label key={lesson.id} className={teacher.pendingFilter}>
        <input type="checkbox" checked={chosen.includes(lesson.id)} onChange={(event) => setChosen(event.target.checked ? [...chosen, lesson.id] : chosen.filter((id) => id !== lesson.id))} />
        <span>{lesson.title}</span><small>{lesson.opened ? "열림" : "닫힘"}</small>
      </label>)}</fieldset> : <p className={teacher.inlineNote}>{partLabel} 수행평가에 넣을 정규 수업이 아직 없어요.</p>}
      {meanRule && partChoices.length > 0 && <p className={teacher.inlineNote}>{!basis.length && chosenOpen ? "이 강좌에는 지금 열린 수업이 없어요." : chosenOpen ? "지금 열린 수업 그대로예요. 인정결석이 없는 학생은 학생 화면의 강좌 진도율과 같아요." : "지금 열린 수업과 다른 묶음이에요. 학생 화면은 열린 수업으로 계산해서 값이 다를 수 있어요."}</p>}
      <div className={styles.loadRow}>
        <Button disabled={fetching || !chosen.length} onClick={() => reload(data.lessons.filter((lesson) => chosen.includes(lesson.id)).map((lesson) => lesson.id))}><Gauge size={16} aria-hidden="true" />{report ? `${word} 다시 불러오기` : `${word} 불러오기`}</Button>
        <span>{!chosen.length ? `수업을 하나 이상 고르면 ${word}을 불러올 수 있어요.` : stale ? "고른 수업이 바뀌었어요. 다시 불러와야 표에 반영돼요." : meanRule ? "버튼을 누를 때만 모든 강좌에서 고른 수업의 학생 기록을 읽어요." : "버튼을 누를 때만 두 평가에서 고른 수업의 학생 기록을 읽어요."}</span>
      </div>
    </section>}
    {data && report && <section className={teacher.students} aria-labelledby="assessment-table-title">
      <div className={teacher.sectionHeading}><div><h2 id="assessment-table-title">{scale ? (meanRule ? "학생별 강좌 진도율과 점수" : "학생별 진행률과 점수") : "학생별 강좌 진도율"}</h2><p>{reportLessons.length ? `${reportLessons.map((lesson) => lesson.title).join(" · ")} 기준이에요.` : `${partLabel} 수행평가로 불러온 수업이 없어요. 위에서 수업을 고르고 ${word}을 다시 불러와 주세요.`}</p></div></div>
      {reportLessons.length > 0 && <>
      <div className={`${teacher.summary} ${styles.summary}`}>
        <div><Users size={19} aria-hidden="true" /><span>등록 학생</span><strong>{scored.length}<small>명</small></strong></div>
        <div><CheckCircle2 size={19} aria-hidden="true" /><span>{scale ? `100% (${scale.max}점)` : "100%"}</span><strong>{scored.filter(({ result }) => result.percent === 100).length}<small>명</small></strong></div>
        <div><Gauge size={19} aria-hidden="true" /><span>100% 미만</span><strong>{scored.filter(({ result }) => result.percent !== null && result.percent < 100).length}<small>명</small></strong></div>
        <div><CalendarX2 size={19} aria-hidden="true" /><span>인정결석 제외</span><strong>{excusedStudents}<small>명{excused.length > 0 && ` · ${excused.length}개 수업`}</small></strong></div>
      </div>
      <div className={teacher.listToolbar}><span>{data.classroom.name} · {partLabel}</span><div className={teacher.filters}>
        <label className={teacher.pendingFilter}><input type="checkbox" checked={showNames} onChange={(event) => setShowNames(event.target.checked)} />학번·닉네임 보기</label>
        <label className={teacher.pendingFilter}><input type="checkbox" checked={unfinishedOnly} onChange={(event) => setUnfinishedOnly(event.target.checked)} />100% 미만만</label>
        <Button ref={bulkButton} variant="outline" disabled={!scored.length || lock.locked} aria-describedby={lock.describedBy} onClick={() => setBulkOpen(true)}><CalendarCheck size={15} aria-hidden="true" />인정결석 처리</Button>
        <Button variant="outline" disabled={!scored.length || stale} aria-describedby={stale ? "assessment-stale" : undefined} onClick={download}><Download size={15} aria-hidden="true" />엑셀 내려받기</Button>
      </div></div>
      {stale && <p id="assessment-stale" className={teacher.inlineNote}>고른 수업이 바뀌기 전에 불러온 결과예요. {word}을 다시 불러오면 엑셀로 내려받을 수 있어요.</p>}
      <p className={teacher.resultCount} role="status">{shown.length}명 표시 · 전체 {scored.length}명{unfinishedOnly && uncounted > 0 && ` · 반영할 수업이 없는 ${uncounted}명 포함`}</p>
      {scored.length > 0 && <p className={styles.legend}><span className={styles.legendSwatch} aria-hidden="true" /><span><strong>인정</strong> 표시 수업은 그 학생의 {word} 계산에서 빠져요.{!lock.locked && " 남은 활동을 누르면 인정결석으로 빼거나 되돌릴 수 있어요."}</span></p>}
      {!scored.length ? <div className={teacher.empty}><Users size={28} aria-hidden="true" /><h3>등록된 학생이 없어요.</h3></div> : !shown.length ? <div className={teacher.empty}><CheckCircle2 size={28} aria-hidden="true" /><h3>모든 학생이 100%예요.</h3></div> : <div className={styles.tableScroll}>
        <table className={teacher.table}><caption className="sr-only">{data.classroom.name} 수행평가 {word}</caption>
          <thead><tr><th scope="col">학생</th><th scope="col">{meanRule ? "강좌 진도율" : "전체 진행률"}</th><th scope="col">점수</th>{meanRule ? <th scope="col">완료한 수업</th> : ASSESSMENT_STAGES.map(({ label }) => <th key={label} scope="col">{label}</th>)}<th scope="col">남은 활동</th></tr></thead>
          <tbody>{shown.map((scoredRow) => {
            const { row, index } = scoredRow;
            const studentLabel = showNames ? row.studentId : `학생 ${index + 1}`;
            // One chip per unfinished or excused lesson, so the list grows with lessons rather than stages.
            const chips = reportLessons.flatMap((lesson) => {
              const value = row.progress[lesson.id];
              const current = scoredRow.result.excused.find((item) => item.lessonId === lesson.id) ?? null;
              const missing = ASSESSMENT_STAGES.filter(({ stage }) => value[stage].completed < value[stage].total);
              if (!current && !missing.length) return [];
              const text = current ? <><span className={styles.excusedBadge}>인정</span>{" "}{lesson.title}{showNames && current.reason && ` · ${EXCUSED_REASON_LABELS[current.reason]}`}</> : `${lesson.title} · ${lessonProgressText(value)}`;
              return [<li key={lesson.id}><ExcusedEditor uid={row.uid} studentLabel={studentLabel} lesson={lesson} progress={value} current={current}
                preview={(out) => courseResult(row, partIds, [...excused.filter((item) => !(item.uid === row.uid && item.lessonId === lesson.id)), ...(out ? [{ uid: row.uid, lessonId: lesson.id, reason: null, memo: "", excusedAt: 0, byRole: "teacher" as const }] : [])], curriculum.rule, scale)}
                onSave={saveExcused}>{text}</ExcusedEditor></li>];
            });
            const { result } = scoredRow;
            return <tr key={row.uid}>
              <th scope="row">{showNames ? <>{row.studentId}{row.nickname && <small className={styles.nickname}>{row.nickname}</small>}</> : `학생 ${index + 1}`}</th>
              <td className={styles.number}>{result.percent === null ? "—" : `${result.percent}%`}{result.excused.length > 0 && <small className={styles.counted}>{result.counted.length ? `${reportLessons.length}개 중 ${result.counted.length}개 반영` : "반영할 수업 없음"}</small>}</td>
              <td className={styles.number}><strong>{result.score === null ? "—" : `${result.score}점`}</strong></td>
              {meanRule ? <td className={styles.number}>{result.counted.length ? `${result.done}/${result.counted.length}` : "—"}</td> : ASSESSMENT_STAGES.map(({ stage }) => <td key={stage} className={styles.number}>{result.totals[stage].total ? `${result.totals[stage].completed}/${result.totals[stage].total}` : "—"}</td>)}
              <td>{chips.length ? <ul className={styles.remaining}>{chips}</ul> : <span className={teacher.noRecord}>없음</span>}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>}
      </>}
    </section>}
  </>;

  return <div className={teacher.page}>
    <div className={teacher.heading}>
      <div><p className={teacher.kicker}>선생님 공간</p><h1>수행평가 {word}</h1><p>{meanRule ? `고른 수업마다 같은 비중으로 낸 강좌 진도율이에요.${!data ? "" : anyScale ? " 배점을 정한 강좌는 100%일 때만 만점이고, 모자란 구간마다 정한 점수만큼 내려가요." : " 배점은 아직 정하지 않아서 점수는 비워 두었어요."}` : `개념·퀴즈·실습을 1/3씩 반영한 전체 진행률로 점수를 계산해요. ${courses.flatMap((course) => course.scale ? [`${course.name}은 ${course.scale.max}점 만점에 ${course.scale.step}%가 모자랄 때마다`] : []).join(", ")} 2점씩 내려가요(최저 ${courses.flatMap((course) => course.scale ? [`${course.scale.floor}점`] : []).join("·")}).`} 인정결석으로 뺀 수업은 그 학생의 계산에서 빠져요.</p>
        {data?.curriculum === "2026" && <p>2026학년도 평가 항목과 배점으로 계산해요. 확정 성적은 평가 당시 내려받은 엑셀 파일을 확인해 주세요.</p>}</div>
    </div>
    <TeacherToolbar classId={selectedClassId ?? data?.classroom.id} classrooms={data?.classrooms} onClassChange={selectClass} onRefresh={() => reload(report?.lessonIds)} refreshing={fetching} updatedAt={report?.checkedAt ?? null} />
    {hasTabs && (
      <div className={styles.areaTabs} role="tablist" aria-label="수행평가 영역">
        <button
          ref={(node) => { tabRefs.current.portfolio = node; }}
          type="button"
          role="tab"
          id="assessment-tab-portfolio"
          aria-controls="assessment-panel-portfolio"
          aria-selected={area === "portfolio"}
          tabIndex={area === "portfolio" ? 0 : -1}
          onClick={() => setArea("portfolio")}
          onKeyDown={handleTabKeyDown}
        >포트폴리오 (강좌별)</button>
        <button
          ref={(node) => { tabRefs.current.exam = node; }}
          type="button"
          role="tab"
          id="assessment-tab-exam"
          aria-controls="assessment-panel-exam"
          aria-selected={area === "exam"}
          tabIndex={area === "exam" ? 0 : -1}
          onClick={() => setArea("exam")}
          onKeyDown={handleTabKeyDown}
        >온라인 시험 (회차별)</button>
      </div>
    )}
    {error && <div className={teacher.error} role="alert"><p>{error}</p><Button variant="outline" disabled={fetching} onClick={() => reload(report?.lessonIds)}>다시 불러오기</Button></div>}
    {!data && !error && <div className={teacher.loading} role="status"><span className={teacher.loadingBar} /><p>반 정보를 불러오고 있어요.</p></div>}
    {hasTabs ? (
      area === "exam" ? (
        <div role="tabpanel" id="assessment-panel-exam" aria-labelledby="assessment-tab-exam" className={styles.examPanel}>
          <div className={teacher.empty}>
            <ClipboardCheck size={28} aria-hidden="true" />
            <h2>온라인 시험 (회차별) 기능은 준비 중이에요.</h2>
            <p>시험 회차 관리, 감독·채점, 회차별 엑셀 내려받기 기능은 다음 단계에서 추가할 예정이에요.</p>
          </div>
        </div>
      ) : (
        <div role="tabpanel" id="assessment-panel-portfolio" aria-labelledby="assessment-tab-portfolio">
          {portfolioBody}
        </div>
      )
    ) : portfolioBody}
    {bulkOpen && data && report && reportLessons.length > 0 && <ExcusedBulkDialog lessons={reportLessons} rows={report.rows} labelFor={labelFor} excused={excused} log={report.excused.log}
      initialLessonId={reportLessons.some((lesson) => lesson.id === data.classroom.currentLessonId) ? data.classroom.currentLessonId! : reportLessons[0].id}
      returnFocus={bulkButton} onSave={saveExcused} onClose={() => setBulkOpen(false)} />}
    {scaleOpen && data && data.curriculum !== "2026" && session?.role === "teacher" && (
      <ScaleEditorDialog
        year={yearOfClass(data.classroom.id)}
        course={activeCourse}
        current={data.scales.courses[activePart] ?? null}
        returnFocus={scaleButton}
        onSave={saveScale}
        onReload={() => { void refresh(); reload(report?.lessonIds); }}
        onClose={() => setScaleOpen(false)}
      />
    )}
    <SuccessToasts manager={toastManager} />
  </div>;
}
