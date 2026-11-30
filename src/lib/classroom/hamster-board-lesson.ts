import type { Lesson } from "./types";
import { boardConcepts, boardQuestions } from "./hamster-board-data";

// Every answer is option 0 in the data, so show options in this order instead; ids keep the data index so saved answers do not move.
const SHOWN: Record<string, number[]> = {
  mc0: [2, 0, 1], mc1: [1, 2, 0], mc2: [0, 2, 1], mc3: [2, 1, 0], mc4: [1, 0, 2],
  mq1: [1, 2, 0], mq2: [2, 0, 1], mq3: [0, 1, 2], mq4: [2, 1, 0], mq5: [1, 0, 2],
};
const options = (id: string, labels: readonly string[]) => (SHOWN[id] ?? labels.map((_, i) => i)).map((i) => ({ id: String(i), label: labels[i] }));

export const HAMSTER_BOARD_LESSON: Lesson = {
  id: "hamster-board",
  title: "햄스터S 말판 위 길 찾기",
  category: "피지컬 컴퓨팅 · 알고리즘",
  description: "말판 위에서 햄스터S를 한 칸씩 움직이며 목표 칸까지 가는 명령의 순서를 짜고, 반복으로 줄이고, 손으로 따라가며 고쳐요.",
  concepts: boardConcepts.map((c) => ({
    id: c.id, title: c.title, explanation: c.explanation, keyPoint: c.keyPoint, example: c.example,
    question: { id: c.id, prompt: c.prompt, ...("scene" in c ? { scene: [...c.scene] } : {}), options: options(c.id, c.options), hint: c.hint },
  })),
  quiz: boardQuestions.map((q) => ({
    id: q.id,
    prompt: q.prompt,
    ...("scene" in q ? { scene: [...q.scene] } : {}),
    ...("captures" in q ? { captures: q.captures.map((c) => ({ ...c })) } : {}),
    options: options(q.id, q.options),
    hint: q.hint,
  })),
  practice: { type: "programming", title: "말판 위 길 찾기", description: "A1에서 출발해 도착 칸까지 가고, 장애물을 피하고, 칸마다 음을 연주해요. 마지막 탐구 미션에서는 짝과 문제를 내고 풀어요. 검증은 블록대로 말판을 따라가 멈춘 칸을 확인하고, 실제 움직임은 선생님과 함께 확인해요.", blocks: [] },
};
