"use client";

import { useState, type ComponentType } from "react";
import { BOARD_SIZE, spotAt, spotName, type BoardLayout } from "@/lib/classroom/hamster-board";
import { HOLD, StepBlock, StepLoop, StepScreen, StepSlider, StepValue, Stepper, again, eun, good, idle, useRounds, useRun, useSettled, useStep } from "./concept-step-screen";
import { BoardMap, Hamster, type BoardPath } from "./board-map";
import { Robot } from "./hamster-parts";
import styles from "./concept-steps.module.css";
import own from "./hamster-steps.module.css";

// Activities of the board lesson, played as a board game with the robot as the piece.
// They never use a mission's start and goal, or the case a check question or the quiz asks about. What each one teaches is in PRD §4.1.7.

type Move = "go" | "left" | "right";
type Place = { at: string; facing: number };
const NAMES: Record<Move, string> = { go: "말판 앞으로 한 칸 이동하기", left: "말판 왼쪽으로 한 번 돌기", right: "말판 오른쪽으로 한 번 돌기" };
const WAYS = ["위쪽", "오른쪽", "아래쪽", "왼쪽"], STEP = [[0, 1], [1, 0], [0, -1], [-1, 0]];
/** Every place the piece stands on, one more than the moves that worked; `out` is the move that would leave the board. */
function walk(moves: readonly Move[], start: Place): { places: Place[]; out: number | null } {
  const places = [start];
  for (const [i, move] of moves.entries()) {
    const { at, facing } = places[i];
    if (move !== "go") { places.push({ at, facing: (facing + (move === "right" ? 1 : 3)) % 4 }); continue; }
    const { col, row } = spotAt(at), to = [col + STEP[facing][0], row + STEP[facing][1]];
    if (to.some((n) => n < 0 || n >= BOARD_SIZE)) return { places, out: i };
    places.push({ at: spotName(to[0], to[1]), facing });
  }
  return { places, out: null };
}
const visited = (places: readonly Place[]) => places.map((place) => place.at).filter((at, i, all) => at !== all[i - 1]);

const SPOTS = Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, i) => spotName(i % BOARD_SIZE, BOARD_SIZE - 1 - Math.floor(i / BOARD_SIZE)));
function Board({ layout, place, paths, picked, disabled, onPick }: { layout: BoardLayout; place: Place; paths?: BoardPath[]; picked?: string | null; disabled?: boolean; onPick?: (spot: string) => void }) {
  return <div className={own.board} role="group" aria-label={`말판. 햄스터는 ${place.at}에서 ${WAYS[place.facing]}을 보고 있어요.${layout.goal ? ` 도착 ${layout.goal}` : ""}`}>
    <BoardMap layout={layout} paths={paths} at={place.at} facing={place.facing} />
    {onPick && SPOTS.map((spot) => { const { col, row } = spotAt(spot); return <button key={spot} type="button" aria-label={`교차점 ${spot}`} data-picked={picked === spot ? "" : undefined} disabled={disabled} onClick={() => onPick(spot)} style={{ left: `${(40 + col * 55) / 2.3}%`, top: `${(190 - row * 55) / 2.3}%` }} />; })}
  </div>;
}

// ---- 1. 한 칸 ----

const TAPS = [
  { start: "B1", facing: 0, count: 2, goal: "B3", text: "B1에서 위를 보고 두 칸 가요." },
  { start: "D3", facing: 3, count: 3, goal: "A3", text: "D3에서 왼쪽을 보고 세 칸 가요." },
];
function TapCrossing() {
  const [picked, setPicked] = useState<string | null>(null);
  const { round, at, solved, note, setNote, win, more } = useRounds(TAPS, "검은 선이 만나는 곳이 교차점이에요. 눌러서 골라 보세요.", { label: "다음 문제", note: "이번에는 어느 교차점에 설까요?" }, () => setPicked(null));
  const start = { at: round.start, facing: round.facing }, { places } = walk(Array<Move>(round.count).fill("go"), start), way = visited(places);
  function pick(spot: string) {
    setPicked(spot);
    const n = way.indexOf(spot);
    if (spot === round.goal) return win(at ? "맞아요! 어느 쪽을 보든 선 한 구간이 한 칸이에요." : "맞아요! 출발한 곳은 빼고, 선 한 구간을 갈 때마다 한 칸이에요.");
    setNote(again(n === 0 ? `${eun(spot)} 출발한 곳이에요. 여기서부터 선을 따라가 보세요.` : n > 0 ? `${spot}까지는 ${n}칸이에요. 출발한 곳은 세지 않고, 다음 교차점부터 한 칸씩 세어요.` : `${eun(spot)} 햄스터가 가는 길에 없어요. 파란 화살표가 보는 쪽으로 선을 따라가 보세요.`));
  }
  return <StepScreen title="햄스터가 설 교차점을 눌러 보세요" lead="햄스터는 파란 화살표 쪽으로 가요. 도착할 곳을 말판에서 바로 눌러요." note={note} run={more}>
    <div className={styles.split}>
      <Board layout={{ start: round.start }} place={solved ? places.at(-1)! : start} paths={solved ? [{ spots: way, tone: "teal" }] : []} picked={solved ? null : picked} disabled={solved} onPick={pick} />
      <div className={styles.pane}><p className={styles.case}><small>{at + 1} / {TAPS.length}</small>{round.text}</p><div className={styles.code}>{Array.from({ length: round.count }, (_, i) => <StepBlock key={i} kind="hardware" on={solved}>{NAMES.go}</StepBlock>)}</div></div>
    </div>
  </StepScreen>;
}

