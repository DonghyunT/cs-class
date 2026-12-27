"use client";

import { useState, type ComponentType, type ReactNode } from "react";
import { HOLD, StepBlock, StepChoices, StepLoop, StepScreen, StepSlider, StepValue, Truth, again, good, idle, useRun, useSettled, useStep } from "./concept-step-screen";
import styles from "./concept-steps.module.css";
import own from "./conditionals-steps.module.css";

// Activities of the conditionals lesson: every one ends in a 참 or a 거짓 that opens, lights or moves something.
// They never show a mission's own numbers (the average of A and B, 60 points, 8 and 5 throws, the 130 cm ride)
// or its blocks (two ≥ questions, the higher first), or the numbers the check questions and the quiz ask for. What each one teaches is in PRD §4.1.1.

// ---- 1. 산술 연산자 ----

const COOKIES = 13, BAG = 4;
const Cookie = ({ x, y }: { x: number; y: number }) => <g transform={`translate(${x} ${y})`}><circle r="13" fill="#d9a05b" stroke="#8a5a21" strokeWidth="2" /><circle cx="-4" cy="-4" r="2.4" fill="#5b3712" /><circle cx="5" cy="-1" r="2.4" fill="#5b3712" /><circle cx="-1" cy="6" r="2.4" fill="#5b3712" /></g>;

function PackCookies() {
  const { pass } = useStep();
  const [bags, setBags] = useState(0), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("‘한 봉지에 4개씩 담기’를 눌러 한 봉지를 채워 보세요."));
  const left = COOKIES - bags * BAG;
  function pack() {
    if (left < BAG) return setNote(again(`남은 쿠키가 ${left}개라 한 봉지를 채울 수 없어요. 이제 ‘다 담았어요’를 눌러 보세요.`));
    setBags(bags + 1); setNote(idle(`${bags + 1}봉지를 담았어요. 쿠키가 ${left - BAG}개 남았어요.`));
  }
  function finish() {
    if (left >= BAG) return setNote(again(`쿠키가 ${left}개 남아 있어요. 4개 이상이니 한 봉지를 더 담을 수 있어요.`));
    setDone(true); setNote(good("꽉 채운 봉지의 수 3이 몫, 담지 못하고 남은 수 1이 나머지예요.")); pass();
  }
  return <StepScreen title="쿠키 13개를 4개씩 담아 보세요" lead="한 봉지에는 꼭 4개가 들어가요. 더 담을 수 없을 때까지 담아요." note={note} run={done ? undefined : { label: "다 담았어요", disabled: !bags, onClick: finish }}>
    <div className={styles.split}>
      <svg className={styles.stage} viewBox="0 0 380 210" role="img" aria-label={`꽉 찬 봉지 ${bags}개, 남은 쿠키 ${left}개`}>
        {Array.from({ length: bags }, (_, i) => <g key={i} transform={`translate(${70 + i * 118} 62)`}><path d="M-42 -40H42L36 46H-36Z" fill="#fff" stroke="#2f63b8" strokeWidth="3" strokeLinejoin="round" /><path d="M-42 -40l10 10l10 -10l11 10l11 -10l11 10l11 -10l10 10l10 -10" fill="none" stroke="#2f63b8" strokeWidth="3" />{[[-15, -8], [15, -8], [-15, 22], [15, 22]].map(([x, y]) => <Cookie key={`${x}${y}`} x={x} y={y} />)}</g>)}
        {Array.from({ length: left }, (_, i) => <Cookie key={i} x={32 + i % 11 * 31} y={i < 11 ? 142 : 178} />)}
      </svg>
      <div className={styles.pane}>
        <div className={styles.palette}><button type="button" className={styles.block} data-kind="flow" disabled={done} onClick={pack}>한 봉지에 4개씩 담기</button></div>
        <div className={styles.code}>
          <StepBlock kind="calc"><StepValue>13</StepValue> ÷ <StepValue>4</StepValue>의 몫 <span className={own.gives}>→ {done ? bags : "?"}</span></StepBlock>
          <StepBlock kind="calc"><StepValue>13</StepValue> ÷ <StepValue>4</StepValue>의 나머지 <span className={own.gives}>→ {done ? left : "?"}</span></StepBlock>
        </div>
      </div>
    </div>
  </StepScreen>;
}

