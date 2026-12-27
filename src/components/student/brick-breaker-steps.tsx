"use client";

import { useRef, useState, type ComponentType, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { StepChoices, StepScreen, Stepper, Truth, again, good, idle, iga, useRounds, useRun, useStep, type StepNote } from "./concept-step-screen";
import styles from "./concept-steps.module.css";
import own from "./brick-breaker-steps.module.css";

// Activities of the brick-breaker lesson, in an arcade: keep the score, read the field's coordinates, judge a touch, and win.
// They never show Entry blocks, because the check questions are assembled from blocks, nor the numbers a mission or the quiz asks about. See PRD §4.1.5.

const field = `${styles.stage} ${own.field}`;
const COLORS = ["#f87171", "#fbbf24", "#34d399", "#60a5fa", "#c084fc", "#f472b6"];
const Brick = ({ x, y, color = COLORS[0], gone }: { x: number; y: number; color?: string; gone?: boolean }) => <rect x={x - 30} y={y - 13} width="60" height="26" rx="6" fill={gone ? "none" : color} stroke={gone ? "#475a88" : "#fff"} strokeWidth="2.5" strokeDasharray={gone ? "5 5" : undefined} />;
const Ball = ({ x, y, on }: { x: number; y: number; on?: boolean }) => <circle cx={x} cy={y} r="14" fill={on ? "#fde047" : "#fff"} stroke="#8fa3cf" strokeWidth="2.5" />;
const Bar = ({ x, y }: { x: number; y: number }) => <rect x={x - 45} y={y - 8} width="90" height="16" rx="8" fill="#ef4444" stroke="#fff" strokeWidth="2.5" />;
const Score = ({ value, label = "점수" }: { value: number | string; label?: string }) => <div className={own.board}><span>{label}</span><b>{value}</b></div>;

// ---- 1. 변수 ----

type Act = "zero" | "add" | "keep";
const ACTS: { id: Act; label: string }[] = [{ id: "keep", label: "그대로 두기" }, { id: "add", label: "5만큼 더하기" }, { id: "zero", label: "0으로 정하기" }];
const EVENTS: { text: string; answer: Act; why: Partial<Record<Act, string>>; told: string }[] = [
  { text: "게임이 시작됐어요.", answer: "zero", why: { add: "아직 벽돌을 깨지 않았어요. 먼저 점수판을 처음 값으로 맞춰 주세요.", keep: "점수가 정해지지 않았어요. 게임을 시작할 때의 점수부터 정해 주세요." }, told: "0점에서 시작해요." },
  { text: "공이 벽돌을 깼어요!", answer: "add", why: { zero: "벽돌을 깼는데 점수가 사라지면 속상해요. 점수를 올려 주세요.", keep: "벽돌을 깼으니 점수가 달라져야 해요." }, told: "0에 5를 더해 5를 기억해요." },
  { text: "공이 옆쪽 벽에 맞고 튕겼어요.", answer: "keep", why: { zero: "벽에 튕겨도 지금까지의 점수는 남아 있어야 해요.", add: "점수는 벽돌을 깰 때만 올라요. 이번에는 벽에 맞았어요." }, told: "5를 그대로 기억하고 있어요." },
  { text: "공이 벽돌을 또 깼어요!", answer: "add", why: { zero: "지금까지 모은 5점이 사라져요. 5점에 이어서 올려 주세요.", keep: "벽돌을 깼으니 점수가 달라져야 해요." }, told: "기억하던 5에 5를 더해 10이 됐어요." },
  { text: "게임이 끝나고, 새 게임을 시작해요.", answer: "zero", why: { add: "새 게임인데 지난 점수가 남아 있어요. 처음 값으로 되돌려 주세요.", keep: "새 게임인데 지난 점수 10이 남아 있어요. 처음 값으로 되돌려 주세요." }, told: "" },
];
function KeepScore() {
  const { pass } = useStep();
  const [at, setAt] = useState(0), [score, setScore] = useState<number | null>(null), [log, setLog] = useState<string[]>([]);
  const [note, setNote] = useState(idle("무슨 일이 생겼는지 읽고, 점수를 어떻게 할지 골라 보세요."));
  const done = at === EVENTS.length, event = EVENTS[Math.min(at, EVENTS.length - 1)];
  function act(id: Act) {
    if (id !== event.answer) return setNote(again(event.why[id]!));
    const next = id === "zero" ? 0 : id === "add" ? (score ?? 0) + 5 : score!;
    setScore(next); setLog([...log, `${next}점`]); setAt(at + 1);
    if (at + 1 === EVENTS.length) { setNote(good("점수판처럼 값을 기억하고, 바꾸고, 다시 정할 수 있는 것이 변수예요.")); return pass(); }
    setNote(idle(`${event.told} 다음 일이 생겼어요.`));
  }
  return <StepScreen title="점수판이 되어 점수를 기억해 보세요" lead="게임에서 생긴 일을 듣고, 점수를 어떻게 할지 정해요. 다섯 번이에요." note={note}>
    <div className={styles.split}>
      <div className={styles.pane}><Score value={score ?? "?"} />{log.length > 0 && <ol className={own.log} aria-label="지금까지의 점수">{log.map((item, i) => <li key={i}>{item}</li>)}</ol>}</div>
      <div className={styles.pane}><p className={styles.case}><small>생긴 일 {Math.min(at + 1, EVENTS.length)} / {EVENTS.length}</small>{event.text}</p><StepChoices label="점수를 어떻게 할까요?" items={ACTS} value={null} disabled={done} onChange={act} /></div>
    </div>
  </StepScreen>;
}

// ---- 2. 좌표 ----

type Point = { x: number; y: number };
const ARROWS: Record<string, Point> = { ArrowLeft: { x: -20, y: 0 }, ArrowRight: { x: 20, y: 0 }, ArrowUp: { x: 0, y: 20 }, ArrowDown: { x: 0, y: -20 } };
/** Entry's stage in Entry's own numbers (x -240 to 240, y -135 to 135). Screen y runs down, so pictures draw at -y. `onDrop` is a click, a tap or Enter. */
function Field({ name, at, inset = 0, disabled, onMove, onDrop, children }: { name: string; at: Point; inset?: number; disabled?: boolean; onMove: (point: Point) => void; onDrop?: (point: Point) => void; children: ReactNode }) {
  const inside = (x: number, y: number) => ({ x: Math.round(Math.max(inset - 240, Math.min(240 - inset, x))), y: Math.round(Math.max(inset - 135, Math.min(135 - inset, y))) });
  const spot = (event: PointerEvent<SVGSVGElement> | MouseEvent<SVGSVGElement>) => { const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(event.currentTarget.getScreenCTM()!.inverse()); return inside(p.x, -p.y); };
  const follow = (event: PointerEvent<SVGSVGElement>) => { if (!disabled) onMove(spot(event)); };
  function press(event: KeyboardEvent<SVGSVGElement>) {
    const step = ARROWS[event.key];
    if (disabled || !step && !(onDrop && (event.key === "Enter" || event.key === " "))) return;
    event.preventDefault();
    if (step) onMove(inside(at.x + step.x, at.y + step.y)); else onDrop!(at);
  }
  return <svg className={`${field} ${own.play}`} viewBox="-240 -135 480 270" role="application" aria-label={name} aria-disabled={disabled || undefined} tabIndex={0} onPointerMove={follow} onPointerDown={follow} onClick={(event) => { if (!disabled) onDrop?.(spot(event)); }} onKeyDown={press}>
    <path className={own.axis} d="M-240 0H240M0-135V135" />
    {[-200, -100, 100, 200].map((n) => <g key={n}><path className={own.axis} d={`M${n} -5V5`} /><text x={n} y="24" textAnchor="middle">{n}</text></g>)}
    {[-100, 100].map((n) => <g key={n}><path className={own.axis} d={`M-5 ${-n}H5`} /><text x="12" y={-n + (n < 0 ? -6 : 6)}>{n}</text></g>)}
    <text x="222" y="-20">x</text><text x="-18" y="-116">y</text>
    {children}
  </svg>;
}

const SPOTS: (Point & { yes: string })[] = [
  { x: 100, y: 50, yes: "맞아요! x는 오른쪽으로 100, y는 위로 50인 자리예요." },
  { x: -150, y: 50, yes: "맞아요! x가 음수면 가운데의 왼쪽이에요." },
  { x: 150, y: -100, yes: "맞아요! y가 음수면 가운데의 아래쪽이에요. x는 가로, y는 세로 위치예요." },
];
const near = (a: number, b: number) => Math.abs(a - b) <= 20;
function ReadPoint() {
  const [at, setAt] = useState<Point>({ x: 0, y: 0 }), [placed, setPlaced] = useState<Point | null>(null);
  const { round, at: step, solved, note, setNote, win, more } = useRounds(SPOTS, "눈금을 보고 자리를 찾은 다음, 무대를 눌러 벽돌을 놓아요.", { label: "다음 벽돌", note: "이번 좌표는 가운데에서 어느 쪽일까요?" }, () => { setAt({ x: 0, y: 0 }); setPlaced(null); });
  function drop(p: Point) {
    setAt(p); setPlaced(p);
    if (near(p.x, round.x) && near(p.y, round.y)) return win(round.yes);
    const here = `x: ${p.x}, y: ${p.y}에 놓았어요.`;
    setNote(again(near(p.x, round.y) && near(p.y, round.x) ? `${here} x와 y가 서로 바뀌었어요. x가 가로예요.` : p.x * round.x <= 0 ? `${here} x가 ${round.x}이면 가운데에서 ${round.x < 0 ? "왼쪽" : "오른쪽"}이에요.` : p.y * round.y <= 0 ? `${here} y가 ${round.y}이면 가운데에서 ${round.y < 0 ? "아래쪽" : "위쪽"}이에요.`
      : !near(p.x, round.x) ? `${here} 가로 눈금을 보고 ${p.x < round.x ? "오른쪽" : "왼쪽"}으로 더 옮겨 보세요.` : `${here} 세로 눈금을 보고 ${p.y < round.y ? "위" : "아래"}로 더 옮겨 보세요.`));
  }
  return <StepScreen title="좌표를 읽고 벽돌을 놓아 보세요" lead="무대에서 자리를 골라 눌러요. 키보드로는 방향키로 옮기고 Enter로 놓아요." note={note} run={more}>
    <div className={styles.split}>
      <Field name="무대. 방향키로 벽돌을 20씩 옮기고 Enter로 놓으세요." at={at} inset={20} disabled={solved} onMove={setAt} onDrop={drop}>
        <g opacity={solved ? 1 : .65}><Brick x={at.x} y={-at.y} color={COLORS[step + 1]} /></g>{placed && <circle cx={placed.x} cy={-placed.y} r="5" fill={solved ? "#17203a" : "#fde047"} />}
      </Field>
      <div className={styles.pane}><p className={styles.case}><small>벽돌 {step + 1} / {SPOTS.length}</small>x: {round.x}, y: {round.y}</p></div>
    </div>
  </StepScreen>;
}

const STARS = [-160, 60, 180], FLOOR = -110;
function CatchStars() {
  const { pass } = useStep();
  const [mouse, setMouse] = useState<Point>({ x: 0, y: 0 }), [caught, setCaught] = useState(0);
  const [note, setNote] = useState(idle("막대가 마우스의 무엇을 따라가는지 보면서 별 밑으로 옮겨 보세요."));
  const { t, running, run, reset } = useRun(), done = caught === STARS.length, star = STARS[Math.min(caught, STARS.length - 1)];
  function drop(p: Point) {
    if (running) return;
    setMouse(p); setNote(idle("별이 떨어져요!"));
    run(1, 700, () => {
      if (Math.abs(p.x - star) > 40) return setNote(again(`별은 x: ${star}에 떨어졌는데 막대는 x: ${p.x}에 있었어요. ${p.x < star ? "오른쪽" : "왼쪽"}으로 옮겨 보세요.`));
      setCaught(caught + 1);
      if (caught + 1 === STARS.length) { setNote(good(`별을 모두 받았어요! 마우스를 위아래로 움직여도 막대의 높이는 ${FLOOR} 그대로였어요.`)); return pass(); }
      reset(); setNote(idle("받았어요! 다음 별 밑으로 옮겨 보세요."));
    });
  }
  return <StepScreen title="막대를 옮겨 떨어지는 별을 받아 보세요" lead="막대를 별 밑에 두고 무대를 누르면 별이 떨어져요. 방향키와 Enter로도 할 수 있어요." note={note} waiting={running}>
    <div className={styles.split}>
      <Field name="무대. 방향키로 막대를 옮기고 Enter로 별을 떨어뜨리세요." at={mouse} inset={45} disabled={running || done} onMove={setMouse} onDrop={drop}>
        <path d={`M${mouse.x} ${-mouse.y}V${-FLOOR}`} stroke="#8fa3cf" strokeWidth="2" strokeDasharray="6 6" /><circle cx={mouse.x} cy={-mouse.y} r="8" fill="#60a5fa" />
        <Bar x={mouse.x} y={-FLOOR} />
        {!done && <g transform={`translate(${star} ${-100 + t * 200})`}><path className={styles.star} transform="scale(1.7)" d="M0 -11L3 -4L11 -3L5 2L7 10L0 6L-7 10L-5 2L-11 -3L-3 -4Z" />{!running && <text x={star > 100 ? -24 : 24} y="7" textAnchor={star > 100 ? "end" : "start"}>x: {star}</text>}</g>}
      </Field>
      <div className={styles.pane}>
        <p className={styles.monitor}><span>마우스 x <b>{mouse.x}</b></span><span>마우스 y <b>{mouse.y}</b></span><span>막대 x <b>{mouse.x}</b></span><span>막대 y <b>{FLOOR}</b></span></p>
        <Score label="받은 별" value={`${caught} / ${STARS.length}`} />
      </div>
    </div>
  </StepScreen>;
}

// ---- 3. 닿았는가 ----

const TOUCHES: { ask: string; ball: Point; bar: Point; answer: boolean; why: string; yes: string }[] = [
  { ask: "막대에 닿았는가?", ball: { x: 196, y: 150 }, bar: { x: 190, y: 172 }, answer: true, why: "공과 막대가 맞닿아 있어요. 사이에 틈이 있는지 다시 보세요.", yes: "참이에요! 참일 때만 ‘만일’ 안쪽의 일을 해요. 그래서 공이 튕겨요." },
  { ask: "막대에 닿았는가?", ball: { x: 262, y: 112 }, bar: { x: 150, y: 172 }, answer: false, why: "공이 아직 막대에서 떨어져 있어요.", yes: "거짓이에요! 거짓이면 ‘만일’ 안쪽은 건너뛰어요. 공은 가던 대로 가요." },
  { ask: "막대에 닿았는가?", ball: { x: 130, y: 72 }, bar: { x: 250, y: 172 }, answer: false, why: "공이 닿은 것은 벽돌이에요. 질문은 무엇에 닿았는지 물었나요?", yes: "거짓이에요! 벽돌에 닿았지만, 물어본 것은 막대니까요. 무엇에 닿았는지까지 봐요." },
];
function JudgeTouch() {
  const [picked, setPicked] = useState<string | null>(null);
  const { round, at, solved, note, setNote, win, more } = useRounds(TOUCHES, "그림을 보고 질문에 참이나 거짓으로 답해 보세요.", { label: "다음 장면", note: "이번 장면은 어떨까요?" }, () => setPicked(null));
  return <StepScreen title="심판이 되어 참과 거짓을 가려 보세요" lead="컴퓨터는 ‘닿았는가?’에 참이나 거짓으로만 답해요. 내가 대신 답해 보세요." note={note} run={more}>
    <div className={styles.split}>
      <svg className={field} viewBox="0 0 380 210" role="img" aria-label={["공이 막대 바로 위에 붙어 있어요", "공이 막대에서 멀리 떨어져 있어요", "공이 벽돌에 붙어 있고 막대에서는 떨어져 있어요"][at]}>
        {[70, 130, 190, 250, 310].map((x, i) => <Brick key={x} x={x} y={44} color={COLORS[i]} />)}<Bar x={round.bar.x} y={round.bar.y} /><Ball x={round.ball.x} y={round.ball.y} on={solved && round.answer} />
      </svg>
      <div className={styles.pane}>
        <p className={styles.case}><small>장면 {at + 1} / {TOUCHES.length}</small><span>공이 {round.ask} <Truth value={solved ? round.answer : null} /></span></p>
        <StepChoices label="내 판단" items={[{ id: "true", label: "참" }, { id: "false", label: "거짓" }]} value={picked} disabled={solved} onChange={(id) => { setPicked(id); if ((id === "true") === round.answer) win(round.yes); else setNote(again(round.why)); }} />
      </div>
    </div>
  </StepScreen>;
}

type Wall = "up" | "left" | "right" | "down";
const WALLS: { id: Wall; label: string }[] = [{ id: "up", label: "위쪽 벽" }, { id: "left", label: "왼쪽 벽" }, { id: "right", label: "오른쪽 벽" }, { id: "down", label: "아래쪽 벽" }];
function TouchWalls() {
  const { pass } = useStep();
  const [ball, setBall] = useState<Point>({ x: 0, y: 0 }), [seen, setSeen] = useState<Wall[]>([]);
  // Pointer moves can arrive faster than React renders, so the walls already touched are kept in a ref.
  const touched = useRef<Wall[]>([]);
  const wall: Wall | null = ball.y <= -110 ? "down" : ball.y >= 110 ? "up" : ball.x <= -215 ? "left" : ball.x >= 215 ? "right" : null, down = wall === "down", done = seen.length === 4;
  function move(p: Point) {
    setBall(p);
    const hit = ([["down", p.y <= -110], ["up", p.y >= 110], ["left", p.x <= -215], ["right", p.x >= 215]] as [Wall, boolean][]).filter(([id, yes]) => yes && !touched.current.includes(id)).map(([id]) => id);
    if (!hit.length) return;
    touched.current = [...touched.current, ...hit];
    setSeen(touched.current); if (touched.current.length === 4) pass();
  }
  const note: StepNote = done ? good("네 벽 가운데 아래쪽 벽에서만 참이었어요. 게임을 끝낼 때를 이렇게 알아내요.") : down ? idle("참이 됐어요! 막대가 공을 놓치면 이렇게 돼요. 다른 벽에도 대 보세요.") : wall ? again(`${WALLS.find((item) => item.id === wall)!.label}은 아래쪽 벽이 아니라서 거짓이에요.`) : idle("공을 옮기거나 벽 쪽을 눌러 보면서 참과 거짓이 언제 바뀌는지 보세요.");
  return <StepScreen title="공을 네 벽에 모두 대 보세요" lead="무대 위에서 마우스나 손가락, 방향키로 공을 움직여요. 어느 벽에서 참이 될까요?" note={note}>
    <div className={styles.split}>
      <Field name="무대. 방향키로 공을 움직여 벽에 대 보세요." at={ball} inset={14} onMove={move}>
        <path d="M-240 131H240" stroke="#ef4444" strokeWidth="8" /><text x="-226" y="112">아래쪽 벽</text><Ball x={ball.x} y={-ball.y} on={down} />
      </Field>
      <div className={styles.pane}><p className={own.rule}>공이 아래쪽 벽에 닿았는가? <Truth value={down} /></p><ul className={styles.goals}>{WALLS.map((item) => <li key={item.id} data-done={seen.includes(item.id) ? "" : undefined}>{item.label}</li>)}</ul></div>
    </div>
  </StepScreen>;
}

// ---- 4. 숨기기와 승리 ----

type Idea = "none" | "fast" | "ball" | "brick";
const IDEAS: { id: Idea; label: string }[] = [{ id: "fast", label: "공을 더 빠르게 하기" }, { id: "ball", label: "공 숨기기" }, { id: "brick", label: "벽돌 숨기기" }];
const LOOKS = 5, COUNTS: Record<Idea, number> = { none: LOOKS, fast: 3, ball: 1, brick: 1 };
function HideBricks() {
  const { pass } = useStep();
  const [idea, setIdea] = useState<Idea>("none"), [ran, setRan] = useState(false), [tried, setTried] = useState(false), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("먼저 그대로 시작해서 점수가 몇 점 오르는지 보세요."));
  const { t, running, run, reset } = useRun();
  const looks = ran ? Math.floor(t) : 0, score = Math.min(looks, COUNTS[idea]), touching = ran && looks > 0 && looks <= COUNTS[idea], after = ran && looks >= 1;
  function start() {
    setRan(true); setNote(idle("공이 벽돌에 닿은 동안 컴퓨터가 여러 번 확인해요."));
    run(LOOKS, 2200, () => {
      setTried(true);
      if (idea === "brick") { setDone(true); setNote(good("딱 1점! 숨긴 벽돌에는 더 이상 닿지 않아서 점수도 그만 올라요.")); return pass(); }
      setNote(again(idea === "none" ? "벽돌은 하나인데 5점이나 올랐어요! 닿아 있는 동안 확인할 때마다 올랐어요. 무엇을 하면 될까요?" : idea === "fast" ? "빨리 지나가도 닿은 동안 여러 번 확인해서 3점이 올랐어요. 닿은 벽돌에 다시 닿지 않게 할 방법을 골라 보세요." : "1점만 올랐지만 공이 사라져서 게임을 이어 갈 수 없어요."));
    });
  }
  return <StepScreen title="벽돌 하나에 딱 1점만 오르게 해 보세요" lead="컴퓨터는 공이 벽돌에 닿았는지 쉬지 않고 확인하고, 닿았으면 1점을 올려요." note={note} run={done ? undefined : { label: "시작하기", disabled: running, onClick: start }}>
    <div className={styles.split}>
      <svg className={field} viewBox="0 0 380 210" role="img" aria-label={`점수 ${score}점. ${after && idea === "brick" ? "벽돌이 숨었어요" : after && idea === "ball" ? "공이 사라졌어요" : "벽돌이 그대로 있어요"}`}>
        <Brick x={190} y={62} gone={after && idea === "brick"} />{!(after && idea === "ball") && <Ball x={190} y={touching ? 89 : ran && looks > COUNTS[idea] ? 134 : 140} on={touching} />}<Bar x={190} y={184} />
        {touching && <text x="266" y="70">닿음! +1</text>}
      </svg>
      <div className={styles.pane}><Score value={score} />{tried && <StepChoices label="닿은 다음에 할 일" items={IDEAS} value={idea === "none" ? null : idea} disabled={running || done} onChange={(id) => { reset(); setRan(false); setIdea(id); setNote(idle("골랐어요. 다시 시작해 보세요.")); }} />}</div>
    </div>
  </StepScreen>;
}

