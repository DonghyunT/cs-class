"use client";

import { useEffect, useRef, useState, type ComponentType } from "react";
import { StepBlock, StepChoices, StepLoop, StepScreen, StepValue, Stepper, useRun, useStep, type StepNote } from "./concept-step-screen";
import styles from "./concept-steps.module.css";

// Activities of the loops lesson, a few per concept. Like the concept pictures, they never show a mission's own assembly
// (a square of 4 · 100 · 90°, the 1234 safe, the tree's five rules) or the numbers the check questions and the quiz ask for.
// What each one teaches is in PRD §4.1.2.

const idle = (text: string): StepNote => ({ tone: "idle", text });
const again = (text: string): StepNote => ({ tone: "try", text });
const good = (text: string): StepNote => ({ tone: "good", text });

// Particles after a number follow how it is read: 삼이 but 사가.
const closed = (n: number) => [0, 1, 3, 6, 7, 8].includes(n % 10);
const eul = (n: number) => `${n}${closed(n) ? "을" : "를"}`, iga = (n: number) => `${n}${closed(n) ? "이" : "가"}`, ira = (n: number) => `${n}${closed(n) ? "이라" : "라"}`;

const STAR = "M0 -15L4.4 -5.2L15 -4.6L6.8 2.4L9.3 13L0 7.2L-9.3 13L-6.8 2.4L-15 -4.6L-4.4 -5.2Z";
const Star = ({ x, y, size = 1 }: { x: number; y: number; size?: number }) => <path className={styles.star} transform={`translate(${x} ${y}) scale(${size})`} d={STAR} />;
const Pointer = ({ x, y, heading }: { x: number; y: number; heading: number }) => <path className={styles.pointer} transform={`translate(${x} ${y}) rotate(${heading})`} d="M0 -17L12 13L0 6L-12 13Z" />;

// ---- 1. 같은 일을 줄여 주는 반복 ----

const COLUMN = 62, GOAL = 4;
/** Stars on a line, the flag they should reach, and the pointer. Long rows shrink to fit. */
function StampRow({ stamps, at }: { stamps: number[]; at: number }) {
  const scale = Math.min(1, 330 / (Math.max(at, GOAL, ...stamps) * COLUMN + 40));
  const x = (column: number) => 36 + column * COLUMN * scale;
  return <svg className={styles.stage} viewBox="0 0 380 150" role="img" aria-label={`도장 ${new Set(stamps).size}자리, 지금 ${at + 1}번째 자리`}>
    <path d="M20 112H360" stroke="#c9d9f2" strokeWidth="3" strokeLinecap="round" />
    <g transform={`translate(${x(GOAL)} 112)`}><path d="M0 0V-58" stroke="#526173" strokeWidth="4" strokeLinecap="round" /><path d="M2 -58L30 -47L2 -36Z" fill="#268673" /></g>
    {stamps.map((column, i) => <Star key={i} x={x(column)} y={88} size={Math.max(scale, .55)} />)}
    <Pointer x={x(at)} y={40} heading={90} />
  </svg>;
}

function StampByHand() {
  const { pass } = useStep();
  const [used, setUsed] = useState<("stamp" | "move")[]>([]);
  const [note, setNote] = useState(idle("‘도장 찍기’부터 눌러 보세요."));
  const at = used.filter((block) => block === "move").length, stamps = used.flatMap((block, i) => block === "stamp" ? [used.slice(0, i).filter((item) => item === "move").length] : []);
  const done = at === 4;
  function press(block: "stamp" | "move") {
    if (block === "stamp" && used.at(-1) === "stamp") return setNote(again("이 자리에는 이미 찍었어요. 옆으로 옮긴 다음 찍어 보세요."));
    if (block === "move" && used.at(-1) !== "stamp") return setNote(again("이 자리에 아직 도장이 없어요. 먼저 찍고 옮겨 보세요."));
    setUsed([...used, block]);
    if (used.length < 7) return setNote(idle(used.length === 6 ? "도장 4개를 다 찍었어요. 한 번 더 움직여 깃발에 도착해 보세요." : `블록을 ${used.length + 1}개 썼어요.`));
    setNote(good("깃발에 도착했어요. 블록을 8개나 썼네요. 도장이 100개라면 어떨까요?")); pass();
  }
  return <StepScreen title="깃발까지 도장 4개를 찍어 보세요" lead="블록을 누를 때마다 바로 실행돼요." note={note}>
    <div className={styles.split}>
      <StampRow stamps={stamps} at={at} />
      <div className={styles.pane}>
        <div className={styles.palette}>
          <button type="button" className={styles.block} data-kind="brush" disabled={done} onClick={() => press("stamp")}>도장 찍기</button>
          <button type="button" className={styles.block} data-kind="moving" disabled={done} onClick={() => press("move")}>이동 방향으로 50만큼 움직이기</button>
        </div>
        <strong>내가 쓴 블록 {used.length}개</strong>
        <ol className={styles.used}>{used.map((block, i) => <li key={i} data-kind={block === "stamp" ? "brush" : "moving"}>{block === "stamp" ? "도장 찍기" : "움직이기"}</li>)}</ol>
      </div>
    </div>
  </StepScreen>;
}

/** What happens when the picked blocks run `times` times, one block a step. */
function stampRun(bundle: number[], times: number, steps: number) {
  const stamps: number[] = [];
  let at = 0;
  for (let i = 0; i < Math.min(steps, bundle.length * times); i++) if (bundle[i % bundle.length] % 2) at++; else stamps.push(at);
  return { stamps, at };
}

