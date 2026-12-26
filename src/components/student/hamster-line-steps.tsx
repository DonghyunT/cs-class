"use client";

import { useState, type ComponentType } from "react";
import { HOLD, StepBlock, StepChoices, StepScreen, StepSlider, StepValue, Stepper, Truth, again, eun, good, idle, useRounds, useRun, useSettled, useStep } from "./concept-step-screen";
import { Robot } from "./hamster-parts";
import styles from "./concept-steps.module.css";
import own from "./hamster-steps.module.css";

// Activities of the line-following lesson, on a treasure map: a hidden line, treasures that move, and a robot that keeps to the edge.
// They never use the sensor values, wheel speeds or blocks that a mission, a check question or the quiz asks about. See PRD §4.1.8.

const map = `${styles.stage} ${own.track}`;
const Chest = ({ x, y, open }: { x: number; y: number; open?: boolean }) => <g transform={`translate(${x} ${y})`}><rect x="-17" y="-6" width="34" height="20" rx="3" fill="#b45309" stroke="#6b3410" strokeWidth="2.5" /><path d={open ? "M-17 -8L-13 -26H21L17 -8Z" : "M-17 -6q0 -14 17 -14t17 14z"} fill="#d97706" stroke="#6b3410" strokeWidth="2.5" strokeLinejoin="round" /><circle cy="3" r="4" fill="#fde047" stroke="#6b3410" strokeWidth="1.500" />{open && <path d="M-8 -12l2 -8M0 -12v-10M8 -12l-2 -8" stroke="#facc15" strokeWidth="3" strokeLinecap="round" />}</g>;

// ---- 1. 바닥 센서 ----

const HIDDEN = 27, SPOTS = 40;
/** What the floor sensor reads: the hidden line soaks up the light, so the number drops near it. */
const floor = (place: number) => Math.round(90 - 78 * Math.exp(-(((place - HIDDEN) / 2.6) ** 2)));
function HiddenLine() {
  const { pass } = useStep();
  const [place, setPlace] = useState(4), [seen, setSeen] = useState<number[]>([4]), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("막대로 로봇을 움직이면, 지나간 곳의 센서 값이 그래프에 남아요."));
  const x = (n: number) => 30 + n * 8;
  function check() {
    const value = floor(place);
    if (Math.abs(place - HIDDEN) > 1) return setNote(again(value > 80 ? `여기 값은 ${value}, 빛이 많이 되돌아오는 흰 바탕이에요. 값이 뚝 떨어지는 곳을 찾아보세요.` : `여기 값은 ${value}, 선에 가까워요! 값이 가장 작은 곳까지 조금 더 움직여 보세요.`));
    setDone(true); setNote(good(`불을 켜니 검은 선이에요! 검은색은 센서가 쏜 빛을 흡수해서 되돌아오는 빛이 적어요. 그래서 값이 ${value}까지 작아졌어요.`)); pass();
  }
  return <StepScreen title="깜깜한 방에서 검은 선을 찾아보세요" lead="우리 눈에는 안 보여도, 바닥 센서는 스스로 쏜 빛으로 바닥을 알아봐요. 센서 값을 살펴보세요." note={note} run={done ? undefined : { label: "여기서 불 켜기", onClick: check }}>
    <div className={styles.split}>
      <svg className={map} viewBox="0 0 380 260" role="img" aria-label={`로봇 바닥 센서 값 ${floor(place)}${done ? ". 검은 선이 드러났어요" : ""}`}>
        <rect x="18" y="26" width="344" height="92" rx="12" fill={done ? "#fff" : "#26364d"} stroke="#64748b" strokeWidth="3" />
        {done && <path d={`M${x(HIDDEN)} 26V118`} stroke="#1f2937" strokeWidth="26" />}
        {!done && <><clipPath id="dark-room"><rect x="20" y="28" width="340" height="88" rx="11" /></clipPath><circle cx={x(place)} cy="72" r="34" fill="#475a75" clipPath="url(#dark-room)" /></>}
        <Robot x={x(place)} y={72} turn={0} size={1.1} led={done ? "#facc15" : undefined} />
        <path d="M30 238H350" stroke="#a08b58" strokeWidth="2" /><text x="30" y="142" fontSize="14" fontWeight="700" fill="#5b4a22">센서 값</text>
        {seen.map((n) => <rect key={n} x={x(n) - 3} y={238 - floor(n)} width="6" height={floor(n)} rx="2" fill={n === place ? "#d9602b" : "#0f766e"} />)}
      </svg>
      <div className={styles.pane}>
        <StepBlock kind="hardware">왼쪽 바닥 센서 <StepValue>{floor(place)}</StepValue></StepBlock>
        <StepSlider label="로봇의 자리" value={place} min={0} max={SPOTS} disabled={done} onChange={(value) => { setPlace(value); setSeen((all) => all.includes(value) ? all : [...all, value]); setNote(idle(floor(value) < 80 ? "값이 달라졌어요. 이 근처를 천천히 살펴보세요." : "이곳은 값이 커요. 계속 움직여 보세요.")); }} />
      </div>
    </div>
  </StepScreen>;
}

