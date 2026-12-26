"use client";

import { useState, type ComponentType, type CSSProperties } from "react";
import { HOLD, StepBlock, StepChoices, StepScreen, StepSlider, StepValue, again, eun, good, idle, ieyo, iga, wa, useRounds, useRun, useSettled, useStep } from "./concept-step-screen";
import { Palm, Robot } from "./hamster-parts";
import styles from "./concept-steps.module.css";
import own from "./hamster-steps.module.css";

// Activities of the pet-robot lesson, in the pet's room: feel the distance, set how shy it is, find the hand, and give it a character.
// They never use the sensor values or conditions that a mission, a check question or the quiz asks about. See PRD §4.1.9.

const room = `${styles.stage} ${own.room}`;
const Gauge = ({ name, value }: { name: string; value: number }) => <div className={own.gauge}><span>{name}</span><i style={{ "--v": `${Math.min(100, value)}%` } as CSSProperties} /><b>{value}</b></div>;
/** What a proximity sensor reads for a hand `far` cm away: the light that comes back fades quickly. */
const near = (far: number) => Math.round(76 * Math.exp(-(far - 1) / 6.5)) + 2;

// ---- 1. 근접 센서 ----

function FindDistance() {
  const [far, setFar] = useState(18), [touched, setTouched] = useState(false);
  const value = near(far), right = value >= 37 && value <= 43, settled = useSettled(right), rays = Math.max(1, Math.round(value / 9));
  const note = !touched ? idle("막대를 움직이며 손의 거리와 센서 값이 어떻게 함께 바뀌는지 보세요.") : right ? !settled ? HOLD : good(`${far}cm에서 ${iga(value)} 나왔어요. 가까울수록 되돌아오는 빛이 많아져 값이 커져요.`)
    : settled ? idle(`${far}cm에서는 ${ieyo(value)}. 가까워지면 커지고 멀어지면 작아져요.`) : value < 37 ? again(`지금 값은 ${ieyo(value)}. 40보다 작으니 손을 어느 쪽으로 옮길까요?`) : again(`지금 값은 ${ieyo(value)}. 40보다 크니 손을 어느 쪽으로 옮길까요?`);
  return <StepScreen title="센서 값이 40쯤 되는 곳에 손을 놓아 보세요" lead="막대로 손을 옮기면 근접 센서 값이 바뀌어요. 37에서 43 사이면 성공이에요." note={note}>
    <div className={styles.split}>
      <svg className={room} viewBox="0 0 380 190" role="img" aria-label={`손과 로봇 사이 ${far}cm, 근접 센서 값 ${value}`}>
        {Array.from({ length: rays }, (_, i) => <path key={i} d={`M${98 + far * 9.5} ${96 + (i - (rays - 1) / 2) * 9}H96`} stroke="#e11d48" strokeWidth="2.5" strokeDasharray="7 5" opacity=".6" />)}
        <Robot x={58} y={96} size={1.8} /><Palm x={112 + far * 10} y={94} />
      </svg>
      <div className={styles.pane}><Gauge name="근접 센서" value={value} /><StepSlider label="로봇과 손 사이" value={far} min={1} max={20} step={.5} unit="cm" onChange={(next) => { setTouched(true); setFar(next); }} /></div>
    </div>
  </StepScreen>;
}

// ---- 2. 기준값 ----

