"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { LoadingState } from "@/components/ui/loading-state";
import { useSession, useYearLock } from "@/components/session-provider";
import { ApiError, classroomApi } from "@/lib/classroom/client";
import type { InstructorClasses } from "@/lib/classroom/types";
import styles from "./settings.module.css";

// Which classes of the school year the teacher looks at the instructor account holds. The instructor's classes of
// other years are kept, so each year is assigned on its own: the next year's before it starts operating.
export function InstructorClassesPanel({ uid, onDirtyChange, onEdit }: { uid: string; onDirtyChange: (dirty: boolean) => void; onEdit: () => void }) {
  const { session, refresh } = useSession();
  const lock = useYearLock();
  const [data, setData] = useState<InstructorClasses | null>(null);
  const [chosen, setChosen] = useState<string[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [stale, setStale] = useState(false);
  // The classes of the year looked at change when its class count is saved, here or in another tab.
  const classes = session?.classIds.join() ?? "";
  const [status, setStatus] = useState("");
  const firstChoice = useRef<HTMLInputElement>(null);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    let active = true;
    // Classes read again keep the choices still unsaved, less any class that is gone.
    void classroomApi.instructorClasses(uid).then(value => { if (active) { setData(value); setChosen(previous => previous && previous.filter(id => value.classes.some(item => item.id === id))); setLoadError(""); setError(""); setStale(false); } })
      .catch(problem => { if (active) setLoadError(problem instanceof Error ? problem.message : "강사 담당 반을 확인하지 못했어요."); });
    return () => { active = false; };
  }, [uid, attempt, classes]);

  const selected = chosen ?? data?.assigned ?? [];
  const dirty = !!data && (selected.length !== data.assigned.length || selected.some(id => !data.assigned.includes(id)));
  useEffect(() => { onDirtyChange(dirty); return () => onDirtyChange(false); }, [dirty, onDirtyChange]);
  const waiting = !!data && !!session && data.year > session.activeYear;
  const held = data ? data.classes.filter(item => data.assigned.includes(item.id)).map(item => item.name) : [];

  function toggle(id: string, checked: boolean) {
    if (busy || lock.locked) return;
    setChosen(checked ? [...selected, id] : selected.filter(item => item !== id)); setStatus(""); setError(""); onEdit();
  }
  function reset() { setChosen(null); setError(""); setStatus(""); onEdit(); firstChoice.current?.focus(); }
  async function reload() {
    // The year looked at may be what changed, so the session is read again before the assignment.
    setLoadError(""); setError(""); setStatus(""); setChosen(null);
    await refresh();
    if (alive.current) setAttempt(count => count + 1);
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy || !data || lock.locked || !dirty) return;
    setBusy(true); setError(""); setStatus("");
    try {
      const next = await classroomApi.saveInstructorClasses(data.year, data.assigned, selected, uid);
      if (!alive.current) return;
      setData(next); setChosen(null); setStale(false); onEdit();
      const names = next.classes.filter(item => next.assigned.includes(item.id)).map(item => item.name);
      setStatus(names.length ? `${next.year}학년도 강사 담당 반을 ${names.join(", ")}으로 정했어요.` : `${next.year}학년도 강사 담당 반을 모두 뺐어요.`);
    } catch (problem) {
      if (!alive.current) return;
      setError(problem instanceof Error ? problem.message : "강사 담당 반을 저장하지 못했어요.");
      // The year looked at changed in another tab (409), or became a past one (403): the screen is behind either way.
      setStale(problem instanceof ApiError && (problem.status === 409 || problem.status === 403));
    } finally { if (alive.current) setBusy(false); }
  }

  return <section className={`${styles.panel} ${styles.wide}`} aria-labelledby="instructor-classes-heading">
    <h2 id="instructor-classes-heading">강사 담당 반</h2>
    <p>강사 계정이 수업과 학생을 관리할 반을 학년도마다 정해요. 강사는 운영 학년도의 담당 반만 볼 수 있고, 다른 학년도에 정해 둔 반은 그대로 남아요.</p>
    {loadError ? <div className={styles.error} role="alert"><p>{loadError}</p><Button variant="outline" onClick={() => void reload()}>다시 불러오기</Button></div> : !data && <LoadingState>강사 담당 반을 확인하고 있어요.</LoadingState>}
    {data && !loadError && !data.exists && <p className={styles.note}>강사 계정이 아직 없어요. 강사 계정이 준비되면 여기에서 담당 반을 정할 수 있어요.</p>}
    {data?.exists && !loadError && lock.locked && <p className={styles.note}>{held.length ? `${data.year}학년도에 강사가 맡은 반은 ${held.join(", ")}이에요.` : `${data.year}학년도에는 강사가 맡은 반이 없어요.`} 지난 학년도라서 보기만 할 수 있어요.</p>}
    {data?.exists && !loadError && !lock.locked && <form noValidate onSubmit={event => void save(event)}>
      <fieldset className={styles.classChoices} disabled={busy} aria-describedby="instructor-classes-help">
        <legend>{data.year}학년도에서 강사가 맡을 반</legend>
        <div>{data.classes.map((item, index) => <label key={item.id}><input ref={index ? undefined : firstChoice} type="checkbox" checked={selected.includes(item.id)} onChange={event => toggle(item.id, event.target.checked)} />{item.name}</label>)}</div>
      </fieldset>
      <small id="instructor-classes-help">{waiting ? `운영 학년도를 ${data.year}학년도로 바꾸면 그때부터 강사가 여기에서 고른 반을 봐요.` : "저장하면 강사의 다음 조작부터 적용돼요. 강사 화면의 반 목록은 몇 분 안에 바뀌어요."}</small>
      <div className={styles.actions}><Button type="submit" aria-disabled={busy || !dirty}>{busy ? "저장 중" : dirty && !selected.length ? "담당 반 없이 저장" : "담당 반 저장"}</Button>{dirty && <Button type="button" variant="ghost" aria-disabled={busy} onClick={() => { if (!busy) reset(); }}>되돌리기</Button>}</div>
      {error && <div className={styles.error} role="alert"><p>{error}</p>{stale && <Button variant="outline" onClick={() => void reload()}>최신 배정 불러오기</Button>}</div>}
      <p className={styles.status} role="status">{status}</p>
    </form>}
  </section>;
}