// ---- 2. 기준값 ----

const PLACES = [{ value: 8, line: true }, { value: 58, line: false }, { value: 17, line: true }, { value: 71, line: false }, { value: 46, line: false }, { value: 13, line: true }];
function SetTheBar() {
  const [bar, setBar] = useState(5), [touched, setTouched] = useState(false);
  const wrong = PLACES.filter((item) => item.value < bar !== item.line), right = !wrong.length, settled = useSettled(right);
  const note = !touched ? idle("막대를 움직이면 여섯 곳을 바로 다시 판단해요.") : right ? !settled ? HOLD : good("여섯 곳을 모두 맞혔어요! 선의 값과 바탕의 값 중간쯤이면 값이 조금 흔들려도 안전해요.")
    : settled ? idle(`기준값 ${bar}에서는 ${wrong.length}곳이 틀려요. 두 무리의 중간쯤이 가장 안전해요.`) : again(wrong[0].line ? `${eun(wrong[0].value)} 검은 선인데 바탕으로 봤어요. 기준값이 너무 작아요.` : `${eun(wrong[0].value)} 흰 바탕인데 선으로 봤어요. 기준값이 너무 커요.`);
  return <StepScreen title="여섯 곳을 모두 맞히는 기준값을 정해 보세요" lead="‘센서 값 < 기준값’이 참이면 선 위로 판단해요. 막대로 기준값을 움직여요." note={note}>
    <div className={styles.wide}>
      <StepSlider label="기준값" value={bar} min={0} max={90} onChange={(value) => { setTouched(true); setBar(value); }} />
      <div className={styles.cards}>{PLACES.map((item) => { const yes = item.value < bar; return <div key={item.value} data-wrong={yes !== item.line ? "" : undefined}>
        <svg viewBox="0 0 90 60" aria-hidden="true"><rect x="4" y="4" width="82" height="52" rx="8" fill="#fff" stroke="#cdbb8c" strokeWidth="2.5" />{item.line && <path d="M4 30H86" stroke="#1f2937" strokeWidth="20" />}<circle cx="45" cy="30" r="9" fill="#ef4444" stroke="#fff" strokeWidth="3" /></svg>
        <strong>{item.value} &lt; {bar}</strong><Truth value={yes} /><small>{yes ? "선 위로 판단" : "바탕으로 판단"}</small>
      </div>; })}</div>
    </div>
  </StepScreen>;
}

// ---- 3. 기다리기 ----

const cell = (n: number) => 46 + n * 34;
const Lane = ({ y, at, treasure, hidden, found }: { y: number; at: number; treasure: number; hidden?: boolean; found?: boolean }) => <g>
  <path d={`M30 ${y}H362`} stroke="#1f2937" strokeWidth="13" strokeLinecap="round" />
  {hidden ? <text x={cell(treasure) + 46} y={y - 18} textAnchor="middle" fontSize="20" fontWeight="800" fill="#92580a">?</text> : <Chest x={cell(treasure) + 46} y={y - 6} open={found} />}
  <Robot x={cell(at)} y={y} size={.95} led={found ? "#facc15" : undefined} />