const FRIEND = 55, PASSER = 24, reach = (value: number) => 1 + 6.5 * Math.log(76 / Math.max(1, value - 2));
const Guest = ({ x, y, color, name, hello }: { x: number; y: number; color: string; name: string; hello: boolean }) => <g transform={`translate(${x} ${y})`}><circle cy="-24" r="14" fill="#f6d3ae" stroke="#7c4a03" strokeWidth="2.5" /><path d="M-18 20v-10a18 18 0 0 1 36 0v10z" fill={color} stroke="#202b3a" strokeWidth="2.5" /><text y="38" textAnchor="middle" fontSize="14" fontWeight="700" fill="#45556a">{name}</text>{hello && <text y="-46" textAnchor="middle" fontSize="20">💛</text>}</g>;
function SetShyness() {
  const [bar, setBar] = useState(10), [touched, setTouched] = useState(false);
  const friend = FRIEND > bar, passer = PASSER > bar, right = friend && !passer, settled = useSettled(right);
  const wide = Math.max(8, 34 + Math.min(24, reach(bar)) * 13);
  const note = !touched ? idle("지금은 지나가는 사람에게도 반겨서 정신이 없어요. 막대를 움직여 보세요.") : right ? !settled ? HOLD : good("놀러 온 친구만 반겨요! 기준값을 키우면 더 가까이 와야 참이 돼요.")
    : settled ? idle(bar >= FRIEND ? "기준값이 너무 커서 이제 아무도 반기지 않아요." : "기준값이 작아서 멀리 있는 사람도 반겨요.") : passer ? again(`24 > ${bar}도 참이라 지나가는 사람까지 반겨요. 반기는 거리를 줄여야 해요.`) : again(`55 > ${bar} 판단이 거짓이라 놀러 온 친구도 못 알아봐요. 기준값이 너무 커요.`);
  return <StepScreen title="놀러 온 친구만 반기게 해 보세요" lead="막대로 기준값을 정해요. 친구는 반기고, 멀리 지나가는 사람은 모른 척해야 해요." note={note}>
    <div className={styles.split}>
      <svg className={room} viewBox="0 0 380 220" role="img" aria-label={`친구를 ${friend ? "반겨요" : "반기지 않아요"}. 지나가는 사람을 ${passer ? "반겨요" : "반기지 않아요"}`}>
        <path d={`M56 110L${56 + wide * .908} ${110 - wide * .42}A${wide} ${wide} 0 0 1 ${56 + wide * .908} ${110 + wide * .42}Z`} fill="#fbcfe8" opacity=".8" />
        <Robot x={56} y={110} size={1.4} led={friend || passer ? "#facc15" : undefined} />
        <Guest x={56 + 34 + reach(FRIEND) * 13} y={106} color="#8fb8ee" name="친구 55" hello={friend} /><Guest x={56 + 34 + reach(PASSER) * 13} y={84} color="#cbd5e1" name="지나가는 사람 24" hello={passer} />
      </svg>
      <div className={styles.pane}><StepBlock kind="judge">근접 센서 <StepValue>&gt; {bar}</StepValue>(이)면 반기기</StepBlock><StepSlider label="기준값" value={bar} min={5} max={75} onChange={(next) => { setTouched(true); setBar(next); }} /></div>
    </div>
  </StepScreen>;
}

// ---- 3. 두 센서 비교 ----

type Side = "left" | "mid" | "right";
const SIDES: { id: Side; label: string }[] = [{ id: "left", label: "왼쪽" }, { id: "mid", label: "한가운데" }, { id: "right", label: "오른쪽" }];
const CURTAINS: { left: number; right: number; answer: Side; yes: string }[] = [
  { left: 15, right: 52, answer: "right", yes: "맞아요! 손과 가까운 오른쪽 센서의 값이 더 컸어요." },
  { left: 60, right: 33, answer: "left", yes: "맞아요! 이번에는 왼쪽 센서의 값이 더 컸어요." },
  { left: 45, right: 45, answer: "mid", yes: "맞아요! 두 값이 같으면 손은 두 센서의 한가운데에 있어요." },
];
function FindTheHand() {
  const [side, setSide] = useState<Side | null>(null);
  const { round, at, solved, note, setNote, win, more } = useRounds(CURTAINS, "로봇의 두 센서 값만 보고 맞혀 보세요.", { label: "다음 손", note: "손이 자리를 옮겼어요. 이번에는 어디일까요?" }, () => setSide(null));
  const x = { left: 118, mid: 190, right: 262 }[round.answer];
  return <StepScreen title="커튼 뒤에 숨은 손을 찾아보세요" lead="손은 보이지 않아요. 왼쪽과 오른쪽 센서 값을 비교해서 자리를 골라요." note={note} run={more}>
    <div className={styles.split}>
      <svg className={room} viewBox="0 0 380 230" role="img" aria-label={solved ? `손은 ${SIDES.find((item) => item.id === round.answer)!.label}에 있었어요` : "커튼 뒤에 손이 숨어 있어요"}>
        {solved && <Palm x={x + 8} y={52} turn={-90} />}
        <g className={own.slide} opacity={solved ? .25 : 1}><path d="M60 14H320V100q-13 12 -26 0t-26 0t-26 0t-26 0t-26 0t-26 0t-26 0t-26 0t-26 0t-26 0z" fill="#e58aa3" stroke="#9f3a57" strokeWidth="3" strokeLinejoin="round" />{[86, 112, 138, 164, 190, 216, 242, 268, 294].map((n) => <path key={n} d={`M${n} 18V96`} stroke="#c96a86" strokeWidth="2.5" />)}</g>
        <Robot x={190} y={172} turn={0} size={1.8} />
        <text x="120" y="160" textAnchor="middle" fontSize="24" fontWeight="800" fill="#9f1239">{round.left}</text><text x="260" y="160" textAnchor="middle" fontSize="24" fontWeight="800" fill="#9f1239">{round.right}</text>
        <text x="120" y="182" textAnchor="middle" fontSize="14" fontWeight="700" fill="#45556a">왼쪽</text><text x="260" y="182" textAnchor="middle" fontSize="14" fontWeight="700" fill="#45556a">오른쪽</text>
      </svg>
      <div className={styles.pane}>
        <p className={styles.case}><small>{at + 1} / {CURTAINS.length}</small>손은 로봇의 어느 쪽 앞에 있을까요?</p><Gauge name="왼쪽" value={round.left} /><Gauge name="오른쪽" value={round.right} />
        <StepChoices label="손이 있는 자리" items={SIDES} value={side} disabled={solved} onChange={(id) => { setSide(id); if (id === round.answer) win(round.yes); else setNote(again(id === "mid" ? `한가운데라면 두 값이 비슷해야 해요. ${wa(round.left)} ${round.right} 가운데 어느 쪽이 더 큰가요?` : round.answer === "mid" ? "한쪽에 있다면 그쪽 값이 더 커야 해요. 두 값을 다시 비교해 보세요." : `${id === "left" ? "왼쪽" : "오른쪽"} 센서의 값이 더 작아요. 손은 값이 더 큰 쪽에 있어요.`)); }} />
      </div>
    </div>
  </StepScreen>;
}

