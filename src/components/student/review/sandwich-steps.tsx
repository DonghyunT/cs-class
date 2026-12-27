"use client";

import { useState, type ComponentType } from "react";
import { StepBlock, StepChoices, StepLoop, StepPlan, StepScreen, StepValue, Stepper, again, good, idle, useRounds, useRun, useStep } from "../concept-step-screen";
import styles from "../concept-steps.module.css";
import own from "./sandwich-steps.module.css";

// Activities of the algorithm design lesson, with a robot that does exactly what it is told.
// They never use what a check question, the quiz or the sandwich mission asks about (bread, stirring, milk, a watering can, socks and shoes, paper planes, a delivery, throwing a ball). See PRD §4.3.

const Robot = ({ x, y, size = 1, mood = "ok" }: { x: number; y: number; size?: number; mood?: "ok" | "oops" | "yay" }) => <g transform={`translate(${x} ${y}) scale(${size})`} className={own.robot}>
  <path d="M0 -46V-58" /><circle cx="0" cy="-62" r="5" /><rect x="-30" y="-46" width="60" height="44" rx="12" /><rect x="-22" y="2" width="44" height="36" rx="8" /><path d="M-22 12L-36 26M22 12L36 26M-10 38V50M10 38V50" />
  <g className={own.face}><circle cx="-12" cy="-27" r="5" /><circle cx="12" cy="-27" r="5" /><path d={mood === "oops" ? "M-9 -10Q0 -17 9 -10" : mood === "yay" ? "M-10 -15Q0 -4 10 -15" : "M-8 -12H8"} /></g>
</g>;

// ---- 1. 명확성 ----

type Word = "vague" | "clear";
const SLOTS = [
  { id: "place", label: "어디에", vague: "적당한 곳에", clear: "얼굴 위쪽 양옆에", oops: "‘적당한 곳’이 턱인 줄 알았대요. 어디인지 정확히 알려 주세요." },
  { id: "size", label: "얼마나 크게", vague: "알맞은 크기로", clear: "지름 2cm 크기로", oops: "‘알맞은 크기’가 접시만 한 줄 알았대요. 얼마나 큰지 알려 주세요." },
  { id: "count", label: "몇 개", vague: "여러 개", clear: "두 개", oops: "‘여러 개’라고 해서 다섯 개나 그렸어요. 몇 개인지 알려 주세요." },
] as const;
type Command = Record<"place" | "size" | "count", Word>;
const HIGH = [[88, 92], [152, 92], [120, 62], [62, 70], [178, 70]], LOW = [[92, 176], [148, 176], [120, 196], [66, 160], [174, 160]];
function DrawEyes() {
  const { pass } = useStep();
  const [command, setCommand] = useState<Command>({ place: "vague", size: "vague", count: "vague" }), [drawn, setDrawn] = useState<Command | null>(null), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("지금 명령 그대로 시켜 보세요. 로봇은 어떻게 알아들을까요?"));
  function draw() {
    setDrawn(command);
    const wrong = SLOTS.find((slot) => command[slot.id] === "vague");
    if (wrong) return setNote(again(wrong.oops));
    setDone(true); setNote(good("멋진 얼굴이에요! 뜻이 하나뿐인 명령이라 로봇이 짐작하지 않았어요.")); pass();
  }
  const eyes = drawn ? (drawn.place === "clear" ? HIGH : LOW).slice(0, drawn.count === "clear" ? 2 : 5) : [], r = drawn?.size === "clear" ? 11 : 27;
  return <StepScreen title="로봇에게 눈을 그리게 해 보세요" lead="이 로봇은 시킨 대로만 해요. 말을 골라 명령을 고치고 다시 시켜 보세요." note={note} run={done ? undefined : { label: "이대로 시키기", onClick: draw }}>
    <div className={styles.split}>
      <svg className={`${styles.stage} ${own.room}`} viewBox="0 0 400 230" role="img" aria-label={drawn ? `로봇이 눈 ${eyes.length}개를 ${drawn.place === "clear" ? "얼굴 위쪽" : "턱"}에 ${drawn.size === "clear" ? "작게" : "아주 크게"} 그렸어요` : "눈이 없는 얼굴 그림과 로봇"}>
        <rect x="18" y="10" width="204" height="210" rx="10" fill="#fff" stroke="#b08a5a" strokeWidth="6" /><circle cx="120" cy="118" r="84" fill="#ffe3c2" stroke="#8a5a3b" strokeWidth="4" /><path d="M96 146Q120 166 144 146" fill="none" stroke="#8a5a3b" strokeWidth="5" strokeLinecap="round" />
        {eyes.map(([x, y]) => <g key={`${x}-${y}`}><circle cx={x} cy={y} r={r} fill="#fff" stroke="#202b3a" strokeWidth="4" /><circle cx={x} cy={y} r={r / 2.2} fill="#202b3a" /></g>)}
        <Robot x={310} y={142} size={1.35} mood={done ? "yay" : drawn ? "oops" : "ok"} /><text x="310" y="34" textAnchor="middle">{drawn ? "시킨 대로 했어요!" : "명령을 주세요."}</text>
      </svg>
      <div className={styles.pane}>
        <p className={own.say}>“눈을 {SLOTS.map((slot) => <b key={slot.id} data-word={command[slot.id]}>{slot[command[slot.id]]}</b>)} 그려.”</p>
        {SLOTS.map((slot) => <div key={slot.id} className={own.slot}><span>{slot.label}</span><StepChoices label={slot.label} items={[{ id: "vague", label: slot.vague }, { id: "clear", label: slot.clear }]} value={command[slot.id]} disabled={done} onChange={(word: Word) => { if (word === command[slot.id]) return; setCommand({ ...command, [slot.id]: word }); setNote(idle("명령을 고쳤어요. 이대로 다시 시켜 보세요.")); }} /></div>)}
      </div>
    </div>
  </StepScreen>;
}

