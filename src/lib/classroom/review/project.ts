import { z } from "zod";
import { replaySandwich, sandwichActions } from "./sandwich-engine.mjs";
import { flowGraphMessage, validateFlowGraph } from "./flow-graph.mjs";
import { missions } from "./flowchart-data.mjs";

const text = z.string().max(1000);
// A 1,000-character multiline editor can contain 1,001 empty/incomplete lines.
const list = z.array(text).max(1001);
export const abstractionSchema = z.object({ type: z.literal("abstraction"), step: z.number().int().min(1).max(4), tutorialStep: z.number().int().min(1).max(4), tutorialDone: z.boolean(), view: z.enum(["tutorial", "workbook"]).default("tutorial"), tutorialScenario: z.enum(["chat", "late", "game"]).default("chat"), tutorialNoise: list.default([]), topic: text.default(""), adopted: z.array(z.object({ kind: z.enum(["state", "condition", "core", "noise", "plan"]), value: text }).strict()).max(100).default([]), current: text, goal: text, conditions: list, core: list, noise: list, plans: list }).strict();
export const sandwichSchema = z.object({ type: z.literal("sandwich"), runId: z.string().max(80), input: text, commands: z.array(z.object({ id: z.string().max(80), text, actions: z.array(z.enum(sandwichActions as [string, ...string[]])).max(30), source: z.enum(["solar", "rules"]), proof: z.string().max(100) }).strict()).max(150) }).strict();
export const flowNodeSchema = z.object({ id: z.string().max(80), shape: z.enum(["terminal", "io", "process", "decision"]), text, x: z.number().finite().min(-10000).max(10000), y: z.number().finite().min(-10000).max(10000) }).strict();
export const flowCardSchema = z.object({ id: z.string().max(80), type: z.enum(["sequence", "selection", "loop"]), text, yes: text, no: text }).strict();
const flowPort = z.enum(["top", "right", "bottom", "left"]).optional();
export const flowchartSchema = z.object({ type: z.literal("flowchart"), mission: z.enum(["1", "2", "3", "guide", "free"]), placements: z.record(z.string().max(4), z.record(z.string().max(80), z.string().max(80))), cards: z.array(flowCardSchema).max(50), nodes: z.array(flowNodeSchema).max(200), edges: z.array(z.object({ from: z.string().max(80), to: z.string().max(80), label: z.enum(["", "예", "아니오"]), fromPort: flowPort, toPort: flowPort }).strict()).max(400), current: text, goal: text, conditions: list, core: list, pan: z.object({ x: z.number().finite().min(-10000).max(10000), y: z.number().finite().min(-10000).max(10000) }).strict(), guideStep: z.number().int().min(0).max(30) }).strict();
// Bounds mirror the game's own sanitizers (teaching-materials/festival-romance/src/state.js); the game does not cap the scene-key maps, so these caps are generous.
const gameName = z.string().refine(value => Array.from(value).length >= 1 && Array.from(value).length <= 12);
const flagMap = (max: number) => z.record(z.string().min(1).max(64), z.literal(true)).refine(map => Object.keys(map).length <= max);
const gameQuestions = z.record(z.string().min(1).max(64), z.object({ firstAttempt: z.boolean(), solved: z.boolean(), conceptTitle: z.string().max(120), lastWrongWhy: z.string().max(300).optional() }).strict()).refine(map => Object.keys(map).length <= 20);
const gameRun = z.object({ missedThisRun: flagMap(20), solvedThisRun: gameQuestions }).strict();
const gameChapter = z.object({ completed: z.boolean(), hearts: z.number().int().min(0).max(4), questions: gameQuestions }).strict();
const gameChapterId = z.union([z.literal(1), z.literal(2), z.literal(3)]);
export const festivalSchema = z.object({
  type: z.literal("festival"), version: z.literal(2), nickname: gameName, variant: z.enum(["boy", "girl"]), onboarded: z.boolean(),
  chapterId: gameChapterId.nullable(), sceneId: z.string().regex(/^ch[123]-[\w-]{1,8}$/).nullable(),
  story: z.object({ ticketName: gameName, meetingTime: z.enum(["16:00", "17:00"]), replyKey: z.enum(["warm", "casual"]), booth: z.enum(["game", "photo"]), boothAllowed: z.boolean(), boothOpen: z.boolean(), route: z.enum(["indoor", "outdoor", "wait"]), prize: z.enum(["large", "small", "sticker"]), polygon: z.union([z.literal(3), z.literal(4), z.literal(5), z.literal(6)]) }).strict(),
  chapterResults: z.object({ 1: gameChapter, 2: gameChapter, 3: gameChapter }).strict(),
  activeRuns: z.object({ 1: gameRun.optional(), 2: gameRun.optional(), 3: gameRun.optional() }).strict(),
  coldChoices: flagMap(100), seenScenes: flagMap(400),
  totalHearts: z.number().int().min(0).max(12), maxHearts: z.literal(12), hasColdRejection: z.boolean(), endingOutcome: z.enum(["some", "friend", "awkward"]).nullable(),
}).strict();
export const reviewProjectSchema = z.discriminatedUnion("type", [abstractionSchema, sandwichSchema, flowchartSchema, festivalSchema]);
export type ReviewProject = z.infer<typeof reviewProjectSchema>;
export type AbstractionProject = z.infer<typeof abstractionSchema>;
export type SandwichProject = z.infer<typeof sandwichSchema>;
export type FlowchartProject = z.infer<typeof flowchartSchema>;
export type FestivalProject = z.infer<typeof festivalSchema>;
export type FlowNode = z.infer<typeof flowNodeSchema>;
export type FlowCard = z.infer<typeof flowCardSchema>;
export const isReviewType = (type?: string) => ["abstraction", "sandwich", "flowchart", "festival"].includes(type ?? "");
// The game posts festival:state without a type; null when it does not fit the saved format.
export function festivalProjectFrom(payload: unknown): FestivalProject | null {
  const parsed = festivalSchema.safeParse(typeof payload === "object" && payload ? { ...payload, type: "festival" } : null);
  return parsed.success ? parsed.data : null;
}
export function festivalGameState(project: FestivalProject) {
  const state: Partial<FestivalProject> = { ...project };
  delete state.type;
  return state as Omit<FestivalProject, "type">;
}
export const reviewMissionIds = ["1", "2", "3", "free"];
const emptyChapter = { completed: false, hearts: 0, questions: {} };
export function initialReviewProject(type: string): ReviewProject {
  if (type === "abstraction") return abstractionSchema.parse({ type, step: 1, tutorialStep: 1, tutorialDone: false, current: "", goal: "", conditions: [], core: [], noise: [], plans: [] });
  if (type === "festival") return { type, version: 2, nickname: "여울", variant: "boy", onboarded: false, chapterId: null, sceneId: null, story: { ticketName: "여울", meetingTime: "17:00", replyKey: "casual", booth: "photo", boothAllowed: true, boothOpen: false, route: "indoor", prize: "small", polygon: 4 }, chapterResults: { 1: emptyChapter, 2: emptyChapter, 3: emptyChapter }, activeRuns: {}, coldChoices: {}, seenScenes: {}, totalHearts: 0, maxHearts: 12, hasColdRejection: false, endingOutcome: null };
  if (type === "sandwich") return { type, runId: "initial", input: "", commands: [] };
  return { type: "flowchart", mission: "1", placements: {}, cards: [], nodes: [{ id: "start", shape: "terminal", text: "시작", x: 80, y: 60 }, { id: "end", shape: "terminal", text: "종료", x: 80, y: 300 }], edges: [], current: "", goal: "", conditions: [], core: [], pan: { x: 0, y: 0 }, guideStep: 0 };
}
const sortedKeys = (value: unknown): unknown => Array.isArray(value) ? value.map(sortedKeys)
  : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map(key => [key, sortedKeys((value as Record<string, unknown>)[key])])) : value;
