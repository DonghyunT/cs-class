"use client";

import { useId, useState, type ComponentType } from "react";
import { HOLD, StepChoices, StepScreen, StepSlider, Truth, again, eul, good, idle, useRounds, useRun, useSettled, useStep, type StepNote } from "../concept-step-screen";
import styles from "../concept-steps.module.css";
import own from "./flowchart-steps.module.css";

// Activities of the flowchart lesson: the student is the computer and walks the chart.
// They never use what a check question or the quiz asks about (homework, a password, a product of two numbers, a traffic light, 10 degrees, a dice, a timer). See PRD §4.3.

type Shape = "terminal" | "io" | "process" | "decision";
type Node = { id: string; shape: Shape; x: number; y: number; w: number; h: number; text: string[] };
type Edge = { from: string; to: string; d: string; label?: [string, number, number]; loose?: boolean };
type Chart = { height: number; width?: number; nodes: Node[]; edges: Edge[] };
const outline = ({ shape, x, y, w, h }: Node) => shape === "io" ? `M${x + 16} ${y}H${x + w}L${x + w - 16} ${y + h}H${x}Z` : shape === "decision" ? `M${x + w / 2} ${y}L${x + w} ${y + h / 2}L${x + w / 2} ${y + h}L${x} ${y + h / 2}Z`
  : shape === "terminal" ? `M${x + h / 2} ${y}H${x + w - h / 2}a${h / 2} ${h / 2} 0 0 1 0 ${h}H${x + h / 2}a${h / 2} ${h / 2} 0 0 1 0 ${-h}Z` : `M${x} ${y}H${x + w}V${y + h}H${x}Z`;

