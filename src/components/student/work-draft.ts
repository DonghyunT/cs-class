import type { WorkDraft } from "@/lib/classroom/types";
import { PROGRAMMING_MISSIONS, missionStarter, parseProgrammingProject } from "@/lib/classroom/programming-entry";
import { parseEntryProject } from "@/lib/classroom/entry-project";
import { worksheetContent } from "@/lib/classroom/worksheet";
import { projectSnapshot } from "@/lib/classroom/review/project";

type ContentNode = { type: string; params: unknown[]; statements?: ContentNode[][]; x?: number; y?: number };
function scriptContent(threads: ContentNode[][]) {
  const semantic = (node: ContentNode): unknown => ({ type: node.type, params: (node.params ?? [null]).map((value, index) => {
    if (value && typeof value === "object" && "type" in value && "params" in value) return semantic(value as ContentNode);
    return index === 0 && ["number", "angle"].includes(node.type) ? String(value) : value;
  }), ...(node.statements?.length ? { statements: node.statements.map(thread => thread.map(semantic)) } : {}) });
  // A thread's anchor is an authored layout; nested reporter coordinates and IDs are native metadata.
  return threads.map(thread => ({ x: thread[0]?.x ?? 50, y: thread[0]?.y ?? 30, blocks: thread.map(semantic) }));
}
function programmingContent(raw: string) {
  const parsed = parseProgrammingProject(raw);
  if (!parsed) return raw;
  // Added objects, student variables and functions are edits too; dog-only projects without them keep their shape.
  const variables = [...parsed.variables].sort((a, b) => a.id < b.id ? -1 : 1);
  const functions = [...parsed.functions].sort((a, b) => a.id < b.id ? -1 : 1).map((f) => ({ id: f.id, name: f.name, body: scriptContent([f.body])[0].blocks }));
  return parsed.added.length || variables.length || functions.length ? { main: scriptContent(parsed.threads), mainIndex: parsed.mainIndex, added: parsed.added.map((o) => ({ ...o, threads: scriptContent(o.threads) })), ...(variables.length ? { variables } : {}), ...(functions.length ? { functions } : {}) } : scriptContent(parsed.threads);
}
function entryContent(raw: string) {
  if (!parseEntryProject(raw)) return raw;
  const project = JSON.parse(raw);
  const script = project.objects[0].script;
  // Keep literal editing values, including "", rather than the execution parser's numeric coercion.
  return scriptContent(typeof script === "string" ? JSON.parse(script) : script);
}
// Opening a mission shows its starter project; that alone is not an edit.
const starterContent = Object.fromEntries(PROGRAMMING_MISSIONS.map(({ id }) => [id, programmingContent(missionStarter(id))]));

type WorkContent = { programming?: { reflection: string; projects: Record<string, unknown> }; entryProject?: unknown; reviewProject?: unknown; worksheet?: unknown };
// What the student made, without where they were looking.
export function workContent(draft: WorkDraft): WorkContent {
  const next: Record<string, unknown> = { ...draft }; delete next.stage;
  if (draft.entryProject) next.entryProject = entryContent(draft.entryProject);
  if (draft.programming) {
    const { projects, reflection } = draft.programming;
    // Visiting a mission or normalizing fixed Entry media is not an edit.
    next.programming = { reflection, projects: Object.fromEntries(PROGRAMMING_MISSIONS.map(({ id }) => {
      const raw = projects[id];
      return [id, raw ? programmingContent(raw) : starterContent[id]];
    })) };
  }
  if (draft.worksheet) next.worksheet = worksheetContent(draft.worksheet);
  const project = draft.reviewProject;
  if (project?.type === "abstraction") {
    const answers: Record<string, unknown> = { ...project }; delete answers.step; delete answers.tutorialStep; delete answers.view;
    next.reviewProject = answers;
  } else if (project?.type === "flowchart") {
    const answers: Record<string, unknown> = { ...project }; delete answers.mission; delete answers.guideStep; delete answers.pan;
    next.reviewProject = answers;
  } else if (project?.type === "festival") next.reviewProject = projectSnapshot(project);
  return next;
}

// Firestore can reorder maps, so two equal values can arrive with their keys in another order.
export const stableJson = (data: unknown) => JSON.stringify(data, (_, value) => value && typeof value === "object" && !Array.isArray(value)
  ? Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]]))
  : value);

export function sameWorkContent(a: WorkDraft, b: WorkDraft) {
  return JSON.stringify(workContent(a)) === JSON.stringify(workContent(b));
}
