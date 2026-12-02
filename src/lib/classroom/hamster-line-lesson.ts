import type { Lesson } from "./types";
import { lineConcepts, lineQuestions } from "./hamster-line-data";

// Every answer is option 0 in the data, so show options in this order instead; ids keep the data index so saved answers do not move.
const SHOWN: Record<string, number[]> = {
  sc0: [1, 0, 2], sc1: [2, 1, 0], sc2: [0, 2, 1], sc3: [1, 2, 0], sc4: [2, 0, 1],
  sq1: [2, 0, 1], sq2: [1, 2, 0], sq3: [0, 2, 1], sq4: [1, 0, 2], sq5: [2, 1, 0],
};
const options = (id: string, labels: readonly string[]) => (SHOWN[id] ?? labels.map((_, i) => i)).map((i) => ({ id: String(i), label: labels[i] }));

export const HAMSTER_LINE_LESSON: Lesson = {
  id: "hamster-line",
  title: "햄스터S 보물찾기 자율주행",
  category: "피지컬 컴퓨팅 · 자율주행",
  description: "바닥 센서 값으로 기준값을 정해 검은 선 위의 보물을 찾고, 두 바퀴 속도를 조절하는 되먹임 제어로 나만의 라인트레이서를 만들어요.",
  concepts: lineConcepts.map((c) => ({
    id: c.id, title: c.title, explanation: c.explanation, keyPoint: c.keyPoint, example: c.example,
    question: { id: c.id, prompt: c.prompt, options: options(c.id, c.options), hint: c.hint },
  })),
  quiz: lineQuestions.map((q) => ({
    id: q.id,
    prompt: q.prompt,
    ...("scene" in q ? { scene: [...q.scene] } : {}),
    options: options(q.id, q.options),
    hint: q.hint,
  })),
  practice: { type: "programming", title: "선 따라 보물찾기", description: "바닥 센서 값을 재고, 선을 따라 달리다 숨겨진 보물을 찾고, 바퀴 속도를 직접 조절해 라인트레이서를 만들어요. 검증은 블록과 조건을 확인하고, 실제 트랙 주행은 선생님과 함께 확인해요.", blocks: [] },
};
