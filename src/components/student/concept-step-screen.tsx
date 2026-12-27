"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import styles from "./concept-steps.module.css";

// One screen of the step-by-step concept frame (concept-steps.tsx): a title, one activity, and a bar with the result and the way on.

export type StepNote = { tone: "idle" | "try" | "good"; text: string };
export const idle = (text: string): StepNote => ({ tone: "idle", text });
export const again = (text: string): StepNote => ({ tone: "try", text });
export const good = (text: string): StepNote => ({ tone: "good", text });

// Particles after a number (or a place that ends in one, like B3) follow how it is read: 삼이 but 사가.
const after = (withClosing: string, open: string) => (n: number | string) => `${n}${"013678".includes(String(n).slice(-1)) ? withClosing : open}`;
export const eul = after("을", "를"), iga = after("이", "가"), ira = after("이라", "라"), eun = after("은", "는"), wa = after("과", "와"), ieyo = after("이에요", "예요");

export type StepFrame = {
  titleId: string;
  /** The next screen is open: this activity was finished, or the student or teacher may skip it. */
  open: boolean;
  /** Opens the next screen; the activity calls it when the student has done what the screen asks. */
  pass: () => void;
  previous?: { label: string; onClick: () => void };
  onNext: () => void;
  locked: boolean;
};
export const StepContext = createContext<StepFrame | null>(null);
export function useStep() {
  const frame = useContext(StepContext);
  if (!frame) throw new Error("StepContext is missing");
  return frame;
}

const off = (element: Element) => element.matches(":disabled, [aria-disabled='true']");
export function StepScreen({ title, lead, note, run, waiting, children }: {
  title: string; lead: string; note: StepNote;
  /** The button that tries the student's choice. Leave it out once there is nothing left to try. */
  run?: { label: string; disabled?: boolean; onClick: () => void };
  /** A choice without a run button is still playing, so its controls come back in a moment. */
  waiting?: boolean;
  children: ReactNode;
}) {
  const { titleId, open, previous, onNext, locked } = useStep();
  const root = useRef<HTMLDivElement>(null), next = useRef<HTMLButtonElement>(null), wasOpen = useRef(open);
  // Focus moves to the next button only if it was lost or is still on this screen, and never off a slider in use.
  useEffect(() => {
    const active = document.activeElement;
    if (open && !wasOpen.current && (!active || active === document.body || root.current?.contains(active) && !active.matches("input"))) next.current?.focus({ preventScroll: true });
    wasOpen.current = open;
  }, [open]);
  // A pressed button that is then disabled or gone would drop a keyboard user out of the screen. Give the focus back to it
  // when it returns, or go on at the bar's button, or at the title of a new case; a run that is still playing is waited for.
  const pressed = useRef<HTMLElement | null>(null), retry = useRef<HTMLButtonElement>(null), hasRun = !!run, canRun = !!run && !run.disabled, finished = note.tone === "good";
  useEffect(() => {
    const last = pressed.current, active = document.activeElement;
    if (!last || active && active !== document.body && !(active === last && off(last))) return;
    const target = last.isConnected && !off(last) ? last : canRun ? retry.current : finished && open ? next.current : finished !== hasRun || waiting ? null : document.getElementById(titleId);
    target?.focus({ preventScroll: true });
  }, [note.text, hasRun, canRun, waiting, finished, open, titleId]);
  return <div ref={root} className={styles.screen} onFocusCapture={(event) => { pressed.current = event.target as HTMLElement; }}>
    <header className={styles.heading}><h3 id={titleId} tabIndex={-1}>{title}</h3><p>{lead}</p></header>
    <div className={styles.activity}>{children}</div>
    <div className={styles.bar} data-tone={note.tone}>
      {previous && <Button variant="ghost" disabled={locked} onClick={previous.onClick}><ArrowLeft size={16} aria-hidden="true" />{previous.label}</Button>}
      <p role="status">{note.tone === "good" && <Check size={18} aria-hidden="true" />}<span>{note.text}</span></p>
      <div className={styles.barActions}>
        {run && <Button ref={retry} disabled={run.disabled} onClick={run.onClick}>{run.label}</Button>}
        {(open || !run) && <Button ref={next} variant={run ? "outline" : "default"} disabled={!open || locked} onClick={onNext}>다음<ArrowRight size={16} aria-hidden="true" /></Button>}
      </div>
    </div>
  </div>;
}

// Plays from 0 to `total` steps in `ms`; `t` keeps the last position so the finished picture stays.
export function useRun() {
  const [t, setT] = useState(0), [running, setRunning] = useState(false), frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  function reset() { cancelAnimationFrame(frame.current); setRunning(false); setT(0); }
  function run(total: number, ms: number, onEnd: () => void) {
    cancelAnimationFrame(frame.current);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setT(total); onEnd(); return; }
    const started = performance.now();
    setT(0); setRunning(true);
    const tick = (now: number) => {
      const part = Math.min(1, Math.max(0, (now - started) / ms));
      setT(total * part);
      if (part < 1) { frame.current = requestAnimationFrame(tick); return; }
      setRunning(false); onEnd();
    };
    frame.current = requestAnimationFrame(tick);
  }
  return { t, running, run, reset };
}