</g>;
const FAR = 4;
function StopAtTreasure() {
  const { pass } = useStep();
  const [seconds, setSeconds] = useState(1), [ran, setRan] = useState(false), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("로봇은 1초에 한 칸씩 선을 따라가요."));
  const { t, running, run, reset } = useRun();
  function start() {
    setRan(true); setNote(idle("기다리는 동안 로봇은 계속 선을 따라가요."));
    run(seconds, seconds * 420, () => {
      if (seconds !== FAR) return setNote(again(seconds < FAR ? `${seconds}초만 기다려서 보물보다 앞에서 멈췄어요. 더 오래 기다려 보세요.` : `${seconds}초나 기다려서 보물을 치고 지나갔어요. 기다리는 시간을 줄여 보세요.`));
      setDone(true); setNote(good("보물 바로 앞에 멈췄어요! 기다리기 블록이 끝나야 아래의 ‘정지하기’로 넘어가요.")); pass();
    });
  }
  return <StepScreen title="보물 바로 앞에서 멈춰 보세요" lead="선 따라가기를 켠 뒤 몇 초를 기다렸다가 정지할까요?" note={note} run={done ? undefined : { label: "출발하기", disabled: running, onClick: start }}>
    <div className={styles.split}>
      <div className={styles.pane}>
        <div className={styles.code}><StepBlock kind="hardware">선 따라가기 켜기</StepBlock><StepBlock kind="flow" on={running}><StepValue>{seconds}</StepValue>초 기다리기</StepBlock><StepBlock kind="hardware" on={ran && !running}>정지하기</StepBlock></div>
        <Stepper label="기다리는 시간" value={seconds} min={1} max={8} unit="초" disabled={running || done} onChange={(value) => { reset(); setRan(false); setSeconds(value); setNote(idle("시간을 바꿨어요. 출발해 보세요.")); }} />
      </div>
      <svg className={map} viewBox="0 0 390 150" role="img" aria-label={`보물은 ${FAR}칸 앞에 있어요. 로봇은 ${ran ? Math.round(t) : 0}칸 갔어요`}><Lane y={88} at={ran ? t : 0} treasure={FAR} found={done} /></svg>
    </div>
  </StepScreen>;
}

const NESTS = [2, 6, 4], WAITS = [{ id: "four", label: "4초 기다리기" }, { id: "eight", label: "8초 기다리기" }, { id: "until", label: "보물을 만날 때까지 기다리기" }] as const;
type Wait = (typeof WAITS)[number]["id"];
function AnyTreasure() {
  const { pass } = useStep();
  const [wait, setWait] = useState<Wait | null>(null), [ran, setRan] = useState(false), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("보물이 어디 있는지 모를 때 쓸 수 있는 블록은 무엇일까요?"));
  const { t, running, run, reset } = useRun();
  const stop = (nest: number) => wait === "until" ? nest : wait === "four" ? 4 : 8, met = (nest: number) => ran && !running && stop(nest) === nest;
  function start() {
    setRan(true); setNote(idle("세 로봇이 같은 코드로 달리고 있어요."));
    run(8, 2600, () => {
      if (wait !== "until") return setNote(again(wait === "four" ? "보물이 4칸 앞에 있던 날만 성공했어요. 시간을 정해 두면 보물이 옮겨졌을 때 못 맞춰요." : "세 번 모두 보물을 지나쳤어요. 시간은 보물이 어디 있는지 몰라요."));
      setDone(true); setNote(good("세 번 모두 찾았어요! 몇 초인지 몰라도, 보물을 만나는 순간 기다리기가 끝나고 정지해요.")); pass();
    });
  }
  return <StepScreen title="어디에 숨겨도 보물 앞에 멈추게 해 보세요" lead="보물 자리는 날마다 바뀌어요. 같은 블록으로 세 번 모두 성공해야 해요." note={note} run={done ? undefined : { label: "세 번 달리기", disabled: !wait || running, onClick: start }}>
    <div className={styles.split}>
      <div className={styles.pane}>
        <div className={styles.code}><StepBlock kind="hardware">선 따라가기 켜기</StepBlock>{wait ? <StepBlock kind="flow" on={running}>{WAITS.find((item) => item.id === wait)!.label}</StepBlock> : <div className={styles.blank}>어떤 블록을 넣을까요?</div>}<StepBlock kind="hardware">정지하기</StepBlock></div>
        <StepChoices label="넣을 블록" items={WAITS} value={wait} disabled={running || done} onChange={(id) => { reset(); setRan(false); setWait(id); setNote(idle("블록을 넣었어요. 달려 보세요.")); }} />
      </div>
      <svg className={map} viewBox="0 0 390 270" role="img" aria-label={ran && !running ? `세 번 가운데 ${NESTS.filter(met).length}번 보물 앞에 멈췄어요` : "보물 자리가 서로 다른 길 세 개"}>{NESTS.map((nest, i) => <Lane key={nest} y={66 + i * 82} at={ran ? Math.min(t, stop(nest)) : 0} treasure={nest} hidden={!ran} found={met(nest)} />)}</svg>
    </div>
  </StepScreen>;
}