function FindBundle() {
  const { pass } = useStep();
  const [picked, setPicked] = useState<number[]>([]);
  const [note, setNote] = useState(idle("블록을 누르면 골라지고, 다시 누르면 빠져요."));
  const [folded, setFolded] = useState(false), [times, setTimes] = useState(4), [tried, setTried] = useState(false);
  const { t, running, run, reset } = useRun();
  const shown = folded ? stampRun([0, 1], times, Infinity) : stampRun(picked, 4, tried ? Math.floor(t) : 0);
  function pick(i: number) { reset(); setTried(false); setPicked(picked.includes(i) ? picked.filter((item) => item !== i) : [...picked, i].sort((a, b) => a - b)); setNote(idle("다 골랐으면 ‘4번 해 보기’를 눌러 보세요.")); }
  function start() {
    setTried(true); setNote(idle("고른 묶음을 4번 되풀이하고 있어요."));
    const kinds = picked.map((i) => i % 2 ? "move" : "stamp");
    run(picked.length * 4, Math.min(3200, 400 + picked.length * 520), () => {
      if (kinds.join() === "stamp,move") { setFolded(true); setNote(good("‘찍고 움직이기’ 묶음을 4번 하니 같은 그림이 나왔어요. 블록 8개가 3개로 줄었어요.")); return pass(); }
      setNote(again(!kinds.includes("move") ? "한자리에만 찍었어요. 옆으로 가려면 무엇이 더 필요할까요?" : !kinds.includes("stamp") ? "움직이기만 했어요. 도장을 남기려면 무엇이 더 필요할까요?" :
        kinds.join() === "move,stamp" ? "첫 자리에 도장이 없어요. 어느 블록부터 시작해야 할까요?" : "깃발에 맞게 찍히지 않았어요. 되풀이되는 가장 짧은 묶음을 찾아보세요."));
    });
  }
  return <StepScreen title="되풀이되는 묶음을 골라 보세요" lead={folded ? "이런 블록을 반복 블록이라고 해요. 횟수도 바꿔 보세요." : "고른 묶음을 4번 했을 때 깃발까지 도장 4개가 찍히면 성공이에요."} note={note} run={folded ? undefined : { label: "4번 해 보기", disabled: running || !picked.length, onClick: start }}>
    <div className={styles.split}>
      <StampRow {...shown} />
      <div className={styles.pane}>{folded ? <>
        <StepLoop head={<><StepValue>{times}</StepValue>번 반복하기</>}><StepBlock kind="brush">도장 찍기</StepBlock><StepBlock kind="moving">이동 방향으로 50만큼 움직이기</StepBlock></StepLoop>
        <Stepper label="반복 횟수" value={times} min={1} max={10} unit="번" onChange={(value) => { setTimes(value); setNote(good(`숫자 하나만 바꿔 도장이 ${value}개가 됐어요. 블록은 그대로 3개예요.`)); }} />
      </> : <div className={styles.eight} role="group" aria-label="도장 4개를 찍은 블록 8개">{Array.from({ length: 8 }, (_, i) => <button key={i} type="button" className={styles.block} data-kind={i % 2 ? "moving" : "brush"} data-pick="" aria-pressed={picked.includes(i)} aria-label={`${i + 1}번째 ${i % 2 ? "50만큼 움직이기" : "도장 찍기"}`} disabled={running} onClick={() => pick(i)}><small>{i + 1}</small>{i % 2 ? "50만큼 움직이기" : "도장 찍기"}</button>)}</div>}</div>
    </div>
  </StepScreen>;
}

// ---- 2. 정해진 횟수만큼 반복하기 ----

const STAIR = 62;
type Guess = "stairs" | "one" | "corner" | "slope";
const GUESSES: { id: Guess; label: string; picture: string; ghost: string; why: string }[] = [
  { id: "corner", label: "크게 꺾인 선", picture: "M20 68H80V12", ghost: `M70 235h${STAIR * 3}v${-STAIR * 3}`, why: "x를 세 번 바꾼 뒤 y를 세 번 바꾸는 게 아니에요. 묶음을 통째로 되풀이해요." },
  { id: "stairs", label: "계단 세 칸", picture: "M20 68H40V50H60V32H80V12", ghost: `M70 235${`h${STAIR}v${-STAIR}`.repeat(3)}`, why: "" },
  { id: "one", label: "계단 한 칸", picture: "M35 58H65V28", ghost: `M70 235h${STAIR}v${-STAIR}`, why: "한 번 하고 끝나지 않아요. 묶음을 3번 되풀이해요." },
  { id: "slope", label: "비스듬한 선", picture: "M22 66L78 14", ghost: `M70 235l${STAIR * 3} ${-STAIR * 3}`, why: "한꺼번에 움직이지 않아요. 블록을 하나씩 차례로 실행해요." },
];

