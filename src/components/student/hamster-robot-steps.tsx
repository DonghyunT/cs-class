"use client";

import { useState, type ComponentType } from "react";
import { StepBlock, StepChoices, StepScreen, StepSlider, StepValue, Stepper, Truth, again, good, idle, useRounds, useRun, useStep } from "./concept-step-screen";
import { Palm, Robot } from "./hamster-parts";
import styles from "./concept-steps.module.css";
import own from "./hamster-steps.module.css";

// Activities of the first Hamster-S lesson, set in a robot lab: wake the sensors, be the code, send signals, connect, and time it.
// They never show a mission's own program or the case a check question or the quiz asks about. What each one teaches is in PRD §4.1.6.

const stage = `${styles.stage} ${own.lab}`;

// ---- 1. 입력 ----

type Sensor = "near" | "floor" | "light";
const SENSORS: { id: Sensor; label: string }[] = [{ id: "near", label: "근접 센서" }, { id: "floor", label: "바닥 센서" }, { id: "light", label: "밝기 센서" }];
const SENSOR_SPOT: Record<Sensor, [number, number]> = { near: [214, 118], floor: [176, 150], light: [146, 92] };
const EVENTS: { text: string; answer: Sensor; why: Partial<Record<Sensor, string>>; yes: string }[] = [
  { text: "로봇 앞으로 손이 다가왔어요.", answer: "near", why: { floor: "바닥 센서는 아래쪽만 봐요. 손은 로봇 앞에 있어요.", light: "밝기 센서는 빛의 세기를 재요. 앞에 무엇이 왔는지는 다른 센서가 알아채요." }, yes: "앞쪽의 근접 센서가 가까이 온 손을 알아챘어요." },
  { text: "교실 불이 꺼졌어요.", answer: "light", why: { near: "근접 센서는 앞에 가까이 온 물체를 알아채요. 지금은 앞에 아무것도 없어요.", floor: "바닥 센서는 로봇 바로 아래의 바닥을 봐요. 교실이 어두워진 것은 다른 센서가 알아채요." }, yes: "밝기 센서가 빛이 약해진 것을 알아챘어요." },
  { text: "로봇 아래에 검은 선이 나타났어요.", answer: "floor", why: { near: "근접 센서는 앞을 봐요. 선은 로봇 아래에 있어요.", light: "밝기 센서는 주변의 빛을 재요. 바닥에 그은 선은 다른 센서가 봐요." }, yes: "아래쪽의 바닥 센서가 검은 선을 알아챘어요. 센서마다 알아채는 것이 달라요." },
];
function WakeSensors() {
  const [picked, setPicked] = useState<Sensor | null>(null);
  const { round, at, solved, note, setNote, win, more } = useRounds(EVENTS, "무슨 일이 생겼는지 보고 센서를 골라 보세요.", { label: "다음 일", note: "이번에는 어떤 센서가 알아챌까요?" }, () => setPicked(null));
  const dark = round.answer === "light";
  return <StepScreen title="알아챈 센서를 찾아보세요" lead="햄스터S에게 일이 생겼어요. 어떤 센서가 알아챌까요?" note={note} run={more}>
    <div className={styles.split}>
      <svg className={stage} viewBox="0 0 380 230" role="img" aria-label={round.text}>
        {dark && <rect width="380" height="230" fill="#26364d" />}
        <g transform="translate(320 34)"><path d="M0 -34V-14" stroke={dark ? "#8fa3bf" : "#64748b"} strokeWidth="3" /><path d="M-22 8q22 -40 44 0z" fill={dark ? "#64748b" : "#fbbf24"} />{!dark && <path d="M-26 14l-12 16M0 16v20M26 14l12 16" stroke="#fbbf24" strokeWidth="4" strokeLinecap="round" />}</g>
        {round.answer === "floor" && <path d="M165 0V230" stroke="#1f2937" strokeWidth="22" />}
        <Robot x={165} y={122} size={2.6} led={solved ? "#22c55e" : undefined} />
        {round.answer === "near" && <Palm x={268} y={118} />}
        {picked && <circle cx={SENSOR_SPOT[picked][0]} cy={SENSOR_SPOT[picked][1]} r="17" fill={solved ? "#22c55e55" : "#f59e0b55"} stroke={solved ? "#15803d" : "#d97706"} strokeWidth="4" />}
      </svg>
      <div className={styles.pane}>
        <p className={styles.case}><small>{at + 1} / {EVENTS.length}</small>{round.text}</p>
        <StepChoices label="알아챈 센서" items={SENSORS} value={picked} disabled={solved} onChange={(id) => { setPicked(id); if (id === round.answer) win(round.yes); else setNote(again(round.why[id]!)); }} />
      </div>
    </div>
  </StepScreen>;
}