const ORDERS: { words: string[]; vague: number; clear: string; robots: [string, string]; yes: string }[] = [
  { words: ["의자를", "오른쪽으로", "조금", "옮겨."], vague: 2, clear: "30cm", robots: ["1cm 옮겼어요.", "3m나 옮겼어요."], yes: "‘조금’을 ‘30cm’로 바꾸면 두 로봇이 똑같이 옮겨요." },
  { words: ["저녁 7시에", "좋은 노래를", "한 곡", "틀어."], vague: 1, clear: "‘생일 축하 노래’를", robots: ["자장가를 틀었어요.", "록 음악을 틀었어요."], yes: "‘좋은’은 저마다 달라요. 노래 제목을 말하면 뜻이 하나가 돼요." },
  { words: ["책 세 권을", "책장 맨 위 칸에", "잘", "꽂아."], vague: 2, clear: "제목이 바로 보이게 세워서", robots: ["눕혀서 꽂았어요.", "거꾸로 꽂았어요."], yes: "누가 읽어도 뜻이 하나인 성질, 이것이 명확성이에요." },
];
function FindVague() {
  const [picked, setPicked] = useState<number | null>(null);
  const { round, at, solved, note, setNote, win, more } = useRounds(ORDERS, "두 로봇이 왜 다르게 했을까요? 그 까닭이 된 말을 찾아 누르세요.", { label: "다음 명령", note: "이번에도 두 로봇이 다르게 했어요. 어떤 말 때문일까요?" }, () => setPicked(null));
  return <StepScreen title="두 로봇이 다르게 알아들은 말을 찾아보세요" lead="똑같은 명령을 받았는데 결과가 달라요. 사람마다 다르게 읽는 말이 숨어 있어요." note={note} run={more}>
    <div className={styles.split}>
      <div className={own.robots}>{round.robots.map((text, i) => <figure key={i}><svg viewBox="-50 -72 100 128" aria-hidden="true"><Robot x={0} y={0} mood={solved ? "yay" : "ok"} /></svg><figcaption>{solved ? "둘 다 똑같이 했어요!" : text}</figcaption></figure>)}</div>
      <div className={styles.pane}><p className={styles.case}><small>명령 {at + 1} / {ORDERS.length}</small>뜻이 여러 가지인 말을 누르세요.</p>
        <div className={`${styles.words} ${own.words}`} role="group" aria-label="명령">{round.words.map((word, i) => <button key={word} type="button" aria-pressed={picked === i} data-fixed={solved && i === round.vague ? "" : undefined} disabled={solved} onClick={() => { setPicked(i); if (i === round.vague) win(round.yes); else setNote(again(`‘${word.replace(".", "")}’, 이 말은 두 로봇이 똑같이 알아들었어요. 다르게 한 부분을 견주어 보세요.`)); }}>{solved && i === round.vague ? round.clear : word}</button>)}</div>
      </div>
    </div>
  </StepScreen>;
}

