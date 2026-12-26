import { expect, test } from "@playwright/test";
import { RELEASED_LESSONS } from "../src/lib/classroom/catalog";
import { questions } from "../src/lib/classroom/programming-data";
import { conditionalConcepts, conditionalQuestions } from "../src/lib/classroom/conditionals-data";
import { loopConcepts, loopQuestions } from "../src/lib/classroom/loops-data";
import { functionConcepts, functionQuestions } from "../src/lib/classroom/functions-data";
import { brickBreakerQuestions } from "../src/lib/classroom/brick-breaker-data";
import { hamsterConcepts, hamsterQuestions } from "../src/lib/classroom/hamster-robot-data";
import { boardQuestions } from "../src/lib/classroom/hamster-board-data";
import { lineQuestions } from "../src/lib/classroom/hamster-line-data";
import { petQuestions } from "../src/lib/classroom/hamster-pet-data";
import { abstractionQuestions, flowchartQuestions, sandwichQuestions } from "../src/lib/classroom/review/lessons-data";
import { missionById } from "../src/lib/classroom/programming-entry";
import { BRICK_ASSEMBLY } from "../src/lib/server/brick-assembly";
import { LESSON_ANSWERS } from "../src/lib/server/lesson-answers";
import { existsSync, readFileSync } from "node:fs";

// Saved answers are option ids, so option counts, order and answers must not move when wording changes.
test("공개 수업의 개념 확인·퀴즈 선택지 수와 정답 번호는 그대로다", () => {
  const correct: Record<string, number> = {};
  for (const [lesson, answers] of Object.entries(LESSON_ANSWERS)) for (const [id, answer] of Object.entries({ ...answers.concepts, ...answers.quiz })) if (answer.correct !== undefined) correct[`${lesson}:${id}`] = answer.correct;
  const rows = RELEASED_LESSONS.map((lesson) => [lesson.id,
    lesson.concepts.map((c) => [c.id, c.question.options.length, correct[`${lesson.id}:${c.id}`] ?? 0]),
    lesson.quiz.map((q) => [q.id, q.options.length, correct[`${lesson.id}:${q.id}`] ?? 0])]);
  expect(rows).toEqual([
    ["programming-13", [["pc4", 3, 0], ["pc0", 3, 0], ["pc1", 3, 2], ["pc2", 3, 1], ["pc3", 3, 1]], [["language", 3, 0], ["flow", 3, 2], ["variable", 3, 1], ["answer", 3, 0], ["signal", 3, 1]]],
    ["conditionals", [["cc0", 3, 0], ["cc1", 3, 1], ["cc2", 2, 0], ["cc3", 3, 1], ["cc4", 3, 0]], [["order", 3, 0], ["pass", 3, 0], ["and", 2, 1], ["multi", 3, 1], ["bug", 3, 0]]],
    ["loops", [["lc0", 3, 0], ["lc1", 3, 0], ["lc2", 3, 0], ["lc3", 3, 0], ["lc4", 3, 0]], [["distance", 3, 0], ["pentagon", 3, 0], ["counter", 3, 0], ["until", 3, 0], ["nested", 3, 0]]],
    ["functions", [["fc0", 3, 0], ["fc1", 3, 0], ["fc2", 3, 0], ["fc3", 3, 0], ["fc4", 3, 0]], [["calls", 3, 0], ["repeat-call", 3, 0], ["edit-definition", 3, 0], ["reset-bug", 3, 0], ["missing-call", 3, 0]]],
    ["brick-breaker", [["bc0", 0, 0], ["bc1", 0, 0], ["bc2", 0, 0], ["bc3", 0, 0]], [["bq1", 3, 0], ["bq2", 3, 0], ["bq3", 3, 0], ["bq4", 3, 0], ["bq5", 3, 0]]],
    ["hamster-robot", [["hc0", 3, 0], ["hc1", 3, 0], ["hc2", 3, 0], ["hc3", 3, 0], ["hc4", 3, 0]], [["hq1", 3, 0], ["hq2", 3, 0], ["hq3", 3, 0], ["hq4", 3, 0], ["hq5", 3, 0]]],
    ["hamster-board", [["mc0", 3, 0], ["mc1", 3, 0], ["mc2", 3, 0], ["mc3", 3, 0], ["mc4", 3, 0]], [["mq1", 3, 0], ["mq2", 3, 0], ["mq3", 3, 0], ["mq4", 3, 0], ["mq5", 3, 0]]],
    ["hamster-line", [["sc0", 3, 0], ["sc1", 3, 0], ["sc2", 3, 0], ["sc3", 3, 0], ["sc4", 3, 0]], [["sq1", 3, 0], ["sq2", 3, 0], ["sq3", 3, 0], ["sq4", 3, 0], ["sq5", 3, 0]]],
    ["hamster-pet", [["tc0", 3, 0], ["tc1", 3, 0], ["tc2", 3, 0], ["tc3", 3, 0], ["tc4", 3, 0]], [["tq1", 3, 0], ["tq2", 3, 0], ["tq3", 3, 0], ["tq4", 3, 0], ["tq5", 3, 0]]],
    ["review-abstraction", [["essential", 3, 0], ["state", 3, 0], ["decompose", 3, 0]], [["aq1", 3, 0], ["aq2", 3, 0], ["aq3", 3, 0], ["aq4", 3, 0], ["aq5", 3, 0]]],
    ["review-sandwich", [["clear", 3, 0], ["finite", 3, 0], ["structure", 3, 0]], [["dq1", 3, 0], ["dq2", 3, 0], ["dq3", 3, 0], ["dq4", 3, 0], ["dq5", 3, 0]]],
    ["review-flowchart", [["symbols", 3, 0], ["branches", 3, 0], ["loop", 3, 0]], [["cq1", 3, 0], ["cq2", 3, 0], ["cq3", 3, 0], ["cq4", 3, 0], ["cq5", 3, 0]]],
    ["review-festival", [], []],
  ]);
});