/** Said while the right place is held but not yet long enough to count. */
export const HOLD = idle("좋아요, 거기서 잠깐 멈춰 보세요.");
/** Passes once `right` has stayed true for a moment: sliding past the answer is not an answer, resting on it is. True from then on. */
export function useSettled(right: boolean) {
  const { pass } = useStep(), [settled, setSettled] = useState(false), latest = useRef(pass);
  useEffect(() => { latest.current = pass; });
  useEffect(() => { if (!right || settled) return; const timer = setTimeout(() => { setSettled(true); latest.current(); }, 500); return () => clearTimeout(timer); }, [right, settled]);
  return settled;
}

/** Several short cases on one screen: each is answered right before the next one opens, and the last one passes. */
export function useRounds<T>(rounds: readonly T[], first: string, more: { label: string; note: string }, onMore?: () => void) {
  const { pass } = useStep(), [at, setAt] = useState(0), [solved, setSolved] = useState(false), [note, setNote] = useState(idle(first));
  const last = at === rounds.length - 1;
  return {
    round: rounds[at], at, last, solved, note, setNote,
    win(text: string) { setSolved(true); setNote(good(text)); if (last) pass(); },
    /** The button that opens the next case, for StepScreen's `run`. */
    more: solved && !last ? { label: more.label, onClick: () => { setAt(at + 1); setSolved(false); setNote(idle(more.note)); onMore?.(); } } : undefined,
  };
}

// Entry-looking blocks, in darker shades of Entry's category colours so white text stays readable. `on` marks the one running now.
export type BlockKind = "event" | "flow" | "moving" | "looks" | "brush" | "variable" | "ask" | "judge" | "calc" | "hardware";
export const StepBlock = ({ kind, on, children }: { kind: BlockKind; on?: boolean; children: ReactNode }) => <div className={styles.block} data-kind={kind} data-on={on ? "" : undefined}>{children}</div>;
export const StepLoop = ({ head, on, children }: { head: ReactNode; on?: boolean; children: ReactNode }) => <div className={styles.loop} data-on={on ? "" : undefined}><div className={styles.loopHead}>{head}</div><div className={styles.loopBody}>{children}</div></div>;
export const StepValue = ({ children }: { children: ReactNode }) => <b className={styles.value}>{children}</b>;

/** Puts a few commands in order: a press adds one to the plan, another press takes it out. `at` is the command running now. */
export function StepPlan<T extends string>({ items, plan, at = -1, disabled, onPlan }: { items: readonly { id: T; kind: BlockKind; label: string }[]; plan: readonly T[]; at?: number; disabled?: boolean; onPlan: (plan: T[]) => void }) {
  return <>
    <div className={styles.palette} role="group" aria-label="명령 고르기">{items.map((item) => <button key={item.id} type="button" className={styles.block} data-kind={item.kind} data-used={plan.includes(item.id) ? "" : undefined} aria-pressed={plan.includes(item.id)} disabled={disabled} onClick={() => onPlan(plan.includes(item.id) ? plan.filter((id) => id !== item.id) : [...plan, item.id])}>{item.label}{plan.includes(item.id) && <span className={styles.nth}>{plan.indexOf(item.id) + 1}번째</span>}</button>)}</div>
    <ol className={styles.plan} aria-label="내가 정한 순서">{items.map((_, i) => { const item = items.find(({ id }) => id === plan[i]); return <li key={i}>{item ? <StepBlock kind={item.kind} on={at === i}>{item.label}</StepBlock> : <span className={styles.blank}>{i + 1}번째 명령</span>}</li>; })}</ol>
  </>;
}

export const Truth = ({ value }: { value: boolean | null }) => <b className={styles.truth} data-value={value ?? undefined}>{value === null ? "?" : value ? "참" : "거짓"}</b>;

export function StepSlider({ label, value, min, max, step = 1, unit = "", disabled, onChange }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; disabled?: boolean; onChange: (value: number) => void }) {
  return <label className={styles.slider}><span>{label} <b>{value}{unit}</b></span><input type="range" min={min} max={max} step={step} value={value} disabled={disabled} aria-valuetext={`${value}${unit}`} onChange={(event) => onChange(Number(event.target.value))} /></label>;
}

export function Stepper({ label, value, min, max, unit = "", disabled, onChange }: { label: string; value: number; min: number; max: number; unit?: string; disabled?: boolean; onChange: (value: number) => void }) {
  return <div className={styles.stepper} role="group" aria-label={label}><span>{label}</span>
    <button type="button" aria-label={`${label} 줄이기`} disabled={disabled || value <= min} onClick={() => onChange(value - 1)}><Minus size={18} aria-hidden="true" /></button>
    <output aria-live="polite">{value}{unit}</output>
    <button type="button" aria-label={`${label} 늘리기`} disabled={disabled || value >= max} onClick={() => onChange(value + 1)}><Plus size={18} aria-hidden="true" /></button>
  </div>;
}

/** Choices that look like cards; the chosen one is pressed. */
export function StepChoices<T extends string | number>({ label, items, value, disabled, onChange }: { label: string; items: readonly { id: T; label: string; picture?: string }[]; value: T | null; disabled?: boolean; onChange: (id: T) => void }) {
  return <div className={styles.choices} role="group" aria-label={label} data-pictures={items.some((item) => item.picture) ? "" : undefined}>{items.map((item) => <button key={item.id} type="button" aria-pressed={value === item.id} disabled={disabled} onClick={() => onChange(item.id)}>
    {item.picture && <svg viewBox="0 0 100 80" aria-hidden="true"><path d={item.picture} fill="none" stroke="#202b3a" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></svg>}<span>{item.label}</span>
  </button>)}</div>;
}