// ---- 4. 세 갈래 ----

type Road = "stop" | "left" | "right";
const ROADS: { id: Road; label: string }[] = [{ id: "stop", label: "정지하기" }, { id: "left", label: "왼쪽으로 휘기" }, { id: "right", label: "오른쪽으로 휘기" }];
const READS: { left: number; right: number; answer: Road }[] = [{ left: 48, right: 12, answer: "left" }, { left: 14, right: 57, answer: "right" }, { left: 6, right: 4, answer: "stop" }, { left: 36, right: 31, answer: "left" }, { left: 2, right: 5, answer: "stop" }];
function BeTheBrain() {
  const { pass } = useStep();
  const [at, setAt] = useState(0), [did, setDid] = useState<Road | null>(null);
  const [note, setNote] = useState(idle("코드의 질문을 위에서부터 차례로 따져 보세요."));
  const { running, run } = useRun();
  const done = at === READS.length, read = READS[Math.min(at, READS.length - 1)], small = read.left < 10 && read.right < 10;
  function act(road: Road) {
    if (road !== read.answer) return setNote(again(small ? `잠깐! ${wa(read.left)} ${eun(read.right)} 모두 10보다 작아요. 첫 질문이 참이니 더 묻지 않아요.` : road === "stop" ? "10보다 큰 값이 있으니 손이 있어요. ‘아니면’ 아래의 질문으로 내려가 보세요." : `왼쪽 ${read.left}, 오른쪽 ${ieyo(read.right)}. ‘왼쪽 > 오른쪽’이 참인지 다시 따져 보세요.`));
    const told = road === "stop" ? "손이 없어서 멈췄어요." : `${road === "left" ? "왼쪽" : "오른쪽"}으로 따라갔어요.`;
    setDid(road); setNote(idle(told));
    // The robot answers these values before the next ones come in.
    run(1, 800, () => {
      setAt(at + 1);
      if (at + 1 === READS.length) { setNote(good("손이 있는지 먼저 묻고, 있을 때만 어느 쪽인지 물었어요. 그래서 세 갈래로 나뉘어요.")); return pass(); }
      setDid(null); setNote(idle(`${told} 다음 센서 값이 왔어요.`));
    });
  }
  return <StepScreen title="로봇의 두뇌가 되어 길을 골라 보세요" lead="센서 값을 코드에 넣어 보고, 로봇이 할 일을 눌러요. 다섯 번이에요." note={note} waiting={running}>
    <div className={styles.split}>
      <div className={styles.pane}>
        <div className={styles.loop}><div className={styles.loopHead}>만일 <StepValue>두 값이 모두 10보다 작다</StepValue>(이)라면</div><div className={styles.loopBody}><StepBlock kind="hardware">정지하기</StepBlock></div><div className={styles.loopHead}>아니면</div><div className={styles.loopBody}>
          <div className={styles.loop}><div className={styles.loopHead}>만일 <StepValue>왼쪽 &gt; 오른쪽</StepValue>(이)라면</div><div className={styles.loopBody}><StepBlock kind="hardware">왼쪽으로 휘기</StepBlock></div><div className={styles.loopHead}>아니면</div><div className={styles.loopBody}><StepBlock kind="hardware">오른쪽으로 휘기</StepBlock></div></div>
        </div></div>
      </div>
      <div className={styles.pane}>
        <p className={styles.case}><small>센서 값 {Math.min(at + 1, READS.length)} / {READS.length}</small><span>왼쪽 {read.left} · 오른쪽 {read.right}</span></p>
        <svg className={room} viewBox="0 0 380 130" role="img" aria-label={did === null ? "로봇이 기다려요" : `로봇이 한 일: ${ROADS.find((item) => item.id === did)!.label}`}>
          {did === "left" && <path d="M190 90Q186 44 128 34M140 24L124 33L138 46" fill="none" stroke="#2563eb" strokeWidth="6" strokeLinecap="round" />}{did === "right" && <path d="M190 90Q194 44 252 34M240 24L256 33L242 46" fill="none" stroke="#2563eb" strokeWidth="6" strokeLinecap="round" />}
          <Robot x={190} y={80} turn={did === "left" ? -28 : did === "right" ? 28 : 0} size={1.3} led={did === "stop" ? "#ef4444" : did ? "#22c55e" : undefined} />
        </svg>
        <StepChoices label="로봇이 할 일" items={ROADS} value={did} disabled={done || running} onChange={act} />
      </div>
    </div>
  </StepScreen>;
}

