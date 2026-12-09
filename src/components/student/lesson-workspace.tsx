"use client";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { classroomApi } from "@/lib/classroom/client";
import { STUDENT_CLASS_POLL_MS } from "@/lib/classroom/features";
import { resumeStageFor } from "@/lib/classroom/lesson-navigation";
import type { Lesson, Work, WorkDraft } from "@/lib/classroom/types";
import { LessonShell } from "./lesson-shell";
import { LessonEditor, type LessonFrame, type WorkspaceView } from "./lesson-editor";
import { readEntryDraft, type EntryExport } from "./read-editor-draft";
import { useWork } from "./use-work";
import styles from "./student.module.css";

export function LessonWorkspace({ lesson, uid, otherCurrent: loadedOtherCurrent, returnOrigin, workspaceWide, practiceFocused, onPracticeFocusedChange, onWorkspaceWideChange, onWorkspaceStageChange }: { lesson: Lesson; uid: string; otherCurrent?: Lesson } & WorkspaceView) {
  const [frame, setFrame] = useState<LessonFrame | null>(null);
  const [initial, setInitial] = useState<Work | null>(null);
  const [otherCurrent, setOtherCurrent] = useState(loadedOtherCurrent);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    void classroomApi.work(lesson.id).then((work) => { if (!cancelled) { setInitial(work); setError(""); } }).catch((problem) => { if (!cancelled) setError(problem instanceof Error ? problem.message : "수업을 불러오지 못했어요."); });
    return () => { cancelled = true; };
  }, [attempt, lesson.id]);
  useEffect(() => {
    let cancelled = false;
    // The page read the class while rendering, so the first check here waits as long as the later ones.
    let fetching = false, fetchedAt = Date.now();
    const refresh = async () => {
      if (fetching || document.visibilityState !== "visible") return;
      fetching = true; fetchedAt = Date.now();
      try { const { classroom, lessons } = await classroomApi.studentClassroom(); if (!cancelled) setOtherCurrent(lessons.find((item) => item.id === classroom.currentLessonId && item.id !== lesson.id)); }
      catch { /* Work requests show actionable errors; a failed announcement refresh does not replace an editor. */ }
      finally { fetching = false; }
    };
    const timer = setInterval(() => { void refresh(); }, STUDENT_CLASS_POLL_MS);
    // Returning from the Entry iframe also fires focus, so it waits as long as the poll.
    const focused = () => { if (Date.now() - fetchedAt >= STUDENT_CLASS_POLL_MS) void refresh(); };
    window.addEventListener("focus", focused);
    return () => { cancelled = true; clearInterval(timer); window.removeEventListener("focus", focused); };
  }, [lesson.id]);
  return <LessonShell lesson={lesson} returnOrigin={returnOrigin} workspaceWide={workspaceWide} practiceFocused={practiceFocused} practiceActive={frame?.stage === "practice"} onPracticeFocusedChange={onPracticeFocusedChange} saveLabel={frame?.saveLabel ?? (error ? "학습 기록 확인 필요" : "학습 불러오는 중…")} save={frame?.save} saveDisabled={frame?.saveDisabled} learningStatus={frame?.learningStatus} navigation={frame?.navigation} otherCurrent={otherCurrent} focusRequest={frame?.focusRequest}>
    {initial ? <StudentWorkEditor lesson={lesson} initial={initial} uid={uid} returnOrigin={returnOrigin} workspaceWide={workspaceWide} practiceFocused={practiceFocused} onPracticeFocusedChange={onPracticeFocusedChange} onWorkspaceWideChange={onWorkspaceWideChange} onWorkspaceStageChange={onWorkspaceStageChange} onFrameChange={setFrame} /> : error ? <div className={styles.empty} role="alert"><h2>수업을 불러오지 못했어요.</h2><p>{error}</p><Button onClick={() => setAttempt(value => value + 1)}>다시 불러오기</Button></div> : <div className={styles.loading} role="status"><BookOpen />저장된 학습을 불러오고 있어요.</div>}
  </LessonShell>;
}


const StudentWorkEditor = memo(function StudentWorkEditor({ lesson, initial: loaded, uid, ...view }: { lesson: Lesson; initial: Work; uid: string; onFrameChange: (frame: LessonFrame) => void } & WorkspaceView) {
  // Open at the first stage with something left; like useWork, only the first loaded record counts.
  const [initial] = useState(() => ({ ...loaded, draft: { ...loaded.draft, stage: resumeStageFor(lesson, loaded) } }));
  const entryExport = useRef<EntryExport | null>(null);
  const readEditorDraft = useCallback((current: WorkDraft) => {
    if (entryExport.current) return readEntryDraft(lesson, current, entryExport.current.read);
    return Promise.resolve(current);
  }, [lesson]);
  // An open Entry function editor holds edits the draft does not have yet, so leaving asks first.
  const editorBusy = useCallback(() => !!entryExport.current?.editing(), []);
  const controller = useWork(loaded, uid, lesson.practice.type === "entryjs" || lesson.practice.type === "programming" ? readEditorDraft : undefined, editorBusy, initial.draft.stage);
  return <LessonEditor lesson={lesson} initial={initial} controller={controller} entryExport={entryExport} {...view} />;
});