// ---- 2. 다섯 조건 ----

type Rule = "out" | "clear" | "end" | "can";
const RULES: { id: Rule; label: string; about: string }[] = [
  { id: "out", label: "출력", about: "출력은 결과가 하나 이상 나오는지 보는 조건이에요." }, { id: "clear", label: "명확성", about: "명확성은 뜻이 하나뿐인지 보는 조건이에요." },
  { id: "end", label: "유한성", about: "유한성은 언젠가 끝나는지 보는 조건이에요." }, { id: "can", label: "수행 가능성", about: "수행 가능성은 정말 할 수 있는 일인지 보는 조건이에요." },
];
const RECIPES: { text: string; rule: Rule; yes: string }[] = [
  { text: "“라면을 끓이고 불을 꺼.” 다 된 라면을 내놓으라는 말이 없어요.", rule: "out", yes: "출력이 빠졌어요! 결과가 하나 이상 나와야 해요." },
  { text: "“스프를 적당히 넣고 라면을 내놔.” 얼마나 넣을지 몰라요.", rule: "clear", yes: "명확성이 빠졌어요! 얼마나 넣는지 뜻이 하나여야 해요." },
  { text: "“눈빛으로 물을 끓여 라면을 내놔.” 로봇 눈에서는 열이 나지 않아요.", rule: "can", yes: "수행 가능성이 빠졌어요! 실제로 할 수 있는 일이어야 해요." },
  { text: "“라면을 내놓은 다음에도 빈 냄비를 계속 데워.” 멈추라는 말이 없어요.", rule: "end", yes: "모두 찾았어요! 처음에 받는 ‘입력’까지 더하면 다섯 조건이에요. 입력은 없을 수도 있어요." },
];
function CheckRecipe() {
  const [picked, setPicked] = useState<Rule | null>(null);
  const { round, at, solved, last, note, setNote, win, more } = useRounds(RECIPES, "명령을 읽고, 어떤 조건이 빠졌는지 골라 보세요.", { label: "다음 명령", note: "이번 명령에는 어떤 조건이 빠졌을까요?" }, () => setPicked(null));
  const found = RECIPES.slice(0, solved ? at + 1 : at).map((item) => item.rule);
  return <StepScreen title="라면 로봇의 명령에서 빠진 조건을 찾아보세요" lead="좋은 알고리즘이 지켜야 할 조건이에요. 명령마다 하나씩 빠져 있어요." note={note} run={more}>
    <div className={styles.split}>
      <div className={styles.pane}>
        <svg className={`${styles.stage} ${own.room}`} viewBox="0 0 400 170" role="img" aria-label="라면을 끓이는 로봇">
          <path d="M0 134H400" stroke="#b08a5a" strokeWidth="8" /><Robot x={110} y={82} size={1} mood={solved ? "yay" : "oops"} />
          <path d="M226 82H334L326 128H234Z" fill="#94a3b8" stroke="#475569" strokeWidth="4" /><path d="M216 88H226M334 88H346" stroke="#475569" strokeWidth="8" strokeLinecap="round" />{round.rule !== "end" && <path d="M236 82q8 -10 16 0t16 0t16 0t16 0t16 0" fill="none" stroke="#fbbf24" strokeWidth="6" />}
          {round.rule === "end" && !solved && <path d="M258 66q-8 -12 0 -22M282 66q-8 -12 0 -22M306 66q-8 -12 0 -22" fill="none" stroke="#94a3b8" strokeWidth="5" strokeLinecap="round" />}
          {round.rule === "can" && !solved && <path d="M130 56L228 92M130 60L228 100" stroke="#ef4444" strokeWidth="3" strokeDasharray="8 6" />}
        </svg>
        <ul className={styles.goals}>{last && solved && <li data-done="">입력</li>}{RULES.map((rule) => <li key={rule.id} data-done={found.includes(rule.id) ? "" : undefined}>{rule.label}</li>)}</ul>
      </div>
      <div className={styles.pane}><p className={styles.case}><small>명령 {at + 1} / {RECIPES.length} · 입력: 라면 1봉지</small>{round.text}</p>
        <StepChoices label="빠진 조건" items={RULES} value={picked} disabled={solved} onChange={(id) => { setPicked(id); if (id === round.rule) win(round.yes); else setNote(again(`${RULES.find((rule) => rule.id === id)!.about} 이 명령의 문제는 무엇인가요?`)); }} /></div>
    </div>
  </StepScreen>;
}