function PredictStairs() {
  const { pass } = useStep();
  const [guess, setGuess] = useState<Guess | null>(null), [ran, setRan] = useState(false), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("네 그림 가운데 하나를 골라 보세요."));
  const { t, running, run } = useRun();
  const step = Math.min(5, Math.floor(t)), part = t - step;
  let d = "M70 235", x = 70, y = 235;
  for (let i = 0; i < 6 && t > i; i++) { const length = STAIR * (i < step ? 1 : part); if (i % 2) { y -= length; d += `v${-length}`; } else { x += length; d += `h${length}`; } }
  const chosen = GUESSES.find((item) => item.id === guess), guessed = chosen && `점선은 내가 예상한 ${chosen.label}`;
  function start() {
    setRan(true); setNote(idle("한 블록씩 차례로 실행하고 있어요."));
    run(6, 3400, () => { setDone(true); setNote(guess === "stairs" ? good("예상한 대로예요. 묶음을 끝까지 하고, 처음으로 돌아가 다시 해요.") : idle(`예상과 달랐네요. ${chosen!.why}`)); pass(); });
  }
  return <StepScreen title="3번 반복하면 어떤 선이 그려질까요?" lead="먼저 예상하고, 실행해서 비교해 보세요. 틀려도 괜찮아요." note={note} run={done ? undefined : { label: "실행해서 비교하기", disabled: !guess || running, onClick: start }}>
    <div className={styles.split}>
      <div className={styles.pane}>
        <StepLoop on={running} head={<><StepValue>3</StepValue>번 반복하기{running && <em>{Math.floor(step / 2) + 1}번째</em>}</>}><StepBlock kind="moving" on={running && step % 2 === 0}>x 좌표를 40만큼 바꾸기</StepBlock><StepBlock kind="moving" on={running && step % 2 === 1}>y 좌표를 40만큼 바꾸기</StepBlock></StepLoop>
        <StepChoices label="내 예상" items={GUESSES} value={guess} disabled={ran} onChange={(id) => { setGuess(id); setNote(idle("점선이 내가 예상한 선이에요. 이제 실행해서 비교해 보세요.")); }} />
      </div>
      <svg className={styles.stage} viewBox="0 0 340 270" role="img" aria-label={[done ? "계단 세 칸이 그려진 그림" : "선이 그려질 자리", guessed].filter(Boolean).join(", ")}>
        {/* Every guess is drawn as soon as it is picked, the right one too, so the dots never tell which is right. */}
        {chosen && <path className={styles.ghost} data-guess={chosen.id} d={chosen.ghost} />}
        <path className={styles.line} d={d} /><Pointer x={x} y={y} heading={running && step % 2 === 0 ? 90 : 0} />
      </svg>
    </div>
  </StepScreen>;
}

function RepeatByAnswer() {
  const { pass } = useStep();
  const [answer, setAnswer] = useState(3), [ran, setRan] = useState<number[]>([]), [count, setCount] = useState(0);
  const [note, setNote] = useState(idle("대답을 정하고 실행해 보세요."));
  const { t, running, run } = useRun();
  const done = ran.length > 1, shown = running ? Math.floor(t) : count;
  function start() {
    if (ran.includes(answer)) return setNote(again("방금 실행한 대답이에요. 다른 수로 바꿔 보세요."));
    setNote(idle(`${answer}번 반복하고 있어요.`));
    run(answer, 300 + answer * 260, () => {
      const all = [...ran, answer]; setRan(all); setCount(answer);
      if (all.length < 2) return setNote(idle(`대답이 ${ira(answer)}서 ${answer}번 반복했어요. 이번에는 대답만 바꿔 보세요.`));
      setNote(good(`코드는 그대로인데 ${all[0]}번, ${all[1]}번 반복했어요. 횟수 칸에는 ‘대답’ 같은 값도 넣을 수 있어요.`)); pass();
    });
  }
  return <StepScreen title="대답만 바꿔서 두 번 실행해 보세요" lead="코드는 고치지 않아요. 횟수 칸에 ‘대답’이 들어 있어요." note={note} run={done ? undefined : { label: "이 대답으로 실행하기", disabled: running, onClick: start }}>
    <div className={styles.split}>
      <div className={styles.pane}>
        <div className={styles.code}><StepBlock kind="ask">‘별을 몇 개 찍을까요?’를 묻고 대답 기다리기</StepBlock>
          <StepLoop on={running} head={<><StepValue>대답</StepValue>번 반복하기{running && <em>{Math.min(answer, shown + 1)}번째</em>}</>}><StepBlock kind="brush">도장 찍기</StepBlock><StepBlock kind="moving">이동 방향으로 50만큼 움직이기</StepBlock></StepLoop></div>
        {!done && <Stepper label="내 대답" value={answer} min={1} max={9} disabled={running} onChange={setAnswer} />}
      </div>
      <svg className={styles.stage} viewBox="0 0 380 150" role="img" aria-label={`찍힌 별 ${shown}개`}>{Array.from({ length: shown }, (_, i) => <Star key={i} x={38 + i * 38} y={78} />)}{!shown && <text className={styles.hintText} x="190" y="82" textAnchor="middle">별이 여기에 찍혀요</text>}</svg>
    </div>
  </StepScreen>;
}

