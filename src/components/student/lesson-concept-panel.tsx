"use client";

import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, Lightbulb, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Lesson, Question, Stage, WorkAction } from "@/lib/classroom/types";
import type { LessonMode, WorkController } from "./work-controller";
import { ConceptVisual } from "./concept-visual";
import { ConceptAssemble } from "./concept-assemble";
import { assembledIds } from "@/lib/classroom/assemble";
import { nextStageOf } from "@/lib/classroom/progress";
import { FunctionConcepts } from "./function-concepts";
import { ReviewConcepts } from "./review/concepts";
import styles from "./student.module.css";
import conceptStyles from "@/components/ui/concept-layout.module.css";
import { ConceptSteps, hasConceptSteps, type ConceptPlaces } from "./concept-steps";

export type LessonPanelProps = {
  lesson: Lesson;
  controller: WorkController;
  mode: LessonMode;
  locked: boolean;
  actionLocked: boolean;
  runAction: (action: WorkAction, focusId: string | readonly string[]) => Promise<void>;
  switchStage: (stage: Stage) => Promise<void>;
};

export function AnswerChoices({ question, answer, disabled, onChange, titleId }: { question: Question; answer?: string; disabled: boolean; onChange: (answer: string) => void; titleId?: string }) {
  return <fieldset className={styles.answers} disabled={disabled} aria-labelledby={titleId}><legend className={titleId ? styles.srOnly : undefined}>{question.prompt}</legend>
    {question.options.map((option) => <label key={option.id} className={answer === option.id ? styles.selectedAnswer : ""}>
      <input type="radio" name={`answer-${question.id}`} value={option.id} checked={answer === option.id} onChange={() => onChange(option.id)} />
      <span>{option.label}</span>
    </label>)}
  </fieldset>;
}

export function Hint({ hint }: { hint: string }) {
  return <details className={styles.hint}><summary><Lightbulb size={16} aria-hidden="true" />힌트 보기</summary><p>{hint}</p></details>;
}

type Concept = Lesson["concepts"][number];
function answerState(concept: Concept, { work, draft }: WorkController) {
  const feedback = work.conceptFeedback[concept.id], answer = draft.conceptAnswers[concept.id], assemble = concept.question.assemble;
  return {
    solved: work.conceptSolved.includes(concept.id),
    // Feedback is about the saved answer, so it hides while another one is chosen.
    feedback: feedback && answer === work.draft.conceptAnswers[concept.id] ? feedback : undefined,
    answered: assemble ? assembledIds(answer).length === assemble.slots.length : !!answer,
  };
}

// The check question with its hint and feedback, shared by both concept screens.
export function ConceptAnswer({ concept, controller, mode, locked }: { concept: Concept; controller: WorkController; mode: LessonMode; locked: boolean }) {
  const { draft, update } = controller, { solved, feedback } = answerState(concept, controller);
  const setAnswer = (answer: string) => { const conceptAnswers = { ...draft.conceptAnswers }; if (answer) conceptAnswers[concept.id] = answer; else delete conceptAnswers[concept.id]; update({ ...draft, conceptAnswers }); };
  return <>{concept.question.assemble ? <ConceptAssemble question={concept.question} answer={draft.conceptAnswers[concept.id]} disabled={locked || solved} solved={solved} onChange={setAnswer} /> : concept.question.scene ? <>
    <p id={`concept-question-${concept.id}`} className={styles.conceptQuestion}>{concept.question.prompt}</p>
    <div className={styles.conceptScene} role="group" aria-label="비교해 볼 내용">{concept.question.scene.map((line, i) => <code key={`${i}-${line}`}>{line}</code>)}</div>
    <AnswerChoices titleId={`concept-question-${concept.id}`} question={concept.question} answer={draft.conceptAnswers[concept.id]} disabled={locked || solved} onChange={setAnswer} />
  </> : <AnswerChoices question={concept.question} answer={draft.conceptAnswers[concept.id]} disabled={locked || solved} onChange={setAnswer} />}<Hint hint={concept.question.hint} />
    {feedback && <p id={`concept-feedback-${concept.id}`} tabIndex={-1} role="status" className={feedback.correct ? styles.feedbackGood : styles.feedbackRetry}>{feedback.correct && <Check size={16} />}<span><strong>{feedback.correct ? "맞았어요." : "다시 생각해 보기"}</strong> {feedback.message}</span></p>}
    {feedback && <p className={styles.smallNote}>{mode === "preview" ? "확인 결과는 이 창에만 남아요." : "확인 결과는 저장 버튼 없이 바로 저장돼요."}</p>}
  </>;
}

