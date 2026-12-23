"use client";
import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { ChevronDown, GitBranch, ListOrdered, Repeat2 } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { classroomApi } from "@/lib/classroom/client";
import type { FlowCard, FlowchartProject, ReviewProject } from "@/lib/classroom/review/project";
import type { LessonMode } from "../work-controller";
import { flowchartPresets, flowchartQuickIdeas } from "./flowchart-presets";
import type { ReviewController } from "./shared";
import styles from "./flowchart.module.css";
import dialogStyles from "./flowchart-dialogs.module.css";
import planStyles from "./flowchart-planner.module.css";

type Recipe = Pick<FlowchartProject, "current" | "goal" | "conditions" | "core" | "cards">;
// Shown in the help dialog only. Nothing reaches the student's plan until they put it there.
type Suggestion = { ai: boolean; message: string; recipe: Recipe; asked?: string };
const cardTypes = [["sequence", "순차", ListOrdered], ["selection", "선택", GitBranch], ["loop", "반복", Repeat2]] as const;
const written = (values: string[]) => values.some(value => value.trim());
const cardsWritten = (cards: FlowCard[]) => cards.some(card => written([card.text, card.yes, card.no]));
const cardSignature = (cards: FlowCard[]) => JSON.stringify(cards.map(card => [card.type, card.text, card.yes, card.no]));
const problemSignature = (recipe: Recipe) => JSON.stringify([recipe.current, recipe.goal, recipe.conditions, recipe.core]);
const signature = (recipe: Recipe) => JSON.stringify([problemSignature(recipe), cardSignature(recipe.cards)]);
const anyWritten = (recipe: Recipe) => written([recipe.current, recipe.goal, ...recipe.conditions, ...recipe.core]) || cardsWritten(recipe.cards);
// An action stays an action: it moves between the only box of a 순차 card and the first action box of the others.
const retype = (card: FlowCard, type: FlowCard["type"]): FlowCard => card.type === "sequence" && type !== "sequence" && !card.yes.trim() ? { ...card, type, text: "", yes: card.text } : type === "sequence" && !card.text.trim() ? { ...card, type, text: card.yes, yes: "" } : { ...card, type };
const newCard = (type: FlowCard["type"], text = ""): FlowCard => ({ id: crypto.randomUUID(), type, text, yes: "", no: "" });

export const problemDefined = (project: FlowchartProject) => !!project.current.trim() && !!project.goal.trim();
function abstractionRecipe(record?: ReviewProject): Recipe | null {
  if (record?.type !== "abstraction" || !written([record.current, record.goal])) return null;
  return { current: record.current, goal: record.goal, conditions: record.conditions.flatMap(value => value.split("\n")), core: [...record.core], cards: record.plans.filter(plan => plan.trim()).map(plan => newCard("sequence", plan)) };
}