const FOUND = 6;
function ShowHand() {
  const { pass } = useStep();
  const [far, setFar] = useState(20), [seen, setSeen] = useState({ yes: false, no: false });
  const found = far <= FOUND;
  function move(value: number) {
    const yes = seen.yes || value <= FOUND, no = seen.no || yes && value > FOUND;
    setFar(value); setSeen({ yes, no }); if (yes && no) pass();
  }
  const note = seen.no ? good("손이 가까우면 참, 멀면 거짓이에요. 센서는 알아챈 것을 이렇게 컴퓨터에 알려 줘요.") : found ? idle("로봇이 손을 찾았어요! 이제 손을 다시 멀리 떼어 보세요.") : again(`손이 ${far}cm 떨어져 있어서 아직 거짓이에요. 더 가까이 가 보세요.`);
  return <StepScreen title="손을 움직여 로봇을 깨워 보세요" lead="막대로 손을 가까이 했다가 다시 멀리 떼어 보세요. ‘손 찾음?’이 어떻게 바뀌나요?" note={far === 20 && !seen.yes ? idle("막대를 왼쪽으로 밀면 손이 로봇에게 다가가요.") : note}>
    <div className={styles.split}>
      <svg className={stage} viewBox="0 0 380 200" role="img" aria-label={`손과 로봇 사이 ${far}cm. 로봇의 LED가 ${found ? "켜졌어요" : "꺼져 있어요"}`}>
        <path d="M104 70L168 50V150L104 130Z" fill={found ? "#bbf7d0" : "#d6ebe5"} />
        <Robot x={64} y={100} size={2} led={found ? "#22c55e" : undefined} />
        <Palm x={118 + far * 10} y={98} />
      </svg>
      <div className={styles.pane}>
        <StepBlock kind="hardware">손 찾음? <Truth value={found} /></StepBlock>
        <StepSlider label="로봇과 손 사이" value={far} min={2} max={20} unit="cm" onChange={move} />
        <ul className={styles.goals}><li data-done={seen.yes ? "" : undefined}>참 만들기</li><li data-done={seen.no ? "" : undefined}>다시 거짓 만들기</li></ul>
      </div>
    </div>
  </StepScreen>;
}

// ---- 2. 처리 ----

const SIGNALS = [false, true, true, false];
function BeTheCode() {
  const { pass } = useStep();
  const [at, setAt] = useState(0), [sent, setSent] = useState<boolean | null>(null);
  const [note, setNote] = useState(idle("센서가 첫 소식을 보냈어요. 코드대로라면 어떤 명령일까요?"));
  const { running, run } = useRun();
  const done = at === SIGNALS.length, hand = SIGNALS[Math.min(at, SIGNALS.length - 1)];
  function command(alarm: boolean) {
    if (alarm !== hand) return setNote(again(hand ? "‘손 찾음?’이 참이에요. 코드에서 ‘이라면’ 바로 아래 칸을 보세요." : "‘손 찾음?’이 거짓이에요. 코드에서 ‘아니면’ 아래 칸을 보세요."));
    setSent(alarm); setNote(idle(alarm ? "로봇이 경고 신호를 보내요." : "로봇이 조용히 기다려요."));
    // The robot answers this reading before the next one comes in.
    run(1, 800, () => {
      setAt(at + 1);
      if (at + 1 === SIGNALS.length) { setNote(good("센서는 알려 주기만 했어요. 무엇을 할지 조건을 따져 정하는 일, 그것이 처리예요.")); return pass(); }
      setSent(null); setNote(idle(`${alarm ? "경고 신호를 보냈어요." : "조용히 기다렸어요."} 센서가 다음 소식을 보냈어요.`));
    });
  }
  return <StepScreen title="내가 코드가 되어 명령을 내려 보세요" lead="센서가 보낸 소식을 코드에 넣어 보고, 로봇에게 보낼 명령을 골라요." note={note} waiting={running}>
    <div className={styles.split}>
      <div className={styles.pane}>
        <div className={styles.loop}><div className={styles.loopHead}>만일 <StepValue>손 찾음?</StepValue>(이)라면</div><div className={styles.loopBody}><StepBlock kind="hardware">경고 신호 보내기</StepBlock></div><div className={styles.loopHead}>아니면</div><div className={styles.loopBody}><StepBlock kind="hardware">조용히 기다리기</StepBlock></div></div>
        <div className={own.row}><button type="button" disabled={done || running} onClick={() => command(true)}>‘경고 신호’ 명령 보내기</button><button type="button" disabled={done || running} onClick={() => command(false)}>‘기다리기’ 명령 보내기</button></div>
      </div>
      <div className={styles.pane}>
        <p className={styles.case}><small>센서 소식 {Math.min(at + 1, SIGNALS.length)} / {SIGNALS.length}</small><span>손 찾음? <Truth value={hand} /></span></p>
        <svg className={stage} viewBox="0 0 380 170" role="img" aria-label={sent === null ? "로봇이 명령을 기다려요" : sent ? "로봇이 빨간 불과 소리로 경고해요" : "로봇이 조용히 기다려요"}>
          <Robot x={130} y={104} size={2} led={sent ? "#ef4444" : undefined} beep={!!sent} />{!done && hand && <Palm x={236} y={102} />}
        </svg>
      </div>
    </div>
  </StepScreen>;
}