// ---- 5. 성격 ----

type Mood = "wag" | "back" | "blink" | "sleep";
const MOODS: { id: Mood; label: string }[] = [{ id: "wag", label: "꼬리 흔들듯 좌우로 흔들기" }, { id: "back", label: "깜짝 놀라 뒤로 물러나기" }, { id: "blink", label: "노란 불 깜빡이기" }, { id: "sleep", label: "보라 불 켜고 잠자기" }];
type When = "come" | "leave";
function GiveCharacter() {
  const { pass } = useStep();
  const [plan, setPlan] = useState<Record<When, Mood | null>>({ come: null, leave: null }), [ran, setRan] = useState(false), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("정답은 없어요. 어떤 성격의 반려 로봇인지 상상하며 골라 보세요."));
  const { t, running, run, reset } = useRun();
  const mood = !ran ? null : t < 1 ? null : t < 2 ? plan.come : t < 3 ? null : plan.leave, hand = !ran ? 0 : t < 1 ? t : t < 2 ? 1 : t < 3 ? 3 - t : 0;
  function start() {
    setRan(true); setNote(idle("손이 다가왔다가 떠나요. 로봇의 반응을 보세요."));
    run(4, 3600, () => {
      if (plan.come === plan.leave) return setNote(again("손이 와도 가도 똑같이 반응해서 로봇의 마음을 알 수 없어요. 둘을 다르게 정해 보세요."));
      setDone(true); setNote(good("멋져요! 행동마다 반응을 먼저 정해 두면 무엇을 조립할지 바로 보여요.")); pass();
    });
  }
  const swing = mood === "wag" ? Math.sin(t * 24) * 22 : 0, led = mood === "blink" ? Math.floor(t * 6) % 2 && running ? undefined : "#facc15" : mood === "sleep" ? "#a855f7" : undefined;
  return <StepScreen title="나만의 반려 로봇 성격을 만들어 보세요" lead="손이 다가올 때와 떠날 때, 서로 다른 반응을 하나씩 정해요." note={note} run={done ? undefined : { label: "손 가까이 대 보기", disabled: !plan.come || !plan.leave || running, onClick: start }}>
    <div className={styles.split}>
      <div className={styles.pane}>{([["come", "손이 다가오면"], ["leave", "손이 떠나면"]] as const).map(([when, name]) => <div key={when} className={styles.pane}><strong>{name} → {plan[when] ? MOODS.find((item) => item.id === plan[when])!.label : "?"}</strong><StepChoices label={name} items={MOODS} value={plan[when]} disabled={running || done} onChange={(id) => { reset(); setRan(false); setPlan({ ...plan, [when]: id }); setNote(idle(plan[when === "come" ? "leave" : "come"] ? "반응을 정했어요. 손을 가까이 대 보세요." : "반응을 정했어요. 나머지 하나도 골라 보세요.")); }} /></div>)}</div>
      <svg className={room} viewBox="0 0 380 230" role="img" aria-label={mood ? `로봇의 반응: ${MOODS.find((item) => item.id === mood)!.label}` : "반려 로봇이 기다려요"}>
        <ellipse cx="130" cy="186" rx="96" ry="16" fill="#f3c6d3" /><Robot x={130 - (mood === "back" ? 46 : 0)} y={124} turn={90 + swing} size={2.1} led={led} />
        <Palm x={400 - hand * 150} y={120} />{mood === "sleep" && <text x="170" y="60" fontSize="26" fontWeight="800" fill="#7e22ce">Zzz</text>}{mood === "back" && <text x="150" y="60" fontSize="30" fontWeight="800" fill="#be185d">!</text>}
      </svg>
    </div>
  </StepScreen>;
}

