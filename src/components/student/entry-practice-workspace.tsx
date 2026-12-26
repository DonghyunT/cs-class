"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { Check, CheckCircle2, Maximize2, Minimize2, Play, RotateCcw, Send, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Toast } from "@base-ui/react/toast";
import { ENTRY_SPRITES, MAX_ADDED_OBJECTS, MAX_FREE_OBJECTS, MISSION_BLOCKS } from "@/lib/classroom/entry-palette";
import { ENTRY_WORKSPACE_SANDBOX, ENTRY_WORKSPACE_SRC, entryFrameOrigin } from "@/lib/classroom/entry-workspace-frame";
import { SuccessToasts } from "@/components/ui/toast";
import { FUNCTION_EDITING_MESSAGE, FunctionEditingError } from "./function-editing";
import type { EntryExport } from "./read-editor-draft";
import type { Lesson, Work, WorkAction, WorkDraft } from "@/lib/classroom/types";
import { buildEntryProject, parseEntryProject } from "@/lib/classroom/entry-project";
import { practiceMatches } from "@/lib/classroom/progress";
import { LOCKED_OBJECTS, MAX_FUNCTIONS, MAX_PROJECT_BYTES, MAX_STUDENT_VARIABLES, entryObjectModel, isFreeMission, missionBlockIssue, missionStarter, newAddedObject, objectPlaces, parseProgrammingProject, type ProgrammingMission } from "@/lib/classroom/programming-entry";
import { EntryLibraryPicker } from "./entry-library-picker";
import type { WorkController, LessonMode } from "./work-controller";
import { useWorkspaceExpansion } from "./use-workspace-expansion";
import { PracticeGuidance } from "./practice-guidance";
import common from "./student.module.css";
import styles from "./entry-practice-workspace.module.css";