// ---- 3. 출력 ----

type Out = "led" | "beep" | "wheel";
const OUTS: { id: Out; label: string }[] = [{ id: "wheel", label: "바퀴" }, { id: "led", label: "LED" }, { id: "beep", label: "부저" }];
const JOBS: { text: string; answer: Out; why: Partial<Record<Out, string>>; yes: string }[] = [
  { text: "시끄러운 체육관에서 멀리 있는 친구에게 준비됐다고 알려요.", answer: "led", why: { beep: "삐 소리를 냈지만 너무 시끄러워서 친구가 못 들었어요. 눈에 보이는 출력을 찾아보세요.", wheel: "로봇이 조금 움직였지만 멀어서 친구가 알아보지 못했어요. 멀리서도 잘 보이는 출력을 찾아보세요." }, yes: "LED의 밝은 빛은 시끄러운 곳에서도 잘 보여요." },
  { text: "눈을 가린 술래에게 로봇이 있는 곳을 알려요.", answer: "beep", why: { led: "불을 켰지만 술래는 눈을 가려서 볼 수 없어요. 귀로 알 수 있는 출력을 찾아보세요.", wheel: "로봇이 움직여도 술래는 볼 수 없어요. 귀로 알 수 있는 출력을 찾아보세요." }, yes: "부저의 삐 소리는 보지 않아도 들려요." },
  { text: "책상 위의 지우개를 친구 쪽으로 밀어 줘요.", answer: "wheel", why: { led: "불빛은 지우개를 밀 수 없어요. 로봇이 직접 움직여야 해요.", beep: "소리는 지우개를 밀 수 없어요. 로봇이 직접 움직여야 해요." }, yes: "바퀴로 앞으로 가서 지우개를 밀었어요. 빛·소리·움직임은 모두 출력이에요." },
];
function PickOutput() {
  const [picked, setPicked] = useState<Out | null>(null);
  const { round, at, solved, note, setNote, win, more } = useRounds(JOBS, "누구에게 무엇을 전해야 하는지 읽고 골라 보세요.", { label: "다음 부탁", note: "이번 부탁에는 어떤 출력이 알맞을까요?" }, () => setPicked(null));
  const push = picked === "wheel" ? 60 : 0;
  return <StepScreen title="로봇이 부탁을 들어주게 해 보세요" lead="바퀴, LED, 부저 가운데 부탁에 꼭 맞는 출력을 골라요." note={note} run={more}>
    <div className={styles.split}>
      <svg className={stage} viewBox="0 0 380 210" role="img" aria-label={picked ? `로봇이 ${OUTS.find((item) => item.id === picked)!.label}로 나타냈어요` : "로봇이 부탁을 기다려요"}>
        <path d="M20 168H360" stroke="#8fb3a9" strokeWidth="4" strokeLinecap="round" />
        <g className={own.slide} style={{ transform: `translateX(${push}px)` }}><Robot x={100} y={118} size={2} led={picked === "led" ? "#facc15" : undefined} beep={picked === "beep"} />{round.answer === "wheel" && <g transform="translate(196 118)"><rect x="-18" y="-15" width="44" height="30" rx="5" fill="#fff" stroke="#475569" strokeWidth="2.5" /><rect x="-18" y="-15" width="24" height="30" rx="5" fill="#60a5fa" stroke="#475569" strokeWidth="2.5" /></g>}</g>
        <g transform="translate(330 112)"><circle cy="-30" r="17" fill="#f6d3ae" stroke="#7c4a03" strokeWidth="2.5" /><path d="M-22 26v-14a22 22 0 0 1 44 0v14z" fill="#a9d6b8" stroke="#202b3a" strokeWidth="2.5" />
          {round.answer === "beep" ? <path d="M-17 -34H17" stroke="#7c3aed" strokeWidth="9" /> : <><circle cx="-6" cy="-31" r="2.4" fill="#202b3a" /><circle cx="6" cy="-31" r="2.4" fill="#202b3a" /></>}
          <path d={solved ? "M-7 -22q7 8 14 0" : "M-5 -20h10"} fill="none" stroke="#202b3a" strokeWidth="2.4" strokeLinecap="round" /></g>
        {round.answer === "led" && <text className={styles.hintText} x="228" y="40" textAnchor="middle">와아! 쿵쿵! 와아!</text>}
      </svg>
      <div className={styles.pane}>
        <p className={styles.case}><small>부탁 {at + 1} / {JOBS.length}</small>{round.text}</p>
        <StepChoices label="쓸 출력" items={OUTS} value={picked} disabled={solved} onChange={(id) => { setPicked(id); if (id === round.answer) win(round.yes); else setNote(again(round.why[id]!)); }} />
      </div>
    </div>
  </StepScreen>;
}

