"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { classroomApi, setExpectedUser } from "@/lib/classroom/client";
import { SESSION_ACTIVITY_MS, SESSION_RETRY_MS, STUDENT_IDLE_TIMEOUT_MS } from "@/lib/classroom/features";
import styles from "./session-provider.module.css";
import type { Session } from "@/lib/classroom/types";

interface SessionContextValue {
  checkFailed: boolean; // `error` came from a check that did not get through, so checking again can help.
  session: Session | null; loading: boolean; configured: boolean; error: string;
  acceptSession: (session: Session) => void; refresh: () => Promise<void>; logout: () => Promise<void>;
  teacherClassId?: string; selectTeacherClass: (classId: string) => void;
}
const Context = createContext<SessionContextValue | null>(null);
const CLASS_KEY = "cs-teacher-class";
function clearClassMemory() { try { sessionStorage.removeItem(CLASS_KEY); } catch { /* Selection still works with storage blocked. */ } }
// Q&A drafts outlive their screen in this tab, so the session end clears every class's draft here.
// With `keepUid` only other accounts' drafts go, and the open screen keeps what it shows.
function clearDrafts(keepUid?: string) {
  if (!keepUid) window.dispatchEvent(new Event("cs-draft-clear"));
  const kept = `cs-community-draft:${keepUid}:`;
  try { for (const key of Object.keys(sessionStorage)) if (key.startsWith("cs-community-draft:") && !(keepUid && key.startsWith(kept))) sessionStorage.removeItem(key); } catch { /* Nothing was stored with storage blocked. */ }
}
function rememberedClass(value: Session) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(CLASS_KEY) ?? "null");
    return saved?.uid === value.uid && value.classIds.includes(saved.classId) ? saved.classId as string : undefined;
  } catch { return undefined; }
}
export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const current = useRef<Session | null>(null);
  const [loading, setLoading] = useState(true); const [configured, setConfigured] = useState(true);
  const [error, setError] = useState(""); const [checkFailed, setCheckFailed] = useState(false); const [remaining, setRemaining] = useState<number | null>(null);
  const activity = useRef(0); const lastSent = useRef(0); const busy = useRef(false);
  const checked = useRef(0); // Last time the server confirmed this session (session read or activity touch).
  const generation = useRef(0);
  const [selectedClass, setSelectedClass] = useState<{ uid: string; classId: string } | null>(null);
  const applySession = useCallback((value: Session, restoreClass: boolean) => {
    generation.current += 1;
    // A switch drops every draft; otherwise this account's drafts stay (a reload) and only drafts another
    // account left in this tab go, as when another tab changed the shared cookie before this reload.
    clearDrafts(current.current && current.current.uid !== value.uid ? undefined : value.uid);
    if (!restoreClass) clearClassMemory();
    const classId = value.role !== "student" ? (restoreClass ? rememberedClass(value) : undefined) ?? value.classIds[0] : undefined;
    setSelectedClass(classId ? { uid: value.uid, classId } : null);
    current.current = value; setExpectedUser(value.uid); setSession(value); activity.current = lastSent.current = Date.now() - value.idleMs; setError(""); setCheckFailed(false); setLoading(false);
  }, []);
  // Called after an actual login; loading the existing cookie below keeps this tab's selection.
  const acceptSession = useCallback((value: Session) => applySession(value, false), [applySession]);
  const clear = useCallback((message = "") => { generation.current += 1; clearClassMemory(); setSelectedClass(null); clearDrafts(); current.current = null; setExpectedUser(null); setSession(null); setError(message); setCheckFailed(false); setRemaining(null); setLoading(false); }, []);
  const selectTeacherClass = useCallback((classId: string) => {
    const value = current.current;
    if (!value || value.role === "student" || !value.classIds.includes(classId)) return;
    setSelectedClass({ uid: value.uid, classId });
    try { sessionStorage.setItem(CLASS_KEY, JSON.stringify({ uid: value.uid, classId })); } catch { /* In-memory selection remains available. */ }
  }, []);
  const refresh = useCallback(async () => {
    const started = generation.current;
    try {
      const value = await classroomApi.session(); if (started !== generation.current) return; setConfigured(value.configured);
      if (value.session && (!current.current || value.session.uid === current.current.uid)) {
        if (!current.current) applySession(value.session, true);
        else { current.current = value.session; setSession(value.session); activity.current = Math.max(activity.current, Date.now() - value.session.idleMs); }
        checked.current = Date.now();
      } else clear(value.reason === "SESSION_REPLACED" ? "다른 곳에서 로그인되었거나 계정이 초기화되어 로그아웃됐어요." : value.reason === "SESSION_EXPIRED" ? "오랫동안 사용하지 않아 로그아웃됐어요." : value.reason === "SCHOOL_YEAR_CLOSED" ? "지금은 이 학년도의 수업이 열려 있지 않아요. 선생님께 알려 주세요." : "");
    } catch (problem) { if (started === generation.current) { setError(problem instanceof Error ? problem.message : "접속을 확인하지 못했어요."); setCheckFailed(true); } }
    finally { if (started === generation.current) setLoading(false); }
  }, [applySession, clear]);
  const logout = useCallback(async () => { const started = generation.current; await classroomApi.logout(); if (started === generation.current) clear(); }, [clear]);
  useEffect(() => { let alive = true; queueMicrotask(() => { if (alive) void refresh(); }); const ended = (event: Event) => clear((event as CustomEvent<string>).detail); window.addEventListener("cs-session-ended", ended); return () => { alive = false; window.removeEventListener("cs-session-ended", ended); }; }, [refresh, clear]);
  const sessionUid = session?.uid;
  useEffect(() => {
    if (!sessionUid) return;
    const uid = sessionUid;
    const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("cs-class-activity");
    const onActivity = (event: Event) => {
      if (!event.isTrusted || !current.current) return;
      // Work inside a sandboxed frame (the Entry editor) reaches this page only as that frame's messages.
      // `parent` is readable even on a cross-origin frame, so this needs no DOM scan per message; the page's own messages don't count.
      if (event instanceof MessageEvent && (event.source === window || (event.source as Window | null)?.parent !== window)) return;
      const now = Date.now(); if (now - activity.current < 1000) return;
      activity.current = now; channel?.postMessage({ uid, at: now });
    };
    if (channel) channel.onmessage = (event) => { if (event.data?.uid === uid && typeof event.data.at === "number" && event.data.at <= Date.now() + 1000) activity.current = Math.max(activity.current, event.data.at); };
    const events = ["pointerdown", "keydown", "input", "scroll", "touchstart", "message"];
    events.forEach((name) => window.addEventListener(name, onActivity, { passive: true, capture: true }));
    let retryAt = 0, triedCheck = 0;
    const timer = window.setInterval(async () => {
      const value = current.current; if (!value) return;
      const now = Date.now(); const left = value.idleTimeoutMs - (now - activity.current);
      setRemaining(value.role === "student" && left <= 60_000 ? Math.max(0, Math.ceil(left / 1000)) : null);
      if (left <= 0) {
        void classroomApi.logout().catch(() => undefined);
        clear("오랫동안 사용하지 않아 로그아웃됐어요. 저장된 작업은 다음 로그인에서 이어갈 수 있어요.");
        return;
      }
      if (busy.current) return;
      // Unsent activity always goes out, with its real age, so the server never times out a student the page still counts as active.
      if (activity.current > lastSent.current && now - lastSent.current >= SESSION_ACTIVITY_MS && now >= retryAt) {
        busy.current = true;
        const started = generation.current;
        try { const touched = await classroomApi.touch(Math.min(STUDENT_IDLE_TIMEOUT_MS, Math.max(0, now - activity.current))); if (started === generation.current) { lastSent.current = Date.now() - touched.session.idleMs; current.current = touched.session; setSession(touched.session); checked.current = Date.now(); } }
        catch { retryAt = Date.now() + SESSION_RETRY_MS; /* 401 is handled by the central event. */ }
        finally { busy.current = false; }
      // A failed check waits as long as a successful one, so an offline tab does not retry every second.
      } else if (document.visibilityState === "visible" && now - Math.max(checked.current, triedCheck) >= SESSION_ACTIVITY_MS) { triedCheck = now; busy.current = true; try { await refresh(); } finally { busy.current = false; } }
    }, 1000);
    const onFocus = async () => {
      if (busy.current || Date.now() - checked.current < SESSION_ACTIVITY_MS) return;
      busy.current = true; try { await refresh(); } finally { busy.current = false; }
    }; window.addEventListener("focus", onFocus);
    return () => { window.clearInterval(timer); channel?.close(); events.forEach((name) => window.removeEventListener(name, onActivity, true)); window.removeEventListener("focus", onFocus); };
  }, [sessionUid, clear, refresh]); // Session timing lives in refs; no listener churn on polling.
  const beforeWarning = useRef<HTMLElement | null>(null); // Where focus was before it reached the warning's button.
  async function extend() { const started = generation.current; try { const result = await classroomApi.touch(); if (started === generation.current) { applySession(result.session, true); setRemaining(null); if (beforeWarning.current?.isConnected) beforeWarning.current.focus(); } } catch (problem) { if (started === generation.current) setError(problem instanceof Error ? problem.message : "접속을 연장하지 못했어요."); } }
  const teacherClassId = session && session.role !== "student" ? selectedClass?.uid === session.uid && session.classIds.includes(selectedClass.classId) ? selectedClass.classId : session.classIds[0] : undefined;
  return <Context.Provider value={{ session, loading, configured, error, checkFailed, acceptSession, refresh, logout, teacherClassId, selectTeacherClass }}>
    {children}
    {remaining !== null && session && <div className={styles.warning}><div>{/* The seconds stay outside the alert, or a screen reader would read it again every second. */}<strong role="alert">곧 자동 로그아웃돼요.<span className="sr-only"> 계속 사용하기를 눌러 주세요.</span></strong><p>{remaining}초 안에 계속 사용하기를 눌러 주세요.</p></div><button type="button" onFocus={(event) => { beforeWarning.current = event.relatedTarget as HTMLElement | null; }} onClick={() => void extend()}>계속 사용하기</button></div>}
  </Context.Provider>;
}
// The school year a teacher looks at when it is not the operating one. A past year can be read but not changed;
// a later one is being prepared: its classes can be set up, but its students cannot sign in yet.
export function useOtherYear() {
  const { session } = useSession();
  return session && session.role !== "student" && session.schoolYear !== session.activeYear ? { year: session.schoolYear, past: session.schoolYear < session.activeYear } : null;
}
export const YEAR_NOTICE_ID = "school-year-notice";
// For a control that changes a class's records (`locked`: off in a past year) or makes something a student signs in
// with (`signInLocked`: off in any year but the operating one). The app shell's notice is the reason given.
export function useYearLock() {
  const other = useOtherYear();
  const locked = other?.past === true, signInLocked = other !== null;
  return { locked, describedBy: locked ? YEAR_NOTICE_ID : undefined, signInLocked, signInDescribedBy: signInLocked ? YEAR_NOTICE_ID : undefined };
}
export function useSession() { const value = useContext(Context); if (!value) throw new Error("SessionProvider is missing"); return value; }