const NESTED_GOAL = 12;
function NestedStamps() {
  const { pass } = useStep();
  const [outer, setOuter] = useState(2), [inner, setInner] = useState(2), [ran, setRan] = useState({ outer: 0, inner: 0 }), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("두 횟수를 정하고 실행해 보세요."));
  const { t, running, run } = useRun();
  const total = ran.outer * ran.inner, shown = running ? Math.min(total, Math.floor(t)) : total;
  function start() {
    setRan({ outer, inner }); setNote(idle("안쪽 반복이 다 끝나야 바깥 반복이 다음으로 넘어가요."));
    run(outer * inner, Math.min(4200, 500 + outer * inner * 240), () => {
      const result = `안쪽 ${inner}번을 바깥에서 ${outer}번 되풀이해서 ${outer} × ${inner} = ${outer * inner}개예요.`;
      if (outer * inner !== NESTED_GOAL) return setNote(again(`${result} ${outer * inner < NESTED_GOAL ? "더 찍으려면" : "덜 찍으려면"} 어느 횟수를 바꿀까요?`));
      setDone(true); setNote(good(result)); pass();
    });
  }
  const running1 = running ? Math.floor(shown / Math.max(1, ran.inner)) + 1 : 0;
  return <StepScreen title={`별을 딱 ${NESTED_GOAL}개 찍어 보세요`} lead="반복 안에 반복이 들어 있어요. 두 횟수를 바꿔 가며 실행해요." note={note} run={done ? undefined : { label: "실행하기", disabled: running, onClick: start }}>
    <div className={styles.split}>
      <div className={styles.pane}>
        <StepLoop head={<><StepValue>{outer}</StepValue>번 반복하기{running && <em>{Math.min(ran.outer, running1)}번째</em>}</>}>
          <StepLoop on={running} head={<><StepValue>{inner}</StepValue>번 반복하기{running && <em>{shown % ran.inner + 1}번째</em>}</>}><StepBlock kind="brush">도장 찍고 옆으로 가기</StepBlock></StepLoop>
          <StepBlock kind="moving">다음 줄 앞으로 가기</StepBlock>
        </StepLoop>
        {!done && <div className={styles.steppers}><Stepper label="바깥 횟수" value={outer} min={1} max={6} unit="번" disabled={running} onChange={setOuter} /><Stepper label="안쪽 횟수" value={inner} min={1} max={6} unit="번" disabled={running} onChange={setInner} /></div>}
      </div>
      <svg className={styles.stage} viewBox="0 0 300 270" role="img" aria-label={`찍힌 별 ${shown}개`}>{Array.from({ length: shown }, (_, i) => <Star key={i} x={45 + (i % ran.inner) * 42} y={35 + Math.floor(i / ran.inner) * 40} />)}{!shown && <text className={styles.hintText} x="150" y="140" textAnchor="middle">별이 여기에 찍혀요</text>}</svg>
    </div>
  </StepScreen>;
}

// ---- 3. 정다각형과 360° ----