const FULL = 70;
function MatchBattery() {
  const [battery, setBattery] = useState(40), [touched, setTouched] = useState(false);
  const same = battery === FULL, far = battery / FULL;
  const found = useSettled(same);
  const lane = (y: number, place: number, name: string) => <g><path d={`M46 ${y}H344`} stroke="#1f2937" strokeWidth="6" strokeLinecap="round" />{[80, 200, 320].map((x) => <path key={x} d={`M${x} ${y - 26}V${y + 26}`} stroke="#1f2937" strokeWidth="6" strokeLinecap="round" />)}<Robot x={80 + place * 120} y={y} size={1.05} /><text x="46" y={y - 36} fontSize="15" fontWeight="700" fill="#5b4a22">{name}</text></g>;
  const note = found && !same ? idle(`${battery}%에서는 ‘1초’ 로봇만 ${battery < FULL ? "교차점에 못 미쳤어요" : "교차점을 지나쳤어요"}. 말판 로봇은 언제나 교차점에 서요.`) : !touched ? idle("막대를 움직이면 두 로봇이 새로 출발해서 멈춘 자리가 보여요.") : same ? !found ? HOLD : good("이 실험에서는 70%일 때만 우연히 같아요. 말판 블록은 배터리와 상관없이 교차점을 보고 멈춰요.") : again(battery < FULL ? "힘이 약해서 ‘1초’ 로봇은 교차점에 못 미쳤어요. 배터리를 올려 보세요." : "힘이 세서 ‘1초’ 로봇은 교차점을 지나쳤어요. 배터리를 내려 보세요.");
  return <StepScreen title="두 로봇을 같은 자리에 세워 보세요" lead="배터리를 바꿔 가며, 두 로봇이 똑같은 교차점에 서는 때를 찾아요." note={note}>
    <div className={styles.split}>
      <svg className={`${styles.stage} ${own.track}`} viewBox="0 0 380 230" role="img" aria-label={`말판 로봇은 다음 교차점에 섰고, 1초 로봇은 ${far.toFixed(1)}칸 갔어요`}>{lane(72, far, "앞으로 1초 이동하기")}{lane(176, 1, "말판 앞으로 한 칸 이동하기")}</svg>
      <div className={styles.pane}><StepSlider label="배터리" value={battery} min={30} max={100} step={5} unit="%" onChange={(value) => { setTouched(true); setBattery(value); }} /></div>
    </div>
  </StepScreen>;
}

// ---- 2. 알고리즘 ----

const PAD: { id: Move; sign: string; label: string }[] = [{ id: "left", sign: "↰", label: "왼쪽 돌기" }, { id: "go", sign: "↑", label: "앞으로 한 칸" }, { id: "right", sign: "↱", label: "오른쪽 돌기" }];
const Pad = ({ disabled, onPress }: { disabled?: boolean; onPress: (move: Move) => void }) => <div className={own.pad}>{PAD.map((item) => <button key={item.id} type="button" disabled={disabled} onClick={() => onPress(item.id)}><span aria-hidden="true">{item.sign}</span>{item.label}</button>)}</div>;
const Program = ({ moves, now }: { moves: readonly Move[]; now?: number }) => <ol className={own.program}>{moves.map((move, i) => <li key={i}><StepBlock kind="hardware" on={now === i}>{NAMES[move]}</StepBlock></li>)}</ol>;

