"use client";

import { createContext, useContext, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { Popover } from "@base-ui/react/popover";
import { Button } from "@/components/ui/button";
import { useYearLock } from "@/components/session-provider";
import { Select } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ASSESSMENT_STAGES, EXCUSED_MEMO_LIMIT, EXCUSED_REASONS, EXCUSED_REASON_LABELS, type AssessmentResult } from "@/lib/classroom/assessment";
import type { AssessmentLesson, AssessmentRow, ExcusedChange, ExcusedLesson, ExcusedLogEntry, ExcusedReason, Role } from "@/lib/classroom/types";
import teacher from "./teacher.module.css";
import styles from "./assessment.module.css";

export type ExcusedSave = (changes: ExcusedChange[], reason: ExcusedReason | null, memo: string) => Promise<string | null>;

const byLabel = (role: Role) => role === "instructor" ? "강사" : "선생님";
export const excusedTime = (time: number) => new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Seoul" }).format(time);
const excusedDate = (time: number) => new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", timeZone: "Asia/Seoul" }).format(time);
function lessonDone(value: AssessmentRow["progress"][string]) { return ASSESSMENT_STAGES.every(({ stage }) => value[stage].completed >= value[stage].total); }
const resultText = (result: AssessmentResult) => result.percent === null ? "반영할 수업 없음" : result.score === null ? `${result.percent}%` : `${result.percent}% · ${result.score}점`;

// What the screen calls the number it shows: "진행률" for the 2026 edition, "진도율" (강좌 진도율) for editions that
// use the lesson mean. One word runs through the page, the popover and the dialog.
export const ProgressWord = createContext("진행률");

// One lesson's progress for one student. Chips name only the unfinished stages; the editor and dialog name all three.
export function lessonProgressText(value: AssessmentRow["progress"][string], all = false) {
  if (ASSESSMENT_STAGES.every(({ stage }) => !value[stage].completed)) return "시작 전";
  if (!all && lessonDone(value)) return "다 끝냄";
  return ASSESSMENT_STAGES.filter(({ stage }) => all || value[stage].completed < value[stage].total).map(({ stage, label }) => `${label} ${value[stage].completed}/${value[stage].total}`).join(" · ");
}


function ReasonPicker({ value, onChange, disabled }: { value: ExcusedReason | null; onChange: (value: ExcusedReason | null) => void; disabled: boolean }) {
  return <div className={styles.reasons} role="group" aria-label="사유 (선택)">
    {EXCUSED_REASONS.map((reason) => <button key={reason} type="button" aria-pressed={value === reason} disabled={disabled} onClick={() => onChange(value === reason ? null : reason)}>{EXCUSED_REASON_LABELS[reason]}</button>)}
  </div>;
}

function MemoField({ value, onChange, disabled, placeholder }: { value: string; onChange: (value: string) => void; disabled: boolean; placeholder: string }) {
  return <label className={styles.memo}><span>메모 <small>(선택)</small></span>
    <input value={value} maxLength={EXCUSED_MEMO_LIMIT} disabled={disabled} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
  </label>;
}