type Fix = "bar" | "compare" | "leave";
const FIXES: { id: Fix; label: string }[] = [{ id: "bar", label: "반기는 기준값" }, { id: "compare", label: "왼쪽·오른쪽 비교" }, { id: "leave", label: "떠날 때의 반응" }];
const WORDS: { said: string; answer: Fix; why: Partial<Record<Fix, string>>; yes: string }[] = [
  { said: "“그냥 지나가는데 멀리서부터 반겨서 깜짝 놀랐어요.”", answer: "bar", why: { compare: "어느 쪽인지를 틀린 것은 아니에요. 얼마나 가까워야 반기는지를 살펴보세요.", leave: "떠날 때가 아니라 다가올 때의 이야기예요. 얼마나 가까워야 반기는지를 살펴보세요." }, yes: "맞아요. 기준값을 고치면 반기는 거리가 달라져요." },
  { said: "“오른쪽에서 손을 내밀었는데 왼쪽으로 가 버려요.”", answer: "compare", why: { bar: "손은 잘 알아챘어요. 그런데 어느 쪽인지를 거꾸로 알았어요.", leave: "손은 아직 떠나지 않았어요. 어느 쪽인지를 어떻게 정하는지 살펴보세요." }, yes: "맞아요. 두 센서 값을 비교하는 부분이 거꾸로 되어 있나 봐요." },
  { said: "“손을 치웠는데도 계속 신나게 흔들어요.”", answer: "leave", why: { bar: "다가올 때는 잘 반겼어요. 손이 없어진 다음의 일을 살펴보세요.", compare: "어느 쪽인지는 문제가 아니에요. 손이 없어진 다음의 일을 살펴보세요." }, yes: "맞아요. 써 본 사람의 말을 들으면 어디를 고칠지 보여요." },
];
function ListenAndFix() {
  const [fix, setFix] = useState<Fix | null>(null);
  const { round, at, solved, note, setNote, win, more } = useRounds(WORDS, "짝이 한 말을 읽고, 로봇의 어디를 고칠지 골라 보세요.", { label: "다음 한마디", note: "이번 한마디에는 어디를 고치면 될까요?" }, () => setFix(null));
  return <StepScreen title="짝의 한마디를 듣고 고칠 곳을 찾아보세요" lead="다 만든 로봇을 짝이 써 봤어요. 어느 부분을 고치면 좋을까요?" note={note} run={more}>
    <div className={styles.split}>
      <svg className={room} viewBox="0 0 380 200" role="img" aria-label="짝이 반려 로봇을 써 보고 있어요">
        <Robot x={104} y={122} size={1.900} led={solved ? "#22c55e" : "#facc15"} turn={at === 1 && !solved ? -40 : 90} />
        <g transform="translate(296 136)"><circle cy="-46" r="27" fill="#f6d3ae" stroke="#7c4a03" strokeWidth="3" /><path d="M-36 46v-22a36 36 0 0 1 72 0v22z" fill="#a9d6b8" stroke="#202b3a" strokeWidth="3" /><circle cx="-10" cy="-48" r="3.500" fill="#202b3a" /><circle cx="10" cy="-48" r="3.500" fill="#202b3a" /><path d={solved ? "M-10 -36q10 11 20 0" : "M-8 -31q8 -8 16 0"} fill="none" stroke="#202b3a" strokeWidth="3" strokeLinecap="round" /></g>
      </svg>
      <div className={styles.pane}>
        <p className={styles.case}><small>짝의 한마디 {at + 1} / {WORDS.length}</small>{round.said}</p>
        <StepChoices label="고칠 곳" items={FIXES} value={fix} disabled={solved} onChange={(id) => { setFix(id); if (id === round.answer) win(round.yes); else setNote(again(round.why[id]!)); }} />
      </div>
    </div>
  </StepScreen>;
}

export const HAMSTER_PET_STEPS: Record<string, ComponentType[]> = {
  tc0: [FindDistance],
  tc1: [SetShyness],
  tc2: [FindTheHand],
  tc3: [BeTheBrain],
  tc4: [GiveCharacter, ListenAndFix],
};