type Bracket = "right" | "all" | "left";
const BRACKETS: { id: Bracket; label: string }[] = [{ id: "right", label: "2 + (3 × 4)" }, { id: "left", label: "(2 + 3) × 4" }, { id: "all", label: "(2 + 3 × 4)" }];
function PlaceBrackets() {
  const { pass } = useStep();
  const [bracket, setBracket] = useState<Bracket | null>(null);
  const rows = bracket === "left" ? 5 : 3, total = bracket === "left" ? 20 : 14;
  const note = bracket === null ? idle("괄호가 없을 때는 ×를 먼저 해서 14개예요.") : bracket === "left" ? good("괄호 안의 2 + 3을 먼저 해서 5, 5 × 4 = 20이에요. 괄호가 계산 순서를 바꿨어요.")
    : again(bracket === "right" ? "그대로 14개예요. ×는 괄호가 없어도 먼저 계산하던 부분이에요." : "그대로 14개예요. 식 전체를 묶으면 안쪽 순서가 달라지지 않아요.");
  return <StepScreen title="괄호를 넣어 구슬 20개를 만들어 보세요" lead="식은 2 + 3 × 4예요. 숫자는 그대로 두고, 괄호의 자리만 골라요." note={note}>
    <div className={styles.split}>
      <svg className={styles.stage} viewBox="0 0 380 230" role="img" aria-label={`구슬 ${total}개. ${bracket === "left" ? "4개씩 5줄" : "4개씩 3줄과 따로 2개"}`}>
        {Array.from({ length: rows * 4 }, (_, i) => <circle key={i} cx={bracket === "left" ? 95 + i % 4 * 46 : 150 + i % 4 * 46} cy={(bracket === "left" ? 32 : 60) + Math.floor(i / 4) * 41} r="16" fill="#4f7fd6" stroke="#28548e" strokeWidth="2.5" />)}
        {bracket !== "left" && <>{[0, 1].map((i) => <circle key={i} cx="48" cy={80 + i * 41} r="16" fill="#f0a24a" stroke="#92580a" strokeWidth="2.5" />)}<text x="99" y="108" textAnchor="middle" fontSize="28" fontWeight="700" fill="#526173">+</text></>}
        <text className={styles.hintText} x="352" y="214" textAnchor="end">모두 {total}개</text>
      </svg>
      <div className={styles.pane}>
        <p className={own.formula} data-tone={bracket === "left" ? "good" : undefined}><span>{BRACKETS.find((item) => item.id === bracket)?.label ?? "2 + 3 × 4"}</span><span>= {bracket === "left" ? "5 × 4" : "2 + 12"}</span><b>= {total}</b></p>
        <StepChoices label="괄호의 자리" items={BRACKETS} value={bracket} disabled={bracket === "left"} onChange={(id) => { setBracket(id); if (id === "left") pass(); }} />
      </div>
    </div>
  </StepScreen>;
}

// ---- 2. 비교 연산자 ----

const COOL = 26;
function Cooler({ sign, on }: { sign: string; on: boolean }) {
  return <div className={own.cooler} data-on={on ? "" : undefined}>
    <svg viewBox="0 0 200 118" aria-hidden="true"><rect x="16" y="10" width="168" height="50" rx="11" fill="#fff" stroke="#526173" strokeWidth="3" /><path d="M32 46H168" stroke="#526173" strokeWidth="4" strokeLinecap="round" /><circle cx="164" cy="26" r="5" fill={on ? "#1f9d6b" : "#c3ccd8"} />{on && <path d="M52 72q-8 9 0 18t0 18M100 72q-8 9 0 18t0 18M148 72q-8 9 0 18t0 18" fill="none" stroke="#3b82c4" strokeWidth="5" strokeLinecap="round" />}</svg>
    <StepBlock kind="judge">온도 <StepValue>{sign}</StepValue> {COOL}</StepBlock>
    <span><Truth value={on} /> {on ? "켜짐" : "꺼짐"}</span>
  </div>;
}
function FindEdge() {
  const [heat, setHeat] = useState(22), [touched, setTouched] = useState(false);
  const edge = heat === COOL;
  const found = useSettled(edge);
  const note = found && !edge ? idle(`${heat}도에서는 둘 다 ${heat > COOL ? "참" : "거짓"}이에요. 두 에어컨은 딱 26도에서만 다르게 판단해요.`) : !touched ? idle("막대를 움직이면 두 에어컨이 바로 판단해요.") : edge ? !found ? HOLD : good("딱 26도예요. ‘>’는 같을 때 거짓, ‘≥’는 같을 때도 참이에요.") : heat < COOL ? again(`${heat}도는 26도보다 낮아서 둘 다 거짓이에요. 더 올려 보세요.`) : again(`${heat}도는 26도보다 높아서 둘 다 참이에요. 조금 내려 보세요.`);
  return <StepScreen title="두 에어컨이 다르게 판단하는 온도를 찾아보세요" lead="온도 막대를 움직이면서, 한쪽만 켜지는 때를 찾아요." note={note}>
    <div className={styles.wide}>
      <StepSlider label="교실 온도" value={heat} min={20} max={32} unit="도" onChange={(value) => { setTouched(true); setHeat(value); }} />
      <div className={styles.pair}><Cooler sign=">" on={heat > COOL} /><Cooler sign="≥" on={heat >= COOL} /></div>
    </div>
  </StepScreen>;
}

