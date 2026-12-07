import { expect, test } from "@playwright/test";
import { buildProgrammingProject, missionStarter, missionsFor, parseProgrammingProject, requiredMissionsFor, type EntryNode } from "../src/lib/classroom/programming-entry";
import { checkProgrammingMission } from "../src/lib/server/programming-grader";

const node = (type: string, ...params: unknown[]): EntryNode => ({ type, params });
const start = node("when_run_button_click", null);
const go = node("hamsterlite_move_forward_once", null);
const right = node("hamsterlite_turn_once", "RIGHT", null), left = node("hamsterlite_turn_once", "LEFT", null);
const beep = node("hamsterlite_beep", null), buzzerOff = node("hamsterlite_clear_buzzer", null);
const times = (count: string, inner: EntryNode[]): EntryNode => ({ ...node("repeat_basic", node("number", count), null), statements: [inner] });
const note = (value: string, beat = "0.5") => node("hamsterlite_play_note_for", value, "4", node("text", beat), null);
const wait = node("wait_second", node("number", "1"), null);

function project(mission: string, threads: EntryNode[][]) {
  const parsed = parseProgrammingProject(missionStarter(mission))!;
  return buildProgrammingProject(undefined, parsed.added.map((object) => ({ ...object, threads })), -1);
}
const check = (mission: string, ...lines: EntryNode[][]) => checkProgrammingMission(mission, project(mission, lines));

test("말판 수업은 기본 미션 세 개와 자유 탐구 하나를 둔다", () => {
  expect(missionsFor("hamster-board").map((m) => m.id)).toEqual(["board-path", "board-avoid", "board-music", "board-free"]);
  expect(requiredMissionsFor("hamster-board").map((m) => m.id)).toEqual(["board-path", "board-avoid", "board-music"]);
});

test("말판 계산: 도착 칸 미션은 어느 길로든 C3에서 멈추면 통과하고, 멈춘 칸과 말판 밖을 알려 준다", () => {
  expect(check("board-path", [start, go, go, right, go, go]).passed).toBe(true);
  expect(check("board-path", [start, right, times("2", [go]), left, times("2", [go])]).passed).toBe(true);
  // An extra beep may be switched off with ‘버저 끄기’.
  expect(check("board-path", [start, go, go, right, go, go, beep, buzzerOff]).passed).toBe(true);
  // An unset turn dropdown is Entry's default, left: facing up, left then two rights is facing right.
  expect(check("board-path", [start, go, go, node("hamsterlite_turn_once", null, null), right, right, go, go]).passed).toBe(true);
  expect(check("board-path", [start, go, go, right, go]).message).toBe("햄스터가 B3에서 멈춰요. C3까지 가도록 블록을 고쳐 주세요.");
  // Leaving the board fails at once, even when a later move comes back onto the goal.
  expect(check("board-path", [start, go, go, go, go]).message).toBe("A4에서 위로 한 칸 가면 말판 밖이에요.");
  expect(check("board-path", [start, left, go, right, right, go, go, go, left, go, go]).message).toBe("A1에서 왼쪽으로 한 칸 가면 말판 밖이에요.");
  expect(check("board-path", [start, node("hamsterlite_turn_once", "BACK", null), go]).message).toContain("방향을 왼쪽이나 오른쪽으로");
  for (const count of ["25", "-1", "2.5", "두"]) expect(check("board-path", [start, right, times(count, [go]), left, go, go]).message, count).toBe("반복 횟수에는 0부터 20까지의 정수를 넣어 주세요.");
  expect(check("board-path", [start, times("20", [times("20", [right])])]).message).toContain("너무 많이");
  // Nested repeats of waits move nothing, but every visited block still counts.
  expect(check("board-path", [start, times("20", [times("20", [times("20", [wait])])]), go, go, right, go, go]).message).toContain("너무 많이");
  // The robot follows one line, so two start lines that drive it are refused.
  expect(check("board-path", [start, go, go], [start, right, go, go]).message).toContain("한 줄로");
  expect(check("board-path", [go, go, right, go, go]).passed, "시작 블록 없음").toBe(false);
  // A click line would move the robot again after it reached C3.
  expect(check("board-path", [start, go, go, right, go, go], [node("mouse_clicked", null), go, go]).message).toContain("‘시작하기 버튼을 클릭했을 때’ 줄로만");
  // ‘처음부터 다시 실행하기’ on a click runs the start line again.
  expect(check("board-path", [start, go, go, right, go, go], [node("mouse_clicked", null), node("restart_project", null)]).message).toContain("‘처음부터 다시 실행하기’는 빼 주세요");
  // Timed moves belong to the first robot lesson; the message names the board block to use instead.
  expect(check("board-path", [start, node("hamsterlite_move_forward_for_secs", node("text", "1"), null)]).message).toBe("이번 미션은 ‘앞으로 ( )초 이동하기’ 대신 ‘말판 앞으로 한 칸 이동하기’ 블록으로 확인해요. 바꿔서 다시 검증해 주세요.");
});