// Opens from a remaining-activity chip: puts one lesson of one student in or out of the assessment.
export function ExcusedEditor({ children, uid, studentLabel, lesson, progress, current, preview, onSave }: {
  children: ReactNode; uid: string; studentLabel: string; lesson: AssessmentLesson; progress: AssessmentRow["progress"][string]; current: ExcusedLesson | null;
  preview: (excused: boolean) => AssessmentResult; onSave: ExcusedSave;
}) {
  const group = useId(), word = useContext(ProgressWord);
  const lock = useYearLock();
  const [open, setOpen] = useState(false);
  const [excused, setExcused] = useState(!!current);
  const [reason, setReason] = useState<ExcusedReason | null>(current?.reason ?? null);
  const [memo, setMemo] = useState(current?.memo ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const changed = excused !== !!current || (excused && (reason !== (current?.reason ?? null) || memo.trim() !== (current?.memo ?? "")));
  const before = preview(!!current), after = preview(excused);
  function reset(next: boolean) {
    if (pending.current) return;
    if (next) { setExcused(!!current); setReason(current?.reason ?? null); setMemo(current?.memo ?? ""); setError(""); }
    setOpen(next);
  }
  async function save() {
    if (pending.current || !changed) return;
    pending.current = true; setBusy(true); setError("");
    const problem = await onSave([{ uid, lessonId: lesson.id, excused }], excused ? reason : null, excused ? memo.trim() : "");
    pending.current = false; setBusy(false);
    if (problem) setError(problem); else setOpen(false);
  }
  return <Popover.Root open={open} onOpenChange={(next) => reset(next)} modal="trap-focus">
    <Popover.Trigger className={current ? styles.excusedChip : styles.lessonChip} aria-haspopup="dialog" disabled={lock.locked} aria-describedby={lock.describedBy}>{children}</Popover.Trigger>
    <Popover.Portal>
      <Popover.Positioner className={styles.editorPositioner} side="bottom" align="start" sideOffset={8} collisionPadding={12}>
        <Popover.Popup className={`${teacher.dialog} ${styles.editor}`}>
          <Popover.Title className={styles.editorTitle}>{studentLabel} · {lesson.title}</Popover.Title>
          <Popover.Description className={styles.editorNote}>
            {lessonProgressText(progress, true)} · {current ? `${excusedTime(current.excusedAt)} ${current.byRole === "instructor" ? "강사가" : "선생님이"} 인정결석으로 뺐어요.` : `이 수업을 ${word}에 넣을지 정해요.`}
          </Popover.Description>
          <fieldset className={styles.segment} disabled={busy}>
            <legend className="sr-only">{word} 반영</legend>
            <label><input type="radio" name={group} checked={!excused} onChange={() => setExcused(false)} />{word}에 반영</label>
            <label><input type="radio" name={group} checked={excused} onChange={() => setExcused(true)} />인정결석으로 빼기</label>
          </fieldset>
          {excused && <>
            <div className={styles.fieldLabel} aria-hidden="true">사유 <small>(선택)</small></div>
            <ReasonPicker value={reason} onChange={setReason} disabled={busy} />
            <MemoField value={memo} onChange={setMemo} disabled={busy} placeholder="예: 진단서 받음" />
          </>}
          <p className={styles.preview}><span>저장하면</span>{changed ? <span><s>{resultText(before)}</s> → <strong>{resultText(after)}</strong></span> : <span>{resultText(before)} 그대로</span>}</p>
          {error && <p role="alert" className={teacher.dialogError}>{error}</p>}
          <div className={styles.editorActions}>
            <Popover.Close render={<Button variant="outline" disabled={busy} />}>취소</Popover.Close>
            <Button disabled={busy || !changed} onClick={() => void save()}>{busy ? "저장 중" : "저장"}</Button>
          </div>
        </Popover.Popup>
      </Popover.Positioner>
    </Popover.Portal>
  </Popover.Root>;
}

// Toolbar dialog: one lesson, many students, for a day when several were out together.
export function ExcusedBulkDialog({ lessons, rows, labelFor, excused, log, initialLessonId, returnFocus, onSave, onClose }: {
  lessons: AssessmentLesson[]; rows: AssessmentRow[]; labelFor: (uid: string, studentId: string) => string;
  excused: ExcusedLesson[]; log: ExcusedLogEntry[]; initialLessonId: string; returnFocus: RefObject<HTMLButtonElement | null>; onSave: ExcusedSave; onClose: () => void;
}) {
  const word = useContext(ProgressWord);
  const [lessonId, setLessonId] = useState(initialLessonId);
  const saved = new Set(excused.filter((item) => item.lessonId === lessonId).map((item) => item.uid));
  const [draft, setDraft] = useState(saved);
  const [reason, setReason] = useState<ExcusedReason | null>(null);
  const [memo, setMemo] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showDone, setShowDone] = useState(false);
  const pending = useRef(false);
  // Students who finished the lesson have nothing to excuse; they stay folded away unless the teacher asks.
  const doneRows = rows.filter((row) => lessonDone(row.progress[lessonId]) && !saved.has(row.uid));
  const listed = showDone ? rows : rows.filter((row) => !doneRows.includes(row));
  const adding = rows.filter((row) => draft.has(row.uid) && !saved.has(row.uid));
  const removing = rows.filter((row) => !draft.has(row.uid) && saved.has(row.uid));
  const lesson = lessons.find((item) => item.id === lessonId)!;
  const title = (id: string) => lessons.find((item) => item.id === id)?.title ?? "지금 고르지 않은 수업";
  function pick(next: string) {
    // A reason typed for one lesson must not ride along to another.
    setLessonId(next); setError(""); setShowDone(false); setReason(null); setMemo("");
    setDraft(new Set(excused.filter((item) => item.lessonId === next).map((item) => item.uid)));
  }
  async function save() {
    if (pending.current || (!adding.length && !removing.length)) return;
    pending.current = true; setBusy(true); setError("");
    const problem = await onSave([...adding.map((row) => ({ uid: row.uid, lessonId, excused: true })), ...removing.map((row) => ({ uid: row.uid, lessonId, excused: false }))], reason, memo.trim());
    pending.current = false; setBusy(false);
    if (problem) setError(problem); else onClose();
  }
  const summary = [adding.length && `새로 뺄 학생 ${adding.length}명`, removing.length && `되돌릴 학생 ${removing.length}명`].filter(Boolean).join(" · ");
  return <Dialog open onOpenChange={(next) => { if (!next && !pending.current) onClose(); }}>
    <DialogContent className={`${teacher.dialog} ${styles.bulkDialog}`} finalFocus={returnFocus}>
      <DialogHeader><DialogTitle>인정결석 처리</DialogTitle><DialogDescription>체험학습처럼 여러 학생이 함께 빠진 수업을 한 번에 {word} 계산에서 빼요.</DialogDescription></DialogHeader>
      <div className={teacher.dialogField}><span>수업</span><Select label="인정결석으로 뺄 수업" value={lessonId} disabled={busy} options={lessons.map((item) => ({ value: item.id, label: item.title }))} onValueChange={pick} /></div>
      <fieldset className={styles.studentPick} disabled={busy}>
        <legend className={styles.fieldLabel}>뺄 학생</legend>
        <div className={styles.studentList}>
          {!listed.length && <p className={styles.listEmpty}>모든 학생이 이 수업을 끝냈어요.</p>}
          {listed.map((row) => {
            const value = row.progress[lessonId], done = lessonDone(value) && !saved.has(row.uid), item = excused.find((entry) => entry.uid === row.uid && entry.lessonId === lessonId);
            return <label key={row.uid} data-done={done || undefined}>
              <input type="checkbox" checked={draft.has(row.uid)} disabled={done} onChange={(event) => setDraft((previous) => { const next = new Set(previous); if (event.target.checked) next.add(row.uid); else next.delete(row.uid); return next; })} />
              <strong>{labelFor(row.uid, row.studentId)}</strong>
              <span>{lessonProgressText(value, true)}</span>
              {done ? <small>끝낸 수업</small> : item ? <small className={styles.savedTag}>인정 · {excusedDate(item.excusedAt)}</small> : <small />}
            </label>;
          })}
        </div>
        {doneRows.length > 0 && <button type="button" className={styles.doneToggle} aria-expanded={showDone} onClick={() => setShowDone((value) => !value)}>{showDone ? "끝낸 학생 접기" : `끝낸 학생 ${doneRows.length}명도 보기`}</button>}
      </fieldset>
      {adding.length > 0 && <div className={styles.bulkReason}>
        <div className={styles.fieldLabel} aria-hidden="true">새로 빼는 학생의 사유 <small>(선택)</small></div>
        <ReasonPicker value={reason} onChange={setReason} disabled={busy} />
        <MemoField value={memo} onChange={setMemo} disabled={busy} placeholder="예: 12/3 현장체험학습" />
      </div>}
      <details className={styles.log}>
        <summary>처리 기록 {log.length}건</summary>
        {log.length ? <ul>{log.slice(0, 30).map((entry) => <li key={entry.id}>
          <span>{excusedTime(entry.at)}</span>
          <strong>{labelFor(entry.uid, entry.studentId)}</strong>
          <span>{title(entry.lessonId)} · {entry.action === "excuse" ? `뺌${entry.reason ? ` (${EXCUSED_REASON_LABELS[entry.reason]})` : ""}` : "되돌림"}{entry.memo && <small>{entry.memo}</small>}</span>
          <span>{byLabel(entry.byRole)}</span>
        </li>)}</ul> : <p className={teacher.dialogNote}>아직 처리한 기록이 없어요.</p>}
      </details>
      {error && <p role="alert" className={teacher.dialogError}>{error}</p>}
      <DialogFooter className={styles.bulkFooter}>
        <span role="status">{summary || `${lesson.title}에서 바꾼 학생이 없어요.`}</span>
        <Button variant="outline" disabled={busy} onClick={onClose}>취소</Button>
        <Button disabled={busy || !summary} onClick={() => void save()}>{busy ? "저장 중" : "저장"}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
