import type { Lesson } from "./types";
import { petConcepts, petQuestions } from "./hamster-pet-data";

// Every answer is option 0 in the data, so show options in this order instead; ids keep the data index so saved answers do not move.
const SHOWN: Record<string, number[]> = {
  tc0: [2, 0, 1], tc1: [1, 2, 0], tc2: [1, 0, 2], tc3: [0, 2, 1], tc4: [2, 1, 0],
  tq1: [1, 0, 2], tq2: [2, 1, 0], tq3: [0, 1, 2], tq4: [1, 2, 0], tq5: [2, 0, 1],
};
const options = (id: string, labels: readonly string[]) => (SHOWN[id] ?? labels.map((_, i) => i)).map((i) => ({ id: String(i), label: labels[i] }));

export const HAMSTER_PET_LESSON: Lesson = {
  id: "hamster-pet",
  title: "햄스터S 나를 따라오는 반려 로봇",
  category: "피지컬 컴퓨팅 · 상호작용",
  description: "근접 센서 값을 직접 재고, 왼쪽·오른쪽 값을 비교해 손을 따라오게 해요. 다가오면 반기고 떠나면 기다리는 나만의 반려 로봇도 완성해요.",
  concepts: petConcepts.map((c) => ({
    id: c.id, title: c.title, explanation: c.explanation, keyPoint: c.keyPoint, example: c.example,
    question: { id: c.id, prompt: c.prompt, options: options(c.id, c.options), hint: c.hint },
  })),
  quiz: petQuestions.map((q) => ({
    id: q.id,
    prompt: q.prompt,
    options: options(q.id, q.options),
    hint: q.hint,
  })),
  practice: { type: "programming", title: "나만의 반려 로봇", description: "근접 센서 값을 재고, 손을 따라오게 한 뒤 다가오면 반기고 떠나면 기다리는 반려 로봇을 만들어요. 검증은 블록과 조건을 확인하고, 실제 로봇의 반응은 짝과 함께 확인해요.", blocks: [] },
};