type Sign = "<" | "≤" | "=" | ">";
const SIGNS: { id: Sign; label: string; test: (age: number) => boolean; why: string }[] = [
  { id: "=", label: "=", test: (age) => age === 12, why: "딱 12살만 할인받았어요. 11살도 받아야 해요." },
  { id: "<", label: "<", test: (age) => age < 12, why: "12살이 할인을 못 받았어요. ‘작다’에는 같은 수가 들어가지 않아요." },
  { id: ">", label: ">", test: (age) => age > 12, why: "거꾸로 됐어요. 12살보다 나이가 많은 사람만 할인받았어요." },
  { id: "≤", label: "≤", test: (age) => age <= 12, why: "" },
];
const AGES = [11, 12, 13];
const Person = ({ x, y, color }: { x: number; y: number; color: string }) => <g transform={`translate(${x} ${y})`}><circle cy="-30" r="17" fill="#f6d3ae" stroke="#7c4a03" strokeWidth="2.5" /><path d="M-22 26v-14a22 22 0 0 1 44 0v14z" fill={color} stroke="#202b3a" strokeWidth="2.5" strokeLinejoin="round" /><circle cx="-6" cy="-31" r="2.4" fill="#202b3a" /><circle cx="6" cy="-31" r="2.4" fill="#202b3a" /><path d="M-5 -23q5 5 10 0" fill="none" stroke="#202b3a" strokeWidth="2.2" strokeLinecap="round" /></g>;
function PickSign() {
  const { pass } = useStep();
  const [sign, setSign] = useState<Sign | null>(null), [ran, setRan] = useState(false), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("빈칸에 넣을 기호를 골라 보세요."));
  const { t, running, run, reset } = useRun();
  const chosen = SIGNS.find((item) => item.id === sign), checked = ran ? Math.min(3, Math.floor(t)) : 0;
  function start() {
    setRan(true); setNote(idle("한 사람씩 나이를 비교하고 있어요."));
    run(3, 1800, () => { if (sign === "≤") { setDone(true); setNote(good("‘≤’는 작거나 같을 때 참이에요. 그래서 12살까지 할인받았어요.")); return pass(); } setNote(again(chosen!.why)); });
  }
  return <StepScreen title="12살까지만 할인되게 해 보세요" lead="12살도 할인을 받아야 해요. 기호를 넣고 세 사람을 확인해 보세요." note={note} run={done ? undefined : { label: "세 사람 확인하기", disabled: !sign || running, onClick: start }}>
    <div className={styles.split}>
      <div className={styles.pane}>
        <StepLoop head={<>만일 <StepValue>나이 {sign ?? "?"} 12</StepValue>(이)라면</>}><StepBlock kind="looks">‘할인!’ 말하기</StepBlock></StepLoop>
        <StepChoices label="빈칸에 넣을 기호" items={SIGNS} value={sign} disabled={running || done} onChange={(id) => { reset(); setRan(false); setSign(id); setNote(idle("기호를 넣었어요. 세 사람을 확인해 보세요.")); }} />
      </div>
      <div className={styles.cards}>{AGES.map((age, i) => { const seen = i < checked && !!chosen, yes = seen && chosen.test(age); return <div key={age} data-now={running && i === checked ? "" : undefined}>
        <svg viewBox="0 0 100 108" aria-hidden="true"><Person x={50} y={74} color={["#8fb8ee", "#a9d6b8", "#f3c27a"][i]} /></svg><strong>{age}살</strong><Truth value={seen ? yes : null} /><small>{!seen ? "확인 전" : yes ? "할인받음" : "할인 없음"}</small>
      </div>; })}</div>
    </div>
  </StepScreen>;
}

// ---- 3. 논리 연산자 ----