const PARTS = ["입력", "처리", "출력"] as const, IS_PART = ["입력이에요", "처리예요", "출력이에요"], FILLED = ["입력을", "처리를"];
const PART_HINT = ["먼저 센서로 알아채는 일부터 찾아보세요.", "알아챈 것을 보고 할 일을 정하는 일을 찾아보세요.", "정한 대로 바깥에 나타내는 일을 찾아보세요."];
const MACHINES: { name: string; cards: { text: string; part: number }[] }[] = [
  { name: "자동 손 소독기", cards: [{ text: "소독약을 칙 뿌려요", part: 2 }, { text: "아래에 손이 온 것을 알아채요", part: 0 }, { text: "손이 있으면 뿌리기로 정해요", part: 1 }] },
  { name: "자동문", cards: [{ text: "사람이 있으면 열기로 정해요", part: 1 }, { text: "문을 옆으로 밀어 열어요", part: 2 }, { text: "문 앞에 사람이 온 것을 알아채요", part: 0 }] },
];
function SortMachine() {
  const [full, setFull] = useState(0);
  const { round, at, solved, note, setNote, win, more } = useRounds(MACHINES, "가장 먼저 일어나는 ‘입력’ 카드부터 눌러 보세요.", { label: "다음 기계", note: "자동문도 입력 → 처리 → 출력 순서로 눌러 보세요." }, () => setFull(0));
  function put(card: { text: string; part: number }) {
    if (card.part !== full) return setNote(again(`‘${card.text}’는 ${IS_PART[card.part]}. ${PART_HINT[full]}`));
    setFull(full + 1);
    if (full === 2) win(`${round.name}도 입력 → 처리 → 출력 순서로 움직여요. 로봇과 똑같죠?`); else setNote(idle(`${FILLED[full]} 채웠어요. ${PART_HINT[full + 1]}`));
  }
  return <StepScreen title="기계의 세 단계를 채워 보세요" lead="기계가 하는 일을 입력 → 처리 → 출력 순서로 눌러요." note={note} run={more}>
    <div className={styles.wide}>
      <p className={styles.case}><small>기계 {at + 1} / {MACHINES.length}</small>{round.name}</p>
      <ol className={own.stages}>{PARTS.map((part, i) => <li key={part} data-full={i < full ? "" : undefined}><strong>{i + 1}. {part}</strong>{i < full && round.cards.find((card) => card.part === i)!.text}</li>)}</ol>
      <div className={own.row}>{round.cards.map((card) => <button key={card.text} type="button" disabled={solved || card.part < full} onClick={() => put(card)}>{card.text}</button>)}</div>
    </div>
  </StepScreen>;
}

