import { expect, test } from "@playwright/test";
import { RELEASED_LESSONS } from "../src/lib/classroom/catalog";
import { THINKING_MESSAGE } from "../src/lib/classroom/entry-palette";
import { buildProgrammingProject, missionStarter, missionsFor, parseProgrammingProject, requiredMissionsFor, type EntryNode } from "../src/lib/classroom/programming-entry";
import { checkProgrammingMission } from "../src/lib/server/programming-grader";

const node = (type: string, ...params: unknown[]): EntryNode => ({ type, params });
const text = (v: string) => node("text", v);
const number = (v: string) => node("number", v);
const start = node("when_run_button_click", null);
const forever = (inner: EntryNode[]): EntryNode => ({ ...node("repeat_inf", null, null), statements: [inner] });
const ifElse = (cond: EntryNode, yes: EntryNode[], no: EntryNode[]): EntryNode => ({ ...node("if_else", cond, null, null), statements: [yes, no] });
const _if = (cond: EntryNode, yes: EntryNode[]): EntryNode => ({ ...node("_if", cond, null), statements: [yes] });
const sensor = (kind = "leftFloor") => node("hamsterlite_value", kind);
const cmp = (l: EntryNode, op: string, r: EntryNode) => node("boolean_basic_operator", l, op, r);
const say = (v: EntryNode, mode = "speak") => node("dialog", v, mode, null);
const sayFor = (v: EntryNode, mode = "speak") => node("dialog_time", v, number("1"), mode, null);
const follow = (color = "BLACK", side = "BOTH") => node("hamsterlite_follow_line_using", color, side, null);
const waitUntil = (cond: EntryNode) => node("wait_until_true", cond, null);
const untilLoop = (cond: EntryNode, inner: EntryNode[], mode = "until"): EntryNode => ({ ...node("repeat_while_true", cond, mode, null), statements: [inner] });
const hand = node("hamsterlite_hand_found");
const notHand = node("boolean_not", null, hand, null);
const stop = node("hamsterlite_stop", null);
const led = (color = "6") => node("hamsterlite_set_led_to", "BOTH", color, null);
const beep = node("hamsterlite_beep", null);
const playNote = (n = "4", beat = "0.5") => node("hamsterlite_play_note_for", n, "4", text(beat), null);
const wheels = (l: string, r: string) => node("hamsterlite_set_both_wheels_to", text(l), text(r), null);
const wheel = (side: string, v: string) => node("hamsterlite_set_wheel_to", side, text(v), null);
const wait = node("wait_second", number("1"), null);
const clearBuzzer = node("hamsterlite_clear_buzzer", null);

function project(mission: string, threads: EntryNode[][]) {
  const parsed = parseProgrammingProject(missionStarter(mission))!;
  return buildProgrammingProject(undefined, parsed.added.map((object) => ({ ...object, threads })), -1);
}
const check = (mission: string, ...lines: EntryNode[][]) => checkProgrammingMission(mission, project(mission, lines));

test("자율주행 수업은 공개 목록에서 말판 수업 다음이고, 기본 미션 3개와 자유 탐구 1개를 둔다", () => {
  const ids = RELEASED_LESSONS.map((l) => l.id);
  expect(ids.indexOf("hamster-line")).toBe(ids.indexOf("hamster-board") + 1);
  expect(missionsFor("hamster-line").map((m) => m.id)).toEqual(["line-measure", "line-treasure", "line-diy", "line-free"]);
  expect(requiredMissionsFor("hamster-line").map((m) => m.id)).toEqual(["line-measure", "line-treasure", "line-diy"]);
});