const Bulb = ({ x, y, on }: { x: number; y: number; on: boolean }) => <g transform={`translate(${x} ${y})`}>{on && <circle r="31" fill="#fde68a" opacity=".8" />}<circle r="19" fill={on ? "#fbbf24" : "#fff"} stroke={on ? "#92400e" : "#64748b"} strokeWidth="3" /><path d="M-6 3l6 -9l6 9" fill="none" stroke={on ? "#92400e" : "#64748b"} strokeWidth="2.5" /></g>;
const Contact = ({ x, y, on, name }: { x: number; y: number; on: boolean; name: string }) => <g transform={`translate(${x} ${y})`}><path d={on ? "M-20 0H20" : "M-20 0L15 -19"} stroke={on ? "#d97706" : "#64748b"} strokeWidth="5" strokeLinecap="round" /><circle cx="-20" r="5" fill="#334155" /><circle cx="20" r="5" fill="#334155" /><text y="24" textAnchor="middle" fontSize="14" fontWeight="700" fill="#45556a">{name}</text></g>;
function Circuit({ word, on, a, b }: { word: "그리고" | "또는"; on: boolean; a: boolean; b: boolean }) {
  const and = word === "그리고", wire = { fill: "none", stroke: "#94a3b8", strokeWidth: 4, strokeLinejoin: "round" as const };
  return <figure className={own.circuit}><svg viewBox="0 0 300 132" role="img" aria-label={`${word} 전등이 ${on ? "켜져" : "꺼져"} 있어요. ${and ? "길 하나에 스위치 두 개가 이어져 있어요" : "길이 둘로 나뉘어 스위치가 하나씩 있어요"}`}>
    {and ? <><path d="M14 62H46M86 62H122M162 62H234" {...wire} /><Contact x={66} y={62} on={a} name="1" /><Contact x={142} y={62} on={b} name="2" /></>
      : <><path d="M14 62H44M44 30H82M122 30H172M44 96H82M122 96H172M44 30V96M172 30V96M172 62H234" {...wire} /><Contact x={102} y={30} on={a} name="1" /><Contact x={102} y={96} on={b} name="2" /></>}
    <Bulb x={253} y={62} on={on} />
  </svg><figcaption><StepBlock kind="judge">1이 켜짐 <StepValue>{word}</StepValue> 2가 켜짐</StepBlock><Truth value={on} /></figcaption></figure>;
}
function TwoSwitches() {
  const { pass } = useStep();
  const [a, setA] = useState(false), [b, setB] = useState(false), [found, setFound] = useState({ or: false, both: false });
  const and = a && b, or = a || b, done = found.or && found.both;
  function flip(nextA: boolean, nextB: boolean) {
    const next = { or: found.or || nextA !== nextB, both: found.both || nextA && nextB };
    setA(nextA); setB(nextB); setFound(next); if (next.or && next.both) pass();
  }
  const note = done ? good(or ? "‘또는’은 하나만 켜도 참, ‘그리고’는 둘 다 켜야 참이에요." : "지금은 두 스위치가 모두 꺼져서 둘 다 거짓이에요. 하나만 켜면 ‘또는’만 참이 돼요.") : and ? idle("둘 다 켜졌어요. 이번에는 ‘또는’ 전등만 켜 보세요.") : or ? idle("‘또는’ 전등만 켜졌어요. 이번에는 두 전등을 모두 켜 보세요.") : found.or || found.both ? again(`두 스위치가 모두 꺼져서 둘 다 거짓이에요. 이번에는 ${found.or ? "두 스위치를 모두" : "스위치를 하나만"} 켜 보세요.`) : idle("스위치를 눌러 켜고 끌 수 있어요.");
  return <StepScreen title="스위치로 두 가지 불빛을 만들어 보세요" lead="두 전등은 같은 스위치 1, 2를 함께 써요. 아래 두 목표를 모두 해내요." note={note}>
    <div className={styles.wide}>
      <div className={own.switches}>{([["스위치 1", a, () => flip(!a, b)], ["스위치 2", b, () => flip(a, !b)]] as const).map(([name, on, press]) => <button key={name} type="button" aria-pressed={on} onClick={press}><i aria-hidden="true" />{name} <b>{on ? "켜짐" : "꺼짐"}</b></button>)}
        <ul className={styles.goals}>{([["‘또는’ 전등만 켜기", found.or], ["두 전등 모두 켜기", found.both]] as const).map(([goal, ok]) => <li key={goal} data-done={ok ? "" : undefined}>{goal}</li>)}</ul></div>
      <div className={styles.pair}><Circuit word="그리고" on={and} a={a} b={b} /><Circuit word="또는" on={or} a={a} b={b} /></div>
    </div>
  </StepScreen>;
}