// ---- 4. 연결 ----

function ConnectRobot() {
  const { pass } = useStep();
  const [on, setOn] = useState({ dongle: false, power: false, link: false }), [moved, setMoved] = useState(false);
  const [note, setNote] = useState(idle("먼저 명령을 그냥 보내 볼까요? 아니면 필요한 것부터 준비해 보세요."));
  const missing = !on.dongle ? "컴퓨터에 USB 동글이 없어서 명령이 나갈 길이 없어요." : !on.power ? "로봇의 전원이 꺼져 있어서 명령을 받지 못해요." : !on.link ? "동글과 로봇은 준비됐는데 아직 서로 이어지지 않았어요. 작업실에서 연결해 보세요." : "";
  function link() {
    if (missing && (!on.dongle || !on.power)) return setNote(again(`연결할 수 없어요. ${missing}`));
    setOn({ ...on, link: true }); setNote(idle("연결됐어요! 이제 명령을 보내 보세요."));
  }
  function send() {
    if (missing) return setNote(again(`로봇이 그대로예요. ${missing}`));
    setMoved(true); setNote(good("명령이 동글에서 무선으로 날아가 로봇이 움직였어요. 동글 → 전원 → 연결을 기억하세요.")); pass();
  }
  return <StepScreen title="로봇에게 명령이 닿게 해 보세요" lead="필요한 것을 준비한 다음 ‘앞으로 가기’ 명령을 보내요." note={note} run={moved ? undefined : { label: "명령 보내기", onClick: send }}>
    <div className={styles.wide}>
      <svg className={stage} viewBox="0 0 620 210" role="img" aria-label={`동글 ${on.dongle ? "꽂음" : "없음"}, 로봇 전원 ${on.power ? "켜짐" : "꺼짐"}, ${on.link ? "연결됨" : "연결 안 됨"}${moved ? ", 로봇이 앞으로 갔어요" : ""}`}>
        <rect x="40" y="34" width="180" height="112" rx="10" fill="#fff" stroke="#475569" strokeWidth="4" /><path d="M20 166H240L226 146H34Z" fill="#cbd5e1" stroke="#475569" strokeWidth="4" strokeLinejoin="round" />
        <rect x="70" y="72" width="120" height="32" rx="7" fill="#0f766e" /><text x="130" y="93" textAnchor="middle" fontSize="15" fontWeight="700" fill="#fff">앞으로 가기</text>
        {on.dongle ? <g><rect x="238" y="150" width="34" height="16" rx="4" fill="#2563eb" stroke="#1e3a8a" strokeWidth="2.5" /><text x="258" y="190" textAnchor="middle" fontSize="15" fontWeight="700" fill="#1e3a8a">동글</text></g> : <rect x="238" y="150" width="34" height="16" rx="4" fill="none" stroke="#94a3b8" strokeWidth="2.5" strokeDasharray="5 4" />}
        {on.link ? <path d="M292 138q14 20 0 40M314 128q22 30 0 60M336 118q30 40 0 80" fill="none" stroke="#2563eb" strokeWidth="5" strokeLinecap="round" /> : <path d="M296 158H352" stroke="#94a3b8" strokeWidth="4" strokeDasharray="4 9" strokeLinecap="round" />}
        <g className={own.slide} style={{ transform: `translateX(${moved ? 90 : 0}px)` }} opacity={on.power ? 1 : .5}><Robot x={424} y={130} size={1.9} led={on.link ? "#22c55e" : on.power ? "#facc15" : undefined} /></g>
        <text x="424" y="60" textAnchor="middle" fontSize="16" fontWeight="700" fill="#45556a">{on.power ? "전원 켜짐" : "전원 꺼짐"}</text>
      </svg>
      <div className={own.row}>
        <button type="button" disabled={on.link} onClick={link}>작업실에서 ‘햄스터S 연결하기’</button>
        <button type="button" disabled={on.power} onClick={() => { setOn({ ...on, power: true }); setNote(idle("로봇이 켜졌어요. 더 필요한 것이 있을까요?")); }}>로봇 전원 켜기</button>
        <button type="button" disabled={on.dongle} onClick={() => { setOn({ ...on, dongle: true }); setNote(idle("동글을 꽂았어요. 더 필요한 것이 있을까요?")); }}>컴퓨터에 USB 동글 꽂기</button>
      </div>
    </div>
  </StepScreen>;
}