/** The pen's path for `sides` repeats of go-and-turn, up to `t` sides, scaled to fit a 360 × 270 stage. */
function polygon(sides: number, angle: number, t: number) {
  const points = [[0, 0]];
  for (let i = 0; i < sides; i++) { const way = (i * angle + 90) * Math.PI / 180, [x, y] = points[i]; points.push([x + Math.sin(way), y - Math.cos(way)]); }
  const xs = points.map(([x]) => x), ys = points.map(([, y]) => y), [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = Math.min(280 / Math.max(right - left, .01), 200 / Math.max(bottom - top, .01), 130);
  const place = ([x, y]: number[]) => [180 + (x - (left + right) / 2) * scale, 135 + (y - (top + bottom) / 2) * scale];
  const whole = Math.min(sides, Math.floor(t)), drawn = points.slice(0, whole + 1).map(place);
  if (whole < sides && t > whole) { const [from, to] = [place(points[whole]), place(points[whole + 1])]; drawn.push([from[0] + (to[0] - from[0]) * (t - whole), from[1] + (to[1] - from[1]) * (t - whole)]); }
  const end = drawn.at(-1)!;
  return { d: `M${drawn.map((point) => point.map((value) => value.toFixed(1)).join(" ")).join("L")}`, start: place(points[0]), x: end[0], y: end[1], heading: 90 + (t >= sides ? sides : whole) * angle };
}

function CloseTriangle() {
  const { pass } = useStep();
  const [angle, setAngle] = useState(90), [touched, setTouched] = useState(false);
  const shut = angle === 120, passed = useRef(false);
  // Sliding past 120° is not an answer; resting there is.
  useEffect(() => { if (!shut || passed.current) return; const timer = setTimeout(() => { passed.current = true; pass(); }, 500); return () => clearTimeout(timer); }, [shut, pass]);
  // The start and the side stay put, so only the turn changes the picture.
  const points = [[120, 185]];
  for (let i = 0; i < 3; i++) { const way = (30 + i * angle) * Math.PI / 180, [x, y] = points[i]; points.push([x + 130 * Math.sin(way), y - 130 * Math.cos(way)]); }
  const [endX, endY] = points[3], d = `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}`;
  const note = !touched ? idle("막대를 움직이면 그림이 바로 바뀌어요.") : shut ? good("세모가 닫혔어요. 120°씩 세 번 돌아 모두 360°, 딱 한 바퀴예요.") : angle === 60 ? again("60°는 세모 안쪽의 각이에요. 연필은 바깥으로 꺾으니 더 많이 돌아야 해요.") : angle > 120 ? again("너무 많이 돌아서 출발점을 지나쳤어요.") : again("덜 돌아서 틈이 남았어요. 주황색 점선을 없애 보세요.");
  return <StepScreen title="각도를 움직여 세모를 닫아 보세요" lead="연필이 출발한 점으로 돌아오면 성공이에요." note={note}>
    <div className={styles.split}>
      <div className={styles.pane}>
        <StepLoop head={<><StepValue>3</StepValue>번 반복하기</>}><StepBlock kind="moving">이동 방향으로 80만큼 움직이기</StepBlock><StepBlock kind="moving">이동 방향을 <StepValue>{angle}°</StepValue>만큼 회전하기</StepBlock></StepLoop>
        <label className={styles.slider}><span>한 번에 도는 각도 <b>{angle}°</b></span><input type="range" min={60} max={150} step={10} value={angle} aria-valuetext={`${angle}도`} onChange={(event) => { setTouched(true); setAngle(Number(event.target.value)); }} /></label>
      </div>
      <svg className={styles.stage} viewBox="0 0 440 270" role="img" aria-label={shut ? "닫힌 세모" : "아직 닫히지 않은 선"}>
        {!shut && <path className={styles.ghost} d={`M${endX.toFixed(1)} ${endY.toFixed(1)}L120 185`} />}
        <path className={styles.line} data-closed={shut ? "" : undefined} d={shut ? `${d}Z` : d} />
        <circle cx="120" cy="185" r="8" fill="#fff" stroke="#202b3a" strokeWidth="4" /><text className={styles.hintText} x="106" y="215" textAnchor="middle">출발</text>
        <Pointer x={endX} y={endY} heading={30 + angle * 3} />
      </svg>
    </div>
  </StepScreen>;
}

const OCTAGON = [30, 135, 45, 90].map((angle) => ({ id: angle, label: `${angle}°` }));
function OctagonTable() {
  const { pass } = useStep();
  const [angle, setAngle] = useState<number | null>(null), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("세모와 네모의 마지막 칸을 비교해 보세요."));
  const { t, running, run } = useRun();
  const picture = polygon(8, angle ?? 0, angle === null ? 0 : t);
  function choose(next: number) {
    setAngle(next); setNote(idle(`${next}°씩 8번 돌며 그리고 있어요.`));
    run(8, 2200, () => {
      const sum = next * 8;
      if (sum === 360) { setDone(true); setNote(good("45° × 8 = 360°, 딱 한 바퀴예요. 같은 길이, 같은 각도로 돌아 모두 360°가 되면 정다각형이 돼요.")); return pass(); }
      setNote(again(sum < 360 ? `모두 ${sum}°만 돌았어요. 한 바퀴가 안 돼서 틈이 남았어요.` : next === 135 ? `모두 ${sum}°, 세 바퀴나 돌아서 별 모양이 됐어요.` : `모두 ${sum}°, 두 바퀴를 돌아서 네모를 두 번 그렸어요.`));
    });
  }
  return <StepScreen title="표를 보고 팔각형의 각도를 찾아보세요" lead="딱 한 바퀴를 돌아 팔각형이 되려면 한 번에 몇 도씩 돌아야 할까요? 고르면 그려 볼게요." note={note}>
    <div className={styles.split}>
      <div className={styles.pane}>
        <table className={styles.table}><thead><tr><th scope="col">목표 도형</th><th scope="col">횟수</th><th scope="col">각도</th><th scope="col">모두 돈 각도</th></tr></thead><tbody>
          <tr><th scope="row">세모</th><td>3번</td><td>120°</td><td><b>360°</b></td></tr><tr><th scope="row">네모</th><td>4번</td><td>90°</td><td><b>360°</b></td></tr>
          <tr data-now=""><th scope="row">팔각형</th><td>8번</td><td><b>{angle ? `${angle}°` : "?"}</b></td><td><b>{angle ? `${angle * 8}°` : "?"}</b></td></tr></tbody></table>
        <StepChoices label="팔각형을 그릴 각도" items={OCTAGON} value={angle} disabled={running || done} onChange={choose} />
      </div>
      <svg className={styles.stage} viewBox="0 0 360 270" role="img" aria-label={done ? "닫힌 팔각형" : angle ? `${angle}도씩 돌며 그린 선` : "도형이 그려질 자리"}>{angle !== null && <><path className={styles.line} data-closed={done ? "" : undefined} d={picture.d} /><Pointer x={picture.x} y={picture.y} heading={picture.heading} /></>}{angle === null && <text className={styles.hintText} x="180" y="140" textAnchor="middle">팔각형이 여기에 그려져요</text>}</svg>
    </div>
  </StepScreen>;
}