const ALL = 6;
function WinWhen() {
  const { pass } = useStep();
  const [goal, setGoal] = useState(3), [ran, setRan] = useState(false), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("벽돌이 몇 개인지 세어 보고 목표 개수를 정해 보세요."));
  const { t, running, run, reset } = useRun();
  const score = ran ? Math.min(Math.floor(t), goal, ALL) : 0, won = ran && score === goal;
  function start() {
    setRan(true); setNote(idle("벽돌을 하나 깰 때마다 점수와 목표 개수를 비교해요."));
    const steps = Math.min(goal, ALL);
    run(steps, steps * 450, () => {
      if (goal !== ALL) return setNote(again(goal < ALL ? `벽돌이 ${ALL - goal}개나 남았는데 벌써 승리했어요. 목표 개수가 너무 작아요.` : `벽돌을 다 깨서 ${ALL}점인데 ‘승리!’가 안 나와요. 점수가 ${iga(goal)} 될 수 있을까요?`));
      setDone(true); setNote(good("마지막 벽돌을 깨는 순간 점수와 목표 개수가 같아져서 승리했어요!")); pass();
    });
  }
  return <StepScreen title="벽돌을 다 깼을 때 ‘승리!’가 나오게 해 보세요" lead="벽돌 하나에 1점이에요. 점수가 목표 개수와 같아지면 ‘승리!’가 나와요." note={note} run={done ? undefined : { label: "벽돌 깨기 시작", disabled: running, onClick: start }}>
    <div className={styles.split}>
      <svg className={field} viewBox="0 0 380 210" role="img" aria-label={`벽돌 ${ALL}개 가운데 ${score}개를 깼어요${won ? ". 승리!가 나왔어요" : ""}`}>
        {Array.from({ length: ALL }, (_, i) => <Brick key={i} x={100 + i % 3 * 90} y={44 + Math.floor(i / 3) * 42} color={COLORS[i]} gone={i < score} />)}<Bar x={190} y={186} />
        {won && <text x="190" y="152" textAnchor="middle" style={{ fontSize: 32, fill: "#fde047" }}>승리!</text>}
      </svg>
      <div className={styles.pane}><p className={own.rule}>점수 {score} = 목표 개수 {goal} <Truth value={ran ? won : null} /></p><Stepper label="목표 개수" value={goal} min={1} max={9} unit="개" disabled={running || done} onChange={(value) => { reset(); setRan(false); setGoal(value); setNote(idle("목표 개수를 바꿨어요. 다시 해 보세요.")); }} /></div>
    </div>
  </StepScreen>;
}

export const BRICK_STEPS: Record<string, ComponentType[]> = {
  bc0: [KeepScore],
  bc1: [ReadPoint, CatchStars],
  bc2: [JudgeTouch, TouchWalls],
  bc3: [HideBricks, WinWhen],
};
