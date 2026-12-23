"use client";
import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { GitBranch, ListOrdered, Repeat2 } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { classroomApi } from "@/lib/classroom/client";
import type { FlowCard, FlowchartProject, ReviewProject } from "@/lib/classroom/review/project";
import type { LessonMode } from "../work-controller";
import { flowchartPresets, flowchartQuickIdeas } from "./flowchart-presets";
import type { ReviewController } from "./shared";
import styles from "./flowchart.module.css";
import dialogStyles from "./flowchart-dialogs.module.css";
import planStyles from "./flowchart-planner.module.css";

export type PlanStep = "problem" | "plan" | "draw";
type Recipe = Pick<FlowchartProject, "current" | "goal" | "conditions" | "core" | "cards">;
const planSteps: [PlanStep, string][] = [["problem", "문제"], ["plan", "계획"], ["draw", "그리기"]];
const cardTypes = [["sequence", "순차", ListOrdered], ["selection", "선택", GitBranch], ["loop", "반복", Repeat2]] as const;
const written = (values: string[]) => values.some(value => value.trim());
const cardsWritten = (cards: FlowCard[]) => cards.some(card => written([card.text, card.yes, card.no]));
const cardSignature = (cards: FlowCard[]) => JSON.stringify(cards.map(card => [card.type, card.text, card.yes, card.no]));
const signature = (recipe: Recipe) => JSON.stringify([recipe.current, recipe.goal, recipe.conditions, recipe.core, cardSignature(recipe.cards)]);
const newCard = (type: FlowCard["type"], text = ""): FlowCard => ({ id: crypto.randomUUID(), type, text, yes: "", no: "" });

export function firstPlanStep(project: FlowchartProject): PlanStep {
  if (cardsWritten(project.cards) || project.edges.length || project.nodes.length > 2) return "draw";
  return written([project.current, project.goal, ...project.conditions, ...project.core]) ? "plan" : "problem";
}
function abstractionRecipe(record?: ReviewProject): Recipe | null {
  if (record?.type !== "abstraction" || !written([record.current, record.goal])) return null;
  return { current: record.current, goal: record.goal, conditions: [...record.conditions], core: [...record.core], cards: record.plans.filter(plan => plan.trim()).map(plan => newCard("sequence", plan)) };
}

function NaturalCard({ card, index, count, prefix, disabled, change, remove, reorder }: { card: FlowCard; index: number; count: number; prefix: string; disabled: boolean; change: (card: FlowCard) => void; remove: () => void; reorder: (direction: -1 | 1) => void }) {
  const field = (key: "text" | "yes" | "no", label: string, hidden = false) => <label className={styles.field} htmlFor={`${prefix}-${card.id}-${key}`}><span className={hidden ? styles.srOnly : undefined}>{label}</span><textarea id={`${prefix}-${card.id}-${key}`} aria-label={label} rows={2} maxLength={1000} disabled={disabled} value={card[key]} onChange={event => change({ ...card, [key]: event.target.value })} /></label>;
  return <fieldset className={styles.planCard} data-structure={card.type}>
    <legend className={styles.srOnly}>기획서 {index + 1}</legend>
    <div className={styles.cardHeader}><strong>{index + 1}.</strong><label><span className={styles.srOnly}>구조</span><select aria-label="구조" disabled={disabled} value={card.type} onChange={event => change({ ...card, type: event.target.value as FlowCard["type"] })}><option value="sequence">순차</option><option value="selection">선택</option><option value="loop">반복</option></select></label>
      <span className={styles.cardTools}><Button id={`${prefix}-${card.id}-up`} variant="ghost" aria-label="계획 위로" title="위로" disabled={disabled || index === 0} onClick={() => reorder(-1)}>↑</Button><Button id={`${prefix}-${card.id}-down`} variant="ghost" aria-label="계획 아래로" title="아래로" disabled={disabled || index === count - 1} onClick={() => reorder(1)}>↓</Button><Button variant="ghost" aria-label="계획 삭제" title="삭제" disabled={disabled} onClick={remove}>×</Button></span>
    </div>
    {field("text", card.type === "loop" ? "반복 지속 조건" : card.type === "selection" ? "판단 조건" : "실행 계획", card.type === "sequence")}
    {card.type !== "sequence" && field("yes", card.type === "loop" ? "반복할 행동" : "예일 때 행동")}
    {card.type === "selection" && field("no", "아니오일 때 행동")}
    {card.type === "loop" && <details><summary>반복이 끝난 뒤 (선택)</summary>{field("no", "반복이 끝난 뒤의 행동")}</details>}
  </fieldset>;
}

