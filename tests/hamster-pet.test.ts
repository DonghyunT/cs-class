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
const sensor = (kind = "leftProximity") => node("hamsterlite_value", kind);
const left = sensor("leftProximity"), right = sensor("rightProximity");
const cmp = (l: EntryNode, op: string, r: EntryNode) => node("boolean_basic_operator", l, op, r);
const both = (l: EntryNode, r: EntryNode, op = "AND") => node("boolean_and_or", l, op, r);
const say = (v: EntryNode, mode = "speak") => node("dialog", v, mode, null);
const sayFor = (v: EntryNode, mode = "speak") => node("dialog_time", v, number("1"), mode, null);
const hand = node("hamsterlite_hand_found");
const stop = node("hamsterlite_stop", null);
const led = (side = "BOTH", color = "2") => node("hamsterlite_set_led_to", side, color, null);
const clearLed = (side = "BOTH") => node("hamsterlite_clear_led", side, null);
const beep = node("hamsterlite_beep", null), buzzerOff = node("hamsterlite_clear_buzzer", null);
const playNote = (beat = "0.5") => node("hamsterlite_play_note_for", "4", "4", text(beat), null);
const wheels = (l: string, r: string) => node("hamsterlite_set_both_wheels_to", text(l), text(r), null);
const wheel = (side: string, v: string) => node("hamsterlite_set_wheel_to", side, text(v), null);
const turn = (side = "LEFT", secs = "0.5") => node("hamsterlite_turn_for_secs", side, text(secs), null);
const ahead = (secs = "0.5") => node("hamsterlite_move_forward_for_secs", text(secs), null);
const wait = node("wait_second", number("1"), null);

function project(mission: string, threads: EntryNode[][]) {
  const parsed = parseProgrammingProject(missionStarter(mission))!;
  return buildProgrammingProject(undefined, parsed.added.map((object) => ({ ...object, threads })), -1);
}
const check = (mission: string, ...lines: EntryNode[][]) => checkProgrammingMission(mission, project(mission, lines));
const follow = (...body: EntryNode[]) => check("pet-follow", [start, forever(body)]);
const pet = (...body: EntryNode[]) => check("pet-character", [start, forever(body)]);
const near = cmp(left, "GREATER", text("30"));
const toHand = ifElse(cmp(left, "GREATER", right), [wheels("10", "40")], [wheels("40", "10")]);

test("반려 로봇 수업은 공개 목록에서 자율주행 수업 다음이고, 기본 미션 3개와 자유 탐구 1개를 둔다", () => {
  const ids = RELEASED_LESSONS.map((l) => l.id);
  expect(ids.indexOf("hamster-pet")).toBe(ids.indexOf("hamster-line") + 1);
  expect(missionsFor("hamster-pet").map((m) => m.id)).toEqual(["pet-measure", "pet-follow", "pet-character", "pet-free"]);
  expect(requiredMissionsFor("hamster-pet").map((m) => m.id)).toEqual(["pet-measure", "pet-follow", "pet-character"]);
});

test("손 거리 재기: 계속 반복 안에서 왼쪽·오른쪽 근접 센서 값을 말해야 통과한다", () => {
  expect(check("pet-measure", [start, forever([say(left)])]).passed).toBe(true);
  expect(check("pet-measure", [start, forever([sayFor(right)])]).passed).toBe(true);
  expect(check("pet-measure", [start, forever([say(sensor("leftFloor"))])]).message).toContain("근접 센서가 아니에요");
  expect(check("pet-measure", [start, say(left)]).message).toContain("손을 움직일 때마다");
  expect(check("pet-measure", [start, forever([say(left, "think")])]).message).toBe(THINKING_MESSAGE);
  expect(check("pet-measure", [start, forever([say(text("안녕"))])]).passed).toBe(false);
  expect(check("pet-measure", [start, forever([say(left)]), wheels("30", "30")]).message).toContain("빼고 다시 검증해 주세요");
  // The line lesson's measuring mission keeps its own sensor and wording.
  expect(check("line-measure", [start, forever([say(left)])]).message).toContain("바닥 센서가 아니에요");
  expect(check("line-measure", [start, say(sensor("leftFloor"))]).message).toContain("로봇을 옮길 때마다");
});