type Stop = "none" | "song" | "line";
const STOPS: { id: Stop; label: string }[] = [{ id: "song", label: "물고기가 노래할 때까지" }, { id: "line", label: "물이 선에 닿을 때까지" }, { id: "none", label: "계속" }];
function StopPouring() {
  const { pass } = useStep();
  const [stop, setStop] = useState<Stop>("none"), [ran, setRan] = useState(false), [tried, setTried] = useState(false), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("먼저 ‘계속 반복하기’ 그대로 ‘시키기’를 눌러 보세요."));
  const { t, running, run, reset } = useRun(), full = stop === "line" ? 6 : 9, level = ran ? t : 0, cups = Math.floor(level);
  function start() {
    setRan(true); setNote(idle("로봇이 물을 부어요."));
    run(full, stop === "line" ? 1800 : 2600, () => {
      setTried(true);
      if (stop === "line") { setDone(true); setNote(good("여섯 컵을 붓고 스스로 멈췄어요! 끝나는 때가 있는 성질을 유한성이라고 해요.")); return pass(); }
      setNote(again(stop === "none" ? "물이 넘쳐서 사람이 전원을 껐어요! 로봇이 스스로 멈추게 하려면 어떻게 할까요?" : "물고기는 노래하지 않아요. 절대 일어나지 않을 일을 기다리니 이번에도 사람이 전원을 껐어요."));
    });
  }
  return <StepScreen title="물 붓는 로봇이 스스로 멈추게 해 보세요" lead="어항에 물을 붓는 명령이에요. 끝나는 조건을 바꾸며 시켜 보세요." note={note} run={done ? undefined : { label: "시키기", disabled: running, onClick: start }}>
    <div className={styles.split}>
      <svg className={`${styles.stage} ${own.room}`} viewBox="0 0 400 220" role="img" aria-label={`물을 ${cups}컵 부었어요.${level > 7 ? " 물이 넘치고 있어요." : ""}`}>
        <Robot x={74} y={130} size={1.2} mood={done ? "yay" : level > 7 ? "oops" : "ok"} />
        {running && <path d="M118 128Q176 84 206 104V170" fill="none" stroke="#38a4dc" strokeWidth="9" strokeLinecap="round" />}
        <path d={`M182 ${196 - Math.min(level, 7) * 17}H372V196H182Z`} fill="#8fd0f2" />{level > 7 && <path d={`M176 78V206H${150 - (level - 7) * 30}M378 78V206H400`} fill="none" stroke="#8fd0f2" strokeWidth="12" />}
        <path d="M182 74V198H372V74" fill="none" stroke="#475569" strokeWidth="5" strokeLinecap="round" /><path d="M182 94H372" stroke="#dc2626" strokeWidth="3" strokeDasharray="8 6" /><text x="366" y="88" textAnchor="end">여기까지</text>
        <g fill="#f97316"><ellipse cx="282" cy="180" rx="19" ry="11" /><path d="M264 180l-14 -10v20z" /><circle cx="292" cy="177" r="2.5" fill="#202b3a" /></g>
      </svg>
      <div className={styles.pane}><StepLoop head={<><StepValue>{STOPS.find((item) => item.id === stop)!.label}</StepValue>반복하기</>} on={running}><StepBlock kind="moving" on={running}>물 한 컵 붓기</StepBlock></StepLoop><p className={styles.monitor}><span>부은 물 <b>{cups}</b>컵</span></p>
        {tried && <StepChoices label="끝나는 조건" items={STOPS} value={stop} disabled={running || done} onChange={(id) => { if (id === stop) return; reset(); setRan(false); setStop(id); setNote(idle("명령을 바꿨어요. 다시 시켜 보세요.")); }} />}</div>
    </div>
  </StepScreen>;
}