test("공개 수업의 개념 확인·퀴즈 정답은 화면에서 같은 자리에만 있지 않고, 보기는 빠짐없이 한 번씩 보인다", () => {
  const correct = new Map<string, number>(Object.values(LESSON_ANSWERS).flatMap((answers) => Object.entries({ ...answers.concepts, ...answers.quiz }).flatMap(([id, answer]) => answer.correct === undefined ? [] : [[id, answer.correct] as const])));
  for (const lesson of RELEASED_LESSONS) {
    for (const items of [lesson.concepts.map((c) => c.question).filter((q) => !q.assemble), lesson.quiz].filter((list) => list.length)) {
      for (const item of items) expect([...item.options.map((o) => o.id)].sort(), `${lesson.id}:${item.id}`).toEqual(item.options.map((_, i) => String(i)));
      const shown = items.map((item) => item.options.findIndex((o) => o.id === String(correct.get(item.id))));
      expect(shown.every((i) => i >= 0), lesson.id).toBe(true);
      expect(new Set(shown).size, `${lesson.id}: ${shown}`).toBeGreaterThan(1);
    }
  }
});

const noAnswer = (text: string, label: string) => {
  expect(text, label).toBeTruthy();
  expect(text, label).not.toContain("정답");
  expect(text.length, label).toBeLessThanOrEqual(170);
};