/** A flowchart that can be walked: `at` is where the computer is, `path` the nodes passed so far, `hidden` the ones not found yet. */
function FlowMap({ chart, name, at, path = [], hidden = [], disabled, onPick }: { chart: Chart; name: string; at?: string; path?: string[]; hidden?: string[]; disabled?: boolean; onPick?: (id: string) => void }) {
  const marker = useId().replace(/:/g, ""), { width = 360, height, nodes, edges } = chart;
  const passed = (edge: Edge) => path.some((id, i) => id === edge.to && path[i - 1] === edge.from), shown = (id: string) => !hidden.includes(id), text = (id: string) => nodes.find((node) => node.id === id)!.text.join(" ");
  return <div className={own.map} data-pick={onPick ? "" : undefined}>
    <svg viewBox={`0 0 ${width} ${height}`} role={onPick ? "presentation" : "img"} aria-label={onPick ? undefined : name}>
      <defs>{["", "on"].map((state) => <marker key={state} id={`${marker}${state}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="13" markerHeight="13" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L10 5L0 10Z" fill={state ? "#d97706" : "#64748b"} /></marker>)}</defs>
      {edges.filter((edge) => shown(edge.from) && shown(edge.to)).map((edge) => <g key={`${edge.from}-${edge.to}`}><path className={own.edge} data-on={passed(edge) ? "" : undefined} data-loose={edge.loose ? "" : undefined} d={edge.d} markerEnd={`url(#${marker}${passed(edge) ? "on" : ""})`} />{edge.label && <text className={own.label} x={edge.label[1]} y={edge.label[2]} textAnchor="middle">{edge.label[0]}</text>}</g>)}
      {nodes.map((node) => <g key={node.id} className={own.node} data-hidden={shown(node.id) ? undefined : ""} data-passed={path.includes(node.id) ? "" : undefined} data-at={at === node.id ? "" : undefined}><path d={shown(node.id) ? outline(node) : `M${node.x} ${node.y}h${node.w}v${node.h}h${-node.w}z`} />
        {(shown(node.id) ? node.text : ["?"]).map((line, i, all) => <text key={line} x={node.x + node.w / 2} y={node.y + node.h / 2 + 5 + (i - (all.length - 1) / 2) * 19} textAnchor="middle">{line}</text>)}</g>)}
    </svg>
    {onPick && <p className={styles.srOnly}>{edges.map(({ from, to, label }) => `‘${text(from)}’에서 ${label ? `‘${label[0]}’이면 ` : ""}‘${text(to)}’ 칸으로 가요.`).join(" ")}</p>}
    {onPick && <div role="group" aria-label={name}>{nodes.map((node) => <button key={node.id} type="button" aria-label={node.text.join(" ")} aria-current={at === node.id ? "step" : undefined} disabled={disabled} onClick={() => onPick(node.id)} style={{ left: `${node.x / width * 100}%`, top: `${node.y / height * 100}%`, width: `${node.w / width * 100}%`, height: `${node.h / height * 100}%` }} />)}</div>}
  </div>;
}

// ---- 1. 기호 ----

const SHAPES: { id: Shape; label: string; picture: string }[] = [
  { id: "terminal", label: "단말 · 시작과 끝", picture: "M26 18H74a22 22 0 0 1 0 44H26a22 22 0 0 1 0 -44Z" }, { id: "io", label: "입출력 · 주고받기", picture: "M22 18H96L78 62H4Z" },
  { id: "process", label: "처리 · 행동과 계산", picture: "M8 18H92V62H8Z" }, { id: "decision", label: "판단 · 조건 묻기", picture: "M50 6L96 40L50 74L4 40Z" },
];
const RIDE: Chart = {
  height: 282, nodes: [
    { id: "start", shape: "terminal", x: 4, y: 6, w: 110, h: 60, text: ["시작"] }, { id: "input", shape: "io", x: 170, y: 6, w: 184, h: 60, text: ["키를 입력한다"] },
    { id: "ask", shape: "decision", x: 170, y: 92, w: 184, h: 94, text: ["키가 150", "이상인가?"] }, { id: "show", shape: "io", x: 2, y: 109, w: 134, h: 60, text: ["탑승 안내를", "보여 준다"] },
    { id: "count", shape: "process", x: 4, y: 214, w: 130, h: 60, text: ["탄 사람 수에", "1을 더한다"] }, { id: "end", shape: "terminal", x: 207, y: 214, w: 110, h: 60, text: ["끝"] },
  ], edges: [
    { from: "start", to: "input", d: "M114 36H176" }, { from: "input", to: "ask", d: "M262 66V90" }, { from: "ask", to: "show", d: "M170 139H131", label: ["예", 152, 130] },
    { from: "ask", to: "end", d: "M262 186V212", label: ["아니오", 294, 206] }, { from: "show", to: "count", d: "M69 169V212" }, { from: "count", to: "end", d: "M134 244H205" },
  ],
};
const WHY: Record<Shape, string> = {
  terminal: "단말에는 시작과 끝만 적어요. 이 말이 시작이나 끝인가요?", io: "입출력에는 주고받는 자료를 적어요. 이 말이 자료를 받거나 보여 주나요?",
  process: "처리에는 컴퓨터 안에서 하는 행동이나 계산을 적어요. 시작과 끝을 알리는 말, 자료를 받거나 보여 주는 말, 묻는 말은 다른 모양이에요.", decision: "판단에는 조건을 묻는 말을 적어요. 이 말이 묻고 있나요?",
};
function BuildChart() {
  const { pass } = useStep();
  const [at, setAt] = useState(0), [note, setNote] = useState(idle("첫 번째 말은 어떤 모양에 적을까요? 모양 아래의 뜻을 읽어 보세요."));
  const { nodes } = RIDE, done = at === nodes.length, node = nodes[Math.min(at, nodes.length - 1)];
  function put(shape: Shape) {
    if (shape !== node.shape) return setNote(again(WHY[shape]));
    setAt(at + 1);
    if (at + 1 === nodes.length) { setNote(good("놀이기구 탑승 순서도를 완성했어요! 모양만 봐도 어떤 일을 하는 곳인지 알 수 있어요.")); return pass(); }
    setNote(idle("맞아요! 순서도에 붙었어요. 다음 말은 어떤 모양일까요?"));
  }
  return <StepScreen title="말에 맞는 모양을 골라 순서도를 완성해 보세요" lead="놀이기구 입구의 컴퓨터가 할 일이에요. 여섯 칸을 하나씩 채워요." note={note}>
    <div className={styles.split}>
      <FlowMap chart={RIDE} name={`놀이기구 탑승 순서도. 여섯 칸 가운데 ${at}칸을 채웠어요`} at={done ? undefined : node.id} hidden={nodes.slice(at).map((item) => item.id)} />
      <div className={styles.pane}><p className={styles.case}><small>칸 {Math.min(at + 1, nodes.length)} / {nodes.length}</small>{done ? "완성!" : node.text.join(" ")}</p><StepChoices label="기호" items={SHAPES} value={null} disabled={done} onChange={put} /></div>
    </div>
  </StepScreen>;
}

// ---- 2. 분기 ----

const GATE: Chart = {
  height: 284, nodes: [
    ...RIDE.nodes.slice(0, 4), { id: "wait", shape: "io", x: 184, y: 216, w: 156, h: 60, text: ["대기 안내를", "보여 준다"] }, { id: "end", shape: "terminal", x: 14, y: 216, w: 110, h: 60, text: ["끝"] },
  ], edges: [
    ...RIDE.edges.slice(0, 3), { from: "ask", to: "wait", d: "M262 186V214", label: ["아니오", 294, 207] }, { from: "show", to: "end", d: "M69 169V214" }, { from: "wait", to: "end", d: "M192 246H126" },
  ],
};
const route = (height: number) => ["start", "input", "ask", height >= 150 ? "show" : "wait", "end"];
const GUESTS = [{ name: "하늘", height: 162 }, { name: "바다", height: 138 }];
function WalkChart() {
  const [step, setStep] = useState(0);
  const { round, at, solved, note, setNote, win, more } = useRounds(GUESTS, "지금은 ‘시작’에 있어요. 화살표가 가리키는 칸을 누르세요.", { label: "다음 손님", note: "새 손님이 왔어요. ‘시작’부터 다시 따라가 보세요." }, () => setStep(0));
  const path = route(round.height), here = path[step], big = round.height >= 150;
  function pick(id: string) {
    if (id === here) return setNote(again("지금 있는 칸이에요. 여기에서 나가는 화살표를 따라가세요."));
    if (id !== path[step + 1]) return setNote(again(here === "ask" && (id === "show" || id === "wait") ? `${round.name}의 키는 ${round.height}cm예요. ${big ? "150 이상이니 ‘예’" : "150보다 작으니 ‘아니오’"} 화살표를 따라가야 해요.` : "그 칸으로는 지금 갈 수 없어요. 지금 칸에서 나가는 화살표가 바로 닿는 칸을 찾으세요."));
    setStep(step + 1);
    if (id === "end") return win(at === GUESTS.length - 1 ? "같은 순서도인데 손님마다 다른 길로 갔어요. 판단에서는 두 길 가운데 한 길로만 가요." : `${round.name}, 탑승 안내를 받았어요! 이번에는 ‘예’ 길로만 지나왔어요.`);
    setNote(idle(id === "input" ? `키로 ${eul(round.height)} 입력받았어요. 다음 칸으로 가세요.` : id === "ask" ? "조건을 확인할 차례예요. 어느 화살표로 나가야 할까요?" : "안내를 보여 줬어요. 화살표를 따라 마무리하세요."));
  }
  return <StepScreen title="내가 컴퓨터가 되어 순서도를 따라가 보세요" lead="손님의 키를 보고, 컴퓨터처럼 한 칸씩 눌러서 끝까지 가요." note={note} run={more}>
    <div className={styles.split}>
      <FlowMap chart={GATE} name="놀이기구 순서도" at={here} path={path.slice(0, step + 1)} disabled={solved} onPick={pick} />
      <div className={styles.pane}><p className={styles.case}><small>손님 {at + 1} / {GUESTS.length}</small>{round.name}의 키는 {round.height}cm예요.</p><Person height={round.height} /></div>
    </div>
  </StepScreen>;
}
/** Someone beside the 150 cm line of the ride. */
const Person = ({ height }: { height: number }) => { const top = 190 - (height - 100) * 1.9; return <svg className={`${styles.stage} ${own.ruler}`} viewBox="0 0 320 200" role="img" aria-label={`키 ${height}cm, 기준선은 150cm`}>
  <path d="M0 192H320" stroke="#64748b" strokeWidth="6" /><path d="M40 95H290" stroke="#dc2626" strokeWidth="4" strokeDasharray="10 7" /><text x="286" y="86" textAnchor="end">150cm</text>
  <circle cx="130" cy={top + 17} r="17" fill="#f2c9a1" stroke="#8a5a3b" strokeWidth="3" /><path d={`M106 192V${top + 62}q0 -24 24 -24t24 24V192Z`} fill="#2f63b8" /><text x="96" y="184" textAnchor="end">{height}cm</text>
</svg>; };

function SmallestRide() {
  const [height, setHeight] = useState(168), [waited, setWaited] = useState(false);
  const settled = useSettled(waited && height === 150), path = route(height), big = height >= 150;
  const note: StepNote = settled ? good(height === 150 ? "150cm가 가장 작은 키예요! 150cm보다 작으면 ‘아니오’ 길로 가요. ‘이상’에는 150도 들어가요." : `찾았으니 자유롭게 움직여 보세요. ${height}cm는 ‘${big ? "예" : "아니오"}’ 길로 가요.`)
    : waited && height === 150 ? HOLD : !waited ? idle(height === 150 ? "150cm는 ‘예’ 길로 가요. 한 칸 더 줄이면 어떻게 되는지도 보세요." : "키를 천천히 줄이면서 길이 언제 바뀌는지 보세요.") : big ? again(`${height}cm도 탈 수 있지만, 더 작은 키가 있어요. 조금 더 줄여 보세요.`) : again(`${height}cm는 대기 안내가 나와요. 조금 더 늘려 보세요.`);
  return <StepScreen title="탑승 안내가 나오는 가장 작은 키를 찾아보세요" lead="키를 바꾸면 컴퓨터가 지나가는 길이 바로 바뀌어요." note={note}>
    <div className={styles.split}>
      <FlowMap chart={GATE} name={`키 ${height}cm는 ${big ? "예 화살표를 지나 탑승 안내로" : "아니오 화살표를 지나 대기 안내로"} 가요`} path={path} />
      <div className={styles.pane}><StepSlider label="입력한 키" value={height} min={130} max={170} unit="cm" onChange={(value) => { setHeight(value); if (value < 150) setWaited(true); }} /><p className={own.rule}>{height} ≥ 150 <Truth value={big} /></p><Person height={height} /></div>
    </div>
  </StepScreen>;
}

// ---- 3. 되돌아가는 길 ----

const GAME: Chart = {
  height: 284, nodes: [
    { id: "start", shape: "terminal", x: 4, y: 6, w: 110, h: 60, text: ["시작"] }, { id: "hand", shape: "io", x: 150, y: 6, w: 172, h: 60, text: ["서로 손을 낸다"] }, { id: "ask", shape: "decision", x: 152, y: 92, w: 168, h: 94, text: ["비겼는가?"] },
    { id: "result", shape: "io", x: 156, y: 216, w: 160, h: 60, text: ["이긴 사람을", "알려 준다"] }, { id: "end", shape: "terminal", x: 4, y: 216, w: 110, h: 60, text: ["끝"] },
  ], edges: [
    { from: "start", to: "hand", d: "M114 36H156" }, { from: "hand", to: "ask", d: "M236 66V90" }, { from: "ask", to: "hand", d: "M320 139H348V36H318", label: ["예", 334, 160] },
    { from: "ask", to: "result", d: "M236 186V214", label: ["아니오", 268, 207] }, { from: "result", to: "end", d: "M164 246H116" },
  ],
};
type Hand = "scissors" | "rock" | "paper";
const HANDS: { id: Hand; label: string }[] = [{ id: "scissors", label: "가위" }, { id: "rock", label: "바위" }, { id: "paper", label: "보" }];
const LOSES: Record<Hand, Hand> = { scissors: "paper", rock: "scissors", paper: "rock" }, handName = (hand?: Hand) => HANDS.find((item) => item.id === hand)?.label ?? "?";
function PlayUntilWon() {
  const { pass } = useStep();
  const [path, setPath] = useState(["start", "hand"]), [mine, setMine] = useState<Hand | null>(null), [games, setGames] = useState(0);
  const [note, setNote] = useState(idle("‘서로 손을 낸다’에 왔어요. 무엇을 낼지 골라 보세요."));
  const here = path.at(-1)!, draw = games <= 2, robot = mine ? draw ? mine : LOSES[mine] : undefined, done = here === "end";
  function throwHand(hand: Hand) {
    const nth = games + 1;
    setMine(hand); setGames(nth); setPath([...path, "ask"]);
    setNote(idle(nth <= 2 ? `둘 다 ${handName(hand)}! ‘비겼는가?’에 ‘예’예요. 이제 어느 칸으로 가야 할까요?` : "로봇이 졌어요! ‘비겼는가?’에 ‘아니오’예요. 어느 칸으로 가야 할까요?"));
  }
  function pick(id: string) {
    if (here === "hand") return setNote(again("먼저 옆에서 가위, 바위, 보 가운데 하나를 내세요."));
    if (id === here) return setNote(again("지금 있는 칸이에요. 여기에서 나가는 화살표를 따라가세요."));
    const right = here === "ask" ? draw ? "hand" : "result" : "end";
    if (id !== right) return setNote(again(here === "ask" && draw ? id === "start" ? "맨 처음으로 갈 필요는 없어요. ‘예’ 화살표가 닿는 칸을 보세요." : "아직 비겼는데 끝내면 이긴 사람을 알 수 없어요. ‘예’ 화살표를 따라가세요." : here === "ask" ? "이번에는 비기지 않았어요. ‘아니오’ 화살표를 따라가세요." : "이긴 사람을 알려 줬어요. 화살표를 따라 마무리하세요."));
    setPath([...path, id]);
    if (id === "hand") { setMine(null); return setNote(idle("되돌아왔어요! 손을 다시 내 보세요.")); }
    if (id === "result") return setNote(idle("내가 이겼다고 알려 줬어요. 이제 어디로 갈까요?"));
    setNote(good("승부가 날 때까지 되돌아갔어요. 앞 단계로 되돌아가는 화살표가 반복을 만들어요.")); pass();
  }
  return <StepScreen title="승부가 날 때까지 가위바위보를 해 보세요" lead="따라쟁이 로봇과 겨뤄요. 손을 낸 다음에는 컴퓨터처럼 갈 칸을 눌러요." note={note}>
    <div className={styles.split}>
      <FlowMap chart={GAME} name="가위바위보 순서도" at={here} path={path} disabled={done} onPick={pick} />
      <div className={styles.pane}><p className={own.duel}><span>나 <b>{handName(mine ?? undefined)}</b></span><span>로봇 <b>{handName(robot)}</b></span></p><StepChoices label="내가 낼 손" items={HANDS} value={mine} disabled={here !== "hand"} onChange={throwHand} /><p className={styles.monitor}><span>손을 낸 횟수 <b>{games}</b>번</span></p></div>
    </div>
  </StepScreen>;
}

type Target = "zero" | "jump" | "count";
const TARGETS: { id: Target; label: string }[] = [{ id: "count", label: "횟수에 1 더하기" }, { id: "zero", label: "횟수를 0으로" }, { id: "jump", label: "줄 한 번 넘기" }];
const BACK: Record<Target, string> = { zero: "M352 233H386V10H160V20", jump: "M352 233H386V52H338", count: "M352 233H386V139H338" };
const rope = (target: Target | null): Chart => ({
  width: 400, height: 288, nodes: [
    { id: "start", shape: "terminal", x: 4, y: 22, w: 78, h: 60, text: ["시작"] }, { id: "zero", shape: "process", x: 106, y: 22, w: 108, h: 60, text: ["횟수를", "0으로"] }, { id: "jump", shape: "process", x: 238, y: 22, w: 98, h: 60, text: ["줄 한 번", "넘기"] },
    { id: "count", shape: "process", x: 238, y: 109, w: 98, h: 60, text: ["횟수에", "1 더하기"] }, { id: "ask", shape: "decision", x: 222, y: 192, w: 130, h: 82, text: ["횟수가", "3인가?"] }, { id: "end", shape: "terminal", x: 60, y: 203, w: 96, h: 60, text: ["끝"] },
  ], edges: [
    { from: "start", to: "zero", d: "M82 52H104" }, { from: "zero", to: "jump", d: "M214 52H236" }, { from: "jump", to: "count", d: "M287 82V107" }, { from: "count", to: "ask", d: "M287 169V190" }, { from: "ask", to: "end", d: "M222 233H158", label: ["예", 190, 224] },
    ...target ? [{ from: "ask", to: target, d: BACK[target], loose: true, label: ["아니오", 370, 264] as [string, number, number] }] : [],
  ],
});
/** Runs the rope chart by hand: every node visited, cut off when it is clear it never ends. */
function runRope(target: Target) {
  const steps = [{ id: "start", jumps: 0, count: "?" }], add = (id: string, jumps: number, count: number) => steps.push({ id, jumps, count: String(count) });
  let count = 0, jumps = 0, at = "zero";
  while (at !== "end" && steps.length < 14) {
    if (at === "zero") { count = 0; add(at, jumps, count); at = "jump"; } else if (at === "jump") { jumps++; add(at, jumps, count); at = "count"; }
    else if (at === "count") { count++; add(at, jumps, count); at = "ask"; } else { add(at, jumps, count); at = count === 3 ? "end" : target; }
  }
  if (at === "end") add("end", jumps, count);
  return steps;
}
function JoinArrow() {
  const { pass } = useStep();
  const [target, setTarget] = useState<Target | null>(null), [ran, setRan] = useState(false), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("‘아니오’일 때 되돌아갈 칸을 골라 화살표를 이어 보세요."));
  const { t, running, run, reset } = useRun(), steps = target ? runRope(target) : [], at = ran && steps.length ? Math.min(steps.length - 1, Math.floor(t)) : -1, now = steps[at];
  function start() {
    setRan(true); setNote(idle("화살표를 따라 실행해요. 넘은 줄과 횟수를 잘 보세요."));
    run(steps.length, 3900, () => {
      if (target !== "jump") return setNote(again(target === "zero" ? "돌아갈 때마다 횟수가 0이 되어 3이 될 수 없어요. 끝나지 않아서 멈췄어요." : "횟수는 3인데 줄은 한 번만 넘었어요! 줄넘기를 건너뛰고 세기만 했어요."));
      setDone(true); setNote(good("줄을 딱 3번 넘고 끝났어요! 어디로 되돌아가는지에 따라 되풀이하는 일이 달라져요.")); pass();
    });
  }
  return <StepScreen title="되돌아갈 화살표를 이어 줄을 3번 넘어 보세요" lead="줄넘기 로봇의 순서도예요. ‘아니오’ 화살표가 갈 곳이 비어 있어요." note={note} run={done ? undefined : { label: "실행하기", disabled: running || !target, onClick: start }}>
    <div className={styles.split}>
      <FlowMap chart={rope(target)} name={`줄넘기 순서도. 아니오 화살표는 ${target ? `‘${TARGETS.find((item) => item.id === target)!.label}’ 칸으로 이어졌어요` : "아직 이어지지 않았어요"}`} at={now?.id} path={steps.slice(0, at + 1).map((item) => item.id)} />
      <div className={styles.pane}><p className={own.duel}><span>넘은 줄 <b>{now?.jumps ?? 0}</b></span><span>횟수 <b>{now?.count ?? "?"}</b></span></p>
        <StepChoices label="‘아니오’ 화살표가 갈 칸" items={TARGETS} value={target} disabled={running || done} onChange={(id) => { if (id === target) return; reset(); setRan(false); setTarget(id); setNote(idle("화살표를 이었어요. 실행해 보세요.")); }} /></div>
    </div>
  </StepScreen>;
}

export const FLOWCHART_STEPS: Record<string, ComponentType[]> = {
  symbols: [BuildChart],
  branches: [WalkChart, SmallestRide],
  loop: [PlayUntilWon, JoinArrow],
};