// ---- 4. 바퀴 ----

const HOME = { x: 190, y: 214 };
/** The curve two wheel speeds (1–5, tens) make: the longer the faster, and round the slower wheel. */
function drive(left: number, right: number, part = 1) {
  const long = (left + right) * 18 * part, bend = (left - right) * .45 * part;
  const x = bend ? long / bend * (1 - Math.cos(bend)) : 0, y = bend ? long / bend * Math.sin(bend) : long;
  return { x: HOME.x + x, y: HOME.y - y, turn: bend * 180 / Math.PI };
}
const trail = (left: number, right: number, part = 1) => Array.from({ length: 21 }, (_, i) => drive(left, right, part * i / 20)).map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("");
const TREASURES = [{ left: 4, right: 4, text: "보물이 바로 앞에 있어요." }, { left: 2, right: 4, text: "보물이 왼쪽 앞에 있어요." }, { left: 5, right: 2, text: "보물이 오른쪽으로 많이 꺾인 곳에 있어요." }];
function PilotWheels() {
  const [left, setLeft] = useState(3), [right, setRight] = useState(3), [last, setLast] = useState<string | null>(null), [ran, setRan] = useState(false);
  const { t, running, run, reset } = useRun();
  const { round, at, solved, note, setNote, win, more } = useRounds(TREASURES, "두 바퀴의 속도를 정하고 달려 보세요.", { label: "다음 보물", note: "이번에는 두 바퀴를 어떻게 정할까요?" }, () => { reset(); setRan(false); setLast(null); });
  const goal = drive(round.left, round.right), here = drive(left, right, ran ? t : 0);
  function start() {
    setRan(true); setNote(idle("로봇이 달리고 있어요."));
    run(1, 1300, () => {
      const end = drive(left, right), bend = left - right, want = round.left - round.right;
      setLast(trail(left, right));
      if (Math.hypot(end.x - goal.x, end.y - goal.y) < 14) return win(bend ? `찾았어요! 더 느린 ${bend < 0 ? "왼쪽" : "오른쪽"} 바퀴 쪽으로 휘었어요.` : "찾았어요! 두 바퀴의 속도가 같으면 똑바로 가요.");
      const did = bend ? `${bend < 0 ? "왼쪽" : "오른쪽"} 바퀴가 더 느려서 ${bend < 0 ? "왼쪽" : "오른쪽"}으로 휘었어요.` : "두 속도가 같아서 똑바로 갔어요.";
      setNote(again(`${did} ${!want && bend ? "보물은 바로 앞에 있어요. 똑바로 가려면 두 바퀴의 속도를 같게 해 보세요." : Math.sign(bend) !== Math.sign(want) ? "보물 쪽으로 가려면 어느 바퀴를 느리게 해야 할까요?" : Math.abs(bend) < Math.abs(want) ? "두 속도의 차이를 더 크게 해 보세요." : Math.abs(bend) > Math.abs(want) ? "두 속도의 차이를 줄여 보세요." : left < round.left ? "방향은 맞아요! 두 바퀴를 똑같이 더 빠르게 해 보세요." : "방향은 맞아요! 두 바퀴를 똑같이 더 느리게 해 보세요."}`));
    });
  }
  const change = (set: (value: number) => void) => (value: number) => { reset(); setRan(false); set(value); setNote(idle("속도를 바꿨어요. 달려 보세요.")); };
  return <StepScreen title="두 바퀴를 조종해 보물에 닿아 보세요" lead="왼쪽 바퀴와 오른쪽 바퀴의 속도를 따로 정할 수 있어요." note={note} run={more ?? (solved ? undefined : { label: "달리기", disabled: running, onClick: start })}>
    <div className={styles.split}>
      <svg className={map} viewBox="0 0 380 250" role="img" aria-label={round.text}>
        {last && !solved && <path className={styles.ghost} d={last} />}
        {ran && <path d={trail(left, right, t)} fill="none" stroke="#2f63b8" strokeWidth="6" strokeLinecap="round" />}
        <Chest x={goal.x} y={goal.y} open={solved} /><Robot x={here.x} y={here.y} turn={here.turn} size={1.1} />
      </svg>
      <div className={styles.pane}>
        <p className={styles.case}><small>보물 {at + 1} / {TREASURES.length}</small>{round.text}</p>
        <div className={styles.steppers}><Stepper label="왼쪽 바퀴" value={left} min={1} max={5} unit="0" disabled={running || solved} onChange={change(setLeft)} /><Stepper label="오른쪽 바퀴" value={right} min={1} max={5} unit="0" disabled={running || solved} onChange={change(setRight)} /></div>
      </div>
    </div>
  </StepScreen>;
}

