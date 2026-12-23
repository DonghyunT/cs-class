import { expect, test } from "@playwright/test";
import { flowRoutes, pathPoints, runsThrough, type Box, type Port } from "../src/lib/classroom/review/flow-route";

const link = (from: Box, fromPort: Port, to: Box, toPort: Port) => ({ source: at(from, fromPort), fromPort, target: at(to, toPort), toPort });
const at = (box: Box, side: Port) => ({ x: box.x + (side === "left" ? 0 : side === "right" ? box.width : box.width / 2), y: box.y + (side === "top" ? 0 : side === "bottom" ? box.height : box.height / 2) });

test("화살표는 어느 연결점끼리 이어도 기호 뒤로 지나가지 않는다", () => {
  const boxes: Box[] = Array.from({ length: 9 }, (_, index) => ({ x: index % 3 * 300 + index * 17 % 40, y: Math.floor(index / 3) * 160 + index * 13 % 30, width: 200 + index % 2 * 40, height: 90 }));
  let detours = 0;
  for (const from of boxes) for (const to of boxes) if (from !== to) for (const fromPort of ["right", "bottom", "left"] as const) for (const toPort of ["top", "right", "left"] as const) {
    const start = at(from, fromPort), end = at(to, toPort), path = flowRoutes([{ source: start, fromPort, target: end, toPort }], boxes)[0], points = pathPoints(path);
    expect(runsThrough(path, boxes), path).toBe(false);
    expect([points[0], points.at(-1)]).toEqual([start, end]);
    if (runsThrough(flowRoutes([{ source: start, fromPort, target: end, toPort }], [])[0], boxes)) detours++;
  }
  expect(detours).toBeGreaterThan(50);
});

test("막는 기호가 없으면 원래의 단순한 길을 쓴다", () => {
  const top = { x: 0, y: 0, width: 200, height: 80 }, below = { x: 0, y: 150, width: 200, height: 80 };
  expect(flowRoutes([link(top, "bottom", below, "top")], [top, below])).toEqual(["M100,80 V115 H100 V150"]);
});

test("다른 기호로 가는 두 화살표는 한 줄로 겹치거나 모서리가 맞닿지 않는다", () => {
  const box = (y: number, width: number, height: number) => ({ x: 300 - width / 2, y, width, height });
  // 정렬한 선택: 아니오는 가운데 기호를 건너뛰고, 가운데 기호는 그다음 기호를 건너뛴다.
  const check = box(0, 264, 116), yes = box(190, 210, 80), no = box(340, 210, 80), after = box(490, 214, 116);
  const [, skipped, passing] = flowRoutes([link(check, "bottom", yes, "top"), link(check, "left", no, "top"), link(yes, "bottom", after, "top"), link(no, "bottom", after, "top")], [check, yes, no, after]).map(pathPoints);
  const exit = passing[1].y, entry = skipped.at(-2)!.y;
  expect(exit).toBeGreaterThan(yes.y + yes.height); expect(entry).toBeLessThan(no.y); expect(entry - exit).toBeGreaterThan(8);
  // 나란히 둔 반복: 나가는 예와 돌아오는 선이 같은 높이로 겹치지 않는다.
  for (let y = 10; y <= 64; y += 6) {
    const beside = { x: 540, y, width: 210, height: 80 }, below = box(240, 200, 80);
    const [out, back, leave] = flowRoutes([link(check, "bottom", beside, "top"), link(beside, "bottom", check, "left"), link(check, "right", below, "top")], [check, beside, below]).map(pathPoints);
    const flat = (points: typeof out) => points.flatMap((point, index) => index && points[index - 1].y === point.y ? [{ y: point.y, from: Math.min(point.x, points[index - 1].x), to: Math.max(point.x, points[index - 1].x) }] : []);
    for (const [one, other] of [[out, back], [out, leave], [back, leave]]) for (const p of flat(one)) for (const q of flat(other))
      expect(Math.min(p.to, q.to) - Math.max(p.from, q.from) > 0 && Math.abs(p.y - q.y) < 6, `y=${y} ${JSON.stringify([p, q])}`).toBe(false);
  }
});

test("기호가 연결점 바로 앞에 붙어 있어도 화살표가 그 기호를 뚫지 않는다", () => {
  const check = { x: 0, y: 0, width: 264, height: 116 };
  for (const gap of [4, 8, 15, 20, 24, 30, 45]) {
    const under = { x: 30, y: 116 + gap, width: 210, height: 80 }, end = { x: 40, y: 260 + gap, width: 200, height: 80 };
    for (const toPort of ["top", "left", "right"] as const) for (const [from, to] of [[check, end], [under, check], [end, under]])
      for (const path of flowRoutes([link(from, "bottom", to, toPort)], [check, under, end])) expect(runsThrough(path, [check, under, end]), `${gap} ${toPort} ${path}`).toBe(false);
  }
});
