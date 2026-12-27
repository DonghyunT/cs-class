"use client";

import { useEffect, useRef } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Lesson, Work } from "@/lib/classroom/types";
import { nextStageOf } from "@/lib/classroom/progress";
import { ConceptVisual } from "./concept-visual";
import { ConceptAnswer, ConceptCheckButton, type LessonPanelProps } from "./lesson-concept-panel";
import { StepContext } from "./concept-step-screen";
import { BRICK_STEPS } from "./brick-breaker-steps";
import { CONDITIONAL_STEPS } from "./conditionals-steps";
import { FUNCTION_STEPS } from "./functions-steps";
import { HAMSTER_BOARD_STEPS } from "./hamster-board-steps";
import { HAMSTER_LINE_STEPS } from "./hamster-line-steps";
import { HAMSTER_PET_STEPS } from "./hamster-pet-steps";
import { HAMSTER_ROBOT_STEPS } from "./hamster-robot-steps";
import { LOOP_STEPS } from "./loops-steps";
import { PROGRAMMING_STEPS } from "./programming-steps";
import { ABSTRACTION_STEPS } from "./review/abstraction-steps";
import { FLOWCHART_STEPS } from "./review/flowchart-steps";
import { SANDWICH_STEPS } from "./review/sandwich-steps";
import studentStyles from "./student.module.css";
import styles from "./concept-steps.module.css";

// The step-by-step concept frame: each concept is a few activity screens and then its check question.
// Only the check question is saved, so the number of concepts and everyone's progress stay as they were.
const LESSON_STEPS: Record<string, typeof LOOP_STEPS> = {
  "programming-13": PROGRAMMING_STEPS, "review-abstraction": ABSTRACTION_STEPS, "review-sandwich": SANDWICH_STEPS, "review-flowchart": FLOWCHART_STEPS,
  conditionals: CONDITIONAL_STEPS, loops: LOOP_STEPS, functions: FUNCTION_STEPS, "brick-breaker": BRICK_STEPS,
  "hamster-robot": HAMSTER_ROBOT_STEPS, "hamster-board": HAMSTER_BOARD_STEPS, "hamster-line": HAMSTER_LINE_STEPS, "hamster-pet": HAMSTER_PET_STEPS,
};
export const hasConceptSteps = (lesson: Lesson) => lesson.id in LESSON_STEPS;

/** The screen a student is on in each concept, and how far they have opened it; kept while the lesson page is open. */
export type ConceptPlaces = Record<string, { at: number; open: number }>;