test("공개 수업 퀴즈의 모든 오답 보기에는 힌트·보기와 다른 이유 문구가 있고 정답 보기에는 없다", () => {
  const answers = Object.assign({}, ...Object.values(LESSON_ANSWERS).map((lesson) => lesson.quiz)) as (typeof LESSON_ANSWERS)[string]["quiz"];
  for (const q of [...questions, ...conditionalQuestions, ...loopQuestions, ...functionQuestions, ...brickBreakerQuestions, ...hamsterQuestions, ...boardQuestions, ...lineQuestions, ...petQuestions, ...abstractionQuestions, ...sandwichQuestions, ...flowchartQuestions]) {
    const why: Record<string, string> = answers[q.id].why;
    expect(Object.keys(why).sort(), q.id).toEqual(q.options.map((_, i) => String(i)).filter((id) => id !== String(answers[q.id].correct)));
    for (const [id, text] of Object.entries(why)) {
      noAnswer(text, `${q.id} ${id}`);
      expect(text, q.id).not.toBe(q.hint);
      for (const option of q.options) expect(text, q.id).not.toBe(option);
    }
    expect(new Set(Object.values(why)).size, q.id).toBe(Object.keys(why).length);
  }
});

test("개념 확인 오답 되묻기는 개념마다 있고 힌트·설명과 다르다", () => {
  const lessonConcepts = RELEASED_LESSONS.flatMap((lesson) => lesson.concepts);
  const retries = Object.values(LESSON_ANSWERS).flatMap((answers) => Object.entries(answers.concepts).map(([id, answer]) => [id, answer.retry] as const));
  for (const [id, retry] of retries) {
    const concept = lessonConcepts.find((c) => c.id === id)!;
    noAnswer(retry, id);
    expect(retry, id).not.toBe(concept.question.hint);
    expect(retry, id).not.toBe(concept.explanation);
  }
  expect(new Set(retries.map(([, retry]) => retry)).size).toBe(retries.length);
});

test("벽돌 깨기 개념 조립은 답 순서를 화면 데이터에 두지 않고, 칸마다 맞는 블록과 필요 없는 블록이 하나씩 더 있다", () => {
  for (const concept of RELEASED_LESSONS.find((lesson) => lesson.id === "brick-breaker")!.concepts) {
    const { blocks, slots } = concept.question.assemble!;
    const answer = BRICK_ASSEMBLY[concept.id].split(",");
    expect(answer, concept.id).toHaveLength(slots.length);
    expect(blocks, concept.id).toHaveLength(slots.length + 1);
    expect(answer.every((id) => blocks.some((block) => block.id === id)), concept.id).toBe(true);
    expect(blocks.slice(0, slots.length).map((block) => block.id), concept.id).not.toEqual(answer);
  }
});

test("개념 화면의 핵심 줄은 한눈에 읽히는 길이다", () => {
  for (const lesson of RELEASED_LESSONS.filter((item) => item.id !== "programming-13")) for (const concept of lesson.concepts) expect((concept.keyPoint ?? concept.explanation).length, concept.id).toBeLessThanOrEqual(60);
});

test("알고리즘 수업 퀴즈는 문항마다 힌트가 다르다", () => {
  const hints = [...abstractionQuestions, ...sandwichQuestions, ...flowchartQuestions].map((q) => q.hint);
  expect(new Set(hints).size).toBe(hints.length);
});

test("답하기 전 힌트는 계산·규칙을 그대로 주지 않고 볼 곳만 알려 준다", () => {
  const hint = (id: string) => [...conditionalConcepts, ...loopConcepts, ...conditionalQuestions, ...loopQuestions, ...questions].find((item) => item.id === id)!.hint;
  expect(hint("cc0")).toBe("나머지는 나누고 ‘남는’ 수예요. 몫과 헷갈리지 않게 보세요.");
  expect(hint("cc2")).toBe("두 조건을 각각 참·거짓으로 바꾼 뒤, 개념 설명에서 ‘또는’이 언제 참인지 찾아보세요.");
  expect(hint("lc2")).toBe("한 바퀴를 다 돌면 모두 몇 도인지, 정육각형은 몇 번 꺾이는지 세어 보세요.");
  expect(hint("lc4")).toBe("‘더하기’는 원래 값에 더해요. 클릭할 때마다 점수가 얼마가 되는지 차례로 적어 보세요.");
  expect(hint("order")).toBe("두 식에서 괄호가 있는 곳과 없는 곳을 비교하고, 먼저 계산할 부분에 표시해 보세요.");
  expect(hint("and")).toBe("두 조건을 하나씩 참·거짓으로 따진 뒤, 개념 ‘논리 연산자’에서 ‘그리고’가 언제 참인지 확인해 보세요.");
  expect(hint("pentagon")).toBe("다섯 번 꺾어서 처음 방향으로 돌아오려면 모두 몇 도를 돌아야 할까요?");
  expect(hint("signal")).toBe("개념 ‘어떤 신호에 움직일까?’에서 공을 찾아갈 때, 0°가 어느 쪽이었고 어느 방향으로 돌았는지 떠올려 보세요.");
});

