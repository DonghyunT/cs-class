"use client";
import { Fragment, useEffect, useRef, useState } from "react";
import { ClipboardCopy, PencilLine, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { initialSandwich, parseSandwichCommand, replaySandwich, reviewSandwich } from "@/lib/classroom/review/sandwich-engine.mjs";
import { ReviewSubmit, useReviewAi, type ReviewController } from "./shared";
import type { LessonMode } from "../work-controller";
import { PracticeGuidance } from "../practice-guidance";
import { playCue, type SoundCue } from "./sandwich-sound";
import { SandwichStage } from "./sandwich-stage";
import base from "./review.module.css";
import studio from "./studio.module.css";
import resultStyles from "./sandwich.module.css";
const styles = { ...base, ...studio };
type LocalReply = { id: string; text: string; source: string; message: string; failed: boolean; after: number };

export function Sandwich({ controller, practiceFocused = false, mode = "student" }: { controller: ReviewController; practiceFocused?: boolean; mode?: LessonMode }) {
  const project = controller.draft.reviewProject, ai = useReviewAi(controller, mode);
  const [replay, setReplay] = useState<number | null>(null);
  const commands = project?.type === "sandwich" ? project.commands : [], run = replaySandwich(commands);
  const steps = run.steps as { action: string; success: boolean; name: string; msg: string; state: ReturnType<typeof initialSandwich> }[];
  const [stepCount,setStepCount] = useState(steps.length);
  // A newly accepted command animates only its new actions; existing saved commands stay restored.
  if (stepCount !== steps.length) { setStepCount(steps.length); setReplay(steps.length > stepCount ? stepCount : null); }
  const stepTexts = commands.flatMap(command => command.actions.map(() => command.text));
  const chat = useRef<HTMLDivElement>(null);
  const followChat = useRef(true), chatHeight = useRef(0);
  const [request, setRequest] = useState<{ text: string; source: string; after: number } | null>(null);
  const [replies, setReplies] = useState<LocalReply[]>([]);
  const activity = useRef<HTMLDivElement>(null), pipeline = useRef<HTMLOListElement>(null);
  const completionShown = useRef(run.state.completed);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const summaryTitle = useRef<HTMLHeadingElement>(null);
  const summaryReturn = useRef<HTMLElement | null>(null);
  const [copyStatus, setCopyStatus] = useState<{ message: string; failed: boolean } | null>(null);
  const commandInput = useRef<HTMLTextAreaElement>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const resetButton = useRef<HTMLButtonElement>(null), resetCancel = useRef<HTMLButtonElement>(null);
  const [focusCommand, setFocusCommand] = useState(0);
  const recalled = useRef<number | null>(null), unsent = useRef("");
  // Off until the student turns it on: a classroom shares one room. The browser also allows sound only after a click.
  const audio = useRef<AudioContext | null>(null), [soundOn, setSoundOn] = useState(false);
  const play = (cue: SoundCue) => { if (audio.current) playCue(audio.current, cue); };
  useEffect(() => () => { void audio.current?.close(); audio.current = null; }, []);
  const shown = replay ? steps[replay - 1] : undefined;
  const cue: SoundCue | null = !shown ? null : !shown.success ? "error" : shown.state.completed && !steps[replay! - 2]?.state.completed ? "success" : "action";
  useEffect(() => { if (cue && audio.current) playCue(audio.current, cue); }, [replay, cue]);
  useEffect(() => { if (audio.current && (ai.error || ai.result && !ai.result.actions.length)) playCue(audio.current, ai.error ? "error" : "question"); }, [ai.error, ai.result]);
  useEffect(() => { if (focusCommand) commandInput.current?.focus(); }, [focusCommand]);
  useEffect(() => { pipeline.current?.scrollTo({ left: pipeline.current.scrollWidth, top: pipeline.current.scrollHeight }); }, [steps.length]);
  // 이전 대화를 읽는 동안에는 새 응답이 와도 읽던 위치를 유지한다.
  useEffect(() => { if (followChat.current) chat.current?.scrollTo({ top: chat.current.scrollHeight }); }, [commands.length, controller.aiBusy, ai.error, ai.result]);
  // The chat box changes height while the screen settles; that is not the student scrolling away.
  useEffect(() => {
    const element = chat.current; if (!element) return;
    const observer = new ResizeObserver(() => { chatHeight.current = element.clientHeight; if (followChat.current) element.scrollTo({ top: element.scrollHeight }); });
    observer.observe(element); return () => observer.disconnect();
  }, []);
  useEffect(() => { if (replay === null) return; const timer = setTimeout(() => setReplay(replay >= steps.length ? null : replay + 1), 650); return () => clearTimeout(timer); }, [replay, steps.length]);
  useEffect(() => {
    if (!run.state.completed) { completionShown.current = false; return; }
    if (replay !== null || completionShown.current) return;
    completionShown.current = true;
    const active = document.activeElement;
    // Restored recipes and completion outside the kitchen never interrupt another task.
    if (active instanceof HTMLElement && activity.current?.contains(active)) {
      summaryReturn.current = active; setCopyStatus(null); setSummaryOpen(true);
    }
  }, [run.state.completed, replay]);
  if (project?.type !== "sandwich") return null;
  const typed = project.input;
  const state = replay === null ? run.state : replay === 0 ? initialSandwich() : steps[replay - 1]?.state ?? run.state;
  const step = replay === null ? steps.at(-1) : replay === 0 ? undefined : steps[replay - 1];
  const message = replay === 0 ? "명령을 처음부터 다시 실행해요." : step?.msg;
  const review = reviewSandwich(state), locked = controller.busy || controller.aiBusy || replay !== null;
  const change = (input: string) => { const draft = controller.getDraft(); if (draft.reviewProject?.type === "sandwich") controller.update({ ...draft, reviewProject: { ...draft.reviewProject, input } }); };
  const ask = (task: "sandwich-command" | "sandwich-rules") => {
    if (mode === "preview") {
      const text = project.input, parsed = parseSandwichCommand(text);
      ai.clear(); setRequest(null); setFocusCommand(value => value + 1);
      if (parsed?.type === "ACTION" && parsed.actions?.length) {
        const current = controller.getDraft();
        if (current.reviewProject?.type === "sandwich") controller.update({ ...current, reviewProject: { ...current.reviewProject, input: "", commands: [...current.reviewProject.commands, { id: crypto.randomUUID(), text, actions: parsed.actions, source: "rules", proof: "preview-only" }] } });
      } else {
        change(""); play("question");
        setReplies(previous => [...previous, { id: crypto.randomUUID(), text, source: "규칙 체험", message: parsed?.clarify_message ?? "구체적인 동작을 한 문장씩 입력해 주세요.", failed: false, after: commands.length }]);
      }
      return;
    }
    // 실행이 없는 확인 질문·연결 실패는 다음 요청이 시작돼도 대화에 남긴다.
    if (request && (ai.error || ai.result && !ai.result.actions.length)) setReplies(previous => [...previous, { ...request, id: crypto.randomUUID(), message: ai.error || ai.result!.message, failed: !!ai.error }]);
    setRequest({ text: project.input, source: task === "sandwich-rules" ? "규칙 해석" : "AI 해석", after: commands.length });
    setFocusCommand(value => value + 1);
    // A sent command leaves the box at once, so the next one starts clean. It comes back if no answer came and nothing new was typed.
    const text = project.input; change("");
    void ai.ask(task, text).then(answered => { const now = controller.getDraft().reviewProject; if (!answered && now?.type === "sandwich" && !now.input) change(text); });
  };
  function reset() { setResetOpen(false); setReplay(null); setSummaryOpen(false); setCopyStatus(null); ai.clear(); setReplies([]); setRequest(null); followChat.current = true; controller.update({ ...controller.getDraft(), reviewProject: { type: "sandwich", runId: crypto.randomUUID(), input: "", commands: [] } }); setFocusCommand(value => value + 1); }
  const answeredWithoutAction = !!ai.result && !ai.result.actions.length;
  const openRequest = request && (controller.aiBusy && commands.length <= request.after || ai.error || answeredWithoutAction) ? request.text : null;
  const sent = [...[...commands, null].flatMap((command, index) => [...replies.filter(reply => reply.after === index).map(reply => reply.text), ...(command ? [command.text] : [])]), ...(openRequest ? [openRequest] : [])];
  // Walks the sent commands like a terminal does. ↓ past the newest one brings back what was being typed.
  function recall(direction: -1 | 1) {
    const from = recalled.current !== null && sent[recalled.current] === typed ? recalled.current : typed ? null : sent.length;
    if (from === null) return false;
    const to = from + direction;
    if (to < 0 || to > sent.length || from === sent.length && direction === 1) return false;
    if (from === sent.length) unsent.current = "";
    recalled.current = to === sent.length ? null : to; change(to === sent.length ? unsent.current : sent[to]);
    return true;
  }
  function rewrite(text: string) {
    if (sent[recalled.current ?? -1] !== typed) unsent.current = typed;
    recalled.current = sent.lastIndexOf(text); change(text); setFocusCommand(value => value + 1);
  }
  const sentBubble = (text: string) => <div className={styles.sentCommand}><div className={styles.studentBubble}><small>나의 명령</small><p>{text}</p></div><Button variant="ghost" disabled={controller.busy} aria-label={`다시 쓰기: ${text}`} title="이 명령을 입력창에 다시 쓰기" onClick={() => rewrite(text)}><PencilLine aria-hidden="true" /></Button></div>;
  function toggleSound() {
    if (audio.current) { void audio.current.close(); audio.current = null; }
    else { audio.current = new AudioContext(); play("click"); }
    setSoundOn(!!audio.current);
  }
  const repliesAfter = (after: number) => replies.filter(reply => reply.after === after).map(reply => <div key={reply.id} className={styles.chatTurn}>
    {sentBubble(reply.text)}
    <div className={styles.robotBubble} data-error={reply.failed}><small>🤖 샌드위치 로봇 · {reply.source}</small><p>{reply.message}</p></div>
  </div>);
  const actionOffsets = [0];
  for (const command of commands) actionOffsets.push(actionOffsets.at(-1)! + command.actions.length);
  const writtenCommands = commands.filter((_, index) => steps.slice(actionOffsets[index], actionOffsets[index + 1]).some(item => item.success));
  const copyText = `[🥪 로봇 샌드위치 알고리즘]\n▪ 완성 샌드위치: ${run.review.title}\n▪ 셰프 평가: ${run.review.review}\n----------------------------------------\n[내가 작성한 알고리즘]\n${writtenCommands.map((command, index) => `${index + 1}단계: "${command.text}"`).join("\n")}`;
  async function copyResult() {
    try { await navigator.clipboard.writeText(copyText); setCopyStatus({ message: "알고리즘과 시식평을 복사했어요. 원하는 곳에 붙여넣어 보세요.", failed: false }); }
    catch { setCopyStatus({ message: "복사하지 못했어요. 결과 원문을 직접 선택해 복사해 주세요.", failed: true }); }
  }
  const turns = commands.map((command, index) => {
    const commandSteps = steps.slice(actionOffsets[index], actionOffsets[index + 1]);
    return <Fragment key={command.id}><div data-command-id={command.id} className={styles.chatTurn}>
      {sentBubble(command.text)}
      <div className={styles.robotBubble} data-error={commandSteps.some(item => !item.success)}><small>🤖 샌드위치 로봇 · {command.source === "rules" ? "규칙 해석" : "AI 해석"}</small>{commandSteps.map((item, i) => <p key={i} data-error={!item.success}>{item.success ? "✓" : "!"} {item.msg}</p>)}{index === commands.length - 1 && ai.result?.actions.length ? <p role="status">{ai.result.message}</p> : null}</div>
    </div>{repliesAfter(index + 1)}</Fragment>;
  });
  // Preview keeps its rule answers in the chat list instead of the AI result.
  const unclear = answeredWithoutAction || mode === "preview" && replies.at(-1)?.after === commands.length;
  const failed = !!step && !step.success;
  const [face, mood] = controller.aiBusy ? ["🤔", "해석 중"] : replay !== null ? [!step ? "🤖" : failed ? "😵" : state.completed ? "🥳" : "😃", "다시 실행 중"] : ai.error ? ["😵", "답을 못 받았어요"] : unclear ? ["😕", "못 알아들었어요"] : failed ? ["😵", "오류 관찰"] : state.completed ? ["🥳", "조립 완료"] : ["🤖", "지시 대기"];
  const status = [
    ["식빵 봉지", state.bagOpened ? "🔓 열림" : "🔒 닫힘", state.bagOpened], ["접시 위 빵", `${state.breadOnPlate} 장`, state.breadOnPlate > 0],
    ["딸기잼 뚜껑", state.jamOpened ? "🔓 열림" : "🔒 닫힘", state.jamOpened], ["땅콩버터", state.pbOpened ? "🔓 열림" : "🔒 닫힘", state.pbOpened],
    ["치즈 비닐", state.cheeseUnwrapped ? "제거됨" : "밀봉상태", state.cheeseUnwrapped], ["칼 상태", state.knifeHolding === "none" ? "깨끗함" : state.knifeHolding === "jam" ? "딸기잼" : "땅콩버터", state.knifeHolding !== "none"],
    ["도포 상태", state.bread1Spread !== "none" || state.bread2Spread !== "none" ? "도포됨" : "아직 없음", state.bread1Spread !== "none" || state.bread2Spread !== "none"], ["완성 상태", state.completed ? "🥪 완성" : "조립 대기", state.completed],
  ];
  return <div className={styles.studio} data-practice="sandwich"><div ref={activity} className={styles.sandwichColumns}>
    <section className={styles.panel} aria-label="샌드위치 로봇의 주방">
      <header className={styles.stageHeader}><span className={styles.avatar} data-robot-face aria-hidden="true">{face}</span><div><small className={styles.eyebrow}>실시간 조리대</small><h3>샌드위치 로봇의 주방</h3></div><span className={styles.badge} data-tone={failed || ai.error ? "rose" : state.completed && !unclear ? "green" : "amber"}>{mood}</span></header>
      <div className={styles.kitchen} data-error={!!step && !step.success}><SandwichStage state={state} review={review} error={!!step && !step.success} action={replay !== null ? step?.action : undefined} /><p className={styles.caption} role="status">{message || "조리대 위에 재료들이 준비되어 있어요. 첫 명령을 내려 보세요!"}</p></div>
      <PracticeGuidance focused={practiceFocused} label="재료와 조리 상태 보기"><ul className={styles.statusCards} aria-label="재료와 조리 상태">{status.map(([label,value,ready]) => <li key={label as string} data-ready={ready}><span>{label as string}</span><strong>{value as string}</strong></li>)}</ul></PracticeGuidance>
      {state.completed && <div className={styles.recipe}><span aria-hidden="true">🥪</span><div><div role="status"><h3>{review.title}</h3><p>{review.review}</p></div><Button className={resultStyles.reopen} variant="outline" disabled={locked} onClick={event => { summaryReturn.current = event.currentTarget; setCopyStatus(null); setSummaryOpen(true); }}>완성 결과 다시 보기</Button></div></div>}
    </section>
    <section className={`${styles.panel} ${styles.console}`} aria-label="로봇에게 명령하기">
      <header className={styles.stageHeader}><span className={styles.chatAvatar} aria-hidden="true">{face}</span><div><h3>로봇과 대화</h3>{mode === "preview" && <p>미리보기에서는 AI 없이 규칙 해석을 체험해요.</p>}</div><Button variant="ghost" className={styles.auxControl} aria-label="효과음" aria-pressed={soundOn} title={soundOn ? "효과음 끄기" : "효과음 켜기"} onClick={toggleSound}>{soundOn ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}</Button><Button ref={resetButton} variant="ghost" className={styles.auxControl} disabled={locked || !commands.length && !project.input && !request} onClick={() => { if (commands.length) setResetOpen(true); else reset(); }} title="현재 명령과 대화를 비우고 새 레시피 시작"><RotateCcw size={16} aria-hidden="true" />새 레시피</Button></header>
      <div ref={chat} className={styles.chat} role="region" tabIndex={0} aria-label="로봇과의 대화" onScroll={event => { const element = event.currentTarget; if (element.clientHeight === chatHeight.current) followChat.current = element.scrollHeight - element.scrollTop - element.clientHeight < 32; }}>
        <div className={styles.robotBubble}><small>🤖 샌드위치 로봇</small><p>재료 준비가 끝났어요! 첫 명령은 ‘빵 봉지를 열어’로 시작해 보세요. 결과를 보고 다음 명령을 내려 주세요.</p></div>
        {repliesAfter(0)}
        {commands.length > 1 && <section className={styles.chatHistory} aria-label="이전 명령 기록">{turns.slice(0, -1)}</section>}
        <section className={styles.latestResult} aria-label="최신 명령 결과">
          {turns.at(-1)}
          {(controller.aiBusy && (!request || commands.length <= request.after) || ai.error || ai.result && !ai.result.actions.length) && <div className={styles.chatTurn}>
            {request && sentBubble(request.text)}
            <div className={styles.robotBubble} data-error={!!ai.error}><small>🤖 샌드위치 로봇{request && ` · ${request.source}`}</small>{controller.aiBusy && <p role="status">명령을 해석하고 있어요. 다음 명령을 미리 써도 돼요.</p>}{ai.error && <p role="alert">{ai.error}</p>}{!controller.aiBusy && !ai.error && ai.result && <p role="status">{ai.result.message}</p>}</div>
          </div>}
        </section>
      </div>
      <form className={styles.composer} onSubmit={event => { event.preventDefault(); if (!locked && !controller.actionBlocked && project.input.trim()) ask("sandwich-command"); }}>
        <label htmlFor="sandwich-command-input" className={styles.srOnly}>자연어 명령</label>
        <div className={styles.commandRow}><textarea ref={commandInput} id="sandwich-command-input" value={project.input} maxLength={1000} rows={1} disabled={controller.busy} onChange={event => change(event.target.value)} onKeyDown={event => { if ((event.key === "ArrowUp" || event.key === "ArrowDown") && !event.nativeEvent.isComposing && !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey && recall(event.key === "ArrowUp" ? -1 : 1)) { event.preventDefault(); return; } if (event.key !== "Enter" || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return; if (!event.shiftKey) { event.preventDefault(); if (!locked && !controller.actionBlocked && project.input.trim()) event.currentTarget.form?.requestSubmit(); } }} placeholder="명령을 지시하세요… (↑ 이전 명령)" /><Button type="submit" disabled={locked || controller.actionBlocked || !project.input.trim()} aria-label={controller.aiBusy ? "명령을 해석하고 있어요…" : "실행"}>{controller.aiBusy ? "해석 중…" : "실행"}</Button></div>
        <div className={styles.commandTools}>{ai.error && <Button variant="ghost" className={styles.auxControl} disabled={locked || controller.actionBlocked || !project.input.trim()} onClick={() => ask("sandwich-rules")} title="제한된 규칙으로 현재 입력을 해석합니다">AI 없이 실행</Button>}<details className={styles.commandHelp}><summary>입력 도움말</summary><p className={styles.muted}>Enter로 보내고 Shift+Enter로 줄을 바꿔요. 빈 입력창에서 ↑를 누르거나 내 명령 옆 연필을 누르면 보낸 명령을 다시 쓸 수 있어요. 구체적인 동작을 한 문장씩 써 보세요. {mode === "preview" ? "미리보기에서는 제한된 규칙으로 명령을 해석해요." : "AI 연결 실패 때만 ‘AI 없이 실행’으로 제한된 규칙 해석을 사용할 수 있어요."}</p>{ai.remaining !== null && <p className={styles.muted}>오늘 남은 AI 요청: {ai.remaining}회</p>}</details></div>
      </form>
    </section>
    <PracticeGuidance focused={practiceFocused} label="알고리즘 실행 기록 보기"><section className={`${styles.panel} ${styles.executionPanel}`} aria-label="알고리즘 실행 기록"><header className={styles.stageHeader}><h3>알고리즘 실행 기록</h3><small>{steps.length}개 단계 실행됨</small></header><ol ref={pipeline} className={styles.queue} aria-label="누적 알고리즘 파이프라인">{steps.map((item,index) => <li key={index} data-error={!item.success} data-active={replay === index + 1}><span>{index + 1}</span><strong>{item.success ? "✓" : "!"} {item.name}</strong><small>{stepTexts[index]}</small><small>{item.msg}</small></li>)}</ol>{!commands.length ? <p className={styles.muted}>명령을 내리면 실행한 단계가 순서대로 쌓여요.</p> : <details className={styles.recordTools}><summary>기록 도구</summary><div className={styles.actions}><Button variant="ghost" className={styles.auxControl} disabled={!steps.length || controller.aiBusy || controller.busy} onClick={() => setReplay(replay === null ? 0 : null)}>{replay === null ? "명령 다시 실행" : "다시 실행 멈추기"}</Button><Button variant="ghost" className={styles.auxControl} disabled={!commands.length || locked} onClick={() => { ai.clear(); setRequest(null); setReplies(previous => previous.filter(reply => reply.after < commands.length)); controller.update({ ...controller.getDraft(), reviewProject: { ...project, commands: commands.slice(0, -1) } }); setFocusCommand(value => value + 1); }}>마지막 명령 되돌리기</Button></div></details>}</section></PracticeGuidance>
  </div><ReviewSubmit mode={mode} controller={controller} />
    <AlertDialog open={resetOpen} onOpenChange={setResetOpen}>
      <AlertDialogContent className={resultStyles.confirm} initialFocus={resetCancel} finalFocus={() => resetButton.current?.disabled ? commandInput.current : resetButton.current}>
        <AlertDialogHeader>
          <AlertDialogTitle>새 레시피를 시작할까요?</AlertDialogTitle>
          <AlertDialogDescription>지금까지 내린 명령과 대화가 모두 지워지고 처음부터 시작해요. 이미 제출한 작품은 그대로 남아요.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel ref={resetCancel}>취소</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={reset}>새로 시작</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    <Dialog open={summaryOpen} onOpenChange={setSummaryOpen}>
      <DialogContent className={resultStyles.summary} initialFocus={summaryTitle} finalFocus={() => summaryReturn.current?.isConnected ? summaryReturn.current : commandInput.current ?? false}>
        <DialogHeader className={resultStyles.header}><DialogTitle ref={summaryTitle} tabIndex={-1}>샌드위치 완성 결과</DialogTitle><DialogDescription>로봇 셰프의 시식평과 직접 작성한 명령을 함께 확인해 보세요.</DialogDescription></DialogHeader>
        <div className={resultStyles.body}>
          <section className={resultStyles.tasting} data-perfect={run.review.isFlawless} aria-label="로봇 셰프의 시식평"><span aria-hidden="true">🥪</span><div><small>{run.review.isFlawless ? "✨ 완벽한 성공" : "⚠️ 어설픈 완성"}</small><h3>{run.review.title}</h3><p>{run.review.review}</p></div></section>
          <div className={resultStyles.recipeHeading}><h3>내가 작성한 알고리즘</h3><span>{writtenCommands.length}개 명령</span></div>
          <ol className={resultStyles.written} aria-label="내가 작성한 알고리즘">{writtenCommands.map((command, index) => <li key={command.id}><span aria-hidden="true">{index + 1}</span><p>{command.text}</p></li>)}</ol>
          {copyStatus?.failed && <label className={resultStyles.manualCopy}>직접 복사할 결과<textarea readOnly rows={5} value={copyText} onFocus={event => event.currentTarget.select()} /></label>}
        </div>
        <DialogFooter className={resultStyles.footer}>{copyStatus && <p role={copyStatus.failed ? "alert" : "status"} className={resultStyles.copyStatus} data-error={copyStatus.failed}>{copyStatus.message}</p>}<div className={resultStyles.resultActions}><DialogClose render={<Button variant="outline" />}>결과 닫기</DialogClose><Button onClick={() => void copyResult()}><ClipboardCopy size={18} aria-hidden="true" />알고리즘과 시식평 복사</Button></div></DialogFooter>
      </DialogContent>
    </Dialog>
  </div>;
}
