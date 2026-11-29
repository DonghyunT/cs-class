import { ROBOT_NOTES, entryNumeric, type EntryNode } from "./programming-entry";

// The Hamster-S board lesson: crossings A1–D4 (columns left to right, rows bottom to top).
// Every mission starts at `start` facing up. `notes` maps a crossing to the note played there.
export type BoardLayout = { start: string; goal?: string; blocked?: readonly string[]; notes?: Readonly<Record<string, string>> };
// `moves` counts crossings moved; each note keeps how many moves came before it.
// `repeatedMove`: some repeat really moved the robot on two or more of its passes.
// `adjacentMoves`: two ‘한 칸 이동’ blocks sit next to each other instead of inside a repeat.
// `beepAtEnd`: a beep came after the last move.
export type BoardRun = { end: string; moves: number; notes: { note: string; at: string; moves: number }[]; repeatedMove: boolean; adjacentMoves: boolean; beepAtEnd: boolean; problem?: string };

export const BOARD_SIZE = 4;
export const BOARD_COLUMNS = "ABCD";
export const spotName = (col: number, row: number) => `${BOARD_COLUMNS[col]}${row + 1}`;
export const spotAt = (name: string) => ({ col: BOARD_COLUMNS.indexOf(name[0]), row: Number(name.slice(1)) - 1 });
const STEPS = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;
const WAYS = ["위로", "오른쪽으로", "아래로", "왼쪽으로"];
// Every visited block counts, so nested repeats of waits cannot keep the server busy.
const MAX_REPEAT = 20, MAX_STEPS = 200;
const MOVE = "hamsterlite_move_forward_once";
const literal = (input: unknown) => (input as EntryNode | null)?.params?.[0];
const adjacent = (nodes: readonly EntryNode[]): boolean => nodes.some((n, i) => (n.type === MOVE && nodes[i + 1]?.type === MOVE) || adjacent((n.statements ?? []).flat()));

class Stop { constructor(readonly problem: string) {} }

// Follows one start line the way the robot does on the board: one crossing per move, a quarter turn per turn.
export function simulateBoard(line: readonly EntryNode[], layout: BoardLayout): BoardRun {
  let { col, row } = spotAt(layout.start), facing = 0, steps = 0;
  const run: BoardRun = { end: layout.start, moves: 0, notes: [], repeatedMove: false, adjacentMoves: adjacent(line), beepAtEnd: false };
  const walk = (nodes: readonly EntryNode[]) => {
    for (const n of nodes) {
      if (++steps > MAX_STEPS) throw new Stop("블록이 너무 많이 실행돼요. 반복 횟수를 다시 확인해 주세요.");
      const here = spotName(col, row);
      if (n.type === "repeat_basic") {
        const count = literal(n.params[0]);
        if (!entryNumeric(count) || !Number.isInteger(Number(count)) || Number(count) < 0 || Number(count) > MAX_REPEAT) throw new Stop(`반복 횟수에는 0부터 ${MAX_REPEAT}까지의 정수를 넣어 주세요.`);
        let movingPasses = 0;
        for (let i = 0; i < Number(count); i++) { const before = run.moves; walk(n.statements?.[0] ?? []); if (run.moves > before) movingPasses++; }
        if (movingPasses >= 2) run.repeatedMove = true;
      } else if (n.type === MOVE) {
        const next = { col: col + STEPS[facing][0], row: row + STEPS[facing][1] };
        if (next.col < 0 || next.row < 0 || next.col >= BOARD_SIZE || next.row >= BOARD_SIZE) throw new Stop(`${here}에서 ${WAYS[facing]} 한 칸 가면 말판 밖이에요.`);
        if (layout.blocked?.includes(spotName(next.col, next.row))) throw new Stop(`${spotName(next.col, next.row)} 칸에는 장애물이 있어요. 피해서 가 주세요.`);
        ({ col, row } = next);
        run.moves++;
        run.beepAtEnd = false;
      } else if (n.type === "hamsterlite_turn_once") {
        // An unset dropdown is Entry's default, ‘왼쪽’.
        const way = n.params[0] ?? "LEFT";
        if (way !== "LEFT" && way !== "RIGHT") throw new Stop("‘말판 ( )으로 한 번 돌기’의 방향을 왼쪽이나 오른쪽으로 다시 골라 주세요.");
        facing = (facing + (way === "RIGHT" ? 1 : 3)) % 4;
      } else if (n.type === "hamsterlite_beep") run.beepAtEnd = true;
      else if (n.type === "hamsterlite_play_note_for") {
        // Entry reads the beat with parseFloat (‘.5’ is 0.5, ‘0x1’ is 0) and plays nothing for a beat of zero or less or an octave outside 1–7.
        const beat = parseFloat(String(literal(n.params[2]))), octave = Number(n.params[1] ?? 4);
        if (!Number.isFinite(beat) || beat <= 0) throw new Stop(`${here}에서 연주하는 블록의 박자를 0보다 크게 바꿔 주세요.`);
        if (!Number.isInteger(octave) || octave < 1 || octave > 7) throw new Stop(`${here}에서 연주하는 블록의 옥타브를 1부터 7 사이에서 다시 골라 주세요.`);
        run.notes.push({ note: ROBOT_NOTES[String(n.params[0] ?? "4")] ?? String(n.params[0]), at: here, moves: run.moves });
      }
    }
  };
  try { walk(line); } catch (error) { if (error instanceof Stop) run.problem = error.problem; else throw error; }
  run.end = spotName(col, row);
  return run;
}
