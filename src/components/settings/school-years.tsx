"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { LoadingState } from "@/components/ui/loading-state";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useSession } from "@/components/session-provider";
import { classroomApi } from "@/lib/classroom/client";
import { SCHOOL_YEAR_LIMITS } from "@/lib/classroom/school-year.mjs";
import type { SchoolYears } from "@/lib/classroom/types";
import styles from "./settings.module.css";

type Form = { year: string; grade: string; classCount: string; maxNumber: string };
const FIELDS = [
  { key: "year", label: "학년도", topic: "학년도는", limits: SCHOOL_YEAR_LIMITS.year },
  { key: "grade", label: "학년", topic: "학년은", limits: SCHOOL_YEAR_LIMITS.grade },
  { key: "classCount", label: "반 수", topic: "반 수는", limits: SCHOOL_YEAR_LIMITS.classCount },
  { key: "maxNumber", label: "반별 마지막 번호", topic: "반별 마지막 번호는", limits: SCHOOL_YEAR_LIMITS.maxNumber },
] as const;
const sameForm = (a: Form, b: Form) => FIELDS.every(({ key }) => a[key] === b[key]);

// The teacher's school years: which one operates (students sign in to it), which one this teacher looks at,
// and each year's classes. Every year keeps its own classes, students and work.
// `onEdit`: the form was typed in, emptied or saved, so a "save or undo first" notice above no longer describes it.
// `hold`: why the years cannot change now. Another panel holds unsaved choices of the year looked at, which a change here would drop.
export function SchoolYearsPanel({ uid, hold, onDirtyChange, onEdit }: { uid: string; hold?: string; onDirtyChange: (dirty: boolean) => void; onEdit: () => void }) {
  const { refresh } = useSession();
  const [data, setData] = useState<SchoolYears | null>(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [editing, setEditing] = useState<{ year: number; grade: number } | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState<"save" | "activate" | "view" | null>(null);
  // What went wrong with the form sits under it; what a year's buttons did or could not do sits under the list.
  const [error, setError] = useState("");
  const [wrongField, setWrongField] = useState<keyof Form | null>(null);
  const [listError, setListError] = useState("");
  const [status, setStatus] = useState("");
  const [confirm, setConfirm] = useState<number | null>(null);
  // Where the hold was last run into. It stops showing as soon as the hold is over.
  const [held, setHeld] = useState<"list" | "form" | null>(null);
  if (!hold && held) setHeld(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const countInput = useRef<HTMLInputElement>(null);
  const statusLine = useRef<HTMLParagraphElement>(null);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    let active = true;
    void classroomApi.schoolYears(uid).then(value => { if (active) { setData(value); setLoadError(""); } })
      .catch(problem => { if (active) setLoadError(problem instanceof Error ? problem.message : "학년도 설정을 확인하지 못했어요."); });
    return () => { active = false; };
  }, [uid, attempt]);

  const row = editing && data?.years.find(item => item.year === editing.year)?.grades.find(item => item.grade === editing.grade);
  // A new year starts after the newest one, with the grade taught now.
  const blank: Form = row && editing ? { year: String(editing.year), grade: String(editing.grade), classCount: String(row.classCount), maxNumber: String(row.maxNumber) }
    : { year: data ? String(Math.min(SCHOOL_YEAR_LIMITS.year[1], Math.max(...data.years.map(item => item.year)) + 1)) : "", grade: String(data?.years.find(item => item.year === data.activeYear)?.grades[0]?.grade ?? 2), classCount: "", maxNumber: "30" };
  const value = form ?? blank;
  const dirty = !sameForm(value, blank);
  useEffect(() => { onDirtyChange(dirty); return () => onDirtyChange(false); }, [dirty, onDirtyChange]);

  function change(key: keyof Form, next: string) { setForm({ ...value, [key]: next.replace(/\D/g, "").slice(0, 4) }); setStatus(""); setError(""); setWrongField(null); onEdit(); }
  function startEdit(year: number, grade: number) { setEditing({ year, grade }); setForm(null); setStatus(""); setError(""); setWrongField(null); setListError(""); onEdit(); requestAnimationFrame(() => countInput.current?.focus()); }
  // The button goes away with what it undid, so focus moves to where the next step is.
  function reset() {
    const back = editing ? `school-year-edit-${editing.year}-${editing.grade}` : "school-year-year";
    setEditing(null); setForm(null); setError(""); setWrongField(null); onEdit();
    requestAnimationFrame(() => document.getElementById(back)?.focus());
  }
  async function applied(next: SchoolYears, message: string) {
    if (!alive.current) return;
    setData(next); setStatus(message); setError(""); setListError("");
    // The session carries the year looked at and its classes, so the rest of the teacher screens follow at once.
    await refresh();
    // The pressed button is gone once its year is the one shown or operated: the result takes the focus instead.
    requestAnimationFrame(() => { if (document.activeElement === document.body) statusLine.current?.focus(); });
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy || !data) return;
    const numbers = Object.fromEntries(FIELDS.map(({ key }) => [key, Number(value[key])])) as Record<keyof Form, number>;
    const wrong = FIELDS.find(({ key, limits }) => !/^\d+$/.test(value[key]) || numbers[key] < limits[0] || numbers[key] > limits[1]);
    if (wrong) { setError(`${wrong.topic} ${wrong.limits[0]}부터 ${wrong.limits[1]}까지 넣을 수 있어요.`); setWrongField(wrong.key); document.getElementById(`school-year-${wrong.key}`)?.focus(); return; }
    if (data.years.some(item => item.year === numbers.year && item.locked)) { setError(`${numbers.year}학년도는 기존 기록이 있어 설정을 바꿀 수 없어요.`); return; }
    if (hold) { setError(""); setHeld("form"); return; }
    setBusy("save"); setError(""); setListError(""); setStatus("");
    try {
      const next = await classroomApi.saveSchoolYear(data.revision, numbers, uid);
      setEditing(null); setForm(null); onEdit();
      await applied(next, `${numbers.year}학년도 ${numbers.grade}학년을 ${numbers.classCount}개 반으로 준비했어요.`);
    } catch (problem) { if (alive.current) setError(problem instanceof Error ? problem.message : "학년도를 저장하지 못했어요."); }
    finally { if (alive.current) setBusy(null); }
  }
  async function activate(year: number) {
    if (busy || !data) return;
    setBusy("activate"); setListError(""); setStatus("");
    try { const next = await classroomApi.activateSchoolYear(data.revision, year, uid); setConfirm(null); await applied(next, `운영 학년도를 ${year}학년도로 바꿨어요.`); }
    catch (problem) { if (alive.current) { setConfirm(null); setListError(problem instanceof Error ? problem.message : "운영 학년도를 바꾸지 못했어요."); } }
    finally { if (alive.current) setBusy(null); }
  }
  async function view(year: number) {
    if (busy || !data) return;
    if (hold) { setStatus(""); setListError(""); setHeld("list"); return; }
    setBusy("view"); setListError(""); setStatus("");
    try { await applied(await classroomApi.viewSchoolYear(year, uid), year === data.activeYear ? `운영 학년도(${year}학년도)를 보고 있어요.` : year < data.activeYear ? `${year}학년도를 보고 있어요. 지난 학년도라서 반과 학생 기록은 보기만 할 수 있어요.` : `${year}학년도를 보고 있어요. 운영 전이라 학생은 아직 로그인할 수 없고, 수업과 일정은 미리 준비할 수 있어요.`); }
    catch (problem) { if (alive.current) setListError(problem instanceof Error ? problem.message : "보는 학년도를 바꾸지 못했어요."); }
    finally { if (alive.current) setBusy(null); }
  }

  return <section className={`${styles.panel} ${styles.wide}`} aria-labelledby="school-years-heading">
    <h2 id="school-years-heading">학년도</h2>
    <p>학생은 운영 학년도의 계정으로만 로그인해요. 반·학생·작품·수행평가 기록은 학년도마다 따로 남아 있어서, 다른 학년도를 골라 볼 수 있어요. 지난 학년도의 반과 학생 기록은 보기만 할 수 있고, 다음 학년도는 운영하기 전에 수업과 일정을 미리 준비할 수 있어요.</p>
    {loadError ? <div className={styles.error} role="alert"><p>{loadError}</p><Button variant="outline" onClick={() => setAttempt(count => count + 1)}>다시 불러오기</Button></div> : !data && <LoadingState>학년도 설정을 확인하고 있어요.</LoadingState>}
    {data && <>
      <ul className={styles.years} aria-label="학년도 목록">{data.years.map(item => {
        const active = item.year === data.activeYear, viewing = item.year === data.viewYear;
        return <li key={item.year} data-active={active || undefined}>
          <div className={styles.yearName}><strong>{item.year}학년도</strong>{active && <span className={styles.chip} data-kind="active">운영 중</span>}{viewing && <span className={styles.chip}>보는 중</span>}</div>
          <p className={styles.yearClasses}>{item.grades.map(grade => `${grade.grade}학년 ${grade.classCount}개 반 · 번호 ${grade.maxNumber}번까지`).join(", ")}{item.locked && " · 기존 기록이 있어 반 설정은 바꿀 수 없어요."}</p>
          <div className={styles.yearActions}>
            {!viewing && <Button type="button" variant="outline" aria-disabled={Boolean(busy)} onClick={() => void view(item.year)}>{item.year}학년도 보기</Button>}
            {!active && <Button type="button" variant="outline" aria-disabled={Boolean(busy)} onClick={() => { if (busy) return; if (hold) { setStatus(""); setListError(""); setHeld("list"); } else setConfirm(item.year); }}>{item.year}학년도를 운영 학년도로 바꾸기</Button>}
            {!item.locked && item.grades.map(grade => <Button key={grade.grade} id={`school-year-edit-${item.year}-${grade.grade}`} type="button" variant="ghost" aria-disabled={Boolean(busy)} onClick={() => { if (!busy) startEdit(item.year, grade.grade); }}>{item.year}학년도 {grade.grade}학년 반 수 바꾸기</Button>)}
          </div>
        </li>;
      })}</ul>
      {(listError || (held === "list" && hold)) && <p className={styles.error} role="alert">{listError || hold}</p>}
      <p ref={statusLine} tabIndex={-1} className={styles.status} role="status">{status}</p>
      <form className={styles.yearForm} noValidate onSubmit={event => void save(event)} aria-labelledby="school-year-form-heading">
        <h3 id="school-year-form-heading">{editing ? `${editing.year}학년도 ${editing.grade}학년 반 수 바꾸기` : "새 학년도 준비"}</h3>
        <p id="school-year-form-help">{editing ? "반을 늘리면 빈 반이 더 만들어져요. 학생 계정이 등록된 반과 번호는 줄일 수 없어요." : "학년도와 반 수를 넣으면 빈 반이 만들어져요. 학생 명부는 그 뒤에 등록해요. 반 수는 나중에 바꿀 수 있어요."}</p>
        <div className={styles.yearFields}>{FIELDS.map(({ key, label, limits }) => {
          const fixed = Boolean(editing) && (key === "year" || key === "grade");
          return <div key={key} className={styles.field}><label htmlFor={`school-year-${key}`}>{label}</label><input ref={key === "classCount" ? countInput : undefined} id={`school-year-${key}`} type="text" inputMode="numeric" autoComplete="off" value={value[key]} readOnly={fixed || Boolean(busy)} onChange={event => change(key, event.target.value)} aria-invalid={wrongField === key || undefined} aria-describedby={wrongField === key ? "school-year-form-error school-year-form-help" : "school-year-form-help"} placeholder={`${limits[0]}~${limits[1]}`} /></div>;
        })}</div>
        <div className={styles.actions}><Button type="submit" aria-disabled={Boolean(busy)}>{busy === "save" ? "저장 중" : editing ? "반 수 저장" : "학년도 준비"}</Button>{(editing || dirty) && <Button type="button" variant="ghost" aria-disabled={Boolean(busy)} onClick={() => { if (!busy) reset(); }}>{editing ? "취소" : "비우기"}</Button>}</div>
      </form>
      {(error || (held === "form" && hold)) && <p id="school-year-form-error" className={styles.error} role="alert">{error || hold}</p>}
      <AlertDialog open={confirm !== null} onOpenChange={next => { if (!next && busy !== "activate") setConfirm(null); }}>
        <AlertDialogContent initialFocus={cancel}>
          <AlertDialogHeader><AlertDialogTitle>운영 학년도를 {confirm}학년도로 바꿀까요?</AlertDialogTitle><AlertDialogDescription>지금 운영 학년도는 {data.activeYear}학년도예요. 바꾸면 {confirm}학년도 학생만 로그인할 수 있고, 접속해 있던 {data.activeYear}학년도 학생은 1분 안에 로그아웃돼요. 학년도별 기록은 그대로 남아 있어서 언제든 다시 바꿀 수 있어요.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel ref={cancel} disabled={busy === "activate"}>취소</AlertDialogCancel><AlertDialogAction disabled={busy === "activate"} onClick={() => { if (confirm !== null) void activate(confirm); }}>{busy === "activate" ? "바꾸는 중…" : `${confirm}학년도로 바꾸기`}</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>}
  </section>;
}