// Only learning content invalidates verification; moving symbols or changing tabs does not.
export function projectSnapshot(project: ReviewProject, missionId?: string): ReviewProject {
  if (project.type === "abstraction") return { ...project, step: 1, tutorialStep: 1, tutorialDone: false, view: "workbook", tutorialScenario: "chat", tutorialNoise: [], adopted: [] };
  if (project.type === "sandwich") return { ...project, input: "" };
  // The game's map keys come back from Firestore in no promised order, so the snapshot fixes one.
  if (project.type === "festival") return sortedKeys(project) as FestivalProject;
  if (missionId && missionId !== "free") return { ...initialReviewProject("flowchart") as FlowchartProject, mission: missionId as FlowchartProject["mission"], placements: { [missionId]: project.placements[missionId] ?? {} }, nodes: [] };
  return { ...project, mission: "free", placements: {}, guideStep: 0, pan: { x: 0, y: 0 }, nodes: project.nodes.map(node => ({ ...node, x: 0, y: 0 })).sort((a, b) => a.id.localeCompare(b.id)), edges: project.edges.map(({ from, to, label }) => ({ from, to, label })).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))) };
}
export function sameReviewProject(a?: ReviewProject, b?: ReviewProject, missionId?: string) { return !!a && !!b && JSON.stringify(projectSnapshot(a, missionId)) === JSON.stringify(projectSnapshot(b, missionId)); }
export function frozenReviewProject(project: ReviewProject, missionId?: string): ReviewProject {
  const snapshot = projectSnapshot(project, missionId);
  if (snapshot.type === "abstraction" && project.type === "abstraction") return { ...snapshot, adopted: structuredClone(project.adopted) };
  return snapshot.type === "flowchart" && snapshot.mission === "free" && project.type === "flowchart" ? { ...snapshot, nodes: structuredClone(project.nodes), edges: structuredClone(project.edges), pan: { ...project.pan } } : structuredClone(snapshot);
}
const emptyFields = (fields: [label: string, filled: boolean][]) => `아직 비어 있는 칸을 채워 주세요: ${fields.filter(([, filled]) => !filled).map(([label]) => label).join(" · ")}`;
export function basicReviewCheck(project: ReviewProject, missionId?: string) {
  if (project.type === "festival") {
    const passed = project.endingOutcome !== null;
    return { passed, message: passed ? "3장을 모두 마쳤어요." : "3장을 끝까지 마치면 제출할 수 있어요." };
  }
  if (project.type === "sandwich") {
    const run = replaySandwich(project.commands);
    return { passed: run.state.completed && run.review.isFlawless, message: run.state.completed ? run.review.isFlawless ? run.review.review : `${run.review.review} 아직 제출할 수 없어요. 명령을 더 내려 고치거나 ‘새 레시피’로 다시 만든 뒤 검증해 주세요.` : "아직 샌드위치가 완성되지 않았어요. 실행 기록에서 마지막으로 성공한 단계를 보고, 그다음 명령을 이어서 내려 주세요." };
  }
  if (project.type === "abstraction") {
    const some = (values: string[]) => values.some(value => value.trim());
    const fields: [string, boolean][] = [["현재 상태", some([project.current])], ["목표 상태", some([project.goal])], ["지킬 조건", some(project.conditions)], ["핵심 요소", some(project.core)], ["해결 계획", some(project.plans)]];
    const passed = fields.every(([, filled]) => filled);
    return { passed, message: passed ? "필수 작성 내용을 확인했어요. 처방전을 제출하거나 AI와 더 다듬을 수 있어요." : emptyFields(fields) };
  }
  if (missionId && missionId !== "free") {
    const mission = missions.find(item => String(item.id) === missionId);
    const passed = !!mission && mission.validate(project.placements[missionId] ?? {});
    return { passed, message: passed ? "기호와 흐름을 확인했어요." : "기호의 역할과 예·아니오, 돌아가는 연결을 확인해 주세요." };
  }
  const graph = validateFlowGraph(project.nodes, project.edges.map(edge => ({ ...edge, fromPort: edge.label === "예" ? "yes" : edge.label === "아니오" ? "no" : "out" })));
  const labels = project.edges.every(edge => project.nodes.find(node => node.id === edge.from)?.shape === "decision" ? edge.label !== "" : edge.label === "");
  const activity = project.nodes.some(node => node.shape === "io" || node.shape === "process");
  const unfinished = project.cards.findIndex(card => !(card.text.trim() && (card.type === "sequence" || (card.yes.trim() && (card.type === "loop" || card.no.trim())))));
  const planned = project.cards.length > 0 && unfinished < 0;
  const fields: [string, boolean][] = [["현재 상태", !!project.current.trim()], ["목표 상태", !!project.goal.trim()], ["조건", project.conditions.some(value => value.trim())], [unfinished < 0 ? "자연어 기획서" : `자연어 기획서 ${unfinished + 1}번 카드`, planned]];
  const complete = fields.every(([, filled]) => filled);
  return { passed: graph.valid && labels && activity && complete, message: !graph.valid ? flowGraphMessage(graph.issues) : !labels ? "예·아니오는 판단 기호의 연결에만 붙여 주세요." : !activity ? "활동을 나타내는 입출력이나 처리 기호를 연결해 주세요." : complete ? "기본 구조를 확인했어요. AI가 계획과 연결 흐름을 비교해요." : emptyFields(fields) };
}