const WORDS = ["변의 수", "변의 길이", "360°", "한 번에 도는 각도"];
function BuildRule() {
  const { pass } = useStep();
  const [slots, setSlots] = useState<(number | null)[]>([null, null, null]), [ran, setRan] = useState(false), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("낱말을 누르면 빈칸에 차례로 들어가요."));
  const { t, running, run } = useRun();
  const picture = polygon(10, 36, ran ? t : 0), rule = slots.join() === "2,0,3", turned = slots.join() === "2,3,0";
  function start() {
    if (slots.includes(1)) return setNote(again("변의 길이는 도형의 크기만 바꿔요. 채운 칸을 누르면 낱말을 뺄 수 있어요."));
    if (!rule && !turned) return setNote(again("네모에 넣어 볼까요? 360, 4, 90에서 무엇을 무엇으로 나눠야 맞을까요? 채운 칸을 누르면 낱말을 뺄 수 있어요."));
    setRan(true); setNote(idle("내가 만든 규칙으로 십각형을 그리고 있어요."));
    run(10, 2400, () => { setDone(true); setNote(good(rule ? "360 ÷ 10 = 36°. 규칙대로 하니 십각형도 한 번에 닫혔어요." : "360 ÷ 36 = 10번. 맞아요, 거꾸로 변의 수도 구할 수 있어요.")); pass(); });
  }
  const slot = (i: number) => <button type="button" className={styles.slot} disabled={ran || slots[i] === null} aria-label={slots[i] === null ? `${i + 1}번째 빈칸` : `${i + 1}번째 칸 ${WORDS[slots[i]]}, 눌러서 빼기`} onClick={() => { setSlots(slots.map((word, n) => n === i ? null : word)); setNote(idle("빈칸을 다시 채워 보세요.")); }}>{slots[i] === null ? "" : WORDS[slots[i]]}</button>;
  function fill(word: number) {
    const empty = slots.indexOf(null), next = slots.map((old, n) => n === empty ? word : old);
    setSlots(next); setNote(idle(next.includes(null) ? "칸을 누르면 낱말을 뺄 수 있어요." : "문장이 완성됐어요. 십각형에 써 보세요."));
  }
  return <StepScreen title="찾은 규칙을 한 문장으로 만들어 보세요" lead="완성하면 그 규칙으로 십각형을 그려 볼게요." note={note} run={done ? undefined : { label: "십각형에 써 보기", disabled: running || slots.includes(null), onClick: start }}>
    <div className={styles.split}>
      <div className={styles.pane}>
        <p className={styles.sentence}><span>{slot(0)}를</span><span>{slot(1)}로 나누면</span><span>{slot(2)}가 돼요.</span></p>
        <div className={styles.words}>{WORDS.map((word, i) => <button key={word} type="button" disabled={ran || slots.includes(i) || !slots.includes(null)} onClick={() => fill(i)}>{word}</button>)}</div>
      </div>
      <svg className={styles.stage} viewBox="0 0 360 270" role="img" aria-label={done ? "닫힌 십각형" : "십각형이 그려질 자리"}>{ran ? <><path className={styles.line} data-closed={done ? "" : undefined} d={picture.d} /><Pointer x={picture.x} y={picture.y} heading={picture.heading} /></> : <text className={styles.hintText} x="180" y="140" textAnchor="middle">십각형이 여기에 그려져요</text>}</svg>
    </div>
  </StepScreen>;
}

// ---- 4. ‘될 때까지 반복하기’와 ‘계속 반복하기’ ----

const WALL = 9;
/** A robot walking to the wall; `at` counts its steps from the start. `between` adds the wall it turns at on the way back. */
function Walk({ at, says, stamps = 0, back, between }: { at: number; says?: string; stamps?: number; back?: boolean; between?: boolean }) {
  const x = 52 + at * 26;
  return <svg className={styles.stage} viewBox="0 0 360 170" role="img" aria-label={`로봇이 ${at >= WALL ? "벽 앞에" : at <= 0 ? "출발점에" : "길 가운데"} 있어요.${says ? ` ‘${says}’라고 말해요.` : ""}`}>
    <path d="M16 138H344" stroke="#c9d9f2" strokeWidth="4" strokeLinecap="round" /><rect x="309" y="42" width="21" height="96" rx="4" fill="#8a6a4a" /><text className={styles.hintText} x="321" y="32" textAnchor="middle">벽</text>
    {between && <><rect x="8" y="42" width="21" height="96" rx="4" fill="#8a6a4a" /><text className={styles.hintText} x="17" y="32" textAnchor="middle">벽</text></>}
    {Array.from({ length: stamps }, (_, i) => <Star key={i} x={286 - i % 3 * 5} y={70 - i * 3} size={.8} />)}
    <g transform={`translate(${x} 110)`}><rect x="-22" y="-22" width="44" height="42" rx="10" fill="#fbbf24" stroke="#7c4a03" strokeWidth="3" /><path d="M0 -22V-32" stroke="#7c4a03" strokeWidth="3" /><circle cy="-35" r="4" fill="#e0662f" /><g transform={back ? "scale(-1 1)" : undefined}><circle cx="2" cy="-4" r="3.5" fill="#202b3a" /><circle cx="14" cy="-4" r="3.5" fill="#202b3a" /></g><circle cx="-11" cy="23" r="6" fill="#526173" /><circle cx="11" cy="23" r="6" fill="#526173" /></g>
    {says && <g transform={`translate(${Math.min(Math.max(x, 56), 240)} 44)`}><rect x="-42" y="-22" width="84" height="34" rx="12" fill="#fff" stroke="#be185d" strokeWidth="2.5" /><text x="0" y="2" textAnchor="middle" fontSize="17" fontWeight="700" fill="#9d174d">{says}</text></g>}
  </svg>;
}