type Word = "and" | "or" | "not";
const WORDS: { id: Word; label: string }[] = [{ id: "and", label: "그리고" }, { id: "or", label: "또는" }, { id: "not", label: "(이)가 아니다" }];
const RULES: { rule: string; left: string; right?: string; answer: Word; cases: { name: string; a: boolean; b?: boolean }[]; why: Partial<Record<Word, string>>; yes: string }[] = [
  { rule: "학생증이나 도서관 카드, 둘 중 하나만 있어도 문이 열려요.", left: "학생증이 있다", right: "도서관 카드가 있다", answer: "or",
    cases: [{ name: "둘 다 있음", a: true, b: true }, { name: "학생증만 있음", a: true, b: false }, { name: "둘 다 없음", a: false, b: false }],
    why: { and: "학생증만 있는 친구가 못 들어갔어요. ‘그리고’는 둘 다 있어야 참이에요.", not: "‘아니다’는 조건 하나를 뒤집을 때 써요. 여기는 조건 두 개를 이어야 해요." }, yes: "‘또는’을 넣으니 하나만 있어도 문이 열려요." },
  { rule: "지문도 맞고 비밀번호도 맞아야 문이 열려요.", left: "지문이 맞다", right: "비밀번호가 맞다", answer: "and",
    cases: [{ name: "둘 다 맞음", a: true, b: true }, { name: "지문만 맞음", a: true, b: false }, { name: "둘 다 틀림", a: false, b: false }],
    why: { or: "지문만 맞아도 문이 열렸어요. ‘또는’은 하나만 참이어도 참이에요.", not: "‘아니다’는 조건 하나를 뒤집을 때 써요. 여기는 조건 두 개를 이어야 해요." }, yes: "‘그리고’를 넣으니 둘 다 맞아야 문이 열려요." },
  { rule: "비가 오지 않는 날에만 옥상 문이 열려요.", left: "비 오는 날", answer: "not",
    cases: [{ name: "비 오는 날", a: true }, { name: "비 안 오는 날", a: false }],
    why: { and: "조건이 ‘비 오는 날’ 하나뿐이라 이을 것이 없어요. 참과 거짓을 뒤집어 보세요.", or: "조건이 ‘비 오는 날’ 하나뿐이라 이을 것이 없어요. 참과 거짓을 뒤집어 보세요." }, yes: "‘아니다’가 거짓을 참으로 뒤집어서, 비가 안 오는 날에 문이 열려요." },
];
const judge = (word: Word, a: boolean, b?: boolean) => word === "not" ? !a : word === "and" ? a && !!b : a || !!b;
const Door = ({ open }: { open: boolean | null }) => <svg viewBox="0 0 70 84" aria-hidden="true"><rect x="8" y="4" width="54" height="76" rx="5" fill={open ? "#d7f0e4" : "#e7ebf1"} stroke="#526173" strokeWidth="3" /><path d={open ? "M10 6L26 14V72L10 78Z" : "M12 8H58V78H12Z"} fill="#b07a45" stroke="#6b4420" strokeWidth="2.5" strokeLinejoin="round" /><circle cx={open ? 21 : 50} cy={open ? 50 : 44} r="3.5" fill="#fbbf24" /></svg>;
function JoinRules() {
  const { pass } = useStep();
  const [at, setAt] = useState(0), [word, setWord] = useState<Word | null>(null);
  const [note, setNote] = useState(idle("규칙을 읽고, 빈칸에 알맞은 말을 골라 보세요."));
  const rule = RULES[at], right = word === rule.answer, last = at === RULES.length - 1;
  // Joining needs two conditions and turning over needs one, so a word that does not fit judges nothing.
  const fits = word !== null && (word === "not") === !rule.right;
  function choose(id: Word) {
    setWord(id);
    if (id !== rule.answer) return setNote(again(rule.why[id]!));
    setNote(good(rule.yes)); if (last) pass();
  }
  return <StepScreen title="규칙대로 문이 열리게 해 보세요" lead={`규칙 ${at + 1}/${RULES.length}. ${rule.rule}`} note={note} run={right && !last ? { label: "다음 규칙", onClick: () => { setAt(at + 1); setWord(null); setNote(idle("이번 규칙에는 어떤 말이 알맞을까요?")); } } : undefined}>
    <div className={styles.split}>
      <div className={styles.pane}>
        <StepBlock kind="judge"><StepValue>{rule.left}</StepValue>{fits ? WORDS.find((item) => item.id === word)!.label : <StepValue>?</StepValue>}{rule.right && <StepValue>{rule.right}</StepValue>}</StepBlock>
        <StepChoices label="빈칸에 넣을 말" items={WORDS} value={word} disabled={right} onChange={choose} />
      </div>
      <div className={styles.cards}>{rule.cases.map((item) => { const open = fits ? judge(word, item.a, item.b) : null; return <div key={item.name}><Door open={open} /><strong>{item.name}</strong><Truth value={open} /><small>{open === null ? "판단 전" : open ? "문이 열림" : "문이 닫힘"}</small></div>; })}</div>
    </div>
  </StepScreen>;
}

// ---- 4. 제어 구조 ----

