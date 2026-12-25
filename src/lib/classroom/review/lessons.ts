import type { Lesson } from "../types";
import { abstractionConcepts, abstractionQuestions, flowchartConcepts, flowchartQuestions, sandwichConcepts, sandwichQuestions } from "./lessons-data";

// Every answer is option 0 in the data, so show options in this order instead; ids keep the data index so saved answers do not move.
const SHOWN: Record<string, number[]> = {
  essential: [1, 0, 2], state: [2, 1, 0], decompose: [0, 2, 1],
  clear: [1, 2, 0], finite: [1, 0, 2], structure: [1, 0, 2],
  symbols: [1, 2, 0], branches: [0, 2, 1], loop: [1, 0, 2],
  aq1: [1, 2, 0], aq2: [1, 0, 2], aq3: [0, 1, 2], aq4: [1, 0, 2], aq5: [2, 1, 0],
  dq1: [1, 0, 2], dq2: [0, 1, 2], dq3: [1, 2, 0], dq4: [1, 0, 2], dq5: [2, 1, 0],
  cq1: [1, 0, 2], cq2: [1, 2, 0], cq3: [0, 1, 2], cq4: [2, 1, 0], cq5: [1, 0, 2],
};
const options = (id: string, labels: readonly string[]) => (SHOWN[id] ?? labels.map((_, i) => i)).map((i) => ({ id: String(i), label: labels[i] }));
type ConceptData = { id: string; title: string; keyPoint: string; explanation: string; example: string; prompt: string; options: readonly string[]; hint: string };
type QuestionData = { id: string; prompt: string; options: readonly string[]; hint: string };
const question = (q: QuestionData) => ({ id: q.id, prompt: q.prompt, options: options(q.id, q.options), hint: q.hint });
const concepts = (data: readonly ConceptData[]) => data.map((c) => ({ id: c.id, title: c.title, explanation: c.explanation, keyPoint: c.keyPoint, example: c.example, question: question(c) }));

export const REVIEW_LESSONS: Lesson[] = [
  { id: "review-abstraction", mode: "review", title: "문제 추상화", category: "알고리즘 · 선택 복습", description: "상태와 목표를 찾고, 핵심만 남겨 해결 계획을 세워 봅니다.",
    concepts: concepts(abstractionConcepts), quiz: abstractionQuestions.map(question), practice: { type: "abstraction", title: "추상화 닥터", description: "현재 상태·목표·조건·핵심 요소·해결 계획을 정리해 처방전을 남겨요.", blocks: [] } },
  { id: "review-sandwich", mode: "review", title: "알고리즘 설계", category: "알고리즘 · 선택 복습", description: "샌드위치 로봇에게 명확한 명령을 내리고, 결과를 관찰하며 고쳐 봅니다.",
    concepts: concepts(sandwichConcepts), quiz: sandwichQuestions.map(question), practice: { type: "sandwich", title: "샌드위치 로봇", description: "준비 행동부터 차근차근 명령해 보세요. 잼·땅콩버터·치즈로 여러 레시피를 만들 수 있어요.", blocks: [] } },
  { id: "review-flowchart", mode: "review", title: "순서도 연구소", category: "알고리즘 · 선택 복습", description: "세 가지 퍼즐과 자유 작품으로 생각의 흐름을 연결해 봅니다.",
    concepts: concepts(flowchartConcepts), quiz: flowchartQuestions.map(question), practice: { type: "flowchart", title: "순서도 연구소", description: "순차·선택·반복 퍼즐을 완성하고 자유 작품을 설계해요. 예시 공방은 원하는 만큼 연습할 수 있어요.", blocks: [] } },
  // A game-only review: no concepts or quiz, so one submission completes it.
  { id: "review-festival", mode: "review", title: "내일, 축제에서 만나", category: "정보 1~3단원 복습 게임", description: "축제를 앞둔 이야기 속에서 정보 1~3단원 문제를 풀며 마음을 얻어 봅니다.",
    concepts: [], quiz: [], practice: { type: "festival", title: "내일, 축제에서 만나", description: "세 장을 끝까지 플레이하면 엔딩과 함께 실습이 제출돼요.", blocks: [] } },
];