test("조건·반복 문구는 같은 대상·용어를 쓰고, 문항이 묻는 규칙을 본문 예시로 먼저 보인다", () => {
  for (const q of [...conditionalQuestions, ...loopQuestions]) expect(q.prompt, q.id).not.toContain("강아지");
  const concept = (id: string) => [...conditionalConcepts, ...loopConcepts].find((c) => c.id === id)!;
  expect(concept("lc4").example).toContain("무대를 클릭");
  expect(concept("lc2").explanation).toContain("바깥쪽");
  expect(concept("cc0").explanation).toContain("×, ÷를 +, −보다 먼저");
  expect(concept("cc0").example).toContain("나머지는 3");
  expect(concept("cc1").explanation).toContain("같을 때도 참");
  expect(concept("lc1").explanation).toContain("안쪽 반복이 처음부터");
  expect(missionById("freethrow")!.experiment).toMatch(/4, 5, 7, 8/);
  const abstraction = readFileSync("src/lib/classroom/review/abstraction-data.mjs", "utf8");
  expect(abstraction).not.toMatch(/순삭|안읽씹/);
});

test("샌드위치 로봇의 모든 오류 문장은 첫 문장 뒤에 다음 행동을 한 문장으로 알려 준다", () => {
  const messages = readFileSync("src/lib/classroom/review/sandwich-engine.mjs", "utf8").match(/"오류: [^"]*"/g)!;
  expect(messages.length).toBeGreaterThan(20);
  for (const message of messages) expect(message).toMatch(/^"오류: [^!]+! [^!]+주세요\."$/);
});

test("복습 체험·순서도 화면에는 영어 의사 코드·머리표가 남지 않고, 부분 초기화 버튼은 효과 범위를 이름으로 말한다", () => {
  const source = (path: string) => readFileSync(path, "utf8");
  expect(source("src/components/student/review/sandwich-steps.tsx")).not.toMatch(/\b(START|PREPARE|IF|ELSE|STIR|REPEAT|END)\b/);
  expect(source("src/components/student/review/flowchart.tsx")).not.toContain("Mission ");
  expect(source("src/components/student/review/flow-diagram.tsx")).not.toContain(">Drop<");
  expect(source("src/lib/classroom/review/flowchart-data.mjs")).not.toContain("(Height)");
  // The run button's accessible name is "자동 실행", so the visible text must contain it.
  expect(source("src/components/student/review/flow-execution.tsx")).not.toContain("▶ 실행 검증");
});

test("반복 lc2 예시와 그림은 개념 확인(정육각형)·퀴즈(정오각형)의 답을 미리 보여 주지 않는다", () => {
  const lc2 = loopConcepts.find((c) => c.id === "lc2")!;
  expect(lc2.example).not.toMatch(/정육각형|정오각형/);
  expect(readFileSync("src/components/student/concept-visual.tsx", "utf8")).not.toMatch(/n=\{[56]\}/);
});