// ---- 3. 순차 · 선택 · 반복 ----

type Act = "close" | "go" | "open";
const ACTS: { id: Act; kind: "moving" | "looks" | "flow"; label: string }[] = [{ id: "close", kind: "looks", label: "문 닫기" }, { id: "go", kind: "moving", label: "앞으로 세 걸음 가기" }, { id: "open", kind: "flow", label: "문 열기" }];
/** What each command does to the door and the robot; stops at the first one that cannot work. */
function walk(plan: Act[]) {
  let open = false;
  for (const [i, act] of plan.entries()) {
    if (act === "go") { if (!open) return { steps: i + 1, why: plan.slice(0, i).includes("close") ? "쿵! 들어가기도 전에 문을 닫았어요. ‘문 닫기’는 언제 해야 할까요?" : "쿵! 닫힌 문에 부딪혔어요. 가기 전에 무엇을 해야 할까요?" }; }
    if (act === "open") open = true;
    if (act === "close") { if (!open) return { steps: i + 1, why: "문은 벌써 닫혀 있어요. 지금 할 일이 아니에요." }; open = false; }
  }
  return { steps: plan.length, why: "" };
}
function ThroughDoor() {
  const { pass } = useStep();
  const [plan, setPlan] = useState<Act[]>([]), [ran, setRan] = useState(false), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("명령을 누른 차례대로 순서가 정해져요. 다시 누르면 빠져요."));
  const { t, running, run, reset } = useRun(), result = walk(plan), finished = ran ? Math.floor(t + .001) : 0, now = running ? Math.min(result.steps - 1, finished) : -1;
  const did = plan.slice(0, finished), blocked = !!result.why && finished >= result.steps && plan[result.steps - 1] === "go", opened = did.lastIndexOf("open") > did.lastIndexOf("close"), inside = did.includes("go") && !blocked;
  const moving = running && plan[now] === "go" ? t - now : 0, x = inside ? 312 : blocked ? 154 : 70 + moving * (did.at(-1) === "open" || did.includes("open") && !did.includes("close") ? 242 : 84);
  function start() {
    setRan(true); setNote(idle("위에서부터 하나씩 해요."));
    run(result.steps, result.steps * 700, () => { if (result.why) return setNote(again(result.why)); setDone(true); setNote(good("무사히 들어갔어요! 명령을 위에서부터 하나씩 실행하는 것이 순차 구조예요.")); pass(); });
  }
  return <StepScreen title="로봇이 방에 들어가 문까지 닫게 해 보세요" lead="세 명령의 순서를 정해요. 방 안의 고양이가 나오지 않아야 해요." note={note} run={done ? undefined : { label: "실행하기", disabled: running || plan.length < 3, onClick: start }}>
    <div className={styles.split}>
      <div className={styles.pane}><StepPlan items={ACTS} plan={plan} at={now} disabled={running || done} onPlan={(next) => { reset(); setRan(false); setPlan(next); setNote(idle(next.length === 3 ? "순서를 정했어요. 실행해 보세요." : "다음에 할 명령을 고르세요.")); }} /></div>
      <svg className={`${styles.stage} ${own.room}`} viewBox="0 0 400 220" role="img" aria-label={`문이 ${opened ? "열려" : "닫혀"} 있고, 로봇은 ${inside ? "방 안에" : "방 밖에"} 있어요`}>
        <rect x="210" width="190" height="196" fill="#fdf0d5" /><path d="M0 196H400" stroke="#b08a5a" strokeWidth="8" /><path d="M210 0V40" stroke="#8a5a3b" strokeWidth="14" />
        {opened ? <path d="M210 40L262 56V192L210 192Z" fill="#d9a066" stroke="#8a5a3b" strokeWidth="4" /> : <rect x="203" y="40" width="14" height="152" fill="#d9a066" stroke="#8a5a3b" strokeWidth="4" />}
        <g fill="#f59e0b" stroke="#92400e" strokeWidth="2.5"><ellipse cx="374" cy="180" rx="17" ry="12" /><path d="M350 164l3 -12l7 6h6l7 -6l1 14a12 11 0 0 1 -24 0z" /></g>
        <Robot x={x} y={132} size={1.1} mood={done ? "yay" : blocked ? "oops" : "ok"} />{blocked && <text x="150" y="66">쿵!</text>}
      </svg>
    </div>
  </StepScreen>;
}