// ---- 5. 시간 ----

const LANE = 60, spot = (seconds: number) => 60 + seconds * LANE;
const LEDS = [0, 1, 3, 4].map((id) => ({ id, label: `${id}초` }));
function WhenLight() {
  const { pass } = useStep();
  const [picked, setPicked] = useState<number | null>(null), [ran, setRan] = useState(false), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("코드를 위에서부터 읽고 예상해 보세요."));
  const { t, running, run, reset } = useRun();
  const lit = ran && t >= 3, place = t <= 3 ? t : 3 - (t - 3);
  function start() {
    setRan(true); setNote(idle("시계와 로봇을 함께 보세요."));
    run(4, 3200, () => { setDone(true); setNote(picked === 3 ? good("맞아요! 3초 동안 다 간 다음에야 아래 블록으로 넘어가서 불을 켰어요.") : idle("불은 3초에 켜졌어요. ‘앞으로 3초 이동하기’가 끝나야 아래 블록을 실행해요.")); pass(); });
  }
  return <StepScreen title="LED가 켜지는 때를 맞혀 보세요" lead="시작하고 몇 초 뒤에 불이 켜질까요? 예상을 고르고 실행해 보세요." note={note} run={done ? undefined : { label: "실행하기", disabled: picked === null || running, onClick: start }}>
    <div className={styles.split}>
      <div className={styles.pane}>
        <div className={styles.code}><StepBlock kind="hardware" on={running && t < 3}>앞으로 <StepValue>3</StepValue>초 이동하기</StepBlock><StepBlock kind="hardware" on={running && t >= 3 && t < 3.15}>LED 켜기</StepBlock><StepBlock kind="hardware" on={running && t >= 3.15}>뒤로 <StepValue>1</StepValue>초 이동하기</StepBlock></div>
        <StepChoices label="내 예상" items={LEDS} value={picked} disabled={running || done} onChange={(id) => { reset(); setRan(false); setPicked(id); setNote(idle("예상을 골랐어요. 실행해 보세요.")); }} />
      </div>
      <svg className={stage} viewBox="0 0 380 250" role="img" aria-label={done ? "3초에 불이 켜졌고 4초에 모두 끝났어요" : "0초부터 4초까지의 시간 막대와 로봇"}>
        <path d="M70 108H350" stroke="#8fb3a9" strokeWidth="3" />{[0, 1, 2, 3].map((n) => <path key={n} d={`M${70 + n * 70} 100V116`} stroke={n ? "#8fb3a9" : "#0f5e56"} strokeWidth={n ? 3 : 6} strokeLinecap="round" />)}<text x="70" y="136" textAnchor="middle" fontSize="15" fontWeight="700" fill="#0f5e56">출발</text>
        <Robot x={70 + place * 70} y={60} size={1.7} led={lit ? "#facc15" : undefined} />
        <path d={`M${spot(0)} 186H${spot(4)}`} stroke="#b7d6cd" strokeWidth="14" strokeLinecap="round" /><path d={`M${spot(0)} 186H${spot(ran ? t : 0)}`} stroke="#0f766e" strokeWidth="14" strokeLinecap="round" />
        {[0, 1, 2, 3, 4].map((n) => <text key={n} x={spot(n)} y="226" textAnchor="middle" fontSize="16" fontWeight="700" fill="#45556a">{n}초</text>)}
        {picked !== null && <g transform={`translate(${spot(picked)} 186)`}><circle r="14" fill="none" stroke="#d9602b" strokeWidth="4" strokeDasharray="5 4" /><text y="-22" textAnchor="middle" fontSize="14" fontWeight="700" fill="#b3471a">내 예상</text></g>}
        {lit && <circle cx={spot(3)} cy="186" r="8" fill="#facc15" stroke="#854d0e" strokeWidth="2.5" />}
      </svg>
    </div>
  </StepScreen>;
}