type Act = "alarm" | "umbrella" | "hat" | "down";
const MORNING: Act[] = ["alarm", "umbrella", "down", "down", "down"];
const ACTS: Record<Act, string> = { alarm: "알람 끄기", umbrella: "우산 챙기기", hat: "모자 쓰기", down: "계단 한 층 내려가기" };
function BeTheComputer() {
  const { pass } = useStep();
  const [step, setStep] = useState(0), done = step === MORNING.length;
  const [note, setNote] = useState(idle("지금은 비가 와요. 가장 먼저 실행할 블록은 무엇일까요?"));
  function press(act: Act) {
    if (act !== MORNING[step]) return setNote(again(step === 0 ? "그 앞에 아직 실행하지 않은 블록이 있어요. 맨 위부터 차례대로 해요." : act === "hat" ? "지금 비가 와서 조건이 참이에요. ‘아니면’ 쪽은 실행하지 않아요."
      : act === "alarm" ? step === 1 ? "알람은 이미 껐어요. 다음 블록으로 내려가요." : "알람은 이미 껐어요. 지금 차례인 블록을 눌러 보세요." : act === "umbrella" ? step === 2 ? "우산은 이미 챙겼어요. 이제 계단을 내려갈 차례예요." : `우산은 이미 챙겼어요. 계단은 ${step - 2}번 내려갔고, 3번을 채워야 해요.` : "계단보다 앞에 ‘만일’ 블록이 있어요. 비가 오면 그 안에서 어느 블록을 실행할까요?"));
    const now = step + 1; setStep(now);
    if (now === MORNING.length) { setNote(good("차례대로 하면 순차, 조건에 따라 갈라지면 선택, 되풀이하면 반복 구조예요.")); return pass(); }
    setNote(idle(now === 1 ? "알람을 껐어요. 비가 오면 어느 블록을 실행할까요?" : now === 2 ? "우산을 챙겼고, ‘모자 쓰기’는 건너뛰었어요. 다음은요?" : `계단을 ${now - 2}번 내려갔어요. 반복이 끝났을까요?`));
  }
  const button = (act: Act, kind: string) => <button type="button" className={`${styles.block} ${own.press}`} data-kind={kind} data-on={step > 0 && MORNING[step - 1] === act ? "" : undefined} disabled={done} onClick={() => press(act)}>{ACTS[act]}{done && act === "alarm" && <span className={own.tag}>순차</span>}</button>;
  const floor = Math.max(0, step - 2);
  return <StepScreen title="내가 컴퓨터가 되어 실행해 보세요" lead="지금 실행할 블록을 차례대로 눌러요. 오늘은 비가 와요." note={note}>
    <div className={styles.split}>
      <div className={styles.code}>
        {button("alarm", "looks")}
        <div className={styles.loop}><div className={styles.loopHead}>만일 <StepValue>비가 온다</StepValue>(이)라면{step > 1 && <Truth value />}{done && <span className={own.tag}>선택</span>}</div><div className={styles.loopBody}>{button("umbrella", "moving")}</div><div className={styles.loopHead}>아니면</div><div className={styles.loopBody}>{button("hat", "moving")}</div></div>
        <div className={styles.loop}><div className={styles.loopHead}><StepValue>3</StepValue>번 반복하기{done ? <span className={own.tag}>반복</span> : step > 2 && <em>{floor}번 했어요</em>}</div><div className={styles.loopBody}>{button("down", "moving")}</div></div>
      </div>
      <svg className={styles.stage} viewBox="0 0 380 270" role="img" aria-label={`비 오는 아침. ${step ? "알람을 껐고" : "알람이 울리고"} ${step > 1 ? "우산을 들고" : "우산은 아직 없고"} 계단을 ${floor}번 내려갔어요.`}>
        <path d="M30 40l-6 16M84 26l-6 16M140 44l-6 16M200 24l-6 16M262 42l-6 16M322 26l-6 16M352 66l-6 16M232 76l-6 16" stroke="#7fa8d8" strokeWidth="4" strokeLinecap="round" />
        <path d="M20 126H130V166H210V206H290V246H362" fill="none" stroke="#64748b" strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" />
        <text className={styles.hintText} x="326" y="265" textAnchor="middle">현관</text>
        <g transform={`translate(${[90, 170, 250, 328][floor]} ${[124, 164, 204, 244][floor]})`} className={own.walker}>
          <Person x={0} y={-26} color="#8fb8ee" />{step > 1 && <><path d="M26 -26V-74" stroke="#334155" strokeWidth="3.5" strokeLinecap="round" /><path d="M-8 -72a34 30 0 0 1 68 0q-8 -7 -17 0q-8 -7 -17 0q-8 -7 -17 0q-8 -7 -17 0z" fill="#c2410c" stroke="#7c2d12" strokeWidth="2.5" strokeLinejoin="round" /></>}
        </g>
        {!step && <g transform="translate(36 104)"><circle r="15" fill="#fff" stroke="#be185d" strokeWidth="4" /><path d="M0 -8V0H6" fill="none" stroke="#be185d" strokeWidth="3" /><path d="M-20 -14l-7 -6M20 -14l7 -6" stroke="#be185d" strokeWidth="3" strokeLinecap="round" /></g>}
      </svg>
    </div>
  </StepScreen>;
}

type Shape = "seq" | "sel" | "rep";
const SHAPES: { id: Shape; label: string; picture: string }[] = [
  { id: "seq", label: "순차 구조", picture: "M34 6h32v16H34zM50 22v10M34 32h32v16H34zM50 48v10M34 58h32v16H34z" },
  { id: "sel", label: "선택 구조", picture: "M50 6l18 13l-18 13l-18 -13zM32 19H21V50M68 19H79V50M7 50h28v18H7zM65 50h28v18H65z" },
  { id: "rep", label: "반복 구조", picture: "M28 14h34v16H28zM45 30v18M28 48h34v16H28zM62 56H84V22H66M73 15l-8 7l8 7" },
];
const DAILY: { text: string; answer: Shape; why: Partial<Record<Shape, string>>; yes: string }[] = [
  { text: "빨간불이면 멈추고, 아니면 건너가요.", answer: "sel", why: { seq: "신호에 따라 하는 일이 달라져요. 길이 갈라지는 그림을 찾아보세요.", rep: "되풀이하는 일이 없어요. 신호에 따라 길이 갈라져요." }, yes: "조건에 따라 할 일이 갈라지는 선택 구조예요." },
  { text: "줄넘기를 50번 뛰어요.", answer: "rep", why: { seq: "50번을 하나씩 늘어놓지 않았어요. 같은 일을 되풀이하는 그림을 찾아보세요.", sel: "할지 말지 고르는 조건이 없어요. 같은 일을 여러 번 해요." }, yes: "같은 일을 되풀이하는 반복 구조예요." },
  { text: "물을 끓이고, 면을 넣고, 그릇에 담아요.", answer: "seq", why: { sel: "조건이 없어요. 세 가지 일을 모두 차례대로 해요.", rep: "세 가지 일을 한 번씩만 해요. 되돌아가지 않아요." }, yes: "위에서 아래로 차례대로 하는 순차 구조예요." },
];
function NameTheFlow() {
  const { pass } = useStep();
  const [at, setAt] = useState(0), [shape, setShape] = useState<Shape | null>(null);
  const [note, setNote] = useState(idle("선이 어떻게 이어지는지 보고 골라 보세요."));
  const card = DAILY[at], right = shape === card.answer, last = at === DAILY.length - 1;
  function choose(id: Shape) {
    setShape(id);
    if (id !== card.answer) return setNote(again(card.why[id]!));
    setNote(good(card.yes)); if (last) pass();
  }
  return <StepScreen title="생활 속 일에 맞는 흐름을 골라 보세요" lead="그림의 선을 따라가면 일이 어떤 순서로 일어나는지 보여요." note={note} run={right && !last ? { label: "다음 일", onClick: () => { setAt(at + 1); setShape(null); setNote(idle("이번 일은 어떤 흐름일까요?")); } } : undefined}>
    <div className={styles.wide}>
      <p className={styles.case}><small>{at + 1} / {DAILY.length}</small>{card.text}</p>
      <StepChoices label="흐름 그림" items={SHAPES} value={shape} disabled={right} onChange={choose} />
    </div>
  </StepScreen>;
}