type Until = "true" | "wall" | "false";
const UNTILS: { id: Until; label: string }[] = [{ id: "true", label: "10 < 20" }, { id: "false", label: "10 > 20" }, { id: "wall", label: "벽에 닿았는가?" }];
function WalkUntil() {
  const { pass } = useStep();
  const [until, setUntil] = useState<Until | null>(null), [ended, setEnded] = useState(false), [ran, setRan] = useState(false);
  const [note, setNote] = useState(idle("조건 하나를 골라 빈칸에 넣어 보세요."));
  const { t, running, run, reset } = useRun();
  const walked = until === "true" ? 0 : Math.min(WALL, t), step = Math.floor(t), done = ended && until === "wall";
  const met = until === "true" || until === "wall" && walked >= WALL;
  function start() {
    setRan(true); setNote(idle("움직이기 전마다 조건을 확인하고 있어요."));
    run(until === "true" ? 1 : until === "wall" ? WALL : WALL + 6, until === "true" ? 700 : until === "wall" ? 2600 : 3600, () => {
      if (until !== "false") setEnded(true);
      if (until === "wall") { setNote(good("벽에 닿는 순간 조건이 참이 돼서 반복이 끝났어요. 몇 번인지 세지 않아도 돼요.")); return pass(); }
      setNote(again(until === "true" ? "‘10 < 20’은 처음부터 참이에요. 한 번도 움직이지 않고 ‘도착!’부터 말했어요." : "‘10 > 20’은 참이 될 수 없어요. 벽에 막혀도 끝나지 않아서 여기서 멈췄어요."));
    });
  }
  return <StepScreen title="로봇이 벽에 닿으면 멈추게 해 보세요" lead="빈칸에 조건을 넣고 실행해요. 언제 참이 되는지 살펴보세요." note={note} run={done ? undefined : { label: "실행하기", disabled: running || !until, onClick: start }}>
    <div className={styles.split}>
      <div className={styles.pane}>
        <div className={styles.code}><StepLoop on={running && !met} head={<><StepValue>{UNTILS.find((item) => item.id === until)?.label ?? "?"}</StepValue>이(가) 될 때까지 반복하기</>}><StepBlock kind="moving" on={running && !met}>이동 방향으로 10만큼 움직이기</StepBlock></StepLoop><StepBlock kind="looks" on={ended}>‘도착!’ 말하기</StepBlock></div>
        <StepChoices label="빈칸에 넣을 조건" items={UNTILS} value={until} disabled={running || done} onChange={(id) => { reset(); setRan(false); setEnded(false); setUntil(id); setNote(idle("조건을 넣었어요. 실행해 보세요.")); }} />
      </div>
      <div className={styles.pane}><Walk at={ran ? walked : 0} says={ended ? "도착!" : undefined} /><p className={styles.monitor}><span>조건 <b data-true={ran && met ? "" : undefined}>{!ran ? "?" : met ? "참" : "거짓"}</b></span><span>되풀이한 횟수 <b>{!ran ? 0 : until === "true" ? 0 : step}번</b></span></p></div>
    </div>
  </StepScreen>;
}

type Inside = "turn" | "stop" | "stamp";
const INSIDES: { id: Inside; label: string }[] = [{ id: "turn", label: "이동 방향을 180°만큼 회전하기" }, { id: "stamp", label: "도장 찍기" }, { id: "stop", label: "반복 중단하기" }];
function BreakForever() {
  const { pass } = useStep();
  const [inside, setInside] = useState<Inside | null>(null), [ended, setEnded] = useState(false), [ran, setRan] = useState(false);
  const [note, setNote] = useState(idle("벽에 닿았을 때 할 일을 골라 보세요."));
  const { t, running, run, reset } = useRun();
  const lap = Math.floor(t / WALL), back = inside === "turn" && lap % 2 === 1;
  const at = inside === "turn" ? back ? WALL - t % WALL : t % WALL : Math.min(WALL, t), done = ended, atWall = t >= WALL;
  const chosen = INSIDES.find((item) => item.id === inside);
  function start() {
    setRan(true); setNote(idle("‘계속 반복하기’ 안을 되풀이하고 있어요."));
    run(inside === "turn" ? WALL * 3 - .01 : inside === "stamp" ? WALL + 8 : WALL, inside === "stop" ? 2600 : 4200, () => {
      if (inside === "stop") { setEnded(true); setNote(good("‘반복 중단하기’를 만나 빠져나왔어요. ‘계속 반복하기’는 스스로 끝나지 않아요.")); return pass(); }
      setNote(again(inside === "turn" ? "벽에서 돌아서기만 해요. 왔다 갔다 끝나지 않아서 여기서 멈췄어요." : "벽 앞에서 도장만 자꾸 찍어요. 끝나지 않아서 여기서 멈췄어요."));
    });
  }
  return <StepScreen title="‘계속 반복하기’에서 빠져나오게 해 보세요" lead="‘도착!’을 말하려면 반복이 끝나야 해요. 빈칸에 블록을 넣어 보세요." note={note} run={done ? undefined : { label: "실행하기", disabled: running || !inside, onClick: start }}>
    <div className={styles.split}>
      <div className={styles.pane}>
        <div className={styles.code}><StepLoop on={running} head="계속 반복하기"><StepBlock kind="moving">이동 방향으로 10만큼 움직이기</StepBlock><StepLoop head={<>만일 <StepValue>벽에 닿았는가?</StepValue>(이)라면</>}>{chosen ? <StepBlock kind={inside === "turn" ? "moving" : inside === "stamp" ? "brush" : "flow"} on={running && atWall && inside === "stamp"}>{chosen.label}</StepBlock> : <div className={styles.blank}>빈칸</div>}</StepLoop></StepLoop><StepBlock kind="looks" on={ended}>‘도착!’ 말하기</StepBlock></div>
      </div>
      <div className={styles.pane}><Walk between at={ran ? at : 0} back={ran && back} stamps={ran && inside === "stamp" ? Math.max(0, Math.floor(t) - WALL) : 0} says={ended ? "도착!" : undefined} />
        <StepChoices label="빈칸에 넣을 블록" items={INSIDES} value={inside} disabled={running || done} onChange={(id) => { reset(); setRan(false); setInside(id); setNote(idle("블록을 넣었어요. 실행해 보세요.")); }} /></div>
    </div>
  </StepScreen>;
}

// ---- 5. 변수로 세고, 모양 바꾸기 ----