const HOP = 380, MAX = 8, TRIP: BoardLayout = { start: "B1", goal: "C3" };
function TwoWays() {
  const { pass } = useStep();
  const [moves, setMoves] = useState<Move[]>([]), [ran, setRan] = useState(false), [ways, setWays] = useState<string[][]>([]);
  const [note, setNote] = useState(idle("명령을 하나씩 눌러 순서를 만들고 출발해 보세요."));
  const { t, running, run, reset } = useRun();
  const { places, out } = walk(moves, { at: TRIP.start, facing: 0 }), place = places[ran ? Math.min(places.length - 1, Math.floor(t)) : 0], done = ways.length === 2;
  function edit(next: Move[]) { reset(); setRan(false); setMoves(next); }
  function start() {
    setRan(true); setNote(idle("명령을 위에서부터 하나씩 실행하고 있어요."));
    const steps = Math.max(1, places.length - 1);
    run(steps, steps * HOP, () => {
      const end = places.at(-1)!, way = visited(places);
      if (out !== null) return setNote(again(`${out + 1}번 명령에서 말판 밖으로 나가려고 해서 멈췄어요. 그 앞의 방향을 살펴보세요.`));
      if (end.at !== TRIP.goal) return setNote(again(`${end.at}에 멈췄어요. ${way.includes(TRIP.goal!) ? "C3을 지나쳤으니 뒤쪽 명령을 빼 보세요." : "깃발이 있는 C3까지 가려면 무엇이 더 필요할까요?"}`));
      if (ways.some((known) => known.join() === way.join())) return setNote(again("도착했지만 아까와 같은 길이에요. 다른 교차점을 지나가 보세요."));
      const next = [...ways, way]; setWays(next);
      if (next.length === 2) { setNote(good("길은 달라도 둘 다 도착했어요! 목표에 닿는 명령의 순서라면 모두 맞는 알고리즘이에요.")); return pass(); }
      setNote(good("도착! 이 길을 말판에 남겨 둘게요. 이번에는 다른 길로 가 보세요.")); setMoves([]); setRan(false); reset();
    });
  }
  return <StepScreen title="깃발까지 두 가지 길로 가 보세요" lead="B1에서 위를 보고 출발해요. 첫 번째 길로 도착하면, 다른 길을 하나 더 찾아요." note={note} run={done ? undefined : { label: "출발하기", disabled: !moves.length || running, onClick: start }}>
    <div className={styles.split}>
      <Board layout={TRIP} place={place} paths={ways.map((spots, i) => ({ spots, tone: i ? "teal" : "blue" }))} />
      <div className={styles.pane}>
        <Pad disabled={running || done || moves.length === MAX} onPress={(move) => { edit([...moves, move]); if (note.tone !== "good") setNote(idle(moves.length + 1 === MAX ? "명령은 8개까지예요. 출발해 보세요." : "명령을 더 붙이거나 출발해 보세요.")); }} />
        {moves.length ? <Program moves={moves} now={running ? Math.floor(t) : undefined} /> : <div className={styles.blank}>명령을 누르면 여기에 차례로 붙어요</div>}
        {moves.length > 0 && !done && <button type="button" className={styles.plain} disabled={running} onClick={() => edit(moves.slice(0, -1))}>마지막 명령 빼기</button>}
      </div>
    </div>
  </StepScreen>;
}

// ---- 3. 돌기 ----