const CHANNEL = "cs-class-entryjs";
const WAITING = " 키를 누르거나 무대·오브젝트를 클릭해 보세요. 다 해 봤으면 무대 아래 ‘정지하기’를 눌러 주세요. 정지하면 조건을 검증할 수 있어요.";
// Entry's stop resets the stage, so drawing runs stay until the student stops them.
const DRAWING = " 그린 결과를 다 봤으면 무대 아래 ‘정지하기’를 눌러 주세요. 정지하면 무대가 처음 상태로 돌아가고, 그다음 조건을 검증할 수 있어요.";
const RESULT = " 결과를 다 봤으면 무대 아래 ‘정지하기’를 눌러 주세요. 정지하면 무대가 처음 상태로 돌아가고, 그다음 조건을 검증할 수 있어요.";
const RESET = "무대를 처음 위치로 돌렸어요.";
const FUNCTION_LIMIT = `함수는 ${MAX_FUNCTIONS}개까지 만들 수 있어요. ‘속성’ 탭의 ‘함수’에서 ✕를 누르면 그 함수를 부르는 블록 수를 보고 지울지 고를 수 있어요.`;
const FUNCTION_REMOVED = "함수를 지웠어요. 이제 새 함수를 만들 수 있어요.";
const FUNCTION_OPENED = "함수 안에 블록을 연결한 뒤 편집 창의 ‘저장’을 눌러 주세요.";
const withoutWaiting = (text: string) => [WAITING, DRAWING, RESULT].reduce((rest, notice) => rest.endsWith(notice) ? rest.slice(0, -notice.length) : rest, text);
const timeLabel = (time: number) => new Intl.DateTimeFormat("ko-KR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(time);

export function EntryPracticeWorkspace({ lesson, work, draft, locked, busy, actionsBlocked = false, update, runAction, exportRef, mission, saveLabel, saveState, workspaceWide, practiceFocused = false, mode = "student", onWorkspaceWideChange, onSave, onReadyChange, onFunctionEditingChange }: {
  lesson: Lesson; work: Work; draft: WorkDraft; locked: boolean; busy: boolean;
  actionsBlocked?: boolean;
  onSave?: () => Promise<boolean>; onReadyChange?: (ready: boolean) => void; onFunctionEditingChange?: (editing: boolean) => void;
  update: (next: WorkDraft) => void;
  runAction: (action: WorkAction, focusId: string) => Promise<void>;
  exportRef: RefObject<EntryExport | null>;
  mission?: ProgrammingMission;
  saveLabel: string;
  saveState: WorkController["saveState"];
  workspaceWide: boolean;
  practiceFocused?: boolean; mode?: LessonMode;
  onWorkspaceWideChange: (wide: boolean) => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const notice = useRef<HTMLParagraphElement>(null);
  // Scroll after the new words render, so a notice that wraps to more lines is shown whole; a count, so a repeat scrolls again.
  const [reveal, setReveal] = useState(0);
  useEffect(() => { if (reveal) notice.current?.scrollIntoView({ block: "nearest" }); }, [reveal]);
  const editorProject = useRef<string | null>(null);
  // Work the editor has sent that the draft has not shown yet, oldest first.
  const reported = useRef<string[]>([]);
  const bootTimer = useRef<number | undefined>(undefined);
  const pending = useRef<{ id: number; promise: Promise<string | null>; resolve: (project: string | null) => void; reject: (problem: Error) => void; timer: number } | null>(null);
  // The functions lesson's editor tells the page when a function is being edited (no export until it closes).
  const functionEditing = useRef(false);
  const requestId = useRef(0);
  const [attempt, setAttempt] = useState(0);
  const [bootReady, setBootReady] = useState(false);
  const [phase, setPhase] = useState<"loading" | "ready" | "failed">("loading");
  const [running, setRunning] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(mission?.robot ? "USB 동글을 꽂고 로봇을 켠 뒤, ‘하드웨어’ 꾸러미의 ‘햄스터S 연결하기’를 눌러 동글을 골라 주세요." : "블록을 연결한 뒤 실행해 보세요.");
  // A reset's words show beside its button at the top; on a short screen the line under the workspace is out of view.
  const resetNote = result.startsWith(RESET);
  const startOnly = useRef(false);
  const [picking, setPicking] = useState(false);
  // Dog-free lessons pick from the Entry library and warn, without undoing, when work leaves the mission's intent.
  const free = !!mission && isFreeMission(mission.id);
  const [toasts] = useState(() => Toast.createToastManager());
  const lastIssue = useRef<string | null>(null);
  const objectCount = (raw: unknown) => { const p = parseProgrammingProject(raw); return p ? p.added.length + (p.mainIndex >= 0 ? 1 : 0) : 0; };
  const viewToggle = useRef<HTMLButtonElement>(null);
  const workspaceHeading = useRef<HTMLElement>(null);
  const showViewToggle = useWorkspaceExpansion(workspaceWide, viewToggle, workspaceHeading);
  const manualViewFocus = useRef(false);
  useEffect(() => {
    if (manualViewFocus.current) { (viewToggle.current ?? workspaceHeading.current)?.focus({ preventScroll: true }); manualViewFocus.current = false; }
  }, [workspaceWide]);
  function setWide(wide: boolean) { manualViewFocus.current = true; onWorkspaceWideChange(wide); }
  const parse = mission ? parseProgrammingProject : parseEntryProject;
  // Missions that ask questions report what the dog said instead of where it moved.
  const asksQuestion = !!mission && !!MISSION_BLOCKS[mission.id]?.has("ask_and_wait");
  const program = parse(draft.entryProject);
  const validation = practiceMatches(draft, work.validation) ? work.validation : null;
  const submitted = practiceMatches(draft, work.submission);
  useEffect(() => { onReadyChange?.(phase === "ready"); return () => onReadyChange?.(false); }, [onReadyChange, phase]);
  useEffect(() => () => onFunctionEditingChange?.(false), [onFunctionEditingChange]);

  function send(type: string, details: Record<string, unknown> = {}) {
    frame.current?.contentWindow?.postMessage({ channel: CHANNEL, type, ...details }, "*");
  }

  const readProject = useCallback((): Promise<string | null> => {
    // Shown in the workspace notice line like the other editor locks; a toast would cover the editor's own buttons.
    if (functionEditing.current) { setResult(FUNCTION_EDITING_MESSAGE); return Promise.reject(new FunctionEditingError()); }
    if (pending.current) return pending.current.promise;
    let resolve!: (project: string | null) => void, reject!: (problem: Error) => void;
    const promise = new Promise<string | null>((finish, refuse) => { resolve = finish; reject = refuse; });
    const id = ++requestId.current;
    const timer = window.setTimeout(() => { if (pending.current?.id === id) { pending.current = null; resolve(null); } }, 4000);
    pending.current = { id, promise, resolve, reject, timer };
    frame.current?.contentWindow?.postMessage({ channel: CHANNEL, type: "export", id }, "*");
    return promise;
  }, []);

  useEffect(() => {
    const exportProject = async () => {
      const serialized = await readProject();
      if (serialized) editorProject.current = serialized;
      return serialized;
    };
    const link: EntryExport = { read: exportProject, editing: () => functionEditing.current };
    exportRef.current = phase === "ready" ? link : null;
    return () => { if (exportRef.current === link) exportRef.current = null; };
  }, [exportRef, phase, readProject]);

  useEffect(() => {
    bootTimer.current = window.setTimeout(() => { setPhase("failed"); setError("작업실을 불러오지 못했어요. 다시 불러와 주세요."); }, 20000);
    return () => {
      window.clearTimeout(bootTimer.current);
      if (pending.current) { window.clearTimeout(pending.current.timer); pending.current.resolve(null); pending.current = null; }
    };
  }, [attempt]);

  useEffect(() => {
    function receive(event: MessageEvent) {
      if (!frame.current || event.source !== frame.current.contentWindow || event.origin !== entryFrameOrigin(frame.current) || event.data?.channel !== CHANNEL) return;
      const message = event.data;
      const markFunctionEditing = (editing: boolean) => { functionEditing.current = editing; onFunctionEditingChange?.(editing); };
      if (message.type === "save-request") { if (mode === "student" && phase === "ready" && !locked && !preparing && !actionsBlocked) void onSave?.(); }
      else if (message.type === "ready") { markFunctionEditing(false); setBootReady(true); }
      else if (message.type === "loaded") { window.clearTimeout(bootTimer.current); setPhase("ready"); setError(""); }
      else if (message.type === "changed" && typeof message.project === "string" && !locked) {
        const next = parse(message.project);
        // Once the work changes again (Ctrl+Z too), Ctrl+Z no longer takes back the reset.
        if (message.project !== editorProject.current) setResult((text) => text.startsWith(RESET) ? "블록을 연결한 뒤 실행해 보세요." : text);
        editorProject.current = message.project;
        reported.current.push(message.project);
        // Deleting (✕, or redo) and Ctrl+Z all end here, so the limit notices follow the real count.
        if (next && "functions" in next) {
          const room = next.functions.length < MAX_FUNCTIONS;
          setResult((text) => room && text === FUNCTION_LIMIT ? FUNCTION_REMOVED : !room && text === FUNCTION_REMOVED ? "블록을 연결한 뒤 실행해 보세요." : text);
        }
        if (free && next) {
          const issue = missionBlockIssue(mission!.id, message.project);
          if (issue && issue !== lastIssue.current) toasts.add({ title: issue, type: "warning", priority: "high" });
          lastIssue.current = issue;
        }
        update({ ...draft, entryProject: message.project, practiceOrder: next?.order ?? draft.practiceOrder });
        setError(!next ? "이번 미션의 블록과 입력값을 확인해 주세요. 읽지 못한 입력은 화면에 유지하고 있어요." : "bytes" in next && next.bytes > MAX_PROJECT_BYTES ? "작품이 저장 한도를 넘었어요. 쓰지 않는 블록이나 오브젝트를 지워 주세요." : "");
      } else if (message.type === "exported" && message.refused === "function-editing" && pending.current && pending.current.id === message.id) {
        // The editor opened between the check and the export.
        markFunctionEditing(true);
        setResult(FUNCTION_EDITING_MESSAGE);
        window.clearTimeout(pending.current.timer); pending.current.reject(new FunctionEditingError()); pending.current = null;
      } else if (message.type === "function-editing" && typeof message.editing === "boolean") {
        markFunctionEditing(message.editing);
        if (!message.editing) setResult((text) => text === FUNCTION_EDITING_MESSAGE || text.endsWith(FUNCTION_OPENED) ? "블록을 연결한 뒤 실행해 보세요." : text);
        // In the editor the next step is its own 저장, whatever the line said before (a hint, a run result, the limit).
        else setResult(FUNCTION_OPENED);
      } else if (message.type === "exported" && typeof message.project === "string" && pending.current && pending.current.id === message.id) {
        window.clearTimeout(pending.current.timer); pending.current.resolve(message.project); pending.current = null;
      } else if (message.type === "running" && typeof message.running === "boolean") {
        setRunning(message.running);
        if (message.running) {
          startOnly.current = program?.order.length === 1 && program.order[0] === "when_run_button_click";
          // Arrow-key missions never finish on their own, so the waiting notice shows from the start.
          setResult(!mission ? "엔트리봇이 실행 중이에요." : mission.robot && message.robotConnected === false ? "실행 중이에요. 로봇이 연결되지 않았어요. ‘하드웨어’ 꾸러미의 ‘햄스터S 연결하기’를 먼저 눌러 주세요." : program?.order.some((type) => type === "ask_and_wait") ? "실행 중이에요. 질문에는 무대 안의 입력칸으로 답해 주세요." : mission.keyEvents ? `실행 중이에요.${WAITING}` : "실행 중이에요.");
        }
      } else if (message.type === "result" && typeof message.x === "number" && Number.isFinite(message.x) && typeof message.y === "number" && Number.isFinite(message.y) && typeof message.speech === "string") {
        const timeoutMessage = mission?.robot ? "120초가 지나 실행을 멈췄어요." : "15초가 지나 실행을 멈췄어요.";
        const finish = message.reason === "timeout" ? timeoutMessage : message.reason === "finished" ? "실행을 마쳤어요." : "실행을 멈췄어요.";
        if (message.reason === "reset") {
          // Inside the function editor the editor's own 저장 stays the next step, and Ctrl+Z goes on to take the new blocks out.
          setResult(functionEditing.current ? `${RESET} ${FUNCTION_OPENED}` : `${RESET}${message.added > 0 ? " 내가 추가한 오브젝트는 그 자리에 그대로 있어요." : ""}${message.moved > 0 ? " 되돌리려면 Ctrl+Z를 누르세요." : ""}`);
        } else if (message.reason === "finished" && startOnly.current) {
          const nextBlock = mission?.id === "name" ? "질문 블록" : mission?.variables ? "두 수를 묻고 변수에 대답을 저장하는 블록" : asksQuestion ? "질문 블록과 ‘만일’ 블록" : mission?.id === "robot-sensor" ? "‘계속 반복하기’와 ‘만일’ 블록" : mission?.id === "line-diy" ? "반복 블록과 선 따라가기 블록" : mission?.id === "line-measure" || mission?.id === "pet-measure" ? "‘계속 반복하기’와 ‘말하기’ 블록" : mission?.id === "pet-follow" || mission?.id === "pet-character" ? "‘계속 반복하기’와 ‘만일’ 블록" : mission?.id === "line-treasure" ? "선 따라가기 블록" : "이동 블록";
          setResult(`시작 신호가 준비됐어요. 시작하기 아래에 ${nextBlock}을 연결해 보세요.`);
        // Robot: a run without a connection finishes just the same, so say why the robot stayed still; only a finished run (or manual stop of the infinite sensor loop) asks to watch it.
        // An older workspace.js sends no robotConnected and keeps the plain message.
        } else if (mission?.robot) {
          const continuousLoop = mission.id === "robot-sensor" || mission.id === "line-measure" || mission.id === "line-diy" || mission.id === "pet-measure" || mission.id === "pet-follow" || mission.id === "pet-character";
          const checkNote = mission.id === "line-measure" || mission.id === "pet-measure"
            ? message.speech ? `마지막 측정값: ${message.speech.slice(0, 80)}` : "무대 말풍선에 센서 숫자가 나왔는지 확인해 보세요."
            : "로봇이 코드대로 움직였는지 확인해 보세요.";
          setResult(message.robotConnected === false ? `${finish} 로봇이 연결되지 않았어요. ‘하드웨어’ 꾸러미의 ‘햄스터S 연결하기’를 먼저 눌러 주세요.` : message.reason === "finished" || (continuousLoop && message.reason === "stopped") ? `${finish} ${checkNote}` : finish);
        } else if (asksQuestion) setResult(`${finish} 마지막 말: ${message.speech.slice(0, 80) || "아직 없음"}`);
        else setResult(`${finish} 현재 위치 X ${Math.round(message.x * 100) / 100} · Y ${Math.round(message.y * 100) / 100}${message.speech ? ` · 마지막 말: ${message.speech.slice(0, 80)}` : ""}`);
      } else if (message.type === "error") { window.clearTimeout(bootTimer.current); setPhase("failed"); setError("작업실을 불러오지 못했어요. 입력한 작품은 이 화면에 유지하고 있어요."); }
      else if (message.type === "focus-return") document.getElementById(mission ? "entry-reset" : "entry-run")?.focus();
      else if (mission && message.type === "waiting") setResult((text) => `${withoutWaiting(text)}${message.result === true ? RESULT : message.drawing === true ? DRAWING : WAITING}`);
      else if (mission && message.type === "waiting-ended") setResult((text) => `${withoutWaiting(text)} ${message.reason === "timeout" ? (mission.robot ? "120초가 지나 실행을 멈췄어요." : "15초가 지나 실행을 멈췄어요.") : "실행을 멈췄어요."}`);
      else if (free && message.type === "clone-blocked") setResult(`오브젝트는 ${MAX_FREE_OBJECTS}개까지 둘 수 있어요.`);
      else if (mission && message.type === "clone-blocked") setResult(message.reason === "main" ? "강아지는 복제할 수 없어요. ‘오브젝트 추가하기’로 새 오브젝트를 더해 주세요." : `오브젝트는 강아지 말고 ${MAX_ADDED_OBJECTS}개까지 추가할 수 있어요.`);
      else if (free && message.type === "object-added" && typeof message.name === "string") setResult(`‘${message.name.slice(0, 20)}’을(를) 추가했어요. 오브젝트 목록에서 고른 오브젝트에 코드를 만들어요.`);
      else if (free && message.type === "object-locked" && typeof message.name === "string") setResult(`‘${message.name.slice(0, 20)}’은(는) 이번 미션에 꼭 필요해서 지울 수 없어요.`);
      else if (free && message.type === "last-object") setResult("무대에는 오브젝트가 하나 이상 있어야 해요. 새 오브젝트를 추가한 뒤 지워 주세요.");
      else if (free && message.type === "picture-locked") setResult("모양은 목록에서 보고 고르기만 할 수 있어요. 다른 그림은 ‘오브젝트 추가하기’로 더해 주세요.");
      else if (mission && message.type === "object-added" && typeof message.name === "string") setResult(`‘${message.name.slice(0, 20)}’을(를) 추가했어요. 이 오브젝트의 코드를 만들려면 오브젝트 목록에서 고르세요. 검증은 강아지 코드로 해요.`);
      else if (mission && message.type === "main-object-locked") setResult("강아지는 미션 검증에 쓰여서 지울 수 없어요. 추가한 오브젝트만 지울 수 있어요.");
      else if (mission && message.type === "variable-locked") setResult("수업에서 준비한 변수는 지우거나 이름을 바꿀 수 없어요. 필요한 변수는 ‘변수 추가하기’로 새로 만들어요.");
      else if (mission && message.type === "variable-limit") setResult(`변수는 ${MAX_STUDENT_VARIABLES}개까지 만들 수 있어요. 쓰지 않는 변수를 지운 뒤 추가해 주세요.`);
      // The sandboxed workspace cannot open dialogs, so Entry's questions (deleting a function) are asked here.
      else if (mission && message.type === "confirm" && typeof message.text === "string") send("confirm-result", { id: message.id, ok: !locked && window.confirm(message.text.slice(0, 300)) });
      // A button inside the workspace did nothing visible; on a short screen the notice line sits below it, so bring it just into view.
      else if (mission && message.type === "notice" && typeof message.text === "string") { setResult(message.text.slice(0, 300)); setReveal((n) => n + 1); }
      else if (mission && message.type === "function-limit") { setResult(FUNCTION_LIMIT); setReveal((n) => n + 1); }
      else if (mission && message.type === "add-object-request" && !locked) {
        if (free && objectCount(editorProject.current ?? draft.entryProject) >= MAX_FREE_OBJECTS) setResult(`오브젝트는 ${MAX_FREE_OBJECTS}개까지 둘 수 있어요. 쓰지 않는 오브젝트를 지운 뒤 추가해 주세요.`);
        else if (!free && (parseProgrammingProject(editorProject.current ?? draft.entryProject)?.added.length ?? 0) >= MAX_ADDED_OBJECTS) setResult(`오브젝트는 강아지 말고 ${MAX_ADDED_OBJECTS}개까지 추가할 수 있어요.`);
        else setPicking(true);
      }
    }
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [draft, locked, update, mission, parse, program, mode, phase, preparing, actionsBlocked, onSave, onFunctionEditingChange, asksQuestion, free, toasts]);

  useEffect(() => {
    const element = frame.current;
    if (!bootReady || !element) return;
    // With Entry's default stage the block board starts about 793px into the frame, so a frame
    // narrower than 1,100px (1,024px screens, phones) uses the smallest stage to keep the board 300px+.
    // Sent before the project loads, so the smaller stage is ready when the workspace appears.
    let narrow: boolean | null = null;
    const fit = () => {
      const next = element.clientWidth < 1100;
      if (next !== narrow) { narrow = next; element.contentWindow?.postMessage({ channel: CHANNEL, type: "stage-size", narrow }, "*"); }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    return () => observer.disconnect();
  }, [bootReady]);

  useEffect(() => {
    if (!bootReady) return;
    // Several quick changes (Ctrl+Z held down) arrive before the first is drawn, so the draft can show work the editor has
    // moved on from. Loading that back would drop the newer change and the undo history.
    const shown = reported.current.lastIndexOf(draft.entryProject ?? "");
    if (shown >= 0) { reported.current.splice(0, shown + 1); return; }
    if (editorProject.current === (draft.entryProject ?? null)) return;
    const next = parse(draft.entryProject);
    if (!next) return;
    const displayed = parse(editorProject.current);
    // A capture normalizes fixed media/metadata. Reloading the same native code
    // would stop a running engine and close its input field.
    if (displayed && JSON.stringify(displayed.project) === JSON.stringify(next.project)) {
      editorProject.current = draft.entryProject ?? null; return;
    }
    editorProject.current = draft.entryProject ?? null; reported.current = [];
    frame.current?.contentWindow?.postMessage({ channel: CHANNEL, type: "load", project: next.project }, "*");
  }, [bootReady, draft.entryProject, parse]);

  useEffect(() => {
    if (bootReady) frame.current?.contentWindow?.postMessage({ channel: CHANNEL, type: "lock", locked: locked || preparing }, "*");
  }, [bootReady, locked, preparing]);

  // Entry hears Ctrl+Z only inside its frame, so pass on one pressed on the lesson page (right after 저장 or 무대 초기화).
  // Text boxes and dialogs keep their own undo.
  useEffect(() => {
    if (phase !== "ready" || locked || preparing) return;
    function onKeyDown(event: KeyboardEvent) {
      if (!event.ctrlKey || event.altKey || event.code !== "KeyZ" || event.defaultPrevented) return;
      if (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable], [role=dialog]")) return;
      event.preventDefault();
      frame.current?.contentWindow?.postMessage({ channel: CHANNEL, type: "undo", redo: event.shiftKey }, "*");
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, locked, preparing]);

  async function act(action: WorkAction, focusId: string) {
    if (locked || preparing || phase !== "ready" || running) return;
    setPreparing(true);
    try {
      const serialized = await readProject();
      const next = parse(serialized);
      if (serialized && next) {
        editorProject.current = serialized;
        update({ ...draft, entryProject: serialized, practiceOrder: next.order });
        await runAction(mission ? { ...action, missionId: mission.id } as WorkAction : action, focusId);
      } else setError("작품을 확인하지 못했어요. 작업실의 블록과 입력값을 확인하고 다시 시도해 주세요.");
    } catch (problem) { if (!(problem instanceof FunctionEditingError)) throw problem; }
    finally { setPreparing(false); }
  }

  function retry() {
    editorProject.current = null; reported.current = []; functionEditing.current = false; setBootReady(false); setPhase("loading"); setError(""); setRunning(false); setAttempt((value) => value + 1);
  }

  return <div className={styles.workspace}>
    {work.submission && <div className={common.submissionNotice}><CheckCircle2 size={20} /><div><strong id="submitted-heading" tabIndex={-1}>{mode === "preview" ? "체험 제출을 확인했어요." : "제출한 작품이 있어요."}</strong><p>{mode === "preview" ? "수정하는 동안에도 이 창의 이전 체험 제출과 완료 상태는 유지돼요." : `${timeLabel(work.submission.submittedAt)} 제출 · 수정하는 동안에도 이전 제출본과 완료 기록은 유지돼요.`}</p></div></div>}
    <section className={styles.editor} aria-label="엔트리 블록 코딩 작업">
      <div className={styles.toolbar}><strong ref={workspaceHeading} role="heading" aria-level={3} tabIndex={-1}>엔트리 작업실</strong><p className={styles.resetNote} role="status">{resetNote && result}</p><div>
        {!mission && <Button id="entry-run" size="sm" disabled={locked || preparing || phase !== "ready" || !program} onClick={() => send(running ? "stop" : "run")}>
          {running ? <Square size={14} /> : <Play size={14} />}{running ? "실행 정지" : "실행하기"}
        </Button>}
        <Button id="entry-reset" className={styles.auxControl} size="sm" variant="ghost" title="무대만 처음 위치로 · 블록과 제출 기록은 그대로" disabled={locked || preparing || phase !== "ready"} onClick={() => send("reset-stage", { places: objectPlaces(mission ? missionStarter(mission.id) : buildEntryProject()) })}><RotateCcw size={14} aria-hidden="true" />무대 초기화</Button>
        {showViewToggle && <Button ref={viewToggle} className={styles.auxControl} size="sm" variant="ghost" aria-label={workspaceWide ? "기본 크기로 돌아가기" : "작업실 넓게 보기"} aria-pressed={workspaceWide} onClick={() => setWide(!workspaceWide)} onKeyDown={(event) => { if (event.key === "Escape" && workspaceWide) { event.preventDefault(); setWide(false); } }}>
          {workspaceWide ? <Minimize2 size={14} aria-hidden="true" /> : <Maximize2 size={14} aria-hidden="true" />}{workspaceWide ? "기본 크기" : "넓게 보기"}
        </Button>}
      </div></div>
      {saveState === "failed" && <div className={styles.saveFailure}><span><strong>{mode === "preview" ? "체험" : "저장"}</strong>{saveLabel}</span><Button size="sm" variant="ghost" onClick={() => document.getElementById("work-save-error")?.focus()}>{mode === "preview" ? "체험 작품 오류 확인" : "저장 오류 확인"}</Button></div>}
      {(!program || error) && <div role="alert" className={styles.error}><p>{error || (mode === "preview" ? "체험 작품을 읽지 못했어요. 현재 내용은 유지돼요." : "저장된 작품을 읽지 못했어요. 기존 저장본은 유지돼요.")}</p>{phase === "failed" && program && <Button variant="outline" onClick={retry}>작업실 다시 불러오기</Button>}
        {!program && <Button variant="outline" disabled={locked} onClick={() => { if (window.confirm(mode === "preview" ? "현재 체험 블록을 시작 블록 하나로 바꿀까요? 이 창의 이전 체험 제출은 유지돼요." : "현재 편집 중인 블록을 시작 블록 하나로 바꿀까요? 이전 제출본은 유지돼요.")) { const starter = mission ? missionStarter(mission.id) : buildEntryProject(); update({ ...draft, entryProject: starter, practiceOrder: mission ? [] : ["when_run_button_click"] }); retry(); } }}>시작 블록으로 다시 만들기</Button>}
      </div>}
      <div className={styles.frameScroll} tabIndex={0} role="region" aria-label="엔트리 작업실 가로 이동" aria-describedby="entry-help" aria-busy={phase === "loading"}>
        {phase === "loading" && <p className={styles.loading} role="status">엔트리 작업실을 불러오는 중…</p>}
        <iframe key={attempt} ref={frame} src={mission ? `${ENTRY_WORKSPACE_SRC}?exercise=programming&mission=${mission.id}${mission.variables ? "&vars=1" : ""}${mission.keyEvents ? "&keys=1" : ""}${mission.functions ? "&fn=1" : ""}${mission.robot ? "&robot=1" : ""}${free ? `&free=1&locked=${(LOCKED_OBJECTS[mission.id] ?? []).join(",")}` : ""}` : ENTRY_WORKSPACE_SRC} allow={mission?.robot ? "serial" : undefined} referrerPolicy="origin" title={mission ? `${mission.title} 엔트리 작업실` : "엔트리봇 블록 편집기와 실행 무대"} sandbox={ENTRY_WORKSPACE_SANDBOX} className={styles.frame} inert={locked || preparing || phase !== "ready"} />
      </div>
      <p ref={notice} className={styles.result} role="status">{!resetNote ? result : result.endsWith(FUNCTION_OPENED) ? FUNCTION_OPENED : "블록을 연결한 뒤 실행해 보세요."}</p>
      {mission?.keyEvents && <div className={styles.keyPad} aria-label="방향키 실행">{[["38", "↑ 위"], ["37", "← 왼쪽"], ["40", "↓ 아래"], ["39", "→ 오른쪽"]].map(([key, label]) => <Button key={key} variant="outline" size="sm" disabled={!running || locked} onClick={() => send("key", { key })}>{label}</Button>)}</div>}
      <div className={styles.workStates} role="group" aria-label={mode === "preview" ? "체험 작품·검증·제출 상태" : "작품 저장·검증·제출 상태"}>
        <span role="status" aria-atomic="true" data-save-state={saveState}><strong>{mode === "preview" ? "체험" : "저장"}</strong>{saveLabel}</span>
        <span><strong>검증</strong>{validation ? validation.passed ? "검증 통과" : "조건 보완 필요" : work.validation ? "다시 검증 필요" : "검증 전"}</span>
        <span><strong>{mode === "preview" ? "체험 제출" : "제출"}</strong>{submitted ? mode === "preview" ? "현재 작품 체험 제출 확인" : "현재 작품 제출 완료" : work.submission ? mode === "preview" ? "이전 체험 제출 유지 · 수정 중" : "이전 제출 유지 · 수정 중" : mode === "preview" ? "체험 제출 전" : "아직 제출 전"}</span>
      </div>
      <details className={styles.help}><summary>작업실 사용 안내</summary><p id="entry-help">{mission ? "왼쪽 팔레트에서 필요한 블록을 끌어 연결하고, 질문과 숫자를 바꿔 보세요." : "시작·움직임·생김새에서 블록을 끌어 연결하고 숫자와 말을 바꿔 보세요."} {mission?.robot ? "무대 아래 ‘시작하기’로 실행하고, 계속 반복하는 코드는 ‘정지하기’로 멈춰요. 로봇 연결은 PC의 Chrome·Edge·웨일에서 할 수 있고, 연결이 안 되면 동글과 로봇 전원을 확인하고 ‘햄스터S 연결하기’를 다시 눌러 주세요." : free ? "무대 아래 ‘시작하기’로 실행해요. ‘오브젝트 추가하기’로 엔트리 오브젝트와 배경을 더하고, 고른 오브젝트에 코드를 만들어요. 시작하기 코드는 한 오브젝트에만 두면 그 오브젝트의 코드로 검증해요. ‘모양’ 탭에서 오브젝트의 모양을 볼 수 있어요." : mission ? "무대 아래 ‘시작하기’로 실행하고, ‘오브젝트 추가하기’로 공·별 같은 오브젝트를 더할 수 있어요. 검증은 강아지의 코드로만 해요." : ""} 좁은 화면에서는 작업실을 가로로 움직일 수 있어요. Esc를 누르면 {mission ? "무대 초기화" : "실행"} 버튼으로 돌아와요.</p></details>
      {free && <Dialog open={picking} onOpenChange={setPicking}><DialogContent className={styles.libraryDialog}><DialogHeader><DialogTitle>오브젝트 추가하기</DialogTitle><DialogDescription>분류를 고르거나 이름으로 찾아요. 오브젝트는 {MAX_FREE_OBJECTS}개까지 둘 수 있어요.</DialogDescription></DialogHeader>
        <EntryLibraryPicker onPick={(sprite) => {
          const added = newAddedObject(sprite.id, objectCount(editorProject.current ?? draft.entryProject), true);
          setPicking(false);
          if (added) send("add-object", { object: entryObjectModel(added), back: sprite.category === "background" });
        }} />
      </DialogContent></Dialog>}
      {free && <SuccessToasts manager={toasts} label="미션 안내" />}
      {mission && !free && <Dialog open={picking} onOpenChange={setPicking}><DialogContent className={styles.spriteDialog}><DialogHeader><DialogTitle>오브젝트 추가하기</DialogTitle><DialogDescription>무대에 더할 그림을 골라요. 강아지 말고 {MAX_ADDED_OBJECTS}개까지 추가할 수 있어요.</DialogDescription></DialogHeader>
        <ul className={styles.spriteList}>{ENTRY_SPRITES.map((sprite) => <li key={sprite.id}><button type="button" onClick={() => {
          const added = newAddedObject(sprite.id, parseProgrammingProject(editorProject.current ?? draft.entryProject)?.added.length ?? 0);
          setPicking(false);
          if (added) send("add-object", { object: entryObjectModel(added) });
        }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- small static sprite preview */}
          <img src={sprite.file} alt="" width={56} height={56} /><span>{sprite.name}</span>
        </button></li>)}</ul>
      </DialogContent></Dialog>}
    </section>
    <aside className={styles.validation}>
      <PracticeGuidance focused={practiceFocused} label="검증 조건 안내"><div><h3>{mode === "preview" ? "검증하고 체험 제출해요" : "검증하고 제출해요"}</h3><p>{mode === "preview" ? "실행 결과 확인 → 조건 검증 → 체험 제출 순서로 해보세요. 결과는 이 창에서만 유지돼요." : "실행 결과 확인 → 조건 검증 → 작품 제출 순서로 해보세요. 검증을 통과한 작품을 제출하면 실습이 완료돼요."}</p>
        <ul className={styles.criteria}>{lesson.practice.criteria?.map((criterion) => {
          const feedback = validation?.criteriaResults?.find((item) => item.id === criterion.id);
          return <li key={criterion.id}>{feedback?.passed ? <Check size={16} /> : <Square size={16} />}<span>{criterion.label}<span className={common.srOnly}>{feedback ? feedback.passed ? "통과" : "보완 필요" : "확인 전"}</span></span></li>;
        })}</ul>
      </div></PracticeGuidance>
      <div className={styles.actions}>
        <Button variant={validation?.passed || submitted ? "outline" : "default"} disabled={locked || actionsBlocked || preparing || running || phase !== "ready" || !program} onClick={() => void act({ type: "validate-practice" }, "practice-feedback")}>{busy || preparing ? "확인 중…" : "조건 검증"}</Button>
        {validation && <p id="practice-feedback" tabIndex={-1} role="status" className={validation.passed ? `${common.feedbackGood} ${common.feedbackOnPractice}` : common.feedbackRetry}>{validation.message}</p>}
        <Button variant={validation?.passed && !submitted ? "default" : "outline"} disabled={locked || actionsBlocked || preparing || running || phase !== "ready" || !validation?.passed || submitted} onClick={() => void act({ type: "submit-practice" }, "submitted-heading")}><Send size={16} />{submitted ? mode === "preview" ? "체험 제출 확인" : "이 작품 제출 완료" : mode === "preview" ? "체험 제출" : work.submission ? "수정한 작품 제출" : "작품 제출"}</Button>
        {!work.submission && validation?.passed && <p className={common.smallNote}>검증 통과 · 아직 제출 전이에요.</p>}
      </div>
    </aside>
  </div>;
}
