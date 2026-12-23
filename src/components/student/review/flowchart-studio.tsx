"use client";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { AlignHorizontalJustifyCenter, ClipboardPen, Grid3X3, ImageDown, LocateFixed, ShieldCheck, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { basicReviewCheck, initialReviewProject, sameReviewProject, type FlowchartProject, type FlowNode } from "@/lib/classroom/review/project";
import { validateFlowGraph } from "@/lib/classroom/review/flow-graph.mjs";
import type { LessonMode } from "../work-controller";
import { flowNodeSize, flowOrder } from "@/lib/classroom/review/flow-experience";
import { FlowDiagram } from "./flow-diagram";
import { FlowExecution } from "./flow-execution";
import { FlowchartPlanner, problemDefined } from "./flowchart-planner";
import { flowchartPortfolio } from "./flowchart-export";
import { ReviewSubmit, useReviewAi, type ReviewController } from "./shared";
import styles from "./flowchart.module.css";
import dialogStyles from "./flowchart-dialogs.module.css";

type Ports = Pick<FlowchartProject["edges"][number], "fromPort" | "toPort">;
const clamp = (value: number) => Math.max(-9500, Math.min(9500, Math.round(value)));

export function FlowchartStudio({ controller, mode }: { controller: ReviewController; mode: LessonMode }) {
  const project = controller.draft.reviewProject;
  const p = project?.type === "flowchart" ? project : initialReviewProject("flowchart") as FlowchartProject;
  const locked = controller.busy || controller.aiBusy, ai = useReviewAi(controller, mode);
  const [selected, setSelected] = useState("");
  const [defining, setDefining] = useState(() => !problemDefined(p)), [plannerCollapsed, setPlannerCollapsed] = useState(false), [debuggerCollapsed, setDebuggerCollapsed] = useState(true), [history, setHistory] = useState<FlowchartProject[]>([]), [activeNode, setActiveNode] = useState<string | undefined>();
  const [reviewOpen, setReviewOpen] = useState(false), [exportOpen, setExportOpen] = useState(false), [clearOpen, setClearOpen] = useState(false), [grid, setGrid] = useState(true);
  const [studioNotice, setStudioNotice] = useState("");
  const [exportBusy, setExportBusy] = useState(false), [exportError, setExportError] = useState(""), [image, setImage] = useState<{ blob: Blob; url: string } | null>(null);
  const [barPosition, setBarPosition] = useState({ x: 0, y: 0 }), barDrag = useRef<{ x: number; y: number; start: typeof barPosition } | null>(null);
  const canvas = useRef<HTMLDivElement>(null), canvasBody = useRef<HTMLDivElement>(null), trash = useRef<HTMLButtonElement>(null), plannerToggle = useRef<HTMLButtonElement>(null), debuggerToggle = useRef<HTMLButtonElement>(null);
  const reviewTrigger = useRef<HTMLElement | null>(null), exportTrigger = useRef<HTMLElement | null>(null), clearTrigger = useRef<HTMLElement | null>(null);
  const planHeading = useRef<HTMLButtonElement>(null), reviewTitle = useRef<HTMLHeadingElement>(null), exportTitle = useRef<HTMLHeadingElement>(null), clearTitle = useRef<HTMLHeadingElement>(null);
  const focusPlan = useRef(false), added = useRef(""), dropped = useRef(false), typing = useRef(""), restorePlanner = useRef(false), restoreDebugger = useRef(false), mounted = useRef(true), exportRequest = useRef(0);
  const reviewNodeFocus = useRef<string | null>(null);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => () => { if (image) URL.revokeObjectURL(image.url); }, [image]);
  useEffect(() => { if (added.current) { canvas.current?.querySelector(`[data-flow-node="${CSS.escape(added.current)}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
    // Dropped by hand, so the next keys belong to the symbol and not to the palette button.
    if (dropped.current) canvas.current?.querySelector<SVGGElement>(`[data-flow-node="${CSS.escape(added.current)}"]`)?.focus({ preventScroll: true });
    added.current = ""; } }, [project]);
  useEffect(() => { if (restorePlanner.current) { plannerToggle.current?.focus(); restorePlanner.current = false; } }, [plannerCollapsed]);
  useEffect(() => { if (restoreDebugger.current) { debuggerToggle.current?.focus(); restoreDebugger.current = false; } }, [debuggerCollapsed]);
  useEffect(() => { if (focusPlan.current) { planHeading.current?.focus(); focusPlan.current = false; } }, [plannerCollapsed]);

  function edit(fields: Partial<FlowchartProject>, remember = true) {
    const draft = controller.getDraft(); if (draft.reviewProject?.type !== "flowchart") return;
    typing.current = ""; setStudioNotice("");
    if (remember) setHistory(items => [...items, structuredClone(draft.reviewProject as FlowchartProject)].slice(-30));
    controller.update({ ...draft, reviewProject: { ...draft.reviewProject, ...fields } });
  }
  function current() { const latest = controller.getDraft().reviewProject; return latest?.type === "flowchart" ? latest : null; }
  function add(shape: FlowNode["shape"], x?: number, y?: number) {
    const latest = current(); if (!latest || latest.nodes.length >= 200 || locked) return;
    let text = "내용 입력";
    if (shape === "terminal") {
      const terminals = latest.nodes.filter(node => node.shape === "terminal");
      if (!terminals.some(node => /^(시작|출발)/.test(node.text.trim()))) text = "시작";
      else if (!terminals.some(node => /^(종료|끝|마침|도착)/.test(node.text.trim()))) text = "종료";
      else { setStudioNotice("시작과 종료 기호가 이미 있어요. 기존 기호를 수정하거나 삭제한 뒤 추가해 주세요."); return; }
    }
    const id = crypto.randomUUID(), size = flowNodeSize({ shape, text });
    // Without a drop point the symbol goes under the lowest one, so new symbols never hide each other.
    const lowest = latest.nodes.reduce<FlowNode | null>((low, node) => !low || node.y + flowNodeSize(node).height > low.y + flowNodeSize(low).height ? node : low, null);
    const below = lowest ? { x: lowest.x + (flowNodeSize(lowest).width - size.width) / 2, y: lowest.y + flowNodeSize(lowest).height + 40 } : { x: latest.pan.x + ((canvas.current?.clientWidth ?? 600) - size.width) / 2, y: latest.pan.y + 60 };
    added.current = id; dropped.current = x !== undefined;
    edit({ nodes: [...latest.nodes, { id, shape, text, x: clamp(x ?? below.x), y: clamp(y ?? below.y) }] }); setSelected(id); setStudioNotice(`${text === "내용 입력" ? "새" : text} 기호를 추가했어요.`);
  }
  function move(id: string, x: number, y: number) { const latest = current(); if (latest) edit({ nodes: latest.nodes.map(node => node.id === id ? { ...node, x: clamp(x), y: clamp(y) } : node) }); }
  // Typing in one symbol is one undo step, not one per letter.
  function changeText(id: string, text: string) { const latest = current(); if (latest && latest.nodes.find(node => node.id === id)?.text !== text) { const same = typing.current === id; edit({ nodes: latest.nodes.map(node => node.id === id ? { ...node, text } : node) }, !same); typing.current = id; } }
  function connectNodes(source: string, target: string, label: "" | "예" | "아니오", ports: Ports = {}) {
    const latest = current(); if (!latest || locked || source === target || !latest.nodes.some(node => node.id === source) || !latest.nodes.some(node => node.id === target)) return;
    const node = latest.nodes.find(item => item.id === source)!;
    if (node.shape === "decision" ? !label : Boolean(label)) { setStudioNotice(node.shape === "decision" ? "판단 기호는 예 또는 아니오 갈래를 선택해 주세요." : "이 기호는 다음 갈래로 연결해 주세요."); return; }
    const occupied = latest.edges.find(edge => edge.from === source && edge.label === label);
    if (occupied) { setStudioNotice(occupied.to === target ? "같은 화살표가 이미 연결되어 있어요." : label ? `‘${label}’ 화살표는 이미 있어요. 판단 기호는 아래 초록 점이 ‘예’, 양옆 주황 점이 둘 다 ‘아니오’예요. 바꾸려면 기존 화살표를 두 번 눌러 지워 주세요.` : "이 출구에는 이미 화살표가 있어요. 연결을 바꾸려면 기존 화살표를 두 번 눌러 지운 뒤 다시 이어 주세요."); return; }
    if (latest.edges.length >= 400) return;
    edit({ edges: [...latest.edges, { from: source, to: target, label, ...ports }] }); setStudioNotice("화살표를 연결했어요.");
  }
  function disconnect(source: string, target: string, label: "" | "예" | "아니오") { const latest = current(); if (latest) { edit({ edges: latest.edges.filter(edge => !(edge.from === source && edge.to === target && edge.label === label)) }); setStudioNotice("화살표를 삭제했어요. 새 도착 기호로 연결할 수 있어요."); } }
  function removeNode(id: string) { const latest = current(); if (latest) { edit({ nodes: latest.nodes.filter(node => node.id !== id), edges: latest.edges.filter(edge => edge.from !== id && edge.to !== id) }); if (selected === id) setSelected(""); } }
  function align() {
    const latest = current(); if (!latest?.nodes.length) return;
    const center = latest.nodes.reduce((sum, node) => sum + node.x + flowNodeSize(node).width / 2, 0) / latest.nodes.length;
    const columnWidth = Math.max(...latest.nodes.map(node => flowNodeSize(node).width)) + 60;
    let x = clamp(center - columnWidth / 2), y = 60;
    edit({ nodes: flowOrder(latest.nodes, latest.edges).map(node => { const size = flowNodeSize(node); if (y + size.height > 9400) { x += columnWidth; y = 60; } const next = { ...node, x: clamp(x + (columnWidth - size.width) / 2), y }; y += size.height + 70; return next; }) });
  }
  function center() {
    const latest = current(); if (!latest?.nodes.length) return;
    const left = Math.min(...latest.nodes.map(node => node.x)), right = Math.max(...latest.nodes.map(node => node.x + flowNodeSize(node).width));
    const top = Math.min(...latest.nodes.map(node => node.y));
    edit({ pan: { x: clamp((left + right - (canvas.current?.clientWidth ?? 600)) / 2), y: clamp(top - 60) } }, false);
    canvas.current?.scrollTo({ left: 0, top: 0 });
  }
  function showPlan() {
    setDefining(true);
    if (plannerCollapsed) { focusPlan.current = true; setPlannerCollapsed(false); } else planHeading.current?.focus();
  }
  function showReview(trigger: HTMLElement) { reviewNodeFocus.current = null; reviewTrigger.current = trigger; setReviewOpen(true); }
  function inspectNode(id: string) { const node = p.nodes.find(item => item.id === id); if (!node) return; setSelected(id); reviewNodeFocus.current = id; edit({ pan: { x: clamp(node.x - 40), y: clamp(node.y - 40) } }, false); canvas.current?.scrollTo({ left: 0, top: 0 }); setReviewOpen(false); }
  async function exportImage(trigger: HTMLElement) {
    exportTrigger.current = trigger; setExportOpen(true); setExportBusy(true); setExportError(""); setImage(null); const request = ++exportRequest.current;
    try {
      await controller.captureDraft();
      const latest = current(), svg = canvas.current?.querySelector("svg"); if (!latest || !svg) throw Error("캔버스를 준비한 뒤 다시 시도해 주세요.");
      const validation = controller.work.missions?.free?.validation, review = controller.work.aiReview;
      const status = validation && sameReviewProject(latest, validation.reviewProject, "free") ? validation.passed ? "현재 작품 검증 통과" : "현재 작품 수정 필요" : "현재 작품 미검증";
      const message = review ? `${sameReviewProject(latest, review.project, "free") ? "현재 작품" : "이전 작품"} AI 의견: ${review.message}` : "AI 설계 점검 전";
      const blob = await flowchartPortfolio(latest, svg, { status, message }); if (mounted.current && request === exportRequest.current) setImage({ blob, url: URL.createObjectURL(blob) });
    }
    catch (error) { if (mounted.current && request === exportRequest.current) setExportError(error instanceof Error ? error.message : "이미지를 만들지 못했어요."); } finally { if (mounted.current && request === exportRequest.current) setExportBusy(false); }
  }
  async function copyImage() { if (!image) return; try { await navigator.clipboard.write([new ClipboardItem({ "image/png": image.blob })]); setExportError("이미지를 복사했어요."); } catch { setExportError("이 브라우저에서 이미지 복사를 허용하지 않았어요. PNG 다운로드를 사용할 수 있어요."); } }
  function dragBar(event: PointerEvent<HTMLButtonElement>) { if (!barDrag.current) return; const bounds = canvasBody.current?.getBoundingClientRect(), bar = event.currentTarget.parentElement?.getBoundingClientRect(); if (!bounds || !bar) return; const next = { x: barDrag.current.start.x + event.clientX - barDrag.current.x, y: barDrag.current.start.y + event.clientY - barDrag.current.y }; setBarPosition({ x: Math.max(-(bounds.width - bar.width) / 2, Math.min((bounds.width - bar.width) / 2, next.x)), y: Math.max(-(bounds.height - bar.height - 20), Math.min(0, next.y)) }); }
  const selectedNode = p.nodes.find(node => node.id === selected);
  const structure = validateFlowGraph(p.nodes, p.edges.map(edge => ({ ...edge, fromPort: edge.label === "예" ? "yes" : edge.label === "아니오" ? "no" : "out" })));
  return <>
    <FlowExecution graph={{ ...p, inputPolicy: "auto" }} onActive={setActiveNode} monitorVisible={!debuggerCollapsed} variant="floating" consoleOnly doneHint="다 그렸으면 위의 ‘점검·제출’에서 검증하고 제출해요.">{(controls, monitor, status, runtime) => <div className={styles.freeWorkspace} data-planner-collapsed={plannerCollapsed} data-debugger-collapsed={debuggerCollapsed}>
      <FlowchartPlanner controller={controller} mode={mode} project={p} edit={edit} notify={setStudioNotice} defining={defining} setDefining={setDefining} heading={planHeading} collapsed={plannerCollapsed} toggle={() => { restorePlanner.current = true; setPlannerCollapsed(value => !value); }} toggleRef={plannerToggle} />
      <section className={styles.paletteRail} aria-label="자유 기호 보관함"><h3>기호 보관함</h3>{(["terminal", "io", "decision", "process"] as const).map(shape => <button key={shape} data-shape={shape} disabled={locked || p.nodes.length >= 200} draggable={!locked && p.nodes.length < 200} aria-label={`${shape === "terminal" ? "시작·종료" : shape === "io" ? "입출력" : shape === "decision" ? "판단" : "처리"} 기호 추가`} onDragStart={event => { event.dataTransfer.setData("application/x-cs-flow-shape", shape); event.dataTransfer.effectAllowed = "copy"; }} onClick={() => add(shape)}><span aria-hidden="true"><strong>{shape === "terminal" ? "단말" : shape === "io" ? "자료" : shape === "decision" ? "판단" : "처리"}</strong><small>{shape === "terminal" ? "시작 · 끝" : shape === "io" ? "입력 · 출력" : shape === "decision" ? "조건 분기" : "명령 · 동작"}</small></span></button>)}<small>끌어서<br />추가하기</small></section>
      <section className={styles.freeCanvas} aria-label="순서도 자유 캔버스"><header className={styles.canvasHeader}><h3>📐 순서도 캔버스</h3>
        <div className={styles.studioTools} role="toolbar" aria-label="자유 공방 도구">
          <div className={styles.toolGroup} role="group" aria-label="편집">
            <Button variant="ghost" aria-label="편집 되돌리기" title="마지막 편집 되돌리기" disabled={locked || !history.length} onClick={() => { const previous = history.at(-1); setHistory(items => items.slice(0, -1)); if (previous) edit(previous, false); }}><Undo2 aria-hidden="true" />되돌리기</Button>
            <Button variant="ghost" aria-label="기호 세로 정렬" title="기호를 세로로 정렬" disabled={locked} onClick={align}><AlignHorizontalJustifyCenter aria-hidden="true" />정렬</Button>
            <Button variant="ghost" aria-label="캔버스 초기화" title="확인 후 기호와 화살표 비우기" disabled={locked} onClick={event => { clearTrigger.current = event.currentTarget; setClearOpen(true); }}><Trash2 aria-hidden="true" />비우기</Button>
          </div>
          <div className={styles.toolGroup} role="group" aria-label="화면">
            <Button variant="ghost" aria-label="순서도 가운데 보기" title="순서도를 화면 가운데로 이동" disabled={locked} onClick={center}><LocateFixed aria-hidden="true" />가운데</Button>
            <Button variant="ghost" aria-label="모눈 표시" title="모눈 표시 켜기·끄기" aria-pressed={grid} onClick={() => setGrid(value => !value)}><Grid3X3 aria-hidden="true" />모눈</Button>
          </div>
          <div className={styles.toolGroup} role="group" aria-label="점검·내보내기">
            <Button variant="ghost" aria-label="자연어 기획서 채우기" title="문제 정의와 자연어 기획서 쓰기" disabled={locked} onClick={showPlan}><ClipboardPen aria-hidden="true" />기획서</Button>
            <Button variant="ghost" aria-label="AI 설계 점검·제출 열기" title="기본 구조·AI 설계 점검과 제출" disabled={locked} onClick={event => showReview(event.currentTarget)}><ShieldCheck aria-hidden="true" />점검·제출</Button>
            <Button variant="ghost" aria-label="작품 내보내기" title="기획서와 순서도를 이미지로 내보내기" disabled={locked || exportBusy} onClick={event => void exportImage(event.currentTarget)}><ImageDown aria-hidden="true" />내보내기</Button>
          </div>
        </div>
      </header><p role="status" className={styles.canvasHint}>{studioNotice || "기호를 클릭해 내용을 수정하고 파란 포트 점을 끌어 화살표를 연결하세요. 화살표를 더블클릭하면 삭제돼요."}</p>{status}<div ref={canvasBody} className={styles.canvasBody}>
        <FlowDiagram {...runtime} nodes={p.nodes} edges={p.edges} selected={selected} active={activeNode} pan={p.pan} viewportRef={canvas} trashRef={trash} grid={grid} compactNotice select={id => { typing.current = ""; setSelected(id); }} move={locked ? undefined : move} changeText={controller.busy ? undefined : changeText} connect={locked ? undefined : connectNodes} disconnect={locked ? undefined : disconnect} add={locked ? undefined : add} panView={locked ? undefined : pan => edit({ pan: { x: clamp(pan.x), y: clamp(pan.y) } }, false)} remove={locked ? undefined : removeNode} align={locked ? undefined : align} />
        <div className={styles.floatingBar} style={{ transform: `translate(calc(-50% + ${barPosition.x}px), ${barPosition.y}px)` }}><button className={styles.barGrip} aria-label="실행 제어 이동" title="실행 도구를 끌어 이동" onDoubleClick={() => setBarPosition({ x: 0, y: 0 })} onPointerDown={event => { if (event.button !== 0) return; barDrag.current = { x: event.clientX, y: event.clientY, start: barPosition }; event.currentTarget.setPointerCapture(event.pointerId); }} onPointerMove={dragBar} onPointerUp={() => { barDrag.current = null; }} onPointerCancel={() => { barDrag.current = null; }} onKeyDown={event => { const delta = event.shiftKey ? 20 : 5; if (event.key === "Home") setBarPosition({ x: 0, y: 0 }); if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home"].includes(event.key)) { event.preventDefault(); if (event.key !== "Home") setBarPosition(value => ({ x: Math.max(-100, Math.min(100, value.x + (event.key === "ArrowLeft" ? -delta : event.key === "ArrowRight" ? delta : 0))), y: Math.max(-200, Math.min(0, value.y + (event.key === "ArrowUp" ? -delta : event.key === "ArrowDown" ? delta : 0))) })); } }}>⠿</button>{controls}</div>
        <Button ref={trash} className={styles.canvasTrash} variant="outline" aria-label="기호를 끌어 삭제" disabled={locked || !selectedNode} onClick={() => { if (selectedNode) removeNode(selectedNode.id); }}>🗑️</Button>
      </div></section>
      <aside className={styles.debugger}><Button ref={debuggerToggle} className={styles.debuggerToggle} variant="ghost" aria-expanded={!debuggerCollapsed} aria-label={debuggerCollapsed ? "실행 과정 펼치기" : "실행 과정 접기"} onClick={() => { restoreDebugger.current = true; setDebuggerCollapsed(value => !value); }}>{debuggerCollapsed ? "« 실행 과정" : "» 실행 과정"}</Button>{!debuggerCollapsed && monitor}</aside>
    </div>}</FlowExecution>
    <Dialog open={reviewOpen} onOpenChange={setReviewOpen}><DialogContent className={styles.modal} initialFocus={reviewTitle} finalFocus={() => { if (reviewNodeFocus.current) { canvas.current?.querySelector<SVGGElement>(`[data-flow-node="${CSS.escape(reviewNodeFocus.current)}"]`)?.focus({ preventScroll: true }); return false; } return reviewTrigger.current?.isConnected && !reviewTrigger.current.matches(":disabled") ? reviewTrigger.current : plannerToggle.current; }}>
      <DialogTitle ref={reviewTitle} tabIndex={-1}>✨ Solar AI 설계 점검</DialogTitle><DialogDescription>기본 구조를 먼저 확인하고 목표·조건과 실제 연결에 대한 AI 의견을 요청할 수 있어요.</DialogDescription>
      <section className={dialogStyles.structure} aria-label="기본 구조 점검"><h3>기본 구조 점검</h3><dl className={dialogStyles.metrics}><div><dt>기호</dt><dd>{p.nodes.length}개</dd></div><div><dt>화살표</dt><dd>{p.edges.length}개</dd></div><div><dt>판단 기호</dt><dd>{p.nodes.filter(node => node.shape === "decision").length}개</dd></div><div><dt>반복 계획</dt><dd>{p.cards.filter(card => card.type === "loop").length}개</dd></div></dl>
        <p>{structure.valid ? "시작·종료와 연결 구조를 확인했어요. 목표와 조건에 맞는지는 실제 실행과 설계 점검으로 살펴보세요." : "아래 항목을 선택하면 해당 기호로 이동해 수정할 수 있어요."}</p>
        {!structure.valid && <ul className={dialogStyles.issues}>{structure.issues.map((issue, index) => <li key={index}>{issue.blockId && p.nodes.some(node => node.id === issue.blockId) ? <Button variant="ghost" onClick={() => inspectNode(issue.blockId!)}>{issue.message} →</Button> : issue.message}</li>)}</ul>}
      </section>
      <Button disabled={mode === "preview" || locked || controller.actionBlocked || !basicReviewCheck(p, "free").passed} onClick={() => void ai.ask("flow-review", "목표·필수 조건·실제 연결을 검토해 주세요.", "free").then(answered => { if (mounted.current && !reviewTitle.current) setStudioNotice(answered ? "AI 답이 도착했어요. ‘점검·제출’을 열어 확인해 보세요." : "AI 도움을 받지 못했어요. ‘점검·제출’을 열어 까닭을 확인해 보세요."); })}>{controller.work.aiReview ? "AI 설계 다시 점검" : "AI 설계 리뷰 받기"}</Button>{structure.valid && !basicReviewCheck(p, "free").passed && <p className={styles.muted}>{basicReviewCheck(p, "free").message}</p>}{ai.error && <p role="alert" className={styles.error}>{ai.error}</p>}
      {controller.work.aiReview && <div className={styles.reviewMessage} role="status"><strong>{sameReviewProject(p, controller.work.aiReview.project, "free") ? "현재 작품 리뷰" : "이전 작품 리뷰"} · {controller.work.aiReview.verdict === "pass" ? "통과" : "보완해 보세요"}</strong><p>{controller.work.aiReview.message}</p></div>}{ai.remaining !== null && <p>오늘 AI 도움 {ai.remaining}회 남음</p>}<ReviewSubmit controller={controller} mode={mode} missionId="free" />
    </DialogContent></Dialog>

    <Dialog open={exportOpen} onOpenChange={open => { setExportOpen(open); if (!open) { exportRequest.current++; setExportBusy(false); } }}><DialogContent className={`${styles.modal} ${styles.modalWide}`} initialFocus={exportTitle} finalFocus={() => exportTrigger.current?.isConnected ? exportTrigger.current : plannerToggle.current}><DialogTitle ref={exportTitle} tabIndex={-1}>🖼️ 내 알고리즘 작품 내보내기</DialogTitle><DialogDescription>문제 정의·자연어 기획서·순서도를 한 장의 이미지로 담아요.</DialogDescription>{exportBusy && <p role="status">이미지를 만드는 중…</p>}{exportError && <p role="status">{exportError}</p>}{image && <><div className={styles.exportPreview}>{ /* A local Blob preview cannot use the Next image optimizer. */ }
{/* eslint-disable-next-line @next/next/no-img-element */}
<img src={image.url} alt="문제 정의와 자연어 기획서, 순서도를 담은 작품 이미지" /></div><div className={styles.dialogActions}><Button onClick={() => void copyImage()}>이미지 복사</Button><a href={image.url} download="나의-순서도-작품.png">PNG 다운로드</a></div></>}</DialogContent></Dialog>
    <Dialog open={clearOpen} onOpenChange={setClearOpen}><DialogContent className={styles.modal} initialFocus={clearTitle} finalFocus={() => clearTrigger.current?.isConnected ? clearTrigger.current : plannerToggle.current}><DialogTitle ref={clearTitle} tabIndex={-1}>캔버스를 비울까요?</DialogTitle><DialogDescription>현재 기호와 화살표를 시작·종료 기호로 되돌립니다. 기획서와 이전 제출 기록은 유지돼요.</DialogDescription><div className={styles.dialogActions}><Button variant="outline" onClick={() => setClearOpen(false)}>취소</Button><Button disabled={locked} onClick={() => { const { nodes, edges, pan } = initialReviewProject("flowchart") as FlowchartProject; edit({ nodes, edges, pan }); canvas.current?.scrollTo({ left: 0, top: 0 }); setSelected(""); setClearOpen(false); }}>기호와 화살표 비우기</Button></div></DialogContent></Dialog>
  </>;
}