const FACES: { from: number; to: number; only?: Move; text: string; yes: string; no: string }[] = [
  { from: 3, to: 2, only: "right", text: "‘오른쪽으로 돌기’만 눌러서 아래쪽을 보게 해요.", yes: "오른쪽으로 세 번 돌면 왼쪽으로 한 번 돈 것과 같아요. 자리는 그대로예요.", no: "" },
  { from: 2, to: 1, text: "딱 한 번만 돌아서 오른쪽을 보게 해요.", yes: "맞아요! 아래를 보는 햄스터의 왼쪽은 우리가 볼 때 오른쪽이에요.", no: "왼쪽을 보게 됐어요. 내가 햄스터처럼 아래를 보고 섰다고 생각해 보세요." },
  { from: 3, to: 0, text: "딱 한 번만 돌아서 위를 보게 해요.", yes: "맞아요! 돌기는 언제나 햄스터가 보는 쪽을 기준으로 생각해요.", no: "아래를 보게 됐어요. 내가 햄스터처럼 왼쪽을 보고 섰다고 생각해 보세요." },
];
function TurnToFace() {
  const [facing, setFacing] = useState(FACES[0].from), [turns, setTurns] = useState(0), [missed, setMissed] = useState(false);
  const { round, at, solved, note, setNote, win, more } = useRounds(FACES, "주황 화살표 쪽을 보면 성공이에요.", { label: "다음 문제", note: "이번에는 어느 쪽으로 돌면 될까요?" }, () => { setFacing(FACES[at + 1].from); setTurns(0); });
  function turn(move: Move) {
    const next = (facing + (move === "right" ? 1 : 3)) % 4;
    setFacing(next); setTurns(turns + 1);
    if (next === round.to) win(round.yes); else if (round.only) setNote(idle(`${turns + 1}번 돌아서 지금은 ${WAYS[next]}을 봐요. 자리는 그대로예요.`)); else { setMissed(true); setNote(again(round.no)); }
  }
  return <StepScreen title="햄스터가 화살표 쪽을 보게 해 보세요" lead="돌기 블록은 제자리에서 90°씩 방향만 바꿔요." note={note} run={more ?? (missed ? { label: "처음 방향으로 되돌리기", onClick: () => { setFacing(round.from); setMissed(false); setNote(idle("처음 방향으로 돌아왔어요. 다시 골라 보세요.")); } } : undefined)}>
    <div className={styles.split}>
      <svg className={`${styles.stage} ${own.track}`} viewBox="0 0 380 230" role="img" aria-label={`햄스터가 ${WAYS[facing]}을 봐요. 목표는 ${WAYS[round.to]}이에요`}>
        <path d="M190 10V220M60 115H320" stroke="#1f2937" strokeWidth="6" strokeLinecap="round" />
        <g transform={`translate(190 115) rotate(${round.to * 90})`}><path d="M0 -76V-98M-10 -90L0 -104L10 -90" fill="none" stroke="#ea580c" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" /></g>
        <g transform="translate(190 115) scale(1.700)"><Hamster facing={facing} /></g>
      </svg>
      <div className={styles.pane}>
        <p className={styles.case}><small>{at + 1} / {FACES.length}</small>{round.text}</p>
        <div className={own.row}>{(["left", "right"] as const).filter((move) => !round.only || move === round.only).map((move) => <button key={move} type="button" disabled={solved || missed} onClick={() => turn(move)}>{move === "left" ? "↰ 왼쪽으로 돌기" : "↱ 오른쪽으로 돌기"}</button>)}</div>
      </div>
    </div>
  </StepScreen>;
}

// ---- 4. 반복 ----

const RING: BoardLayout = { start: "B2" };
function RoundTheSquare() {
  const { pass } = useStep();
  const [count, setCount] = useState(2), [ran, setRan] = useState(false), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("몇 번 되풀이하면 처음 자리, 처음 방향으로 돌아올까요?"));
  const { t, running, run, reset } = useRun();
  const { places } = walk(Array.from({ length: count }, () => ["go", "right"] as Move[]).flat(), { at: RING.start, facing: 0 }), shown = ran ? Math.min(places.length - 1, Math.floor(t)) : 0;
  function start() {
    setRan(true); setNote(idle("묶음을 되풀이하고 있어요."));
    run(count * 2, count * 2 * 300, () => {
      if (count === 4) { setDone(true); setNote(good("블록 8개를 늘어놓을 일을 블록 3개로 끝냈어요. 횟수도 숫자 하나로 바꿔요.")); return pass(); }
      setNote(again(count < 4 ? `${places.at(-1)!.at}에 멈췄어요. 네모를 다 돌지 못했으니 횟수를 늘려 보세요.` : "한 바퀴를 다 돌고도 더 갔어요. 횟수를 줄여 보세요."));
    });
  }
  return <StepScreen title="네모를 딱 한 바퀴 돌게 해 보세요" lead="반복 횟수를 정해서, 햄스터가 B2에 처음 모습 그대로 돌아오게 해요." note={note} run={done ? undefined : { label: "출발하기", disabled: running, onClick: start }}>
    <div className={styles.split}>
      <Board layout={RING} place={places[shown]} paths={shown ? [{ spots: visited(places.slice(0, shown + 1)), tone: "teal" }] : []} />
      <div className={styles.pane}>
        <StepLoop on={running} head={<><StepValue>{count}</StepValue>번 반복하기{ran && <em>{Math.min(count, Math.ceil((shown + .5) / 2))}번째</em>}</>}><StepBlock kind="hardware" on={running && Math.floor(t) % 2 === 0}>{NAMES.go}</StepBlock><StepBlock kind="hardware" on={running && Math.floor(t) % 2 === 1}>{NAMES.right}</StepBlock></StepLoop>
        <Stepper label="반복 횟수" value={count} min={1} max={6} unit="번" disabled={running || done} onChange={(value) => { reset(); setRan(false); setCount(value); setNote(idle("횟수를 바꿨어요. 출발해 보세요.")); }} />
      </div>
    </div>
  </StepScreen>;
}