// ---- 5. 되먹임 ----

const HALF = 17, middle = (x: number) => 112 - 14 * Math.sin(x / 74);
const road = Array.from({ length: 49 }, (_, i) => `${i ? "L" : "M"}${i * 8} ${middle(i * 8).toFixed(1)}`).join("");
const TURNS = 8, STRIDE = 38;
function KeepTheEdge() {
  const { pass } = useStep();
  const [trace, setTrace] = useState([{ x: 34, y: middle(34) + 4 }]);
  const [note, setNote] = useState(idle("지금 센서는 검은 선 위예요. 규칙대로라면 어느 쪽일까요?"));
  const here = trace.at(-1)!, line = Math.abs(here.y - middle(here.x)) <= HALF, done = trace.length > TURNS, count = trace.length - 1;
  function steer(left: boolean) {
    if (left === line) return setNote(again(line ? "센서 값이 작으니 선 위예요. 규칙의 ‘이라면’ 칸을 보세요." : "센서 값이 크니 흰 바탕이에요. 규칙의 ‘아니면’ 칸을 보세요."));
    const x = here.x + STRIDE, y = here.y + (left ? -17 : 17), next = [...trace, { x, y }]; setTrace(next);
    if (next.length > TURNS) { setNote(good("커브를 끝까지 따라왔어요! 확인하고 바로 고치기를 되풀이하는 것, 이것이 되먹임 제어예요.")); return pass(); }
    setNote(idle(Math.abs(y - middle(x)) <= HALF ? line ? "아직 선 위예요. 다시 확인하고 정해 보세요." : "선 위로 들어왔어요. 다시 확인하고 정해 보세요." : "흰 바탕으로 나왔어요. 다시 확인하고 정해 보세요."));
  }
  const tilt = trace.length > 1 ? (here.y < trace.at(-2)!.y ? 62 : 118) : 90;
  return <StepScreen title="내가 로봇이 되어 선 끝까지 가 보세요" lead="로봇은 선의 오른쪽 가장자리를 따라가요. 센서 값을 보고 규칙대로 여덟 번 눌러요." note={note}>
    <div className={styles.split}>
      <svg className={map} viewBox="0 0 380 220" role="img" aria-label={`${count}번 움직였어요. 센서는 ${line ? "검은 선 위" : "흰 바탕 위"}예요`}>
        <path d={road} fill="none" stroke="#1f2937" strokeWidth={HALF * 2} />
        <path d={trace.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join("")} fill="none" stroke="#0f9488" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
        <Robot x={here.x} y={here.y} turn={tilt} size={.9} led={done ? "#facc15" : undefined} /><circle cx={here.x} cy={here.y} r="6" fill="#ef4444" stroke="#fff" strokeWidth="2" />
      </svg>
      <div className={styles.pane}>
        <p className={styles.monitor}><span>바닥 센서 <b>{line ? 12 : 88}</b></span><span>{count} / {TURNS}번</span></p>
        <div className={styles.loop}><div className={styles.loopHead}>만일 <StepValue>바닥 센서 &lt; 50</StepValue>(이)라면 <Truth value={line} /></div><div className={styles.loopBody}><StepBlock kind="hardware">오른쪽으로 조금 휘기</StepBlock></div><div className={styles.loopHead}>아니면</div><div className={styles.loopBody}><StepBlock kind="hardware">왼쪽으로 조금 휘기</StepBlock></div></div>
        <div className={own.row}><button type="button" disabled={done} onClick={() => steer(true)}>↰ 왼쪽으로</button><button type="button" disabled={done} onClick={() => steer(false)}>↱ 오른쪽으로</button></div>
      </div>
    </div>
  </StepScreen>;
}