function NaturalCard({ card, index, count, prefix, disabled, change, remove, reorder }: { card: FlowCard; index: number; count: number; prefix: string; disabled: boolean; change: (card: FlowCard) => void; remove: () => void; reorder: (direction: -1 | 1) => void }) {
  const field = (key: "text" | "yes" | "no", label: string, hidden = false) => <label className={styles.field} htmlFor={`${prefix}-${card.id}-${key}`}><span className={hidden ? styles.srOnly : undefined}>{label}</span><textarea id={`${prefix}-${card.id}-${key}`} aria-label={label} rows={2} maxLength={1000} disabled={disabled} value={card[key]} onChange={event => change({ ...card, [key]: event.target.value })} /></label>;
  const [after] = useState(!!card.no.trim());
  return <fieldset className={styles.planCard} data-structure={card.type}>
    <legend className={styles.srOnly}>기획서 {index + 1}</legend>
    <div className={styles.cardHeader}><strong>{index + 1}.</strong><label><span className={styles.srOnly}>구조</span><select aria-label="구조" disabled={disabled} value={card.type} onChange={event => change(retype(card, event.target.value as FlowCard["type"]))}><option value="sequence">순차</option><option value="selection">선택</option><option value="loop">반복</option></select></label>
      <span className={styles.cardTools}><Button id={`${prefix}-${card.id}-up`} variant="ghost" aria-label="계획 위로" title="위로" disabled={disabled || index === 0} onClick={() => reorder(-1)}>↑</Button><Button id={`${prefix}-${card.id}-down`} variant="ghost" aria-label="계획 아래로" title="아래로" disabled={disabled || index === count - 1} onClick={() => reorder(1)}>↓</Button><Button variant="ghost" aria-label="계획 삭제" title="삭제" disabled={disabled} onClick={remove}>×</Button></span>
    </div>
    {field("text", card.type === "loop" ? "반복 지속 조건" : card.type === "selection" ? "판단 조건" : "실행 계획", card.type === "sequence")}
    {card.type !== "sequence" && field("yes", card.type === "loop" ? "반복할 행동" : "예일 때 행동")}
    {card.type === "selection" && field("no", "아니오일 때 행동")}
    {card.type === "loop" && <details open={after}><summary>반복이 끝난 뒤 (선택)</summary>{field("no", "반복이 끝난 뒤의 행동")}</details>}
  </fieldset>;
}