// The panel edits the student's own project directly, so what it shows is what 저장 keeps.
export function FlowchartPlanner({ controller, mode, project: p, edit, step, goTo, heading, collapsed, toggle, toggleRef }: { controller: ReviewController; mode: LessonMode; project: FlowchartProject; edit: (fields: Partial<FlowchartProject>) => void; step: PlanStep; goTo: (step: PlanStep) => void; heading: RefObject<HTMLHeadingElement | null>; collapsed: boolean; toggle: () => void; toggleRef: RefObject<HTMLButtonElement | null> }) {
  const locked = controller.busy || controller.aiBusy, prefix = useId();
  const [asking, setAsking] = useState(false), [error, setError] = useState(""), [advice, setAdvice] = useState("");
  const [reading, setReading] = useState(false), [note, setNote] = useState<{ text: string; failed?: boolean } | null>(null), [records, setRecords] = useState<{ label: string; recipe: Recipe }[]>([]);
  const [replacing, setReplacing] = useState<{ message: string; action: string; run: () => void } | null>(null), replaceCancel = useRef<HTMLButtonElement>(null), replaced = useRef(false);
  // What an example or the AI last filled in. Anything else is the student's own writing, so replacing it asks first.
  const filled = useRef<Recipe | null>(null), stepRef = useRef(step), mounted = useRef(true), pendingFocus = useRef<string | null>(null);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => { stepRef.current = step; }, [step]);
  useEffect(() => { if (pendingFocus.current) { document.getElementById(pendingFocus.current)?.focus(); pendingFocus.current = null; } }, [p]);

  function latest() { const project = controller.getDraft().reviewProject; return project?.type === "flowchart" ? project : p; }
  function start(recipe: Recipe, own = false) {
    const now = latest();
    const run = () => { edit(recipe); filled.current = own ? null : recipe; setAdvice(""); setError(""); setNote(null); setRecords([]); goTo("plan"); };
    if ((written([now.current, now.goal, ...now.conditions, ...now.core]) || cardsWritten(now.cards)) && (!filled.current || signature(now) !== signature(filled.current))) setReplacing({ message: "지금 적어 둔 문제와 계획이 고른 내용으로 바뀌어요. 그려 둔 순서도는 그대로 있어요.", action: "고른 내용으로 바꾸기", run });
    else run();
  }
  function requestPlan() {
    const { cards } = latest();
    if (cardsWritten(cards) && cardSignature(cards) !== cardSignature(filled.current?.cards ?? [])) setReplacing({ message: `지금 있는 계획 카드 ${cards.length}개가 AI가 제안한 카드로 바뀌어요. 적어 둔 문제와 조건은 그대로 있어요.`, action: "AI 제안으로 바꾸기", run: () => void recommend() });
    else void recommend();
  }
  async function recommend() {
    const { current, goal, conditions, core, cards } = latest(), before = signature({ current, goal, conditions, core, cards });
    setAsking(true); setError(""); setAdvice("");
    try {
      const reply = await controller.requestAi("flow-plan", "조건에 맞는 자연어 설계 카드를 제안해 주세요.", "free", crypto.randomUUID(), { current, goal, conditions, core });
      if (!mounted.current) return;
      if (!reply || signature(latest()) !== before) { setError("작성 내용이 바뀌었거나 저장을 완료하지 못했어요. 현재 입력을 확인하고 다시 요청해 주세요."); return; }
      const suggested = reply.result.definition;
      const recipe: Recipe = { current, goal: goal.trim() || !suggested ? goal : suggested.goal, conditions: written(conditions) || !suggested ? conditions : suggested.conditions, core: written(core) || !suggested ? core : suggested.core, cards: reply.result.cards.map(card => ({ ...card, id: crypto.randomUUID() })) };
      edit(recipe); filled.current = recipe; setAdvice(reply.result.message);
      if (stepRef.current === "problem") goTo("plan");
    }
    catch (problem) { if (mounted.current) setError(problem instanceof Error ? problem.message : "AI 제안을 받지 못했어요. 입력은 보존됩니다."); }
    finally { if (mounted.current) setAsking(false); }
  }
  async function readAbstraction() {
    setReading(true); setNote(null); setRecords([]);
    try {
      const work = await classroomApi.work("review-abstraction");
      if (!mounted.current) return;
      const submission = abstractionRecipe(work.submission?.reviewProject), draft = abstractionRecipe(work.draft.reviewProject);
      if (submission && draft && signature(submission) !== signature(draft)) setRecords([{ label: "최근 제출본", recipe: submission }, { label: "지금 작성본", recipe: draft }]);
      else if (submission ?? draft) start((submission ?? draft)!, true);
      else setNote({ text: "추상화 수업에서 아직 쓴 문제가 없어요. 아래에 직접 적거나 예시를 골라 보세요." });
    }
    catch (problem) { if (mounted.current) setNote({ text: problem instanceof Error ? problem.message : "추상화 기록을 읽지 못했어요.", failed: true }); }
    finally { if (mounted.current) setReading(false); }
  }
  function changeCard(card: FlowCard) { edit({ cards: latest().cards.map(item => item.id === card.id ? card : item) }); }
  function addCard(type: FlowCard["type"]) { const { cards } = latest(); if (cards.length >= 50) return; const card = newCard(type); pendingFocus.current = `${prefix}-${card.id}-text`; edit({ cards: [...cards, card] }); }
  function reorder(index: number, direction: -1 | 1) { const cards = [...latest().cards], card = cards[index]; if (!cards[index + direction]) return; [cards[index], cards[index + direction]] = [cards[index + direction], cards[index]]; pendingFocus.current = `${prefix}-${card.id}-${index + direction === 0 ? "down" : index + direction === cards.length - 1 ? "up" : direction === -1 ? "up" : "down"}`; edit({ cards }); }
  function removeCard(index: number) { const { cards } = latest(), next = cards[index + 1] ?? cards[index - 1]; pendingFocus.current = next ? `${prefix}-${next.id}-text` : `${prefix}-add-card`; edit({ cards: cards.filter((_, position) => position !== index) }); }

  const field = (key: "current" | "goal" | "conditions" | "core", label: string, placeholder: string) => <label className={styles.field}>{label}<textarea aria-label={label} rows={2} maxLength={1000} disabled={controller.busy} placeholder={placeholder} value={Array.isArray(p[key]) ? p[key].join("\n") : p[key]} onChange={event => edit({ [key]: key === "conditions" || key === "core" ? event.target.value.split("\n") : event.target.value })} /></label>;
  const askAi = (label: string, primary = false) => <Button variant={primary ? "default" : "outline"} disabled={mode === "preview" || locked || controller.actionBlocked || !p.current.trim()} onClick={requestPlan}>{asking ? "계획을 만드는 중…" : `✨ ${label}`}</Button>;
  const aiNotes = <>
    {mode === "preview" && <p className={styles.muted}>교사 미리보기에서는 예시와 직접 쓰기를 체험해요. AI와 추상화 기록은 사용하지 않아요.</p>}
    {mode !== "preview" && !p.current.trim() && <p className={styles.muted}>{step === "problem" ? "문제를 적으면" : "현재 상태를 적으면"} AI에게 계획을 제안받을 수 있어요.</p>}
    {error && <p role="alert" className={styles.error}>{error}</p>}
  </>;
  const cardList = <>
    <div className={styles.plannerActions}>{cardTypes.map(([type, label, Icon]) => <Button key={type} id={type === "sequence" ? `${prefix}-add-card` : undefined} className={styles.addPlanCard} data-structure={type} variant="ghost" aria-label={type === "sequence" ? "계획 카드 추가" : `${label} 카드 추가`} title={`${label} 계획 카드 추가`} disabled={locked || p.cards.length >= 50} onClick={() => addCard(type)}><Icon aria-hidden="true" /><span aria-hidden="true">+</span>{label}</Button>)}</div>
    <div className={styles.cardList}>
      {!p.cards.length && <div className={styles.empty}><p>아직 계획 카드가 없어요.<br />할 일을 순서대로 하나씩 추가해 보세요.</p>{step === "draw" && <Button variant="outline" aria-label="빈 기획서 채우기" onClick={() => goTo("problem")}>문제 고르기부터 시작하기</Button>}</div>}
      {p.cards.map((card, index) => <NaturalCard key={card.id} card={card} index={index} count={p.cards.length} prefix={prefix} disabled={controller.busy} change={changeCard} remove={() => removeCard(index)} reorder={direction => reorder(index, direction)} />)}
    </div>
  </>;
  const conditions = p.conditions.filter(value => value.trim());
  return <section className={styles.planner} aria-label="자연어 기획서">
    <header><h3>✍️ 자연어 기획서</h3><Button ref={toggleRef} variant="ghost" aria-expanded={!collapsed} aria-label={collapsed ? "기획서 펼치기" : "기획서 접기"} onClick={toggle}>{collapsed ? "»" : "«"}</Button></header>
    <div hidden={collapsed} className={styles.plannerContent}>
      <nav className={planStyles.steps} aria-label="기획 단계">{planSteps.map(([id, label], index) => <button key={id} type="button" aria-current={step === id ? "step" : undefined} onClick={() => goTo(id)}><span aria-hidden="true">{index + 1}</span>{label}</button>)}</nav>
      {step === "problem" && <div className={planStyles.body}>
        <h4 ref={heading} tabIndex={-1}>무엇을 해결할까요?</h4>
        <section className={planStyles.record} aria-label="추상화 처방전 가져오기">
          <p><strong>📋 추상화 실습에서 만든 처방전이 있나요?</strong><br />문제·조건·핵심과 해결 계획을 그대로 가져와요.</p>
          {records.length ? records.map(record => <Button key={record.label} variant="outline" disabled={locked} onClick={() => start(record.recipe, true)}><span><b>{record.label}</b> {record.recipe.current} → {record.recipe.goal}</span></Button>)
            : <Button variant="outline" disabled={mode === "preview" || reading || locked} onClick={() => void readAbstraction()}>{reading ? "처방전을 찾는 중…" : "내 추상화 처방전으로 시작"}</Button>}
          {note && <p role={note.failed ? "alert" : "status"} className={note.failed ? styles.error : styles.muted}>{note.text}</p>}
        </section>
        {field("current", "해결하고 싶은 문제를 한 문장으로 적어 보세요", "예: 급식 줄이 길어서 점심을 늦게 먹어요.")}
        <div className={planStyles.actions}>{askAi("AI와 계획 만들기", true)}<Button variant="outline" onClick={() => goTo("plan")}>직접 쓰기</Button></div>
        {aiNotes}
        <section className={planStyles.examples} aria-label="완성된 예시"><h5>계획까지 채워진 예시</h5><div>{flowchartPresets.map(({ id, title, current, goal, conditions, core, cards }) => <Button key={id} variant="outline" disabled={locked} onClick={() => start({ current, goal, conditions: [...conditions], core: [...core], cards: cards.map(card => ({ ...card, id: crypto.randomUUID() })) })}>{title}</Button>)}</div></section>
        <section className={planStyles.examples} aria-label="문제만 있는 예시"><h5>문제만 골라 계획은 직접</h5><div>{flowchartQuickIdeas.map(({ id, title, current, goal }) => <Button key={id} variant="outline" disabled={locked} onClick={() => start({ current, goal, conditions: [], core: [], cards: [] })}>{title}</Button>)}</div></section>
      </div>}
      {step === "plan" && <>
        <div className={planStyles.body} data-plan="review">
          <h4 ref={heading} tabIndex={-1}>내 계획 확인하기</h4>
          {advice && <p role="status" className={planStyles.advice}>💡 {advice}</p>}
          <div className={planStyles.fields}>{field("current", "현재 상태", "예: 점심을 늦게 먹어요.")}{field("goal", "목표 상태", "예: 12시 30분 전에 점심을 먹어요.")}{field("conditions", "필수 조건", "한 줄에 하나씩 적어요.")}{field("core", "핵심 요소", "한 줄에 하나씩 적어요.")}</div>
          {cardList}
        </div>
        <footer className={planStyles.footer}>{aiNotes}<div className={planStyles.actions}><Button onClick={() => goTo("draw")}>이 계획으로 그리기</Button>{askAi(advice ? "다시 제안받기" : "AI 제안 받기")}</div></footer>
      </>}
      {step === "draw" && <>
        <div className={planStyles.goal}>
          <h4 ref={heading} tabIndex={-1}>🎯 {p.goal.trim() || "아직 목표를 적지 않았어요"}</h4><Button variant="ghost" aria-label="문제와 조건 고치기" onClick={() => goTo("plan")}>고치기</Button>
          {conditions.length ? <details><summary>조건 {conditions.length}개</summary><ul>{conditions.map((value, index) => <li key={index}>{value}</li>)}</ul></details> : <p className={styles.muted}>아직 조건을 적지 않았어요.</p>}
          {error && <p role="alert" className={styles.error}>{error}</p>}
        </div>
        {cardList}
      </>}
    </div>
    <AlertDialog open={!!replacing} onOpenChange={open => { if (!open) setReplacing(null); }}>
      <AlertDialogContent className={dialogStyles.confirm} initialFocus={replaceCancel} finalFocus={() => { const target = replaced.current ? heading.current : true; replaced.current = false; return target ?? true; }}>
        <AlertDialogHeader><AlertDialogTitle>지금 내용을 바꿀까요?</AlertDialogTitle><AlertDialogDescription>{replacing?.message}</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel ref={replaceCancel}>그대로 두기</AlertDialogCancel><AlertDialogAction onClick={() => { const run = replacing?.run; replaced.current = true; setReplacing(null); run?.(); }}>{replacing?.action}</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </section>;
}