const STAIRS: BoardLayout = { start: "A1", goal: "D4" }, STAIR_PATH: BoardPath = { spots: ["A1", "A2", "B2", "B3", "C3", "C4", "D4"] };
function ClimbStairs() {
  const { pass } = useStep();
  const [body, setBody] = useState<Move[]>([]), [ran, setRan] = useState(false), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("점선 계단에서 똑같이 되풀이되는 한 단을 찾아보세요."));
  const { t, running, run, reset } = useRun();
  const { places, out } = walk([...body, ...body, ...body], { at: "A1", facing: 0 }), place = places[ran ? Math.min(places.length - 1, Math.floor(t)) : 0];
  function edit(next: Move[], text: string) { reset(); setRan(false); setBody(next); setNote(idle(text)); }
  function start() {
    setRan(true); setNote(idle("묶음을 세 번 되풀이하고 있어요."));
    const steps = Math.max(1, places.length - 1);
    run(steps, steps * 270, () => {
      const end = places.at(-1)!;
      if (out !== null) return setNote(again(`${Math.floor(out / body.length) + 1}번째 반복에서 말판 밖으로 나가려고 했어요. 한 단을 오른 뒤 처음처럼 위를 보고 있나요?`));
      if (end.at !== STAIRS.goal) return setNote(again(`${end.at}에 멈췄어요. ${places[Math.min(places.length - 1, body.length)].facing ? "한 단을 오른 뒤 다시 위를 봐야 다음 단도 똑같이 올라가요." : "점선에서 한 단은 ‘위로 한 칸, 오른쪽으로 한 칸’이에요."}`));
      setDone(true); setNote(good("한 단만 만들고 세 번 되풀이하니 꼭대기까지 올라갔어요!")); pass();
    });
  }
  return <StepScreen title="계단 한 단을 만들어 꼭대기까지 올라가 보세요" lead="‘3번 반복하기’ 안에 넣을 명령을 4개까지 골라 D4까지 가요." note={note} run={done ? undefined : { label: "출발하기", disabled: !body.length || running, onClick: start }}>
    <div className={styles.split}>
      <Board layout={STAIRS} place={place} paths={[STAIR_PATH]} />
      <div className={styles.pane}>
        <Pad disabled={running || done || body.length === 4} onPress={(move) => edit([...body, move], body.length === 3 ? "네 칸을 다 채웠어요. 출발해 보세요." : "명령을 더 넣거나 출발해 보세요.")} />
        <StepLoop on={running} head={<><StepValue>3</StepValue>번 반복하기</>}>{body.map((move, i) => <StepBlock key={i} kind="hardware" on={running && Math.floor(t) % body.length === i}>{NAMES[move]}</StepBlock>)}{body.length < 4 && <div className={styles.blank}>{body.length ? "더 넣을 수 있어요" : "여기에 명령을 넣어요"}</div>}</StepLoop>
        {body.length > 0 && !done && <button type="button" className={styles.plain} disabled={running} onClick={() => edit(body.slice(0, -1), "마지막 명령을 뺐어요.")}>마지막 명령 빼기</button>}
      </div>
    </div>
  </StepScreen>;
}

// ---- 5. 디버깅 ----