test("말판 계산: 장애물 미션은 장애물을 밟지 않고 반복으로 이동하며 도착 뒤 삐 소리를 내야 한다", () => {
  expect(check("board-avoid", [start, right, times("2", [go]), left, times("2", [go]), beep]).passed).toBe(true);
  const REPEAT = "‘말판 앞으로 한 칸 이동하기’가 이어지는 곳은 모두 ‘( )번 반복하기’로 묶어 주세요.", BEEP = "C3에 도착한 뒤 마지막에 ‘삐 소리내기’를 붙여 주세요.";
  expect(check("board-avoid", [start, right, go, go, left, go, go, beep]).message).toBe(REPEAT);
  expect(check("board-avoid", [start, right, times("2", [go]), left, go, go, beep]).message, "두 번째 구간을 풀어 씀").toBe(REPEAT);
  // A repeat whose move never runs repeats nothing, even with waits keeping the moves apart.
  const MOVE_TWICE = "‘( )번 반복하기’ 안에 ‘말판 앞으로 한 칸 이동하기’를 넣어 두 번 이상 움직이게 해 주세요.";
  expect(check("board-avoid", [start, right, go, wait, go, left, go, wait, go, beep, times("2", [times("0", [go])])]).message).toBe(MOVE_TWICE);
  expect(check("board-avoid", [start, right, go, wait, go, left, go, wait, go, beep]).message, "기다리기로 띄운 이동").toBe(MOVE_TWICE);
  expect(check("board-avoid", [start, right, times("2", [go]), left, times("2", [go])]).message).toBe(BEEP);
  // ‘버저 끄기’ may follow the beep; it does not stand in for the beep.
  expect(check("board-avoid", [start, right, times("2", [go]), left, times("2", [go]), beep, buzzerOff]).passed).toBe(true);
  expect(check("board-avoid", [start, right, times("2", [go]), left, times("2", [go]), buzzerOff]).message, "삐 대신 버저 끄기").toBe(BEEP);
  expect(check("board-avoid", [start, right, times("2", [go]), beep, left, times("2", [go])]).message, "도착 전에 낸 삐").toBe(BEEP);
  expect(check("board-avoid", [start, right, times("2", [go]), left, times("2", [go]), beep, go, right, right, go]).message, "삐 뒤에 떠났다 돌아옴").toBe(BEEP);
  expect(check("board-avoid", [start, go, right, times("2", [go]), left, go, beep]).message).toBe("B2 칸에는 장애물이 있어요. 피해서 가 주세요.");
  expect(check("board-avoid", [start, times("2", [go]), right, times("2", [go]), beep]).message).toBe("A3 칸에는 장애물이 있어요. 피해서 가 주세요.");
  // A repeat that runs once repeats nothing.
  expect(check("board-avoid", [start, right, times("1", [go]), go, left, go, go, beep]).message).toBe(REPEAT);
});

test("말판 계산: 연주 미션은 A1·A2·A3·A4에서 도·레·미·파를 한 번씩 연주한다", () => {
  expect(check("board-music", [start, note("4"), go, note("6"), go, note("8"), go, note("9")]).passed).toBe(true);
  expect(check("board-music", [start, note("4"), go, note("6"), go, note("8"), go, note("9"), buzzerOff]).passed, "버저 끄기").toBe(true);
  expect(check("board-music", [start, note("4"), go, note("6"), go, note("9"), go, note("8")]).message).toBe("A3에서는 미 음을 연주해요.");
  expect(check("board-music", [start, go, note("4"), go, note("6"), go, note("8"), note("9")]).message).toBe("A1에서는 도 음을 연주해요.");
  expect(check("board-music", [start, note("4"), go, note("6"), go, note("8"), go, note("9"), note("9")]).message).toBe("A4에서는 음을 한 번만 연주해요.");
  expect(check("board-music", [start, note("4"), note("4"), go, note("6"), go, note("8"), go, note("9")]).message, "A1에서 두 번").toBe("A1에서는 음을 한 번만 연주해요.");
  expect(check("board-music", [start, note("4"), go, note("6"), go, note("8"), go, note("9"), go]).message).toContain("말판 밖");
  // Entry reads ‘.5’ as 0.5 and plays it; an infinite beat or an octave outside 1–7 plays nothing.
  expect(check("board-music", [start, note("4", ".5"), go, note("6"), go, note("8"), go, note("9")]).passed).toBe(true);
  for (const beat of ["1e999", "0x1", "", "-1"]) expect(check("board-music", [start, note("4", beat), go, note("6"), go, note("8"), go, note("9")]).message, beat).toBe("A1에서 연주하는 블록의 박자를 0보다 크게 바꿔 주세요.");
  expect(check("board-music", [start, node("hamsterlite_play_note_for", "4", "0", node("text", "0.5"), null), go, note("6"), go, note("8"), go, note("9")]).message).toBe("A1에서 연주하는 블록의 옥타브를 1부터 7 사이에서 다시 골라 주세요.");
  expect(check("board-music", [start, note("4"), go, note("6"), go, note("8"), go, note("9"), right, go]).message).toBe("햄스터가 B4에서 멈춰요. A4까지 가도록 블록을 고쳐 주세요.");
  // Entry plays nothing for a zero beat.
  expect(check("board-music", [start, note("4", "0"), go, note("6"), go, note("8"), go, note("9")]).message).toBe("A1에서 연주하는 블록의 박자를 0보다 크게 바꿔 주세요.");
  // Going to A2 and back before playing 레 there is not ‘one note per move’.
  expect(check("board-music", [start, note("4"), go, right, right, go, right, right, go, note("6"), go, note("8"), go, note("9")]).message).toBe("한 칸 갈 때마다 바로 다음 음을 연주해요. 되돌아가지 말고 A1→A2→A3→A4로 가 주세요.");
});

test("말판 자유 탐구는 시작 블록 아래 하드웨어 블록 하나면 통과한다", () => {
  expect(check("board-free", [start, go, node("hamsterlite_set_led_to", "BOTH", "2", null)]).passed).toBe(true);
  expect(check("board-free", [start, node("wait_second", node("number", "1"), null)]).passed).toBe(false);
});
