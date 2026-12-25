import type { Lesson } from "./types";
import { loopConcepts, loopQuestions } from "./loops-data";

// Every answer is option 0 in the data, so show options in this order instead; ids keep the data index so saved answers do not move.
const SHOWN: Record<string, number[]> = { lc0: [1, 0, 2], lc1: [1, 2, 0], lc2: [2, 0, 1], lc4: [1, 0, 2], distance: [2, 1, 0], pentagon: [2, 0, 1], until: [1, 0, 2], nested: [2, 1, 0] };
const options = (id: string, labels: readonly string[]) => (SHOWN[id] ?? labels.map((_, i) => i)).map((i) => ({ id: String(i), label: labels[i] }));

export const LOOPS_LESSON: Lesson = {
  id: "loops", title: "반복으로 똑똑하게", category: "프로그래밍 · 반복 구조", description: "같은 일을 반복 블록으로 줄이고, 도형을 그리고, 조건이 될 때까지 되풀이하는 프로그램을 만들어요.",
  concepts: loopConcepts.map((c) => ({ id: c.id, title: c.title, explanation: c.explanation, keyPoint: "keyPoint" in c ? c.keyPoint : undefined, example: c.example, question: { id: c.id, prompt: c.prompt, options: options(c.id, c.options), hint: c.hint } })),
  quiz: loopQuestions.map((q) => ({ id: q.id, prompt: q.prompt, scene: [...q.scene], captures: q.captures.map((c) => ({ ...c })), options: options(q.id, q.options), hint: q.hint })),
  practice: { type: "programming", title: "반복으로 만드는 프로그램", description: "반복 블록으로 도형을 그리고, 클릭할수록 자라는 나무와 맞힐 때까지 묻는 금고를 만들어요.", blocks: [] },
};