test("보물지도 눈금 재기: 계속 반복 안에서 왼쪽·오른쪽 바닥 센서 값을 말해야 통과한다", () => {
  expect(check("line-measure", [start, forever([say(sensor("leftFloor"))])]).passed).toBe(true);
  expect(check("line-measure", [start, forever([sayFor(sensor("rightFloor"))])]).passed).toBe(true);
  expect(check("line-measure", [start, forever([say(sensor("leftProximity"))])]).message).toContain("바닥 센서가 아니에요");
  expect(check("line-measure", [start, say(sensor("leftFloor"))]).message).toContain("계속 반복하기");
  expect(check("line-measure", [start, forever([say(sensor("leftFloor"), "think")])]).message).toBe(THINKING_MESSAGE);
  expect(check("line-measure", [start, forever([say(sensor("leftFloor"))]), wheels("30", "30")]).message).toContain("빼고 다시 검증해 주세요");
});

test("선 따라 보물찾기: 검은 선 따라가기 뒤 보물을 기다렸다 정지·LED·소리를 내야 한다", () => {
  expect(check("line-treasure", [start, follow(), waitUntil(hand), stop, led(), playNote()]).passed).toBe(true);
  expect(check("line-treasure", [start, follow("BLACK", "LEFT"), waitUntil(cmp(sensor("leftProximity"), "GREATER", text("40"))), stop, led("2"), beep]).passed).toBe(true);
  expect(check("line-treasure", [start, follow(), untilLoop(hand, [wait]), stop, led(), beep]).passed).toBe(true);
  expect(check("line-treasure", [start, follow(), untilLoop(notHand, [wait], "while"), stop, led(), beep]).passed).toBe(true);
  expect(check("line-treasure", [start, follow(), forever([_if(cmp(sensor("leftProximity"), "GREATER", text("40")), [stop, led(), beep, node("stop_repeat", null)])])]).passed).toBe(true);
  expect(check("line-treasure", [start, follow(), forever([_if(hand, [node("stop_repeat", null)])]), stop, led(), beep]).passed).toBe(true);
  expect(check("line-treasure", [start, follow(), forever([_if(hand, [stop, led(), beep])])]).passed).toBe(true);
  // ‘버저 끄기’ may follow the sound without changing the result.
  expect(check("line-treasure", [start, follow(), waitUntil(hand), stop, led(), node("hamsterlite_play_note", "4", "4", null), wait, clearBuzzer]).passed).toBe(true);
  expect(check("line-treasure", [start, follow(), waitUntil(hand), stop, led(), clearBuzzer]).message).toContain("삐 소리내기");
  expect(check("line-treasure", [start, follow(), forever([_if(hand, [beep])]), stop, led()]).passed).toBe(false);
  expect(check("line-treasure", [start, follow(), untilLoop(hand, [stop]), stop, led(), beep]).passed).toBe(false);

  expect(check("line-treasure", [start, follow("WHITE", "BOTH"), waitUntil(hand), stop, led(), beep]).message).toContain("검은색");
  expect(check("line-treasure", [start, follow(), stop, waitUntil(hand), led(), beep]).message).toContain("정지하기");
  expect(check("line-treasure", [start, follow(), waitUntil(node("True", null)), stop, led(), beep]).message).toContain("손 찾음?");
  expect(check("line-treasure", [start, follow(), waitUntil(hand), led(), beep]).message).toContain("정지하기");
  expect(check("line-treasure", [start, follow(), waitUntil(hand), stop, beep]).message).toContain("LED 정하기");
  expect(check("line-treasure", [start, follow(), waitUntil(hand), stop, led()]).message).toContain("삐 소리내기");
  expect(check("line-treasure", [start, follow(), waitUntil(hand), stop, led(), playNote("4", "0")]).message).toContain("소리");
});

const speed = (v = "5") => node("hamsterlite_set_following_speed_to", v, null);
const loop = (n: string, inner: EntryNode[]): EntryNode => ({ ...node("repeat_basic", number(n), null), statements: [inner] });
const clearLed = (side = "BOTH") => node("hamsterlite_clear_led", side, null);