// ---- 5. 만일 ~ 아니면 블록 ----

const Branch = ({ head, on, yes, no, truth }: { head: ReactNode; on?: "yes" | "no"; yes: ReactNode; no: ReactNode; truth: boolean | null }) => <div className={styles.loop}>
  <div className={styles.loopHead}>만일 <StepValue>{head}</StepValue>(이)라면{truth !== null && <Truth value={truth} />}</div><div className={styles.loopBody} data-road={on === "yes" ? "" : undefined}>{yes}</div>
  <div className={styles.loopHead}>아니면</div><div className={styles.loopBody} data-road={on === "no" ? "" : undefined}>{no}</div></div>;

const LOW = 20;
function BothRoads() {
  const { pass } = useStep();
  const [power, setPower] = useState(70), [ran, setRan] = useState<number | null>(null), [seen, setSeen] = useState({ yes: false, no: false });
  const [note, setNote] = useState(idle("배터리를 정하고 실행해 보세요."));
  const { t, running, run, reset } = useRun();
  const low = ran !== null && ran < LOW, done = seen.yes && seen.no, moved = ran === null ? 0 : t;
  function start() {
    const yes = power < LOW; setRan(power); setNote(idle(`‘${power} < 20’이 참인지 확인하고 있어요.`));
    run(1, 1300, () => {
      const next = { yes: seen.yes || yes, no: seen.no || !yes }, fact = `${power} < 20은 ${yes ? "참이라 충전하러 갔어요" : "거짓이라 ‘아니면’ 쪽 청소를 했어요"}.`;
      setSeen(next);
      if (next.yes && next.no) { setNote(good(`${fact} 언제나 두 쪽 가운데 한쪽만 실행해요.`)); return pass(); }
      setNote((yes ? seen.yes : seen.no) ? again(`${fact} 같은 쪽이에요. 반대쪽으로 가려면 배터리를 어떻게 바꿀까요?`) : idle(`${fact} 이번에는 다른 쪽을 실행하게 해 보세요.`));
    });
  }
  return <StepScreen title="로봇 청소기를 두 길로 모두 보내 보세요" lead="배터리를 바꿔 가며 실행해요. 한 번은 충전, 한 번은 청소를 하게 해요." note={note} run={done ? undefined : { label: "실행하기", disabled: running, onClick: start }}>
    <div className={styles.split}>
      <div className={styles.pane}>
        <Branch head={`배터리 < ${LOW}`} truth={ran === null ? null : low} on={ran === null ? undefined : low ? "yes" : "no"} yes={<StepBlock kind="moving" on={running && low}>충전하러 가기</StepBlock>} no={<StepBlock kind="moving" on={running && !low}>청소하기</StepBlock>} />
        <StepSlider label="배터리" value={power} min={0} max={100} step={10} unit="%" disabled={running || done} onChange={(value) => { reset(); setRan(null); setPower(value); setNote(idle("배터리를 바꿨어요. 실행해 보세요.")); }} />
      </div>
      <svg className={styles.stage} viewBox="0 0 380 250" role="img" aria-label={ran === null || running ? "로봇 청소기가 갈림길에 있어요" : low ? "로봇 청소기가 충전기에 도착했어요" : "로봇 청소기가 거실을 청소했어요"}>
        <path d="M60 125H150M150 125C190 125 180 60 230 60H300M150 125C190 125 180 190 230 190H300" fill="none" stroke="#c9d9f2" strokeWidth="22" strokeLinecap="round" strokeLinejoin="round" />
        <text x="196" y="52" textAnchor="middle" fontSize="16" fontWeight="700" fill="#1f6b5c">참</text><text x="192" y="222" textAnchor="middle" fontSize="16" fontWeight="700" fill="#a03a3a">거짓</text>
        <g transform="translate(330 56)"><rect x="-18" y="-30" width="36" height="54" rx="6" fill="#334155" /><path d="M3 -20L-8 0H0L-3 14L8 -6H0Z" fill="#fbbf24" /></g>
        <g transform="translate(332 192)" fill="#a08b6c">{[[-16, -8], [-4, 6], [10, -4], [18, 10], [-14, 14]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={!low && ran !== null && moved > .9 ? 0 : 4} />)}</g>
        <g transform={`translate(${60 + Math.min(1, moved * 2.5) * 90 + Math.max(0, moved - .4) / .6 * 142} ${125 + (low ? -1 : 1) * Math.min(1, Math.max(0, moved - .4) / .4) * 65})`}><circle r="25" fill="#fff" stroke="#334155" strokeWidth="4" /><circle r="9" fill={ran === null ? "#94a3b8" : low ? "#dc2626" : "#1f9d6b"} /><path d="M-15 -11a19 19 0 0 1 30 0" fill="none" stroke="#334155" strokeWidth="3" /></g>
      </svg>
    </div>
  </StepScreen>;
}