test("손 따라오기: 두 근접 센서를 비교해 손이 있는 쪽으로 휘어야 통과한다", () => {
  expect(follow(toHand).passed).toBe(true);
  expect(follow(ifElse(cmp(right, "GREATER", left), [wheels("40", "10")], [wheels("10", "40")])).passed).toBe(true);
  expect(follow(ifElse(cmp(left, "LESS", right), [wheel("LEFT", "40"), wheel("RIGHT", "10")], [wheel("LEFT", "10"), wheel("RIGHT", "40")])).passed).toBe(true);
  // Turning on the spot, timed turns and the e-book's two separate checks all head for the hand.
  expect(follow(ifElse(cmp(left, "GREATER", right), [wheels("-30", "30")], [wheels("30", "-30")])).passed).toBe(true);
  expect(follow(ifElse(cmp(left, "GREATER", right), [turn("LEFT", "0.2"), ahead("0.3")], [turn("RIGHT", "0.2"), ahead("0.3")])).passed).toBe(true);
  expect(follow(_if(cmp(left, "GREATER", text("30")), [turn("LEFT")]), _if(cmp(right, "GREATER", text("30")), [turn("RIGHT")])).passed).toBe(true);
  // A threshold above the grader's default hand value still counts: the hand reads above every compared number.
  expect(follow(_if(cmp(left, "GREATER", text("150")), [wheels("10", "40")]), _if(cmp(right, "GREATER", text("150")), [wheels("40", "10")])).passed).toBe(true);
  // The three-way version stops without a hand and still follows it.
  expect(follow(ifElse(both(cmp(left, "LESS", text("20")), cmp(right, "LESS", text("20"))), [stop], [toHand])).passed).toBe(true);
  expect(follow(say(left), toHand, wait).passed).toBe(true);

  expect(follow(ifElse(cmp(left, "GREATER", right), [wheels("40", "10")], [wheels("10", "40")])).message).toBe("손이 왼쪽에 있을 때 오른쪽으로 휘어요. 두 칸의 바퀴 값을 서로 바꿔 보세요.");
  expect(follow(ifElse(cmp(left, "GREATER", right), [wheels("10", "40")], [wheels("10", "40")])).message).toContain("어느 쪽에 있어도 왼쪽으로만");
  expect(follow(ifElse(node("True", null), [wheels("40", "10")], [wheels("10", "40")]), say(left), say(right)).message).toContain("어느 쪽에 있어도 오른쪽으로만");
  expect(follow(ifElse(cmp(left, "GREATER", right), [wheels("10", "40")], [wheels("30", "30")])).message).toBe("손이 오른쪽에 있을 때 로봇이 오른쪽으로 휘지 않아요. 오른쪽 바퀴를 왼쪽 바퀴보다 느리게 정해 주세요.");
  expect(follow(ifElse(cmp(left, "GREATER", right), [stop], [wheels("40", "10")])).message).toBe("손이 왼쪽에 있을 때 로봇이 왼쪽으로 휘지 않아요. 왼쪽 바퀴를 오른쪽 바퀴보다 느리게 정해 주세요.");
  expect(follow(ifElse(cmp(left, "GREATER", text("30")), [wheels("10", "40")], [wheels("40", "10")])).message).toBe("오른쪽 근접 센서도 함께 써서 두 값을 비교해 주세요.");
  expect(follow(ifElse(cmp(right, "GREATER", text("30")), [wheels("40", "10")], [wheels("10", "40")])).message).toBe("왼쪽 근접 센서도 함께 써서 두 값을 비교해 주세요.");
  // Wheel speeds stay as set: one wheel per branch follows at first, then drives straight once the hand changes sides.
  expect(follow(ifElse(cmp(left, "GREATER", right), [wheel("RIGHT", "40")], [wheel("LEFT", "40")])).message).toBe("손이 오른쪽에서 왼쪽으로 옮겨 가면 로봇이 왼쪽으로 휘지 않아요. 두 칸 모두 왼쪽·오른쪽 바퀴를 함께 정해 주세요.");
  expect(follow(ifElse(cmp(left, "GREATER", right), [wheels("10", "40")], [wheel("LEFT", "40")])).message).toContain("손이 왼쪽에서 오른쪽으로 옮겨 가면");
  expect(follow(ifElse(cmp(left, "GREATER", right), [wheel("LEFT", "10"), wheel("RIGHT", "40")], [wheel("RIGHT", "10"), wheel("LEFT", "40")])).passed).toBe(true);
  expect(check("pet-follow", [start, toHand]).message).toContain("손을 옮길 때마다 방향을 다시 정해요");
  expect(follow(ifElse(hand, [wheels("10", "40")], [wheels("40", "10")])).passed).toBe(false);
  expect(follow(ifElse(cmp(sensor("leftFloor"), "GREATER", sensor("rightFloor")), [wheels("10", "40")], [wheels("40", "10")])).passed).toBe(false);
  expect(follow(toHand, led()).message).toContain("빼고 다시 검증해 주세요");
});