test("보물 3개 연속 찾기: 반복·보물 정지 뒤 치울 때까지 기다리고 LED를 꺼야 통과하고 속도 블록·버저 끄기는 있어도 없어도 되며 기존 라인트레이서도 호환된다", () => {
  // The speed block is optional: the robot follows the line at its default speed.
  expect(check("line-diy", [start, loop("3", [follow(), waitUntil(hand), stop, led(), beep, waitUntil(notHand), clearLed()])]).passed).toBe(true);
  expect(check("line-diy", [start, forever([follow(), waitUntil(hand), stop, led(), playNote(), wait, clearLed()])]).passed).toBe(true);
  // ‘버저 끄기’ is accepted anywhere, with or without the speed block.
  expect(check("line-diy", [start, loop("3", [follow(), waitUntil(hand), stop, led(), beep, waitUntil(notHand), clearLed(), clearBuzzer])]).passed).toBe(true);
  expect(check("line-diy", [start, loop("3", [follow(), waitUntil(hand), stop, led(), node("hamsterlite_play_note", "4", "4", null), waitUntil(notHand), clearBuzzer, clearLed()])]).passed).toBe(true);
  expect(check("line-diy", [start, speed("5"), loop("3", [follow(), waitUntil(hand), stop, led(), beep, clearBuzzer, waitUntil(notHand), clearLed()])]).passed).toBe(true);
  expect(check("line-diy", [start, loop("3", [follow(), waitUntil(hand), stop, led(), clearBuzzer, waitUntil(notHand), clearLed()])]).message).toContain("소리");
  expect(check("line-diy", [start, speed("5"), loop("3", [follow(), waitUntil(hand), stop, led(), beep, waitUntil(notHand), clearLed()])]).passed).toBe(true);
  expect(check("line-diy", [start, forever([speed("3"), follow(), waitUntil(hand), stop, led("2"), playNote(), wait, clearLed()])]).passed).toBe(true);
  expect(check("line-diy", [start, speed("4"), loop("3", [follow(), waitUntil(hand), stop, led(), beep, untilLoop(hand, [wait], "while"), clearLed()])]).passed).toBe(true);
  expect(check("line-diy", [start, speed("4"), loop("3", [follow(), waitUntil(cmp(sensor("leftProximity"), "GREATER", text("40"))), stop, led(), beep, waitUntil(cmp(sensor("leftProximity"), "LESS", text("20"))), clearLed()])]).passed).toBe(true);
  expect(check("line-diy", [start, speed("5"), loop("3", [clearLed(), follow(), waitUntil(hand), stop, led(), beep, waitUntil(notHand)])]).passed).toBe(true);
  expect(check("line-diy", [start, speed("5"), loop("3", [follow(), waitUntil(hand), stop, wait, led(), beep, waitUntil(notHand), clearLed()])]).passed).toBe(true);
  expect(check("line-diy", [start, speed("5"), loop("3", [follow(), waitUntil(hand), stop, led(), wait, beep, waitUntil(notHand), clearLed()])]).passed).toBe(true);
  // Existing wheel-speed line-follower submissions remain valid.
  expect(check("line-diy", [start, forever([ifElse(cmp(sensor("leftFloor"), "LESS", text("50")), [wheels("40", "10")], [wheels("10", "40")])])]).passed).toBe(true);
  expect(check("line-diy", [start, forever([ifElse(cmp(sensor("leftFloor"), "LESS", text("50")), [wheel("LEFT", "40"), wheel("RIGHT", "10")], [wheel("LEFT", "10"), wheel("RIGHT", "40")])])]).passed).toBe(true);
  expect(check("line-diy", [start, forever([
    ifElse(cmp(sensor("leftFloor"), "LESS", text("50")),
      [ifElse(cmp(sensor("rightFloor"), "LESS", text("50")), [wheels("30", "30")], [wheels("10", "40")])],
      [ifElse(cmp(sensor("rightFloor"), "LESS", text("50")), [wheels("40", "10")], [wheels("30", "30")])]),
  ])]).passed).toBe(true);

  expect(check("line-diy", [start, speed("5"), follow(), waitUntil(hand), stop, led(), beep, waitUntil(notHand), clearLed()]).message).toContain("반복");
  expect(check("line-diy", [start, speed("5"), loop("1", [follow(), waitUntil(hand), stop, led(), beep, waitUntil(notHand), clearLed()])]).message).toContain("2 이상");
  expect(check("line-diy", [start, speed("0"), loop("3", [follow(), waitUntil(hand), stop, led(), beep, waitUntil(notHand), clearLed()])]).message).toContain("1부터 8");
  expect(check("line-diy", [start, speed("9"), loop("3", [follow(), waitUntil(hand), stop, led(), beep, waitUntil(notHand), clearLed()])]).message).toContain("1부터 8");
  expect(check("line-diy", [start, speed("5"), loop("3", [follow("WHITE", "BOTH"), waitUntil(hand), stop, led(), beep, waitUntil(notHand), clearLed()])]).message).toContain("검은색");
  expect(check("line-diy", [start, speed("5"), loop("3", [follow(), stop, waitUntil(hand), led(), beep, waitUntil(notHand), clearLed()])]).message).toContain("될 때까지 기다리기");
  expect(check("line-diy", [start, speed("5"), loop("3", [follow(), waitUntil(node("True", null)), stop, led(), beep, waitUntil(notHand), clearLed()])]).message).toContain("손 찾음?");
  expect(check("line-diy", [start, speed("5"), loop("3", [follow(), waitUntil(hand), led(), beep, waitUntil(notHand), clearLed()])]).message).toContain("정지하기");
  expect(check("line-diy", [start, speed("5"), loop("3", [follow(), waitUntil(hand), stop, beep, waitUntil(notHand), clearLed()])]).message).toContain("LED 정하기");
  expect(check("line-diy", [start, speed("5"), loop("3", [follow(), waitUntil(hand), stop, led(), waitUntil(notHand), clearLed()])]).message).toContain("소리");
  expect(check("line-diy", [start, speed("5"), loop("3", [follow(), waitUntil(hand), stop, led(), beep, waitUntil(hand), clearLed()])]).message).toContain("아니다");
  expect(check("line-diy", [start, speed("5"), loop("3", [follow(), waitUntil(hand), stop, led(), beep, clearLed()])]).message).toContain("치울 때까지");
  expect(check("line-diy", [start, speed("5"), loop("3", [follow(), waitUntil(hand), stop, led(), beep, node("wait_second", number("0"), null), clearLed()])]).message).toContain("치울 때까지");
  expect(check("line-diy", [start, speed("5"), loop("3", [follow(), waitUntil(hand), stop, led(), beep, waitUntil(notHand)])]).message).toContain("LED 끄기");
  expect(check("line-diy", [start, speed("5"), loop("3", [node("stop_repeat", null), follow(), waitUntil(hand), stop, led(), beep, waitUntil(notHand), clearLed()])]).message).toContain("빼고 다시 검증해 주세요");
  expect(check("line-diy", [start, speed("5"), loop("3", [follow(), waitUntil(hand), stop, waitUntil(notHand), led(), beep, clearLed()])]).message).toContain("먼저 LED를 켜고 소리를 낸 뒤");
  expect(check("line-diy", [start, speed("5"), loop("3", [follow(), waitUntil(hand), stop, led(), beep, clearLed(), waitUntil(notHand)])]).message).toContain("보물을 치울 때까지 LED를 켜 두었다가");
  expect(check("line-diy", [start, speed("5"), loop("3", [follow(), waitUntil(hand), stop, wait, led(), beep, clearLed()])]).message).toContain("먼저 LED를 켜고 소리를 낸 뒤");
  expect(check("line-diy", [start, speed("5"), loop("3", [follow(), waitUntil(hand), stop, wait, led(), beep, waitUntil(hand), clearLed()])]).message).toContain("아니다");
});

test("자율주행 자유 탐구는 시작 블록 아래 하드웨어 블록 하나면 통과한다", () => {
  expect(check("line-free", [start, forever([ifElse(hand, [stop], [wheels("30", "30")])])]).passed).toBe(true);
  expect(check("line-free", [start, wait]).passed).toBe(false);
});