type Wear = "padding" | "long" | "short";
const WEAR: Record<Wear, { name: string; color: string; shape: string }> = {
  padding: { name: "패딩", color: "#3f6fb5", shape: "M24 14L10 24L4 62H16V78H54V62H66L60 24L46 14Q35 24 24 14ZM16 34V62M54 34V62M16 46H54M16 60H54" },
  long: { name: "긴팔", color: "#7bb58e", shape: "M24 16L10 24L5 62H15L18 38V76H52V38L55 62H65L60 24L46 16Q35 25 24 16Z" },
  short: { name: "반팔", color: "#f2b04a", shape: "M24 18L6 28L12 42L18 39V76H52V39L58 42L64 28L46 18Q35 27 24 18Z" },
};
const HEATS = [0, 12, 28], LIMIT = { padding: 5, long: 20 };
const wear = (heat: number, order: ("padding" | "long")[]): Wear => order.find((id) => heat < LIMIT[id]) ?? "short";
function OrderClothes() {
  const { pass } = useStep();
  const [order, setOrder] = useState<("padding" | "long")[]>(["long", "padding"]), [ran, setRan] = useState(false), [seen, setSeen] = useState(false), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("먼저 이대로 실행해서 옷차림이 맞는지 살펴보세요."));
  const { t, running, run, reset } = useRun();
  const given = ran ? Math.min(3, Math.floor(t)) : 0, right = order[0] === "padding";
  function start() {
    setRan(true); setNote(idle("0도, 12도, 28도에서 차례로 실행하고 있어요."));
    run(3, 2100, () => {
      setSeen(true);
      if (right) { setDone(true); setNote(good("더 추운 조건부터 물어보니 모두 맞아요. 먼저 참이 된 쪽만 실행하고 끝나요.")); return pass(); }
      setNote(again("0도에 긴팔이 나왔어요. ‘0 < 20’이 먼저 참이라 ‘0 < 5’는 물어보지도 않았어요. 두 조건의 순서를 바꿔 보세요."));
    });
  }
  const say = (id: Wear) => <StepBlock kind="looks">‘{WEAR[id].name}’ 말하기</StepBlock>;
  return <StepScreen title="0도일 때 ‘패딩’이라고 말하게 고쳐 보세요" lead="5도보다 추우면 패딩, 5도부터 20도 전까지는 긴팔, 20도부터는 반팔이에요." note={note} run={done ? undefined : { label: "세 온도로 실행하기", disabled: running, onClick: start }}>
    <div className={styles.split}>
      <div className={styles.pane}>
        <Branch head={`온도 < ${LIMIT[order[0]]}`} truth={null} yes={say(order[0])} no={<Branch head={`온도 < ${LIMIT[order[1]]}`} truth={null} yes={say(order[1])} no={say("short")} />} />
        <button type="button" className={styles.plain} disabled={!seen || running || done} onClick={() => { reset(); setRan(false); setOrder([order[1], order[0]]); setNote(idle("조건과 그 아래의 말을 함께 바꿨어요. 다시 실행해 보세요.")); }}>↕ 조건과 말을 함께 바꾸기</button>
      </div>
      <div className={styles.cards}>{HEATS.map((heat, i) => { const got = i < given ? wear(heat, order) : null, want = wear(heat, ["padding", "long"]); return <div key={heat} data-now={running && i === given ? "" : undefined} data-wrong={got && got !== want ? "" : undefined}>
        <strong>{heat}도</strong><svg viewBox="0 0 70 84" aria-hidden="true">{got ? <path d={WEAR[got].shape} fill={WEAR[got].color} stroke="#334155" strokeWidth="2.5" strokeLinejoin="round" /> : <><rect x="8" y="14" width="54" height="60" rx="10" fill="#fff" stroke="#64748b" strokeWidth="2.5" strokeDasharray="4 5" /><text x="35" y="53" textAnchor="middle" fontSize="26" fontWeight="700" fill="#64748b">?</text></>}</svg><span>{got ? WEAR[got].name : "아직 몰라요"}</span><small>{!got ? "실행 전" : got === want ? "맞아요" : `${WEAR[want].name}이어야 해요`}</small>
      </div>; })}</div>
    </div>
  </StepScreen>;
}

export const CONDITIONAL_STEPS: Record<string, ComponentType[]> = {
  cc0: [PackCookies, PlaceBrackets],
  cc1: [FindEdge, PickSign],
  cc2: [TwoSwitches, JoinRules],
  cc3: [BeTheComputer, NameTheFlow],
  cc4: [BothRoads, OrderClothes],
};