test("반복 개념 활동은 확인 문제·퀴즈의 답과 미션 조립을 미리 보여 주지 않고, 개념마다 활동이 있다", () => {
  const source = readFileSync("src/components/student/loops-steps.tsx", "utf8").replace(/^\s*\/\/.*$/gm, "");
  // 60°, the hexagon question's answer, appears only as the triangle's inner angle.
  expect(source).not.toMatch(/정육각형|정오각형|육각형|오각형|72°|1234|비밀번호|금고|100만큼|5, 10|10만큼 더하기/);
  expect(source).not.toMatch(/polygon\([456],/);
  const steps = source.slice(source.indexOf("export const LOOP_STEPS"));
  for (const c of loopConcepts) expect(steps).toMatch(new RegExp(`\\b${c.id}: \\[[A-Z]\\w+, `));
});

test("조건 개념 활동은 확인 문제·퀴즈의 답과 미션 조립을 미리 보여 주지 않고, 개념마다 활동이 있다", () => {
  const source = readFileSync("src/components/student/conditionals-steps.tsx", "utf8").replace(/^\s*\/\/.*$/gm, "");
  expect(source).not.toMatch(/합격|평균|자유투|방탈출|키 [<>≤≥]|[<>≤≥] ?(?:60|130|140)|(?:59|60|75)점|7 ÷ 2|6 \+ 4/);
  const steps = source.slice(source.indexOf("export const CONDITIONAL_STEPS"));
  for (const c of conditionalConcepts) expect(steps).toMatch(new RegExp(`\\b${c.id}: \\[[A-Z]\\w+, `));
});

test("복습 세 수업·프로그래밍 개념 활동은 확인 문제·퀴즈의 상황을 쓰지 않고, 개념마다 활동이 있다", () => {
  // Each pattern names the scenes the lesson's check questions and quiz ask about.
  const lessons = {
    "review/abstraction": [["essential", "state", "decompose"], /환승|갈아|지각|체육복|화분|장기 자랑|약도/],
    "review/sandwich": [["clear", "finite", "structure"], /식빵|끝없이|우유|물뿌리개|종이비행기|부산|공 던지기/],
    "review/flowchart": [["symbols", "branches", "loop"], /숙제|비밀번호|곱셈|초록불|기온|주사위|타이머/],
    programming: [["pc4", "pc0", "pc1", "pc2", "pc3"], /오른쪽 화살표|곱하기/],
  } as const;
  for (const [name, [ids, asked]] of Object.entries(lessons)) {
    const source = readFileSync(`src/components/student/${name}-steps.tsx`, "utf8").replace(/^\s*\/\/.*$/gm, "");
    expect(source, name).not.toMatch(asked);
    const steps = source.slice(source.lastIndexOf("export const"));
    for (const id of ids) expect(steps, name).toMatch(new RegExp(`^  ${id}: \\[[A-Z]\\w+`, "m"));
  }
});

test("햄스터 개념 활동은 확인 문제·퀴즈·미션의 숫자를 쓰지 않고, 개념마다 활동이 있다", () => {
  const used = {
    robot: /1초 이동하기|처음 자리/, board: /D1까지|A3에 장애물/, line: /손 찾음|값: (?:14|18|45|74|82)\b|기준값 (?:45|50)\b/, pet: /[<>] (?:20|30)\b|(?:left|right): (?:20|65|70)\b|FRIEND = (?:12|70)|PASSER = (?:12|70)/,
  };
  for (const [name, answers] of Object.entries(used)) {
    const source = readFileSync(`src/components/student/hamster-${name}-steps.tsx`, "utf8").replace(/^\s*\/\/.*$/gm, "");
    expect(source).not.toMatch(answers);
    const steps = source.slice(source.lastIndexOf("export const"));
    for (const id of [0, 1, 2, 3, 4].map((n) => `${{ robot: "hc", board: "mc", line: "sc", pet: "tc" }[name]}${n}`)) expect(steps).toMatch(new RegExp(`\\b${id}: \\[[A-Z]\\w+`));
  }
});

test("반복 lc1·lc3·lc4 그림은 미션 조립(정사각형 4번·100·90°, 금고 1234, 나무 5·10·15·20·25)을 그대로 보여 주지 않는다", () => {
  // Each label is the text mirror of its picture (the capture itself has alt="").
  const labels = Object.fromEntries([...readFileSync("src/components/student/concept-visual.tsx", "utf8").matchAll(/^\s*(lc\d): \{ label: "([^"]+)"/gm)].map((m) => [m[1], m[2]]));
  for (const id of ["lc1", "lc3", "lc4"]) expect(labels[id]).not.toMatch(/1234|4번|100만큼|90°|5, 10|10, 15|15, 20|20, 25/);
  // The label and the example box name the capture's event block and say what it means on the stage.
  expect(labels.lc4).toContain("마우스를 클릭했을 때(무대를 클릭할 때마다)");
  expect(loopConcepts.find((c) => c.id === "lc4")!.example).toContain("‘마우스를 클릭했을 때’ 아래 블록은 무대를 클릭할 때마다 실행돼요.");
  // The example box sits right under the picture, so it must describe the same wall program, not the safe mission.
  const lc3 = loopConcepts.find((c) => c.id === "lc3")!;
  expect(lc3.example).toContain("‘벽에 닿았는가?’가 될 때까지 10만큼씩 움직이면");
  expect(lc3.example).not.toMatch(/비밀번호|금고|1234/);
});

test("반복 개념·퀴즈의 블록 이름은 팔레트 이름과 같고, 만든 뒤 확인 문장은 클릭 대상을 헷갈리게 하지 않는다", () => {
  const lc1 = loopConcepts.find((c) => c.id === "lc1")!;
  expect(lc1.example).toContain("‘3번 반복하기’ 안에 ‘이동 방향으로 80만큼 움직이기’와 ‘이동 방향을 120°만큼 회전하기’를 넣으면 정삼각형");
  expect(lc1.prompt).toContain("‘이동 방향으로 10만큼 움직이기’");
  expect(loopQuestions.find((q) => q.id === "distance")!.scene).toContain("  └ 이동 방향으로 10만큼 움직이기");
  expect(loopQuestions.find((q) => q.id === "pentagon")!.scene).toContain("  └ 이동 방향으로 100만큼 움직이기");
  expect(missionById("tree")!.experiment).not.toContain("물뿌리개");
  expect(missionById("escape")!.experiment).toContain("1과 1");
});

test("함수·벽돌 깨기 개념은 모두 직접 해 보는 활동이 있고, 설명은 한 문장 남짓으로 짧다", () => {
  for (const [file, ids] of [["functions", functionConcepts.map((c) => c.id)], ["brick-breaker", ["bc0", "bc1", "bc2", "bc3"]]] as const) {
    const source = readFileSync(`src/components/student/${file}-steps.tsx`, "utf8");
    for (const id of ids) expect(source).toMatch(new RegExp(`^  ${id}: \\[[A-Z]\\w+`, "m"));
  }
  for (const c of functionConcepts) expect(c.explanation.length).toBeLessThanOrEqual(60);
  // The activities replace the static picture, so no stale picture stays behind.
  expect(readFileSync("src/components/student/concept-visual.tsx", "utf8")).not.toMatch(/^\s*[fb]c\d: \{/m);
});

test("함수 퀴즈는 문항마다 실제 엔트리 블록 캡처를 보여 주고, 글 코드는 화면 읽기용으로 함께 남는다", () => {
  const quiz = RELEASED_LESSONS.find((lesson) => lesson.id === "functions")!.quiz;
  for (const q of quiz) {
    expect(q.captures?.length).toBeGreaterThan(0);
    for (const c of q.captures!) expect(existsSync(`public/concepts/${c.src}.png`)).toBe(true);
    // The text mirror reads in the same order as the pictures: definition first, then the start script.
    expect(q.scene?.[0]).toMatch(/^함수 정의하기 \[/);
  }
});

test("반복문 퀴즈도 문항마다 실제 엔트리 블록 캡처를 보여 준다", () => {
  for (const q of RELEASED_LESSONS.find((lesson) => lesson.id === "loops")!.quiz) {
    expect(q.captures?.length).toBeGreaterThan(0);
    for (const c of q.captures!) expect(existsSync(`public/concepts/${c.src}.png`)).toBe(true);
  }
});

test("함수 퀴즈 캡처는 문항끼리 겹치지 않고, 첫 문항은 키를 눌렀을 때도 함수를 부를 수 있음을 보인다", () => {
  // A later item must not be answerable by remembering an earlier item's picture.
  const sources = functionQuestions.flatMap((q) => q.captures.map((c) => c.src));
  expect(new Set(sources).size).toBe(sources.length);
  expect(functionQuestions.find((q) => q.id === "calls")!.scene).toContain("스페이스 키를 눌렀을 때");
});

test("고장 난 도형 힌트는 고치기 전에 증상과 까닭을 말하고, 실험 문장은 제출 조건 값으로 되돌리라고 말한다", () => {
  // Steps still give the whole solution (entry-palette.test.ts); each repair starts from what the student sees.
  const steps = missionById("fix-shapes")!.steps;
  expect(steps.some((step) => step.startsWith("오각형이 사각형처럼 보이면: 360 ÷ 5 = 72°"))).toBe(true);
  expect(steps.some((step) => step.startsWith("육각형이 안 보이면:"))).toBe(true);
  expect(missionById("windows")!.experiment).toContain("50으로 되돌려");
  expect(missionById("flower")!.experiment).toContain("6번·60°");
  expect(missionById("fix-shapes")!.experiment).toContain("72°로 되돌려");
});

test("함수 개념 체험·예시와 퀴즈 코드는 미션 조립(창문 정사각형, 꽃잎, 고양이 걸음, 오각형 72°)을 그대로 보여 주지 않는다", () => {
  // Comments may name what the activities stay away from; what a student sees may not.
  const seen = (file: string) => readFileSync(`src/components/student/${file}-steps.tsx`, "utf8").replace(/^\s*\/\/.*$/gm, "");
  expect(seen("functions")).not.toMatch(/창문|꽃잎|고양이 걸음|72|120/);
  // Brick-breaker's check questions are assembled from blocks, so its activities show no block at all, nor the quiz's own numbers.
  expect(seen("brick-breaker")).not.toMatch(/StepBlock|StepLoop|좌표로 이동하기|-115|x: 80/);
  for (const text of [...functionConcepts.map((c) => c.example), ...functionQuestions.flatMap((q) => q.scene)]) expect(text).not.toMatch(/창문|꽃잎|고양이 걸음|72°|90°만큼 회전/);
});

test("햄스터S 개념 다섯 개는 시각 자료가 등록되어 있고, 참조하는 로봇 그림 파일이 모두 존재한다", () => {
  const source = readFileSync("src/components/student/concept-visual.tsx", "utf8");
  for (const c of hamsterConcepts) expect(source).toMatch(new RegExp(`^\\s*${c.id}: \\{`, "m"));
  const images = [...source.matchAll(/hamster-robot-[\w-]+/g)].map((m) => m[0]);
  expect(new Set(images)).toEqual(new Set(["hamster-robot-input", "hamster-robot-process", "hamster-robot-output", "hamster-robot-connect"]));
  for (const name of images) expect(existsSync(`public/concepts/${name}.png`), name).toBe(true);
});

test("햄스터S 두 수업 퀴즈의 시각 자료·캡처 파일이 모두 존재하고, hq4는 시작 블록을 포함하지 않는다", () => {
  const source = readFileSync("src/components/student/concept-visual.tsx", "utf8");
  for (const id of ["hq3", "mq1", "mq2", "mq3", "mq4"]) expect(source).toMatch(new RegExp(`^\\s*${id}: \\{`, "m"));
  for (const q of [...hamsterQuestions, ...boardQuestions]) {
    if (!("captures" in q)) continue;
    for (const c of q.captures) expect(existsSync(`public/concepts/${c.src}.png`), `${q.id}:${c.src}`).toBe(true);
  }
  const hq4 = hamsterQuestions.find((q) => q.id === "hq4")!;
  expect(hq4.scene.join(" ")).not.toContain("시작하기");
});