export function useTeacherClass(explicitClassId?: string) {
  const { session, teacherClassId, selectTeacherClass } = useSession();
  const source = `${session?.uid ?? ""}:${explicitClassId ?? ""}`;
  const [override, setOverride] = useState<{ source: string; classId: string } | null>(null);
  // The class this screen last showed while the session had it.
  const [held, setHeld] = useState<{ source: string; classId: string } | null>(null);
  const staff = session && session.role !== "student" ? session : null;
  const wanted = override?.source === source ? override.classId : explicitClassId;
  const has = !!staff && wanted !== undefined && staff.classIds.includes(wanted);
  if (has && wanted !== undefined && !(held?.source === source && held.classId === wanted)) setHeld({ source, classId: wanted });
  // When the session loses the class on screen (the school year or the instructor's classes changed elsewhere), the
  // screen moves to a class the member has now, as if they had picked it, and does not keep the other one's records.
  // An address naming a class the member never had here is still asked for, and the server refuses it.
  const lost = !!staff && wanted !== undefined && !has && held?.source === source && held.classId === wanted;
  if (lost && teacherClassId) setOverride({ source, classId: teacherClassId });
  const classId = session?.role === "student" ? undefined : lost ? teacherClassId : wanted ?? teacherClassId;
  useEffect(() => {
    if (!classId) return;
    selectTeacherClass(classId);
    // A class the screen moved to on its own goes in the address as a picked one does, so a reload opens it again.
    if (override?.source !== source || override.classId !== classId || !location.pathname.startsWith("/teacher")) return;
    const url = new URL(location.href);
    if (url.searchParams.get("classId") === classId) return;
    url.searchParams.set("classId", classId); url.searchParams.delete("lessonId"); url.searchParams.delete("studentId"); url.searchParams.delete("review");
    history.replaceState(history.state, "", url.pathname + url.search + url.hash);
  }, [classId, selectTeacherClass, override, source]);
  const setClassId = useCallback((next: string) => {
    if (!session || session.role === "student" || !session.classIds.includes(next)) return;
    setOverride({ source, classId: next }); selectTeacherClass(next);
    if (location.pathname.startsWith("/teacher")) {
      const url = new URL(location.href); url.searchParams.set("classId", next);
      if (classId !== next) { url.searchParams.delete("lessonId"); url.searchParams.delete("studentId"); url.searchParams.delete("review"); }
      history.replaceState(history.state, "", url.pathname + url.search + url.hash);
    }
  }, [session, source, classId, selectTeacherClass]);
  return { classId, setClassId };
}