type Bin = "red" | "green";
const BINS: { id: Bin; label: string }[] = [{ id: "red", label: "빨간 바구니" }, { id: "green", label: "초록 바구니" }];
const APPLES: Bin[] = ["red", "green", "green", "red", "green"];
function SortApples() {
  const { pass } = useStep();
  const [yes, setYes] = useState<Bin | null>(null), [no, setNo] = useState<Bin | null>(null), [ran, setRan] = useState(false), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("두 빈칸에 넣을 바구니를 골라 보세요."));
  const { t, running, run, reset } = useRun(), moved = ran ? Math.min(APPLES.length, Math.floor(t + .001)) : 0;
  const into = (apple: Bin) => apple === "red" ? yes : no, now = running ? APPLES[moved] : undefined;
  function start() {
    setRan(true); setNote(idle("사과마다 빨간지 확인하고 한쪽 길로만 가요."));
    run(APPLES.length, 3200, () => {
      if (yes !== "red" || no !== "green") return setNote(again(yes !== "red" ? "빨간 사과가 초록 바구니에 들어갔어요. ‘빨간 사과라면’ 쪽을 고쳐 보세요." : "초록 사과까지 빨간 바구니에 들어갔어요. ‘아니면’ 쪽을 고쳐 보세요."));
      setDone(true); setNote(good("색깔대로 담았어요! 조건에 따라 할 일이 달라지는 것이 선택 구조예요.")); pass();
    });
  }
  const change = (set: (bin: Bin) => void) => (bin: Bin) => { reset(); setRan(false); set(bin); setNote(idle("바구니를 정했어요. 두 칸이 차면 시켜 보세요.")); };
  const road = (set: (bin: Bin) => void, value: Bin | null, name: string) => <StepChoices label={name} items={BINS} value={value} disabled={running || done} onChange={change(set)} />;
  return <StepScreen title="사과를 색깔대로 담게 해 보세요" lead="명령은 하나인데 사과는 두 색이에요. 색에 따라 갈 바구니를 정해요." note={note} run={done ? undefined : { label: "다섯 개 담기", disabled: running || !yes || !no, onClick: start }}>
    <div className={styles.split}>
      <div className={styles.loop}><div className={styles.loopHead}>만일 <StepValue>빨간 사과</StepValue>(이)라면</div><div className={styles.loopBody} data-road={now === "red" ? "" : undefined}>{road(setYes, yes, "빨간 사과라면")}</div><div className={styles.loopHead}>아니면</div><div className={styles.loopBody} data-road={now === "green" ? "" : undefined}>{road(setNo, no, "아니면")}</div></div>
      <svg className={`${styles.stage} ${own.room}`} viewBox="0 0 400 220" role="img" aria-label={`빨간 바구니에 ${APPLES.slice(0, moved).filter((apple) => into(apple) === "red").length}개, 초록 바구니에 ${APPLES.slice(0, moved).filter((apple) => into(apple) === "green").length}개`}>
        {BINS.map((bin, i) => <g key={bin.id} transform={`translate(${40 + i * 190} 142)`}><path d="M0 0H130L116 58H14Z" fill={bin.id === "red" ? "#fecaca" : "#bbf7d0"} stroke={bin.id === "red" ? "#b91c1c" : "#15803d"} strokeWidth="5" /><text x="65" y="36" textAnchor="middle">{bin.id === "red" ? "빨강" : "초록"}</text></g>)}
        {APPLES.map((apple, i) => { const bin = i < moved ? into(apple) : null, nth = APPLES.slice(0, i).filter((item) => into(item) === bin).length; return <g key={i} transform={bin ? `translate(${62 + (bin === "red" ? 0 : 190) + nth % 5 * 22} 128)` : `translate(${80 + i * 60} 48)`} className={own.apple}><circle r={bin ? 13 : 19} fill={apple === "red" ? "#dc2626" : "#65a30d"} stroke="#fff" strokeWidth="2" /><path d={bin ? "M0 -12v-6" : "M0 -18v-9"} stroke="#6b4a2f" strokeWidth="4" strokeLinecap="round" /><text y="6" textAnchor="middle" className={own.mark}>{apple === "red" ? "빨" : "초"}</text></g>; })}
      </svg>
    </div>
  </StepScreen>;
}