const HUNT: BoardLayout = { start: "C1", goal: "A3" }, BUGGY: Move[] = ["go", "go", "right", "go", "go"], BUG = 2;
function HuntTheBug() {
  const { pass } = useStep();
  const [line, setLine] = useState(0), [caught, setCaught] = useState(false), [fix, setFix] = useState<Move | null>(null), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("‘한 줄 실행’을 누르며 햄스터가 깃발 쪽으로 가는지 보세요."));
  const { t, running, run, reset } = useRun();
  const moves = fix ? BUGGY.map((move, i) => i === BUG ? fix : move) : BUGGY, { places } = walk(moves, { at: HUNT.start, facing: 0 });
  const shown = Math.min(places.length - 1, fix ? Math.floor(t) : line);
  const SAID = ["위로 한 칸 가서 C2에 섰어요. 깃발은 A3에 있어요.", "C3에 섰어요. 깃발과 같은 줄까지 왔어요.", "오른쪽으로 돌았어요. 깃발은 어느 쪽에 있나요?", "D3으로 갔어요. 깃발에서 더 멀어졌어요!"];
  function step() {
    if (line === 4) return setNote(again("이제 말판 밖으로 나가려고 해요. 길이 처음으로 어긋난 줄을 눌러 보세요."));
    setLine(line + 1); setNote(idle(SAID[line]));
  }
  function accuse(i: number) {
    if (i === BUG && line > BUG) { setCaught(true); setLine(BUG); return setNote(idle("찾았어요! 깃발은 왼쪽인데 오른쪽으로 돌았어요. 이 줄을 무엇으로 바꿀까요?")); }
    if (i >= line) return setNote(again(i === 4 && line === 4 ? "5번 줄은 말판 밖으로 나가려는 줄이에요. 하지만 그 전에 이미 엉뚱한 쪽을 보고 있었어요." : `${i + 1}번 줄은 아직 실행하지 않았어요. ‘한 줄 실행’으로 어디서 어긋나는지 먼저 보세요.`));
    setNote(again(i < BUG ? `${i + 1}번 줄까지는 깃발 쪽으로 잘 갔어요. ${line > BUG ? "그 아래 줄을 살펴보세요." : "한 줄 더 실행해 보세요."}` : `${i + 1}번 줄은 보는 쪽으로 한 칸 갔을 뿐이에요. 그 전에 이미 엉뚱한 쪽을 보고 있었어요.`));
  }
  function repair(move: Move) {
    setFix(move); reset(); setNote(idle("고친 코드를 처음부터 실행하고 있어요."));
    const steps = walk(BUGGY.map((old, i) => i === BUG ? move : old), { at: HUNT.start, facing: 0 }).places.length - 1;
    run(steps, steps * HOP, () => {
      if (move !== "left") return setNote(again(move === "go" ? "위로만 가서 C4까지 갔어요. 깃발 쪽으로 방향을 바꿔야 해요." : "바꾸기 전과 같은 블록이에요. 깃발이 있는 쪽을 다시 보세요."));
      setDone(true); setNote(good("버그를 잡았어요! 길이 처음으로 어긋난 줄을 찾아 고치는 것이 디버깅이에요.")); pass();
    });
  }
  return <StepScreen title="길이 어긋난 줄을 찾아 고쳐 보세요" lead={caught ? "3번 줄을 알맞은 명령으로 바꿔 보세요." : "한 줄씩 실행하다가 처음으로 잘못된 줄이 보이면, 그 블록을 눌러요."} note={note} run={caught ? undefined : { label: "한 줄 실행", onClick: step }}>
    <div className={styles.split}>
      <Board layout={HUNT} place={places[shown]} paths={shown ? [{ spots: visited(places.slice(0, shown + 1)), tone: done ? "teal" : fix || line <= BUG ? "blue" : "red" }] : []} />
      <div className={styles.pane}>
        <ol className={own.program}>{moves.map((move, i) => <li key={i}><button type="button" className={`${styles.block} ${own.pressable}`} data-kind="hardware" data-on={(caught ? running ? Math.floor(t) === i : !done && i === BUG : line === i + 1) ? "" : undefined} disabled={caught} onClick={() => accuse(i)}>{NAMES[move]}{done && i === BUG && " (고침)"}</button></li>)}</ol>
        {caught && <Pad disabled={running || done} onPress={repair} />}
        {!caught && <button type="button" className={styles.plain} disabled={!line} onClick={() => { setLine(0); setNote(idle("출발한 곳으로 돌아왔어요. 다시 한 줄씩 실행해 보세요.")); }}>처음부터 다시 따라가기</button>}
      </div>
    </div>
  </StepScreen>;
}

export const HAMSTER_BOARD_STEPS: Record<string, ComponentType[]> = {
  mc0: [TapCrossing, MatchBattery],
  mc1: [TwoWays],
  mc2: [TurnToFace],
  mc3: [RoundTheSquare, ClimbStairs],
  mc4: [HuntTheBug],
};
