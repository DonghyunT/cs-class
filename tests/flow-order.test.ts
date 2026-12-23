import { test, expect } from "@playwright/test";
import { flowOrder } from "../src/lib/classroom/review/flow-experience";

test("기호 정렬 차례는 화살표를 따르고 연결 안 된 기호 다음에 종료를 둔다", () => {
  const node = (id: string, shape: "terminal" | "process" | "decision", text = id) => ({ id, shape, text, x: 0, y: 0 });
  const nodes = [node("end", "terminal", "종료"), node("alone", "process"), node("after", "process"), node("repeat", "process"), node("check", "decision"), node("start", "terminal", "시작")];
  const edges = [{ from: "start", to: "check", label: "" as const }, { from: "check", to: "after", label: "아니오" as const }, { from: "check", to: "repeat", label: "예" as const }, { from: "repeat", to: "check", label: "" as const }, { from: "after", to: "end", label: "" as const }];
  expect(flowOrder(nodes, edges).map(item => item.id)).toEqual(["start", "check", "repeat", "after", "alone", "end"]);
  expect(flowOrder(nodes.slice(1, 3), []).map(item => item.id)).toEqual(["alone", "after"]);
});