export function ConceptCheckButton({ concept, controller, actionLocked, runAction }: Pick<LessonPanelProps, "controller" | "actionLocked" | "runAction"> & { concept: Concept }) {
  const { solved, answered } = answerState(concept, controller);
  if (solved) return null;
  return <Button disabled={actionLocked || !answered} onClick={() => void runAction({ type: "check-concept", conceptId: concept.id }, [`concept-next-${concept.id}`, `concept-feedback-${concept.id}`])}>{controller.busy ? "확인 중…" : "정답 확인"}</Button>;
}

export function LessonConceptPanel({ places, onPlaces, ...props }: LessonPanelProps & {
  conceptId: string | undefined;
  places: ConceptPlaces;
  onPlaces: (change: (places: ConceptPlaces) => ConceptPlaces) => void;
  experienceVersion: number;
  onResetExperience: () => void;
  onSelectConcept: (id: string) => void;
}) {
  return hasConceptSteps(props.lesson) ? <ConceptSteps {...props} places={places} onPlaces={onPlaces} /> : <ConceptPage {...props} />;
}

function ConceptPage({ lesson, controller, mode, locked, actionLocked, runAction, switchStage, conceptId, experienceVersion, onResetExperience, onSelectConcept }: LessonPanelProps & {
  conceptId: string | undefined;
  experienceVersion: number;
  onResetExperience: () => void;
  onSelectConcept: (id: string) => void;
}) {
  const { work } = controller;
  const reviewType = lesson.practice.type === "sandwich" || lesson.practice.type === "abstraction" || lesson.practice.type === "flowchart" ? lesson.practice.type : null;
  // The functions and algorithm lessons replace the static picture with a hands-on experience above the explanation.
  const functionsLesson = lesson.id === "functions";
  // Assembled checks must be solved in order, so the next concept stays closed until this one is right.
  const assembling = lesson.concepts.some((concept) => concept.question.assemble);
  const firstOpen = lesson.concepts.findIndex((concept) => !work.conceptSolved.includes(concept.id));
  const experience = (node: ReactNode) => <div className={styles.experienceBlock} data-concept-experience><header className={styles.experienceHeading}><strong>개념 체험</strong><Button id="concept-experience-reset" variant="ghost" aria-label="체험 초기화" title="체험값만 초기화 · 답안과 완료 기록 유지" onClick={onResetExperience}><RotateCcw size={16} aria-hidden="true" />체험 초기화</Button></header>{node}</div>;
  return <section id="panel-concept" role="tabpanel" aria-labelledby="tab-concept" tabIndex={0} className={styles.stagePanel}>
  <h2 id="stage-heading-concept" tabIndex={-1} className={styles.srOnly}>설명을 읽고 바로 확인해요</h2>
  <div className={conceptStyles.layout}>
  <nav className={conceptStyles.nav} aria-label="개념 목록">{lesson.concepts.map((concept, index) => {
    const solved = work.conceptSolved.includes(concept.id);
    return <button key={concept.id} type="button" disabled={locked || (assembling && firstOpen >= 0 && index > firstOpen)} aria-current={conceptId === concept.id ? "step" : undefined} onClick={() => onSelectConcept(concept.id)}><span>{solved ? <Check size={16} aria-hidden="true" /> : String(index + 1).padStart(2, "0")}</span><div><strong>{concept.title}</strong><small>{solved ? "확인 완료" : work.conceptFeedback[concept.id]?.correct === false ? "다시 생각해 보기" : conceptId === concept.id ? "지금 보는 개념" : "확인 전"}</small></div></button>;
  })}<p>{reviewType || functionsLesson ? <>직접 바꾸고, 결과를 보고,<br />한 번 더 생각해 보세요.</> : assembling ? <>직접 움직여 보고,<br />블록을 조립해 확인해 보세요.</> : <>예시를 읽고 결과를 예상한 뒤,<br />확인 문제로 점검해 보세요.</>}</p></nav>
  <div className={conceptStyles.content}>{lesson.concepts.filter((concept) => concept.id === conceptId).map((concept) => {
    const index = lesson.concepts.indexOf(concept);
    // The stage after the concepts that this lesson has: the quiz, or the practice of a lesson without one.
    const after = nextStageOf(lesson, "concept");
    const { solved, feedback } = answerState(concept, controller);
    const closed = !!concept.question.assemble && !solved;
    return <article key={concept.id} id={`concept-${concept.id}`}><header className={conceptStyles.heading}><div className={conceptStyles.meta}><span className={conceptStyles.eyebrow}>개념 {String(index + 1).padStart(2, "0")} / {String(lesson.concepts.length).padStart(2, "0")}</span>{solved && <span className={styles.solved}><Check size={15} aria-hidden="true" />완료</span>}</div><h3 id={`concept-title-${concept.id}`} tabIndex={-1}>{concept.title}</h3></header><div className={conceptStyles.surface}><p className={styles.keyPoint}>{concept.keyPoint ?? concept.explanation}</p>{functionsLesson ? experience(<FunctionConcepts key={`${concept.id}-${experienceVersion}`} conceptId={concept.id} mode={mode} />) : reviewType ? experience(<ReviewConcepts key={`${concept.id}-${experienceVersion}`} type={reviewType} conceptId={concept.id} mode={mode} />) : <ConceptVisual conceptId={concept.id} />}{concept.keyPoint && <p className={styles.explanation}>{concept.explanation}</p>}{concept.example && <div className={styles.example}><span>예를 들어 볼까요?</span><p>{concept.example}</p></div>}
      </div><div className={`${styles.checkArea} ${conceptStyles.check}`}><ConceptAnswer concept={concept} controller={controller} mode={mode} locked={locked} />
        <ConceptCheckButton concept={concept} controller={controller} actionLocked={actionLocked} runAction={runAction} />
      {closed && <p className={styles.smallNote}>블록을 맞게 조립하면 다음으로 넘어갈 수 있어요.</p>}</div><div className={conceptStyles.footer}><Button variant="ghost" disabled={locked || index === 0} onClick={() => onSelectConcept(lesson.concepts[index - 1].id)}><ArrowLeft size={16} />이전 개념</Button>{index < lesson.concepts.length - 1 ? <Button id={solved ? `concept-next-${concept.id}` : undefined} aria-describedby={solved && feedback ? `concept-feedback-${concept.id}` : undefined} variant={solved ? "default" : "ghost"} disabled={locked || closed} onClick={() => onSelectConcept(lesson.concepts[index + 1].id)}>다음 개념<ArrowRight size={16} /></Button> : after ? <Button id={solved ? `concept-next-${concept.id}` : undefined} aria-describedby={solved && feedback ? `concept-feedback-${concept.id}` : undefined} variant={solved ? "default" : "ghost"} disabled={actionLocked || closed} onClick={() => void switchStage(after)}>{after === "practice" ? "실습으로 이동" : "퀴즈로 이동"}<ArrowRight size={16} /></Button> : <p className={styles.smallNote}>마지막 개념이에요.</p>}</div></article>;
  })}</div>
  </div>
</section>;
}