export function ConceptSteps({ lesson, controller, mode, locked, actionLocked, runAction, switchStage, conceptId, places, onPlaces, onSelectConcept }: LessonPanelProps & {
  conceptId: string | undefined;
  places: ConceptPlaces;
  onPlaces: (change: (places: ConceptPlaces) => ConceptPlaces) => void;
  onSelectConcept: (id: string) => void;
}) {
  const { work } = controller;
  const activities = LESSON_STEPS[lesson.id];
  const index = Math.max(0, lesson.concepts.findIndex((item) => item.id === conceptId));
  const concept = lesson.concepts[index];
  const steps = activities[concept.id] ?? [], check = steps.length;
  const { at, open } = placeOf(work, concept.id, check, places);
  const solved = work.conceptSolved.includes(concept.id), free = mode === "preview" || solved;
  const firstUnsolved = lesson.concepts.findIndex((item) => !work.conceptSolved.includes(item.id));
  const after = nextStageOf(lesson, "concept");
  // After a check the focus can be on the bar's button, so the reason is brought into view above the bar.
  const feedback = work.conceptFeedback[concept.id];
  useEffect(() => { if (feedback) { const frame = requestAnimationFrame(() => document.getElementById(`concept-feedback-${concept.id}`)?.scrollIntoView({ block: "nearest" })); return () => cancelAnimationFrame(frame); } }, [feedback, concept.id]);
  // In a window too low for the header and an activity together, a screen starts at the rail so its choices are not under the bar.
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    const box = panel.current!.getBoundingClientRect();
    if (box.top < 0 || box.bottom > innerHeight) panel.current!.scrollIntoView();
  }, [concept.id, at]);
  // The new screen's title takes focus, as it does for a new concept.
  const go = (next: number) => { onPlaces((all) => ({ ...all, [concept.id]: { at: next, open: Math.max(open, next) } })); onSelectConcept(concept.id); };
  const before = lesson.concepts[index - 1];
  const previous = at > 0 ? { label: "이전", onClick: () => go(at - 1) } : before ? { label: "이전 개념", onClick: () => onSelectConcept(before.id) } : undefined;
  const Activity = steps[at];
  return <section ref={panel} id="panel-concept" role="tabpanel" aria-labelledby="tab-concept" tabIndex={0} className={`${studentStyles.stagePanel} ${styles.panel}`}>
    <h2 id="stage-heading-concept" tabIndex={-1} className={studentStyles.srOnly}>직접 해 보고 바로 확인해요</h2>
    <nav className={styles.rail} aria-label="개념 목록">{lesson.concepts.map((item, i) => {
      const done = work.conceptSolved.includes(item.id), current = item.id === concept.id;
      const place = placeOf(work, item.id, (activities[item.id] ?? []).length, places);
      const state = done ? "확인 완료" : work.conceptFeedback[item.id]?.correct === false ? "다시 생각해 보기" : current ? "지금 보는 개념" : "확인 전";
      return <button key={item.id} type="button" title={item.title} aria-current={current ? "step" : undefined} data-done={done ? "" : undefined} disabled={locked || !(mode === "preview" || done || current || firstUnsolved < 0 || i <= firstUnsolved)} onClick={() => onSelectConcept(item.id)}>
        <span className={styles.mark} aria-hidden="true">{done ? <Check size={16} /> : i + 1}</span>
        <span className={studentStyles.srOnly}><strong>{item.title}</strong> <small>{state}{current && ` · 화면 ${check + 1}개 중 ${at + 1}번째`}</small></span>
        <span className={styles.dots} aria-hidden="true">{Array.from({ length: (activities[item.id] ?? []).length + 1 }, (_, n) => <i key={n} data-state={done || n < place.open ? "done" : undefined} data-now={current && n === at ? "" : undefined} />)}</span>
      </button>;
    })}</nav>
    <article id={`concept-${concept.id}`} className={styles.article}>
      <p className={styles.eyebrow}><span>개념 {index + 1} / {lesson.concepts.length}</span><strong>{concept.title}</strong>{solved && <span className={studentStyles.solved}><Check size={15} aria-hidden="true" />완료</span>}</p>
      {Activity ? <StepContext value={{ titleId: `concept-title-${concept.id}`, open: free || open > at, pass: () => onPlaces((all) => ({ ...all, [concept.id]: { at, open: Math.max(open, at + 1) } })), previous, onNext: () => go(at + 1), locked }}><Activity key={`${concept.id}-${at}`} /></StepContext>
        : <div className={styles.screen}>
          <header className={styles.heading}><h3 id={`concept-title-${concept.id}`} tabIndex={-1}>배운 것을 확인해요</h3></header>
          <div className={styles.check}>
            <ConceptAnswer concept={concept} controller={controller} mode={mode} locked={locked} />
            <details key={concept.id} className={styles.summary} onToggle={(event) => { if (event.currentTarget.open) event.currentTarget.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }}><summary>개념 정리 보기<ChevronDown size={16} aria-hidden="true" /></summary><div>
              <p className={studentStyles.keyPoint}>{concept.keyPoint ?? concept.explanation}</p><ConceptVisual conceptId={concept.id} />
              {concept.keyPoint && <p className={studentStyles.explanation}>{concept.explanation}</p>}
              {concept.example && <div className={studentStyles.example}><span>예를 들어 볼까요?</span><p>{concept.example}</p></div>}
            </div></details>
          </div>
          <div className={styles.bar} data-tone="idle">
            {previous && <Button variant="ghost" disabled={locked} onClick={previous.onClick}><ArrowLeft size={16} aria-hidden="true" />{previous.label}</Button>}
            <p>{solved ? "" : "맞히면 다음으로 넘어갈 수 있어요."}</p>
            <div className={styles.barActions}>
              <ConceptCheckButton concept={concept} controller={controller} actionLocked={actionLocked} runAction={runAction} />
              {free && (index < lesson.concepts.length - 1
                ? <Button id={solved ? `concept-next-${concept.id}` : undefined} aria-describedby={solved ? `concept-feedback-${concept.id}` : undefined} variant={solved ? "default" : "outline"} disabled={locked} onClick={() => onSelectConcept(lesson.concepts[index + 1].id)}>다음 개념<ArrowRight size={16} aria-hidden="true" /></Button>
                : after && <Button id={solved ? `concept-next-${concept.id}` : undefined} aria-describedby={solved ? `concept-feedback-${concept.id}` : undefined} variant={solved ? "default" : "outline"} disabled={actionLocked} onClick={() => void switchStage(after)}>{after === "practice" ? "실습으로 이동" : "퀴즈로 이동"}<ArrowRight size={16} aria-hidden="true" /></Button>)}
            </div>
          </div>
        </div>}
    </article>
  </section>;
}

// A student who has already answered comes back to the question, not to the first activity. Saving a changed answer drops its
// feedback, so the saved answer counts too.
function placeOf(work: Work, id: string, check: number, places: ConceptPlaces) {
  const answered = work.conceptSolved.includes(id) || !!work.conceptFeedback[id] || !!work.draft.conceptAnswers[id];
  return places[id] ?? (answered ? { at: check, open: check } : { at: 0, open: 0 });
}
