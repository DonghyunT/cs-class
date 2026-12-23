import { expect, test } from "@playwright/test";
import { initialReviewProject, type AbstractionProject } from "../src/lib/classroom/review/project";

type Sent = { messages: { role: string; content: string }[]; response_format: { json_schema: { schema: { properties: { options: { minItems?: number; maxItems?: number } } } } } };
const answer = (fields: object) => ({ message: "합성 답변이에요.", options: [], actions: [], cards: [], verdict: "uncertain", ...fields });
const project = (fields: Partial<AbstractionProject>) => ({ ...initialReviewProject("abstraction") as AbstractionProject, tutorialDone: true, topic: "지각", current: "아침마다 늦게 일어남", goal: "8시 전에 등교함", ...fields });

// Calls the real request builder with a stubbed provider, so no paid request leaves this test.
async function ask(task: string, work: AbstractionProject, reply: object, history?: { student: string; doctor: string }[]) {
  // review-ai.ts is server-only; the marker package only throws outside Next, so stub it for this unit test.
  require.cache[require.resolve("server-only")] = { exports: {} } as NodeJS.Module;
  const { solar } = await import("../src/lib/server/review-ai");
  const realFetch = globalThis.fetch, realKey = process.env.UPSTAGE_API_KEY;
  let sent!: Sent;
  process.env.UPSTAGE_API_KEY = "synthetic";
  globalThis.fetch = async (_url, init) => { sent = JSON.parse(String(init?.body)); return Response.json({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(reply) } }] }); };
  try {
    const result = await solar(task, work, "왜 이렇게 나눠요?", undefined, () => {}, history);
    return { result, system: sent.messages[0].content, user: JSON.parse(sent.messages[1].content), options: sent.response_format.json_schema.schema.properties.options };
  } finally {
    globalThis.fetch = realFetch;
    if (realKey === undefined) delete process.env.UPSTAGE_API_KEY; else process.env.UPSTAGE_API_KEY = realKey;
  }
}

test("닥터에게 학생의 실제 단계와 쓴 내용만 보내고 맛보기 상태는 보내지 않는다", async () => {
  for (const step of [1, 2, 3, 4]) {
    const { user, system } = await ask("abstraction-chat", project({ step, conditions: ["25분 안에 준비하기", " "] }), answer({}));
    expect(user.project).toMatchObject({ 단계: expect.stringContaining(`${step}단계`), 현재상태: "아침마다 늦게 일어남", 목표상태: "8시 전에 등교함", 지킬조건: ["25분 안에 준비하기"] });
    expect(JSON.stringify(user)).not.toContain("tutorial");
    expect(system).toContain(`${step}단계`);
  }
});

test("글로 물으면 설명으로 답할 수 있고 카드는 0~3개, 추천 버튼은 정해진 개수를 받는다", async () => {
  const chat = await ask("abstraction-chat", project({ step: 2 }), answer({}));
  expect(chat.result.options).toEqual([]);
  expect(chat.options.minItems ?? 0).toBe(0); expect(chat.options.maxItems).toBe(3);
  const help = await ask("abstraction-help", project({ step: 2 }), answer({ options: ["가", "나", "다"] }));
  expect(help.options).toMatchObject({ minItems: 3, maxItems: 3 });
});

test("상담 답변의 카드 가운데 채택할 수 없는 것은 버린다", async () => {
  const state = "현재: 늦게 일어남 / 목표: 일찍 등교함";
  expect((await ask("abstraction-chat", project({ step: 1 }), answer({ options: ["알람 맞추기", state, " "] }))).result.options).toEqual([state]);
  expect((await ask("abstraction-chat", project({ step: 2 }), answer({ options: ["알람 맞추기", " ", "알람 맞추기"] }))).result.options).toEqual(["알람 맞추기"]);
  const history = [{ student: "후보를 추천해 주세요.", doctor: "골라 보세요.\n- 알람 맞추기\n- 일찍 자기" }];
  expect((await ask("abstraction-chat", project({ step: 2 }), answer({ options: ["알람 맞추기", "25분 지키기"] }), history)).result.options).toEqual(["25분 지키기"]);
});

test("앞서 나눈 대화를 함께 보내고 대화가 없으면 넣지 않는다", async () => {
  const history = [{ student: "조건이 뭐예요?", doctor: "반드시 지킬 기준이에요." }];
  expect((await ask("abstraction-chat", project({ step: 2 }), answer({}), history)).user.conversation).toEqual(history);
  expect((await ask("abstraction-chat", project({ step: 2 }), answer({}))).user).not.toHaveProperty("conversation");
});