const FENCE = 8;
function PaintFence() {
  const { pass } = useStep();
  const [times, setTimes] = useState(3), [ran, setRan] = useState(false), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("울타리가 몇 칸인지 세어 보고 횟수를 정하세요."));
  const { t, running, run, reset } = useRun(), painted = ran ? Math.min(Math.floor(t + .001), FENCE) : 0, over = ran && t > FENCE;
  function start() {
    setRan(true); setNote(idle("칠하고 한 칸 가기를 되풀이해요."));
    run(times, times * 300, () => {
      if (times !== FENCE) return setNote(again(times < FENCE ? `${times}칸만 칠했어요. 아직 ${FENCE - times}칸이 남았어요.` : "울타리가 끝났는데도 허공에 붓질을 했어요. 횟수를 줄여 보세요."));
      setDone(true); setNote(good("명령 두 개로 여덟 칸을 모두 칠했어요! 같은 명령을 되풀이하는 것이 반복 구조예요.")); pass();
    });
  }
  return <StepScreen title="명령 두 개로 울타리를 다 칠해 보세요" lead="한 칸씩 따로 시키면 명령이 열여섯 개예요. 되풀이할 횟수만 정해 주세요." note={note} run={done ? undefined : { label: "칠하기 시작", disabled: running, onClick: start }}>
    <div className={styles.split}>
      <div className={styles.pane}><StepLoop head={<><StepValue>{times}</StepValue>번 반복하기{running && <em>{Math.min(times, Math.floor(t) + 1)}번째</em>}</>} on={running}><StepBlock kind="brush">울타리 한 칸 칠하기</StepBlock><StepBlock kind="moving">옆으로 한 칸 가기</StepBlock></StepLoop><Stepper label="되풀이할 횟수" value={times} min={1} max={10} unit="번" disabled={running || done} onChange={(value) => { reset(); setRan(false); setTimes(value); setNote(idle("횟수를 바꿨어요. 다시 칠해 보세요.")); }} /></div>
      <svg className={`${styles.stage} ${own.room}`} viewBox="0 0 400 220" role="img" aria-label={`울타리 ${FENCE}칸 가운데 ${painted}칸을 칠했어요`}>
        <path d="M14 108H346M14 156H346" stroke="#b08a5a" strokeWidth="9" />{Array.from({ length: FENCE }, (_, i) => <path key={i} d={`M${20 + i * 41} 190V92l15 -16l15 16V190Z`} fill={i < painted ? "#38a4dc" : "#fff"} stroke="#8a5a3b" strokeWidth="4" />)}
        <Robot x={Math.min(372, 34 + (ran ? t : 0) * 41)} y={142} size={.72} mood={done ? "yay" : over ? "oops" : "ok"} />
      </svg>
    </div>
  </StepScreen>;
}

export const SANDWICH_STEPS: Record<string, ComponentType[]> = {
  clear: [DrawEyes, FindVague],
  finite: [CheckRecipe, StopPouring],
  structure: [ThroughDoor, SortApples, PaintFence],
};