test("내 반려 로봇: 다가오면 LED·소리·돌기 세 가지를 모두 하고, 떠나면 멈추고 LED를 꺼야 통과한다", () => {
  expect(pet(ifElse(near, [led(), beep, turn()], [stop, clearLed()])).passed).toBe(true);
  // The colour, the sound and the way of moving are the student's choice: one LED, a note, a forward step.
  expect(pet(ifElse(near, [led("LEFT", "4"), playNote(), ahead()], [stop, clearLed("LEFT")])).passed).toBe(true);
  expect(pet(ifElse(near, [turn("RIGHT", "1"), beep, led()], [clearLed()])).passed).toBe(true);
  // ‘손 찾음?’, the right sensor and a reversed condition are accepted too.
  expect(pet(ifElse(hand, [led(), beep, turn()], [stop, clearLed()])).passed).toBe(true);
  expect(pet(ifElse(cmp(right, "GREATER", text("120")), [led(), beep, ahead()], [stop, clearLed()])).passed).toBe(true);
  expect(pet(ifElse(cmp(left, "LESS", text("30")), [stop, clearLed()], [led(), beep, wheels("30", "30")])).passed).toBe(true);
  // The challenge: following inside the greeting, and the three-way version.
  expect(pet(ifElse(near, [led(), beep, toHand], [stop, clearLed()])).passed).toBe(true);
  expect(pet(ifElse(both(cmp(left, "LESS", text("20")), cmp(right, "LESS", text("20"))), [stop, clearLed()], [led(), beep, toHand])).passed).toBe(true);

  // ‘버저 끄기’ may follow the beep or sit in the waiting branch; it does not count as a sound.
  expect(pet(ifElse(near, [led(), beep, buzzerOff, turn()], [stop, clearLed()])).passed).toBe(true);
  expect(pet(ifElse(near, [led(), beep, turn()], [stop, clearLed(), buzzerOff])).passed).toBe(true);
  expect(pet(ifElse(near, [led(), buzzerOff, turn()], [stop, clearLed()])).message).toContain("소리 내기가 빠졌어요");

  // Each missing reaction is named with the block the steps use for it.
  expect(pet(ifElse(near, [led()], [stop, clearLed()])).message).toBe("손이 다가왔을 때 소리 내기·돌기가 빠졌어요. 손이 가까울 때 실행되는 칸에 ‘삐 소리내기’·‘왼쪽으로 0.5초 돌기’를 넣어 주세요.");
  expect(pet(ifElse(near, [led(), beep], [stop, clearLed()])).message).toBe("손이 다가왔을 때 돌기가 빠졌어요. 손이 가까울 때 실행되는 칸에 ‘왼쪽으로 0.5초 돌기’를 넣어 주세요.");
  expect(pet(ifElse(near, [led(), turn()], [stop, clearLed()])).message).toBe("손이 다가왔을 때 소리 내기가 빠졌어요. 손이 가까울 때 실행되는 칸에 ‘삐 소리내기’를 넣어 주세요.");
  expect(pet(ifElse(near, [beep, turn()], [stop])).message).toBe("손이 다가왔을 때 LED 켜기가 빠졌어요. 손이 가까울 때 실행되는 칸에 ‘양쪽 LED를 초록색으로 정하기’를 넣어 주세요.");
  expect(pet(ifElse(near, [beep, playNote()], [stop])).message).toContain("LED 켜기·돌기가 빠졌어요");
  expect(pet(ifElse(near, [led(), playNote("0"), turn()], [stop, clearLed()])).message).toContain("소리 내기가 빠졌어요");
  expect(pet(_if(near, [beep, turn("RIGHT")])).message).toContain("LED 켜기가 빠졌어요");
  expect(pet(ifElse(near, [stop], [led(), beep, turn()])).message).toBe("손이 다가왔을 때의 반응이 없어요. LED 켜기·소리 내기·돌기 세 가지를 모두 넣어 주세요.");

  expect(pet(ifElse(near, [led(), beep, wheels("30", "30")], [clearLed()])).message).toBe("손이 떠난 뒤에도 로봇이 움직여요. 손이 없을 때 실행되는 칸에 ‘정지하기’를 넣어 주세요.");
  expect(pet(ifElse(near, [led(), beep, turn()], [stop])).message).toBe("손이 떠난 뒤에도 LED가 켜져 있어요. 손이 없을 때 실행되는 칸에 ‘양쪽 LED 끄기’를 넣어 주세요.");
  expect(pet(ifElse(near, [led(), beep, turn()], [clearLed("LEFT")])).message).toContain("LED가 켜져 있어요");
  expect(pet(_if(near, [led(), beep, turn()])).message).toContain("LED가 켜져 있어요");
  expect(pet(led(), beep, turn(), say(left)).message).toContain("손이 없을 때도 소리가 나요");
  expect(pet(ifElse(near, [led(), beep, turn()], [clearLed(), ahead()])).message).toContain("로봇이 움직여요");
  expect(check("pet-character", [start, ifElse(near, [led(), beep, turn()], [stop, clearLed()])]).message).toContain("손이 다가올 때마다 바로 반겨요");
  expect(pet(led(), beep, turn()).passed).toBe(false);
  expect(check("pet-character", [start, wait]).passed).toBe(false);
});

test("반려 로봇 자유 탐구는 시작 블록 아래 하드웨어 블록 하나면 통과한다", () => {
  expect(check("pet-free", [start, forever([ifElse(both(cmp(left, "LESS", text("20")), cmp(right, "LESS", text("20"))), [stop], [toHand])])]).passed).toBe(true);
  expect(check("pet-free", [start, wait]).passed).toBe(false);
});