function TreeStage({ name, clicks, grown, disabled, onClick }: { name: string; clicks: number; grown: boolean; disabled: boolean; onClick: () => void }) {
  const [crown, trunk] = grown ? [38, 56] : [17, 32];
  return <button type="button" className={styles.treeStage} disabled={disabled} aria-label={`무대 클릭하기. ${name} ${clicks}, ${grown ? "나무가 자랐어요" : "작은 나무"}`} onClick={onClick}>
    <span className={styles.variable}>{name} <b>{clicks}</b></span>
    <svg viewBox="0 0 220 170" aria-hidden="true"><ellipse cx="110" cy="152" rx="66" ry="11" fill="#d9c3a4" /><rect x="102" y={150 - trunk} width="16" height={trunk} rx="4" fill="#8a6a4a" /><circle cx="110" cy={150 - trunk - crown + 10} r={crown} fill="#4fae7b" />{grown && <><circle cx="80" cy="80" r="22" fill="#4fae7b" /><circle cx="140" cy="80" r="22" fill="#4fae7b" /></>}</svg>
    <span>{disabled ? "무대" : "여기를 클릭해요"}</span>
  </button>;
}
const TreeCode = ({ name, by, target }: { name: string; by: number; target: number }) => <div className={styles.code}><StepBlock kind="event">마우스를 클릭했을 때</StepBlock><StepBlock kind="variable">{name}에 <StepValue>{by}</StepValue>만큼 더하기</StepBlock><StepLoop head={<>만일 <StepValue>{name} 값 = {target}</StepValue>(이)라면</>}><StepBlock kind="looks">다음 모양으로 바꾸기</StepBlock></StepLoop></div>;

function CountClicks() {
  const { pass } = useStep();
  const [clicks, setClicks] = useState(0), grown = clicks >= 5;
  function click() { setClicks(clicks + 1); if (clicks === 4) pass(); }
  return <StepScreen title="무대를 클릭해 나무를 키워 보세요" lead="클릭할 때마다 코드가 위에서 아래로 한 번씩 실행돼요." note={clicks > 5 ? good(`‘${clicks} = 5’는 거짓이라 더는 바뀌지 않아요. 나무는 5가 되는 순간 한 번 자랐어요.`) : grown ? good("클릭 수가 5가 되는 순간 조건이 참이 돼서 나무가 자랐어요.") : clicks ? idle(`클릭 수 ${clicks}. ‘${clicks} = 5’는 거짓이라 나무는 그대로예요.`) : idle("클릭 수가 어떻게 바뀌는지 보면서 눌러 보세요.")}>
    <div className={styles.split}><TreeCode name="클릭 수" by={1} target={5} /><TreeStage name="클릭 수" clicks={clicks} grown={grown} disabled={false} onClick={click} /></div>
  </StepScreen>;
}

function FixCount() {
  const { pass } = useStep();
  // Not named a click count: it grows by 3 a click.
  const name = "물의 양";
  const [guess, setGuess] = useState<"yes" | "no" | null>(null), [clicks, setClicks] = useState(0), [target, setTarget] = useState(5), [fixing, setFixing] = useState(false);
  const [note, setNote] = useState(idle("먼저 예상을 골라 보세요."));
  const grown = clicks === target;
  function click() {
    const now = clicks + 3; setClicks(now);
    if (now === target) { setNote(good(`3씩 더하면 ${eul(now)} 딱 만나요. 그래서 나무가 자랐어요.`)); return pass(); }
    if (now < target) return setNote(idle(`${name} ${now}. 아직 ${iga(target)} 아니에요.`));
    if (fixing) return setNote(again(`${now - 3} 다음이 ${ira(now)} ${eul(target)} 건너뛰었어요. 조건의 숫자를 바꿔 보세요.`));
    setFixing(true); setNote(again(`${guess === "no" ? "예상한 대로예요. " : ""}3 다음이 6이라 5를 건너뛰었어요. 조건의 숫자를 바꿔 나무를 키워 보세요.`));
  }
  return <StepScreen title={fixing ? "조건을 고쳐 나무를 키워 보세요" : "3씩 더해도 5에서 나무가 자랄까요?"} lead={fixing ? "숫자를 바꾸면 물의 양이 0부터 다시 시작해요." : "이번에는 클릭할 때마다 ‘물의 양’이 3씩 늘어요. 예상을 고르고 확인해 보세요."} note={note}>
    <div className={styles.split}>
      <div className={styles.pane}><TreeCode name={name} by={3} target={target} />
        {fixing ? <Stepper label="조건의 숫자" value={target} min={1} max={12} disabled={grown} onChange={(value) => { setTarget(value); setClicks(0); setNote(idle("물의 양을 0으로 되돌렸어요. 다시 클릭해 보세요.")); }} />
          : <StepChoices label="내 예상" items={[{ id: "yes", label: "자라요" }, { id: "no", label: "안 자라요" }] as const} value={guess} disabled={clicks > 0} onChange={(id) => { setGuess(id); setNote(idle("이제 무대를 클릭해 확인해 보세요.")); }} />}</div>
      <TreeStage name={name} clicks={clicks} grown={grown} disabled={!guess || grown || clicks > target} onClick={click} />
    </div>
  </StepScreen>;
}

export const LOOP_STEPS: Record<string, ComponentType[]> = {
  lc0: [StampByHand, FindBundle],
  lc1: [PredictStairs, RepeatByAnswer, NestedStamps],
  lc2: [CloseTriangle, OctagonTable, BuildRule],
  lc3: [WalkUntil, BreakForever],
  lc4: [CountClicks, FixCount],
};