const LOOKS = [{ id: 400, label: "출발할 때 한 번만" }, { id: 60, label: "가끔씩" }, { id: 4, label: "쉬지 않고 계속" }];
/** The same rule with a look at the sensor every `gap` px; the run ends where the robot loses the line. */
function follow(gap: number) {
  const points = [{ x: 24, y: middle(24) - 8 }]; let down = true;
  for (let x = 24; x < 356; x += 2) {
    const y = points.at(-1)!.y;
    if ((x - 24) % gap === 0) down = Math.abs(y - middle(x)) <= HALF;
    points.push({ x: x + 2, y: y + (down ? .9 : -.9) });
    if (Math.abs(points.at(-1)!.y - middle(x + 2)) > 44) break;
  }
  return points;
}
function LookOften() {
  const { pass } = useStep();
  const [gap, setGap] = useState<number | null>(null), [ran, setRan] = useState(false), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("세 가지를 골라 달려 보며 견주어 보세요."));
  const { t, running, run, reset } = useRun();
  const points = gap ? follow(gap) : [], shown = points.slice(0, ran ? Math.max(1, Math.ceil(t * points.length)) : 1), here = shown.at(-1) ?? { x: 24, y: middle(24) - 8 };
  function start() {
    setRan(true); setNote(idle("센서를 확인할 때마다 방향을 고쳐요."));
    run(1, 2400, () => {
      if (gap !== 4) return setNote(again(gap === 400 ? "처음 정한 방향으로만 가다가 커브에서 선을 놓쳤어요. 더 자주 확인해 보세요." : "확인하기 전에 너무 멀리 벗어나서 선을 놓쳤어요. 더 자주 확인해 보세요."));
      setDone(true); setNote(good("조금 벗어날 때마다 바로 고치니 커브도 끝까지 따라갔어요.")); pass();
    });
  }
  return <StepScreen title="커브에서도 선을 놓치지 않게 해 보세요" lead="로봇이 바닥 센서를 얼마나 자주 확인하면 될까요?" note={note} run={done ? undefined : { label: "달리기", disabled: gap === null || running, onClick: start }}>
    <div className={styles.wide}>
      <svg className={map} viewBox="0 0 380 220" role="img" aria-label={!ran || running ? "커브가 있는 검은 선" : done ? "로봇이 선 끝까지 갔어요" : "로봇이 중간에 선을 놓쳤어요"}>
        <path d={road} fill="none" stroke="#1f2937" strokeWidth={HALF * 2} />
        <path d={shown.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y.toFixed(1)}`).join("")} fill="none" stroke={ran && !running && !done ? "#dc2626" : "#0f9488"} strokeWidth="5" strokeLinejoin="round" />
        <Robot x={here.x} y={here.y} size={.9} led={done ? "#facc15" : undefined} />
      </svg>
      <StepChoices label="센서를 확인하는 때" items={LOOKS} value={gap} disabled={running || done} onChange={(id) => { reset(); setRan(false); setGap(id); setNote(idle("골랐어요. 달려 보세요.")); }} />
    </div>
  </StepScreen>;
}

export const HAMSTER_LINE_STEPS: Record<string, ComponentType[]> = {
  sc0: [HiddenLine],
  sc1: [SetTheBar],
  sc2: [StopAtTreasure, AnyTreasure],
  sc3: [PilotWheels],
  sc4: [KeepTheEdge, LookOften],
};