// The panel edits the student's own project directly, so what it shows is what 저장 keeps.
export function FlowchartPlanner({ controller, mode, project: p, edit, notify, defining, setDefining, heading, collapsed, toggle, toggleRef }: { controller: ReviewController; mode: LessonMode; project: FlowchartProject; notify: (message: string) => void; edit: (fields: Partial<FlowchartProject>) => void; defining: boolean; setDefining: (open: boolean) => void; heading: RefObject<HTMLButtonElement | null>; collapsed: boolean; toggle: () => void; toggleRef: RefObject<HTMLButtonElement | null> }) {
  const locked = controller.busy || controller.aiBusy, prefix = useId();
  const [helpOpen, setHelpOpen] = useState(false), [suggestion, setSuggestion] = useState<Suggestion | null>(null), [asking, setAsking] = useState(false), [started, setStarted] = useState(false), [error, setError] = useState("");
  const [reading, setReading] = useState(false), [note, setNote] = useState<{ text: string; failed?: boolean } | null>(null), [records, setRecords] = useState<{ label: string; recipe: Recipe }[]>([]);
  const [replacing, setReplacing] = useState<Recipe | null>(null), replaceCancel = useRef<HTMLButtonElement>(null), helpTitle = useRef<HTMLHeadingElement>(null), helpTrigger = useRef<HTMLButtonElement>(null), offerPanel = useRef<HTMLElement>(null), placed = useRef(false);
  // What an example or the AI last filled in. Anything else is the student's own writing, so replacing it warns first.
  const [filled, setFilled] = useState<Recipe | null>(null), mounted = useRef(true), pendingFocus = useRef<string | null>(null);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => { if (pendingFocus.current) { document.getElementById(pendingFocus.current)?.focus(); pendingFocus.current = null; } }, [p]);

  // One column: the offer sits below everything the student just pressed.
  useEffect(() => { if ((suggestion || asking) && window.matchMedia("(max-width:820px)").matches) offerPanel.current?.scrollIntoView({ block: "start" }); }, [suggestion, asking]);

  function latest() { const project = controller.getDraft().reviewProject; return project?.type === "flowchart" ? project : p; }
  function put(recipe: Recipe, own = false) { edit(recipe); setFilled(own ? null : recipe); setNote(null); setRecords([]); setDefining(!cardsWritten(recipe.cards)); }
  function bring(recipe: Recipe) {
    const now = latest();
    if (anyWritten(now) && (!filled || signature(now) !== signature(filled))) setReplacing(recipe);
    else { put(recipe, true); heading.current?.focus(); }
  }
  async function recommend() {
    const { current, goal, conditions, core, cards } = latest(), before = problemSignature({ current, goal, conditions, core, cards });
    // The server reuses an answer to the same request, so asking again has to say what was already offered.
    const offered = suggestion?.asked === before ? suggestion.recipe.cards.map(card => card.text).join(" / ") : "";
    setAsking(true); setStarted(false); setError(""); let answered = false;
    try {
      const reply = await controller.requestAi("flow-plan", offered ? `방금 받은 제안과 다른 방법으로 자연어 설계 카드를 제안해 주세요. 방금 받은 제안: ${offered}`.slice(0, 1000) : "조건에 맞는 자연어 설계 카드를 제안해 주세요.", "free", crypto.randomUUID(), { current, goal, conditions, core });
      if (!mounted.current) return;
      if (!reply || problemSignature(latest()) !== before) { setError("작성 내용이 바뀌었거나 저장을 완료하지 못했어요. 현재 입력을 확인하고 다시 요청해 주세요."); return; }
      const { definition, message, cards: planned } = reply.result; answered = true;
      setSuggestion({ ai: true, message, asked: before, recipe: { current, goal: definition?.goal ?? goal, conditions: definition?.conditions ?? conditions, core: definition?.core ?? core, cards: planned.map(card => ({ ...card, id: crypto.randomUUID() })) } });
    }
    catch (problem) { if (mounted.current) setError(problem instanceof Error ? problem.message : "AI 제안을 받지 못했어요. 입력은 보존됩니다."); }
    finally { if (mounted.current) { setAsking(false); if (!helpTitle.current) notify(answered ? "AI 답이 도착했어요. ‘AI 도움·예시’를 열어 확인해 보세요." : "AI 도움을 받지 못했어요. ‘AI 도움·예시’를 열어 까닭을 확인해 보세요."); } }
  }
  async function readAbstraction() {
    setReading(true); setNote(null); setRecords([]);
    try {
      const work = await classroomApi.work("review-abstraction");
      if (!mounted.current) return;
      const submission = abstractionRecipe(work.submission?.reviewProject), draft = abstractionRecipe(work.draft.reviewProject);
      if (submission && draft && signature(submission) !== signature(draft)) setRecords([{ label: "최근 제출본", recipe: submission }, { label: "지금 작성본", recipe: draft }]);
      else if (submission ?? draft) bring((submission ?? draft)!);
      else setNote({ text: "추상화 수업에서 아직 쓴 문제가 없어요. 아래에 직접 적어 보세요." });
    }
    catch (problem) { if (mounted.current) setNote({ text: problem instanceof Error ? problem.message : "추상화 기록을 읽지 못했어요.", failed: true }); }
    finally { if (mounted.current) setReading(false); }
  }
  function changeCard(card: FlowCard) { edit({ cards: latest().cards.map(item => item.id === card.id ? card : item) }); }
  function addCard(type: FlowCard["type"]) { const { cards } = latest(); if (cards.length >= 50) return; const card = newCard(type); pendingFocus.current = `${prefix}-${card.id}-text`; edit({ cards: [...cards, card] }); }
  function reorder(index: number, direction: -1 | 1) { const cards = [...latest().cards], card = cards[index]; if (!cards[index + direction]) return; [cards[index], cards[index + direction]] = [cards[index + direction], cards[index]]; pendingFocus.current = `${prefix}-${card.id}-${index + direction === 0 ? "down" : index + direction === cards.length - 1 ? "up" : direction === -1 ? "up" : "down"}`; edit({ cards }); }
  function removeCard(index: number) { const { cards } = latest(), next = cards[index + 1] ?? cards[index - 1]; pendingFocus.current = next ? `${prefix}-${next.id}-text` : `${prefix}-add-card`; edit({ cards: cards.filter((_, position) => position !== index) }); }

  const field = (key: "current" | "goal" | "conditions" | "core", label: string, placeholder: string) => <label className={styles.field}>{label}<textarea aria-label={label} rows={2} maxLength={1000} disabled={controller.busy} placeholder={placeholder} value={Array.isArray(p[key]) ? p[key].join("\n") : p[key]} onChange={event => edit({ [key]: key === "conditions" || key === "core" ? event.target.value.split("\n") : event.target.value })} /></label>;
  const currentField = field("current", "현재 상태", "예: 급식 줄이 길어서 점심을 늦게 먹어요."), goalField = field("goal", "목표 상태", "예: 12시 30분 전에 점심을 먹어요.");
  const conditions = p.conditions.filter(value => value.trim());
  // An AI plan keeps what the student wrote and only fills the blanks; an example brings its own problem.
  const offer = suggestion && (suggestion.ai ? { current: p.current, goal: p.goal.trim() ? p.goal : suggestion.recipe.goal, conditions: conditions.length ? p.conditions : suggestion.recipe.conditions, core: written(p.core) ? p.core : suggestion.recipe.core, cards: suggestion.recipe.cards } : suggestion.recipe);
  const planned = !!offer?.cards.length;
  // The plan answers the problem it was asked for, not one written since.
  const outdated = !!suggestion?.ai && problemSignature(p) !== suggestion.asked;
  const ownCards = cardsWritten(p.cards) && cardSignature(p.cards) !== cardSignature(filled?.cards ?? []);
  const ownProblem = !suggestion?.ai && anyWritten(p) && (!filled || signature(p) !== signature(filled));
  const warning = ownProblem ? "지금 적어 둔 문제와 계획이 이 예시로 바뀌어요." : ownCards ? `지금 있는 계획 카드 ${p.cards.length}개가 이 카드로 바뀌어요.` : "";
  function adopt() {
    if (!offer) return;
    put(offer);
    // The current and goal behind an AI plan are the student's own words, so replacing them asks first.
    if (suggestion?.ai) setFilled({ ...offer, current: "", goal: "" });
    setSuggestion(null); setError("");
    // A problem without a plan stays in the dialog: the next move there is to ask the AI for one.
    if (planned) { placed.current = true; setHelpOpen(false); notify("계획을 기획서에 넣었어요. 이제 기호 보관함에서 기호를 더해 계획대로 순서도를 그려 보세요."); } else { setStarted(true); helpTitle.current?.focus(); }
  }
  const example = (id: string, title: string, recipe: Recipe) => <Button key={id} variant="outline" disabled={locked} onClick={() => { setError(""); setStarted(false); setSuggestion({ ai: false, message: title, recipe }); }}>{title}</Button>;
  return <section className={styles.planner} aria-label="자연어 기획서">
    <header><h3>✍️ 자연어 기획서</h3><Button ref={toggleRef} variant="ghost" aria-expanded={!collapsed} aria-label={collapsed ? "기획서 펼치기" : "기획서 접기"} onClick={toggle}>{collapsed ? "»" : "«"}</Button></header>
    <div hidden={collapsed} className={`${styles.plannerContent} ${planStyles.content}`} data-defining={defining}>
      <div className={planStyles.starters}>
        <Button variant="outline" disabled={mode === "preview" || reading || locked} onClick={() => void readAbstraction()}>{reading ? "처방전을 찾는 중…" : "📋 추상화에서 가져오기"}</Button>
        <Button ref={helpTrigger} variant="outline" disabled={controller.busy} onClick={() => setHelpOpen(true)}>{asking ? "계획을 만드는 중…" : "✨ AI 도움·예시"}</Button>
        {records.map(record => <Button key={record.label} className={planStyles.record} variant="outline" disabled={locked} onClick={() => bring(record.recipe)}><span><b>{record.label}</b> {record.recipe.current} → {record.recipe.goal}</span></Button>)}
        {error && !helpOpen && <p role="alert" className={styles.error}>{error}</p>}
        {note && <p role={note.failed ? "alert" : "status"} className={note.failed ? styles.error : styles.muted}>{note.text}</p>}
      </div>
      <section className={planStyles.problem} aria-label="문제 정의">
        <h4><button ref={heading} type="button" aria-expanded={defining} aria-controls={`${prefix}-problem`} onClick={() => setDefining(!defining)}><span>문제 정의</span><ChevronDown aria-hidden="true" /></button></h4>
        {!defining && <p><span>🎯 {p.goal.trim() || "아직 목표를 적지 않았어요"}</span><small>{conditions.length ? `조건 ${conditions.length}개` : "아직 조건을 적지 않았어요"}</small></p>}
        <div id={`${prefix}-problem`} hidden={!defining} className={planStyles.fields}>{currentField}{goalField}{field("conditions", "필수 조건", "한 줄에 하나씩 적어요.")}{field("core", "핵심 요소", "한 줄에 하나씩 적어요.")}</div>
      </section>
      <div className={styles.plannerActions}>{cardTypes.map(([type, label, Icon]) => <Button key={type} id={type === "sequence" ? `${prefix}-add-card` : undefined} className={styles.addPlanCard} data-structure={type} variant="ghost" aria-label={type === "sequence" ? "계획 카드 추가" : `${label} 카드 추가`} title={`${label} 계획 카드 추가`} disabled={locked || p.cards.length >= 50} onClick={() => addCard(type)}><Icon aria-hidden="true" /><span aria-hidden="true">+</span>{label}</Button>)}</div>
      <div className={styles.cardList}>
        {!p.cards.length && <div className={styles.empty}><p>아직 계획 카드가 없어요.<br />할 일을 순서대로 하나씩 추가해 보세요.</p></div>}
        {p.cards.map((card, index) => <NaturalCard key={card.id} card={card} index={index} count={p.cards.length} prefix={prefix} disabled={controller.busy} change={changeCard} remove={() => removeCard(index)} reorder={direction => reorder(index, direction)} />)}
      </div>
    </div>
    <Dialog open={helpOpen} onOpenChange={setHelpOpen}><DialogContent className={`${styles.modal} ${styles.modalWide}`} initialFocus={helpTitle} finalFocus={() => { const target = placed.current ? heading.current : helpTrigger.current; placed.current = false; return target ?? toggleRef.current; }}>
      <DialogTitle ref={helpTitle} tabIndex={-1}>✨ AI 도움과 예시로 계획 만들기</DialogTitle>
      <DialogDescription>현재와 목표만 적어도 돼요. 제안을 살펴보고 마음에 들 때만 내 기획서에 넣어요.</DialogDescription>
      <div className={planStyles.help}>
        <div className={planStyles.ask}>
          {currentField}{goalField}
          <details><summary>조건·핵심 요소도 직접 적기 (선택)</summary><p className={styles.muted}>비워 두면 AI가 함께 제안해요.</p>{field("conditions", "필수 조건", "한 줄에 하나씩 적어요.")}{field("core", "핵심 요소", "한 줄에 하나씩 적어요.")}</details>
          <Button disabled={mode === "preview" || locked || controller.actionBlocked || !p.current.trim()} onClick={() => void recommend()}>{asking ? "계획을 만드는 중…" : suggestion?.ai && !outdated ? "✨ 다른 계획 제안받기" : "✨ AI에게 계획 제안받기"}</Button>
          {mode === "preview" ? <p className={styles.muted}>교사 미리보기에서는 예시와 직접 쓰기를 체험해요. AI와 추상화 기록은 사용하지 않아요.</p> : !p.current.trim() && <p className={styles.muted}>현재 상태를 적으면 AI에게 계획을 제안받을 수 있어요.</p>}
          {error && <p role="alert" className={styles.error}>{error}</p>}
          <section className={planStyles.examples} aria-label="완성된 예시"><h3>계획까지 채워진 예시</h3><div>{flowchartPresets.map(({ id, title, current, goal, conditions, core, cards }) => example(id, title, { current, goal, conditions: [...conditions], core: [...core], cards: cards.map(card => ({ ...card, id: crypto.randomUUID() })) }))}</div></section>
          <section className={planStyles.examples} aria-label="문제만 있는 예시"><h3>문제만 고르기</h3><div>{flowchartQuickIdeas.map(({ id, title, current, goal }) => example(id, title, { current, goal, conditions: [], core: [], cards: [] }))}</div></section>
        </div>
        <section ref={offerPanel} className={planStyles.offer} aria-label="제안 살펴보기" aria-busy={asking}>
          {asking ? <p role="status" className={styles.muted}>AI가 계획을 만들고 있어요… 기다리는 동안 내용을 고치면 다시 요청해야 해요.</p> : !offer && started ? <p role="status" className={planStyles.advice}>문제를 기획서에 넣었어요. 이제 AI에게 계획을 제안받거나, 창을 닫고 계획 카드를 직접 써 보세요.</p> : !offer ? <p className={styles.muted}>AI 제안이나 예시가 여기에 보여요. 넣기를 눌러야 내 기획서에 들어가요.</p> : <>
            <p role="status" className={planStyles.advice}>💡 {suggestion?.message}</p>
            <dl>{([["현재 상태", [offer.current], p.current], ["목표 상태", [offer.goal], p.goal], ["필수 조건", offer.conditions, conditions.join("")], ["핵심 요소", [offer.core.filter(value => value.trim()).join(" · ")], p.core.join("").trim()]] as [string, string[], string][]).filter(([, values]) => written(values)).map(([label, values, mine]) => <div key={label}><dt>{label}{suggestion?.ai && !mine.trim() && <span>AI 제안</span>}</dt>{values.filter(value => value.trim()).map((value, index) => <dd key={index}>{value}</dd>)}</div>)}</dl>
            {planned ? <ol aria-label="제안한 계획">{offer.cards.map(card => <li key={card.id} data-structure={card.type}><b>{cardTypes.find(([type]) => type === card.type)?.[1]}</b><span>{card.text}{card.yes && <small>{card.type === "loop" ? "반복할 행동" : "예"}: {card.yes}</small>}{card.no && <small>{card.type === "loop" ? "반복이 끝난 뒤" : "아니오"}: {card.no}</small>}</span></li>)}</ol> : <p className={styles.muted}>계획은 직접 쓰거나 AI에게 제안받아요.</p>}
            <div className={planStyles.adopt}>{outdated && <p role="status" className={planStyles.warning}>문제를 고쳤어요. 이 계획은 고치기 전 문제에 맞춘 것이니 다시 제안받는 것이 좋아요.</p>}{warning && <p className={planStyles.warning}>{warning} 그려 둔 순서도는 그대로 있어요.</p>}<Button disabled={locked} onClick={adopt}>{planned ? "내 기획서에 넣기" : "이 문제로 시작하기"}</Button></div>
          </>}
        </section>
      </div>
    </DialogContent></Dialog>
    <AlertDialog open={!!replacing} onOpenChange={open => { if (!open) setReplacing(null); }}>
      <AlertDialogContent className={dialogStyles.confirm} initialFocus={replaceCancel} finalFocus={() => { const target = placed.current ? heading.current : true; placed.current = false; return target ?? true; }}>
        <AlertDialogHeader><AlertDialogTitle>지금 내용을 바꿀까요?</AlertDialogTitle><AlertDialogDescription>지금 적어 둔 문제와 계획이 추상화에서 쓴 내용으로 바뀌어요. 그려 둔 순서도는 그대로 있어요.</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel ref={replaceCancel}>그대로 두기</AlertDialogCancel><AlertDialogAction onClick={() => { const recipe = replacing; placed.current = true; setReplacing(null); if (recipe) put(recipe, true); }}>가져온 내용으로 바꾸기</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </section>;
}