function HitTheBell() {
  const { pass } = useStep();
  const [go, setGo] = useState(2), [back, setBack] = useState(1), [ran, setRan] = useState(false), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("두 숫자를 바꾸면 끝나는 시각과 멈추는 곳이 함께 바뀌어요."));
  const { t, running, run, reset } = useRun();
  const total = go + back, at = t <= go ? t : go - (t - go), change = (set: (value: number) => void) => (value: number) => { reset(); setRan(false); set(value); setNote(idle("숫자를 바꿨어요. 실행해 보세요.")); };
  function start() {
    setRan(true); setNote(idle("시계와 로봇을 함께 보세요."));
    run(total, Math.min(3600, total * 450), () => {
      if (total !== 5) return setNote(again(`${go - back === 1 ? "별에는 섰어요! 그런데 " : ""}${go}초 + ${back}초라서 ${total}초에 삐 소리가 났어요. ‘앞으로’와 ‘뒤로’의 초를 더해 5초가 되게 해 보세요.`));
      if (go - back !== 1) return setNote(again(`시간은 딱 5초예요! 그런데 로봇이 별에 서지 않았어요. ‘앞으로’를 ${go - back > 1 ? "줄이고 ‘뒤로’를 늘려" : "늘리고 ‘뒤로’를 줄여"} 보세요.`));
      setDone(true); setNote(good("성공! 앞의 두 블록이 다 끝난 5초에 삐 소리가 났어요. 블록 순서가 곧 로봇이 움직이는 순서예요.")); pass();
    });
  }
  return <StepScreen title="5초에 별 위에서 삐 소리를 내 보세요" lead="로봇은 1초에 한 칸씩 가요. 앞으로 갈 시간과 뒤로 갈 시간을 정해 보세요." note={note} run={done ? undefined : { label: "실행하기", disabled: running, onClick: start }}>
    <div className={styles.split}>
      <div className={styles.pane}>
        <div className={styles.code}><StepBlock kind="hardware" on={running && t < go}>앞으로 <StepValue>{go}</StepValue>초 이동하기</StepBlock><StepBlock kind="hardware" on={running && t >= go}>뒤로 <StepValue>{back}</StepValue>초 이동하기</StepBlock><StepBlock kind="hardware" on={ran && !running}>삐 소리내기</StepBlock></div>
        <div className={styles.steppers}><Stepper label="앞으로" value={go} min={1} max={5} unit="초" disabled={running || done} onChange={change(setGo)} /><Stepper label="뒤로" value={back} min={1} max={5} unit="초" disabled={running || done} onChange={change(setBack)} /></div>
      </div>
      <svg className={stage} viewBox="0 0 390 210" role="img" aria-label={`별은 출발선보다 한 칸 앞에 있어요. ${ran && !running ? `로봇은 ${total}초에 ${go === back ? "출발선에" : `${Math.abs(go - back)}칸 ${go < back ? "뒤에" : "앞에"}`} 멈췄어요` : ""}`}>
        <text className={own.clock} x="360" y="36" textAnchor="end" fill="#0f5e56">{(ran ? t : 0).toFixed(1)}초</text>
        {[-4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map((n) => <path key={n} d={`M${170 + n * 34} 150V166`} stroke={n ? "#8fb3a9" : "#0f5e56"} strokeWidth={n ? 3 : 6} strokeLinecap="round" />)}
        <path d="M4 158H372" stroke="#8fb3a9" strokeWidth="3" /><text x="170" y="192" textAnchor="middle" fontSize="15" fontWeight="700" fill="#0f5e56">출발</text>
        <path className={styles.star} transform="translate(204 182) scale(1.300)" d="M0 -11L3 -4L11 -3L5 2L7 10L0 6L-7 10L-5 2L-11 -3L-3 -4Z" />
        <Robot x={170 + (ran ? at : 0) * 34} y={108} size={1.25} led={done ? "#22c55e" : undefined} beep={ran && !running} />
      </svg>
    </div>
  </StepScreen>;
}

export const HAMSTER_ROBOT_STEPS: Record<string, ComponentType[]> = {
  hc0: [WakeSensors, ShowHand],
  hc1: [BeTheCode],
  hc2: [PickOutput, SortMachine],
  hc3: [ConnectRobot],
  hc4: [WhenLight, HitTheBell],
};
