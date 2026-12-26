"use client";

import { useState, type ComponentType, type ReactNode } from "react";
import { Dog } from "lucide-react";
import { StepBlock, StepChoices, StepLoop, StepPlan, StepScreen, StepValue, again, good, idle, eul, useRounds, useRun, useStep } from "./concept-step-screen";
import styles from "./concept-steps.module.css";
import own from "./programming-steps.module.css";

// Activities of the first programming lesson, at a puppy school: 초코 does what the commands say.
// They never use what a check question, the quiz or a mission asks about (saying a name, storing 6 then 3 in A, multiplying two numbers in order, two answers that both become 4, the right arrow key). See PRD §4.1.

const Puppy = ({ say, name = "초코", awake = true, children }: { say?: ReactNode; name?: string; awake?: boolean; children?: ReactNode }) => <div className={own.puppy} data-awake={awake ? "" : undefined}><p>{say ?? "…"}</p><Dog size={72} strokeWidth={1.6} aria-hidden="true" /><strong>{name}</strong>{children}</div>;

// ---- 1. 프로그래밍 ----

type Act = "eat" | "bark" | "go";
const ACTS: { id: Act; kind: "looks" | "moving" | "flow"; label: string }[] = [{ id: "eat", kind: "flow", label: "간식 먹기" }, { id: "bark", kind: "looks", label: "‘멍멍!’ 말하기" }, { id: "go", kind: "moving", label: "간식까지 걸어가기" }];
function TeachPuppy() {
  const { pass } = useStep();
  const [plan, setPlan] = useState<Act[]>([]), [ran, setRan] = useState(false), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("명령을 누른 차례대로 순서가 정해져요. 다시 누르면 빠져요."));
  const { t, running, run, reset } = useRun(), at = running ? Math.min(2, Math.floor(t)) : -1, did = ran ? plan.slice(0, running ? at + 1 : 3) : [];
  const went = did.includes("go"), ate = went && did.indexOf("eat") > did.indexOf("go"), last = did.at(-1);
  function start() {
    setRan(true); setNote(idle("초코가 명령을 차례대로 해요."));
    run(3, 2400, () => {
      if (plan.indexOf("eat") < plan.indexOf("go")) return setNote(again("간식까지 가기도 전에 먹으려고 해서 빈 입만 움직였어요. 순서를 고쳐 보세요."));
      if (plan[0] !== "bark") return setNote(again("간식은 먹었지만 인사가 늦었어요. ‘멍멍!’부터 하게 고쳐 보세요."));
      setDone(true); setNote(good("해냈어요! 명령의 순서를 정하고 실행해서 확인했어요. 틀리면 고치면 돼요.")); pass();
    });
  }
  return <StepScreen title="초코가 인사하고 간식을 먹게 해 보세요" lead="‘멍멍!’ 인사부터 하고, 간식까지 가서 먹어야 해요. 명령의 순서를 정해 주세요." note={note} run={done ? undefined : { label: "실행하기", disabled: running || plan.length < 3, onClick: start }}>
    <div className={styles.split}>
      <div className={styles.pane}><StepPlan items={ACTS} plan={plan} at={at} disabled={running || done} onPlan={(next) => { reset(); setRan(false); setPlan(next); setNote(idle(next.length === 3 ? "순서를 정했어요. 실행해 보세요." : "다음에 할 명령을 고르세요.")); }} /></div>
      <div className={own.yard} role="img" aria-label={`초코가 ${went ? "간식 앞에" : "출발한 곳에"} 있어요. ${ate ? "간식을 먹었어요." : "간식이 그대로 있어요."}`}>
        <div className={own.walker} data-went={went ? "" : undefined}><p>{last === "bark" ? "멍멍!" : last === "eat" ? ate ? "냠냠!" : "어? 간식이 없네." : last === "go" ? "총총총" : "무엇을 할까요?"}</p><Dog size={84} strokeWidth={1.6} aria-hidden="true" /></div>
        <svg className={own.bone} viewBox="0 0 60 40" data-gone={ate ? "" : undefined} aria-hidden="true"><path d="M16 14a7 7 0 1 0 -8 8a7 7 0 1 0 8 6h28a7 7 0 1 0 8 -6a7 7 0 1 0 -8 -8z" /></svg>
      </div>
    </div>
  </StepScreen>;
}

type Term = "language" | "program" | "programming";
const TERMS: { id: Term; label: string }[] = [{ id: "program", label: "프로그램" }, { id: "programming", label: "프로그래밍" }, { id: "language", label: "프로그래밍 언어" }];
const MADE: { text: string; term: Term; why: Partial<Record<Term, string>>; yes: string }[] = [
  { text: "초코가 알아듣는 블록들", term: "language", why: { program: "아직 순서대로 이어 놓지 않았어요. 명령을 나타내는 말에 가까워요.", programming: "블록은 명령을 나타내는 데 써요. 내가 한 일을 가리키는 이름은 아니에요." }, yes: "맞아요! 블록도 컴퓨터에게 할 일을 전하는 언어예요." },
  { text: "차례대로 이어 놓은 명령 세 개", term: "program", why: { language: "블록 하나하나가 아니라, 그 블록으로 완성한 것이에요.", programming: "완성된 결과물이에요. 만드는 일은 따로 부르는 이름이 있어요." }, yes: "맞아요! 컴퓨터가 실행할 명령을 모아 놓은 것이에요." },
  { text: "순서를 정하고, 실행하고, 고치는 일", term: "programming", why: { language: "언어는 명령을 나타내는 데 써요. 이것은 내가 한 일이에요.", program: "프로그램은 완성된 명령 묶음이에요. 이것은 그 묶음을 만든 일이에요." }, yes: "언어로 명령을 써서 프로그램을 만드는 일, 그 일이 프로그래밍이에요!" },
];
function NameParts() {
  const [picked, setPicked] = useState<Term | null>(null);
  const { round, at, solved, note, setNote, win, more } = useRounds(MADE, "방금 초코에게 한 일을 떠올리며 이름을 골라 보세요.", { label: "다음 카드", note: "이번 카드에는 어떤 이름이 어울릴까요?" }, () => setPicked(null));
  return <StepScreen title="방금 만든 것에 이름표를 붙여 보세요" lead="비슷해 보이는 세 이름은 서로 다른 것을 가리켜요." note={note} run={more}>
    <div className={styles.split}>
      <div className={own.tags}>{MADE.map((item, i) => <div key={item.term} data-now={i === at ? "" : undefined}><div className={own.sample} aria-hidden="true">{item.term === "language" ? ACTS.map((act) => <i key={act.id} data-kind={act.kind} />) : item.term === "program" ? <span>{["looks", "moving", "flow"].map((kind) => <i key={kind} data-kind={kind} />)}</span> : <Dog size={34} />}</div><p>{item.text}</p><strong data-on={i < at || i === at && solved ? "" : undefined}>{i < at || i === at && solved ? TERMS.find((term) => term.id === item.term)!.label : "이름표"}</strong></div>)}</div>
      <div className={styles.pane}><p className={styles.case}><small>카드 {at + 1} / {MADE.length}</small>{round.text}</p><StepChoices label="이름표" items={TERMS} value={picked} disabled={solved} onChange={(id) => { setPicked(id); if (id === round.term) win(round.yes); else setNote(again(round.why[id]!)); }} /></div>
    </div>
  </StepScreen>;
}

// ---- 2. 블록과 텍스트 ----

type Code = { id: string; lines: string[]; says: string[] };
const PAIRS: { block: ReactNode; says: string[]; codes: Code[]; right: string; yes: string }[] = [
  { block: <StepBlock kind="looks">‘멍멍!’ 말하기</StepBlock>, says: ["멍멍!"], right: "same", yes: "모양은 다르지만 두 강아지가 똑같이 말했어요!", codes: [{ id: "meow", lines: ["print('야옹!')"], says: ["야옹!"] }, { id: "same", lines: ["print('멍멍!')"], says: ["멍멍!"] }, { id: "short", lines: ["print('멍!')"], says: ["멍!"] }] },
  { block: <StepLoop head={<><StepValue>2</StepValue>번 반복하기</>}><StepBlock kind="looks">‘왈!’ 말하기</StepBlock></StepLoop>, says: ["왈!", "왈!"], right: "two", yes: "블록으로 쓰든 글자로 쓰든, 같은 일을 시킬 수 있어요.", codes: [{ id: "one", lines: ["print('왈!')"], says: ["왈!"] }, { id: "three", lines: ["for i in range(3):", "    print('왈!')"], says: ["왈!", "왈!", "왈!"] }, { id: "two", lines: ["for i in range(2):", "    print('왈!')"], says: ["왈!", "왈!"] }] },
];
function SameCommand() {
  const [picked, setPicked] = useState<string | null>(null), [ran, setRan] = useState(false);
  const { round, at, solved, note, setNote, win, more } = useRounds(PAIRS, "블록 코드와 똑같은 일을 할 파이썬 코드를 골라 보세요.", { label: "다음 명령", note: "이번에는 반복하는 명령이에요. 어떤 코드일까요?" }, () => { setPicked(null); setRan(false); });
  const code = round.codes.find((item) => item.id === picked);
  function start() {
    setRan(true);
    if (picked === round.right) return win(round.yes);
    setNote(again(`초코는 “${round.says.join(" ")}”, 파이는 “${code!.says.join(" ")}”라고 했어요. 다시 골라 보세요.`));
  }
  return <StepScreen title="두 강아지가 똑같이 말하게 해 보세요" lead="초코는 블록을, 파이는 파이썬이라는 글자 언어를 알아들어요." note={note} run={more ?? (solved ? undefined : { label: "둘 다 실행하기", disabled: !picked, onClick: start })}>
    <div className={styles.split}>
      <div className={own.two}><Puppy say={ran ? round.says.join(" ") : undefined}><div className={styles.code}>{round.block}</div></Puppy><Puppy name="파이" say={ran && code ? code.says.join(" ") : undefined}><pre className={own.text}>{code ? code.lines.join("\n") : "?"}</pre></Puppy></div>
      <div className={styles.pane}><p className={styles.case}><small>명령 {at + 1} / {PAIRS.length}</small>파이에게 줄 코드는?</p><div className={`${styles.choices} ${own.codes}`} role="group" aria-label="파이썬 코드">{round.codes.map((item) => <button key={item.id} type="button" aria-label={item.lines.map((line) => line.trim()).join(" ")} aria-pressed={picked === item.id} disabled={solved} onClick={() => { setPicked(item.id); setRan(false); setNote(idle("골랐어요. 두 강아지에게 실행해 보세요.")); }}><code>{item.lines.join("\n")}</code></button>)}</div></div>
    </div>
  </StepScreen>;
}

// ---- 3. 입력 · 처리 · 출력 ----

type Part = "show" | "hear" | "find";
const PARTS: { id: Part; kind: "looks" | "ask" | "judge"; label: string }[] = [{ id: "find", kind: "judge", label: "소리의 뜻 찾기" }, { id: "show", kind: "looks", label: "화면에 글자 띄우기" }, { id: "hear", kind: "ask", label: "마이크로 소리 듣기" }];
function BuildTranslator() {
  const { pass } = useStep();
  const [plan, setPlan] = useState<Part[]>([]), [ran, setRan] = useState(false), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("부품을 누른 차례대로 이어져요. 다시 누르면 빠져요."));
  const { t, running, run, reset } = useRun(), at = running ? Math.min(2, Math.floor(t)) : -1, did = ran ? plan.slice(0, running ? at + 1 : 3) : [];
  const right = plan.join() === "hear,find,show", shown = did.includes("show"), result = right ? "산책 가고 싶어요!" : "???";
  function start() {
    setRan(true); setNote(idle("초코가 “왈왈, 왈!” 하고 짖었어요."));
    run(3, 2400, () => {
      if (!right) return setNote(again(plan.indexOf("hear") > plan.indexOf("find") ? "소리를 듣기도 전에 뜻을 찾으려고 했어요. 무엇을 먼저 받아야 할까요?" : plan[0] === "show" ? "띄울 글자가 아직 없는데 화면부터 켰어요. 화면에는 무엇이 나와야 할까요?" : "뜻을 찾기 전에 화면에 띄웠어요. 화면에 나올 글자는 언제 만들어질까요?"));
      setDone(true); setNote(good("번역 성공! 소리를 받고(입력), 뜻을 찾고(처리), 글자로 보여 줬어요(출력).")); pass();
    });
  }
  return <StepScreen title="강아지 말 번역기를 조립해 보세요" lead="초코가 짖으면 화면에 사람 말이 나와야 해요. 부품 세 개를 알맞은 순서로 이어요." note={note} run={done ? undefined : { label: "번역하기", disabled: running || plan.length < 3, onClick: start }}>
    <div className={styles.split}>
      <div className={styles.pane}><StepPlan items={PARTS} plan={plan} at={at} disabled={running || done} onPlan={(next) => { reset(); setRan(false); setPlan(next); setNote(idle(next.length === 3 ? "다 이었어요. 번역해 보세요." : "다음에 이을 부품을 고르세요.")); }} /></div>
      <div className={own.machine}><Puppy say={ran ? "왈왈, 왈!" : undefined} /><div className={own.screen} role="img" aria-label={`번역기 화면: ${shown ? result : "꺼짐"}`} data-on={shown ? "" : undefined}>{shown ? result : "꺼짐"}</div></div>
    </div>
  </StepScreen>;
}

type Stage = "in" | "work" | "out";
const STAGES: { id: Stage; label: string }[] = [{ id: "in", label: "입력" }, { id: "work", label: "처리" }, { id: "out", label: "출력" }];
const NOT: Record<Stage, string> = { in: "입력은 컴퓨터가 바깥에서 자료를 받는 일이에요. 이 카드는 자료를 받는 일이 아니에요.", work: "처리는 받은 자료로 컴퓨터 안에서 하는 일이에요. 이 카드는 바깥에서 자료를 받거나 밖으로 결과를 내보내요.", out: "출력은 컴퓨터가 결과를 밖으로 내보내는 일이에요. 이 카드는 아직 결과를 내보내지 않아요." };
const DOOR: { text: string; stage: Stage }[] = [
  { text: "“어서 와!” 소리가 난다.", stage: "out" },
  { text: "카메라가 앞에 온 강아지를 찍는다.", stage: "in" },
  { text: "우리 집 강아지 사진과 비교한다.", stage: "work" },
  { text: "자동문이 열린다.", stage: "out" },
];
function SortDoor() {
  const { pass } = useStep();
  const [at, setAt] = useState(0), [note, setNote] = useState(idle("강아지 집 자동문이에요. 카드를 읽고 어느 단계인지 고르세요."));
  const done = at === DOOR.length, card = DOOR[Math.min(at, DOOR.length - 1)];
  function put(stage: Stage) {
    if (stage !== card.stage) return setNote(again(NOT[stage]));
    setAt(at + 1);
    if (at + 1 === DOOR.length) { setNote(good("출력은 글자뿐 아니라 소리나 움직임일 수도 있어요!")); return pass(); }
    setNote(idle("맞아요! 다음 카드는 어느 단계일까요?"));
  }
  return <StepScreen title="자동문이 하는 일을 세 단계로 나눠 보세요" lead="카드 네 장의 순서가 뒤섞였어요. 입력, 처리, 출력 가운데 하나를 골라요." note={note}>
    <div className={styles.wide}>
      <div className={own.stages}>{STAGES.map(({ id, label }) => <section key={id} aria-label={label}><strong>{label}</strong><ul>{DOOR.slice(0, at).filter((item) => item.stage === id).map((item) => <li key={item.text}>{item.text}</li>)}</ul></section>)}</div>
      {!done && <div className={own.sorter}><p className={styles.case}><small>카드 {at + 1} / {DOOR.length}</small>{card.text}</p><StepChoices label="단계" items={STAGES} value={null} onChange={put} /></div>}
    </div>
  </StepScreen>;
}

// ---- 4. 변수 ----

type Box = "dogs" | "snacks";
const BOXES: { id: Box; label: string; unit: string }[] = [{ id: "dogs", label: "강아지 수", unit: "마리" }, { id: "snacks", label: "한 마리 간식", unit: "개" }];
const MEALS = [{ text: "간식을 모두 12개 나눠 주게 해 보세요.", ok: (dogs: number, snacks: number) => dogs * snacks === 12, yes: "딱 12개예요! 상자에 든 값을 바꾸니 계산 결과도 달라졌어요." }, { text: "강아지 5마리에게 모두 10개를 나눠 주게 해 보세요.", ok: (dogs: number, snacks: number) => dogs === 5 && snacks === 2, yes: "계산식은 그대로 두고 상자의 값만 바꿨어요. 값을 기억하는 상자가 변수예요." }];
function SnackBoxes() {
  const [values, setValues] = useState<Record<Box, number>>({ dogs: 2, snacks: 4 }), [old, setOld] = useState<Partial<Record<Box, number>>>({});
  const { round, at, solved, note, setNote, win, more } = useRounds(MEALS, "숫자를 누르면 그 값이 상자에 저장돼요.", { label: "다음 부탁", note: "상자에는 방금 저장한 값이 남아 있어요. 무엇을 바꿔야 할까요?" }, () => setOld({}));
  function store(box: Box, value: number) {
    const next = { ...values, [box]: value }, { label, unit } = BOXES.find((item) => item.id === box)!;
    if (value === values[box]) return setNote(again(`‘${label}’에는 벌써 ${value}${unit}가 들어 있어요. 같은 값을 저장하면 달라지지 않아요.`));
    setValues(next); setOld({ [box]: values[box] });
    if (round.ok(next.dogs, next.snacks)) return win(round.yes);
    const total = next.dogs * next.snacks;
    setNote(again(`‘${label}’에 ${eul(value)} 저장했더니 간식이 모두 ${total}개가 됐어요. ${at === 1 && next.dogs !== 5 ? "강아지는 5마리여야 해요." : at === 0 ? total < 12 ? "더 많아야 해요." : "너무 많아요." : "10개가 되게 바꿔 보세요."}`));
  }
  return <StepScreen title="상자의 값을 바꿔 간식 수를 맞춰 보세요" lead="급식 프로그램은 두 상자에 든 값을 곱해서 간식 수를 계산해요." note={note} run={more}>
    <div className={styles.split}>
      <div className={own.boxes}>{BOXES.map(({ id, label, unit }) => <div key={id}><span>{label}</span><b key={values[id]}>{values[id]}</b><small>{old[id] === undefined ? unit : <><s>{old[id]}</s> 사라짐</>}</small></div>)}<p>모두 <b>{values.dogs * values.snacks}</b>개</p></div>
      <div className={styles.pane}><p className={styles.case}><small>부탁 {at + 1} / {MEALS.length}</small>{round.text}</p>
        {BOXES.map(({ id, label }) => <div key={id} className={own.store}><span>‘{label}’에 저장하기</span><div role="group" aria-label={`${label}에 저장하기`}>{[1, 2, 3, 4, 5, 6].map((n) => <button key={n} type="button" className={styles.plain} aria-label={`${label}에 ${n} 저장`} disabled={solved} onClick={() => store(id, n)}>{n}</button>)}</div></div>)}</div>
    </div>
  </StepScreen>;
}

function KeepAnswers() {
  const { pass } = useStep();
  const [reply, setReply] = useState<string | null>(null), [color, setColor] = useState<string | null>(null), [toy, setToy] = useState<string | null>(null), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("먼저 하나를 물어보세요. 답은 ‘대답’ 상자에 들어가요."));
  function ask(what: string, answer: string) {
    setNote(idle(reply && reply !== answer ? `‘대답’에 있던 ‘${reply}’ 값은 사라지고 ‘${answer}’만 남았어요.` : `${what}을 물었더니 ‘대답’에 ‘${answer}’ 값이 들어왔어요.`)); setReply(answer);
  }
  function store(label: string, set: (value: string) => void) {
    if (!reply) return setNote(again("‘대답’ 상자가 비어 있어요. 먼저 물어보세요."));
    set(reply); setNote(idle(`‘대답’에 있는 ‘${reply}’ 값을 ‘${label}’ 상자에도 저장했어요.`));
  }
  function tell() {
    if (color === "노랑" && toy === "공") { setDone(true); setNote(good("둘 다 기억했어요! ‘대답’은 하나만 기억하니까, 다음 질문 전에 변수에 옮겨 두면 돼요.")); return pass(); }
    if (color === "공" || toy === "노랑") return setNote(again(`${color === "공" ? "좋아하는 색이 ‘공’이" : "좋아하는 장난감이 ‘노랑’이"} 됐어요! 저장할 때 ‘대답’에 무엇이 들어 있었나요? 다시 해 보세요.`));
    setNote(again(`‘${color ? "장난감" : "색"}’ 상자가 비어 있어서 말할 수 없어요. 물어본 다음 상자에 저장해 보세요.`));
  }
  return <StepScreen title="초코가 좋아하는 것 두 가지를 기억해 보세요" lead="좋아하는 색과 장난감을 묻고 저장해요. ‘대답’ 상자는 하나뿐이에요." note={note} run={done ? undefined : { label: "소개 말하기", onClick: tell }}>
    <div className={styles.split}>
      <div className={own.boxes}>{([["대답", reply], ["색", color], ["장난감", toy]] as const).map(([name, value]) => <div key={name} data-reply={name === "대답" ? "" : undefined}><span>{name}</span><b key={value}>{value ?? "?"}</b></div>)}<p>{done ? "“초코는 노랑과 공을 좋아해!”" : "“초코는 □과 □을 좋아해!”"}</p></div>
      <div className={`${styles.pane} ${styles.palette}`}>
        <button type="button" className={styles.block} data-kind="ask" disabled={done} onClick={() => ask("색", "노랑")}>‘어떤 색을 좋아해?’ 묻기</button><button type="button" className={styles.block} data-kind="ask" disabled={done} onClick={() => ask("장난감", "공")}>‘어떤 장난감을 좋아해?’ 묻기</button>
        <button type="button" className={styles.block} data-kind="variable" disabled={done} onClick={() => store("색", setColor)}>‘대답’을 ‘색’에 저장하기</button><button type="button" className={styles.block} data-kind="variable" disabled={done} onClick={() => store("장난감", setToy)}>‘대답’을 ‘장난감’에 저장하기</button>
      </div>
    </div>
  </StepScreen>;
}

// ---- 5. 신호 ----

type Signal = "start" | "up" | "space";
const SIGNALS: { id: Signal; label: string }[] = [{ id: "up", label: "↑ 위쪽 화살표 키" }, { id: "start", label: "▶ 시작하기 버튼" }, { id: "space", label: "스페이스 키" }];
const DOGS: { name: string; signal: Signal; block: string }[] = [{ name: "초코", signal: "start", block: "시작하기 버튼을 클릭했을 때" }, { name: "보리", signal: "space", block: "스페이스 키를 눌렀을 때" }, { name: "콩이", signal: "up", block: "위쪽 화살표 키를 눌렀을 때" }];
const WAKES = [{ name: "보리" }, { name: "콩이" }, { name: "초코" }];
function WakeUp() {
  const [sent, setSent] = useState<Signal | null>(null);
  const { round, at, solved, note, setNote, win, more } = useRounds(WAKES, "강아지마다 붙은 시작 블록을 읽고, 알맞은 신호를 보내세요.", { label: "다음 강아지", note: "이번에는 다른 강아지를 깨워 보세요." }, () => setSent(null));
  function send(id: Signal) {
    setSent(id);
    const woke = DOGS.find((dog) => dog.signal === id)!;
    if (woke.name === round.name) return win(at === WAKES.length - 1 ? "셋 다 깨웠어요! 시작 블록은 저마다 기다리는 신호가 올 때만 움직여요." : `${round.name}만 벌떡 일어났어요! 다른 강아지는 기다리던 신호가 아니라서 그대로 자요.`);
    setNote(again(`${woke.name}의 신호였어요! ${round.name}의 시작 블록에 적힌 신호를 다시 읽어 보세요.`));
  }
  return <StepScreen title="부탁받은 강아지만 깨워 보세요" lead="세 마리가 저마다 다른 신호를 기다리며 자고 있어요." note={note} run={more}>
    <div className={styles.wide}>
      <div className={own.kennel}>{DOGS.map((dog) => <Puppy key={dog.name} name={dog.name} awake={sent === dog.signal} say={sent === dog.signal ? "멍! 일어났어요." : "쿨쿨…"}><StepBlock kind="event" on={sent === dog.signal}>{dog.block}</StepBlock></Puppy>)}</div>
      <div className={own.sorter}><p className={styles.case}><small>부탁 {at + 1} / {WAKES.length}</small>{round.name}만 깨워 주세요.</p><StepChoices label="보낼 신호" items={SIGNALS} value={sent} disabled={solved} onChange={send} /></div>
    </div>
  </StepScreen>;
}

const TURNS = [0, 90, 180, 270];
const WALKS: { key: string; angle: number; toy: string; to: [number, number]; yes: string }[] = [
  { key: "아래쪽", angle: 180, toy: "아래쪽", to: [0, 1], yes: "180°만큼 돌면 반대쪽인 아래예요. 공을 찾았어요!" }, { key: "왼쪽", angle: 270, toy: "왼쪽", to: [-1, 0], yes: "공을 찾았어요! 신호가 오면 방향을 정하고, 그 방향으로 움직여요." },
];
function PointWay() {
  const [angle, setAngle] = useState<number | null>(null), [went, setWent] = useState(false);
  const { round, at, solved, note, setNote, win, more } = useRounds(WALKS, "0°는 위쪽이에요. 시계 방향으로 돌수록 숫자가 커져요.", { label: "다음 키", note: "이번에는 공이 다른 쪽에 있어요. 몇 도일까요?" }, () => { setAngle(null); setWent(false); });
  const { t, running, run, reset } = useRun(), rad = (angle ?? 0) * Math.PI / 180, far = went ? t * 74 : 0;
  function press() {
    setWent(true); setNote(idle("키를 눌렀어요!"));
    run(1, 700, () => { if (angle === round.angle) return win(round.yes); setNote(again(`${angle}°는 ${["위쪽", "오른쪽", "아래쪽", "왼쪽"][TURNS.indexOf(angle!)]}이에요. 공은 ${round.toy}에 있어요. 0°에서 시계 방향으로 얼마나 돌아야 할까요?`)); });
  }
  return <StepScreen title="방향을 정해 초코를 공까지 보내 보세요" lead="키를 누르면 초코가 내가 정한 방향으로 움직여요. 방향은 각도로 정해요." note={note} run={more ?? (solved ? undefined : { label: `${round.key} 화살표 키 누르기`, disabled: running || angle === null, onClick: press })}>
    <div className={styles.split}>
      <svg className={`${styles.stage} ${own.compass}`} viewBox="-200 -128 400 240" role="img" aria-label={`공은 초코의 ${round.toy}에 있어요${angle === null ? "" : `. 이동 방향은 ${angle}도`}`}>
        <circle r="100" /><path d="M0 -100V-86M0 86V100M-100 0H-86M86 0H100" /><text y="-104" textAnchor="middle" className={own.zero}>0° 위쪽</text><path className={own.turn} d="M22 -62A66 66 0 0 1 62 -22M62 -22l-13 -4M62 -22l3 -13" />
        {angle !== null && <path className={own.arrow} d={`M0 0L${Math.sin(rad) * 60} ${-Math.cos(rad) * 60}`} />}
        <circle className={own.ball} cx={round.to[0] * 80} cy={round.to[1] * 80} r="13" /><g transform={`translate(${Math.sin(rad) * far - 24} ${-Math.cos(rad) * far - 24})`}><Dog size={48} strokeWidth={1.8} /></g>
      </svg>
      <div className={styles.pane}><div className={styles.code}><StepBlock kind="event" on={running}>{round.key} 화살표 키를 눌렀을 때</StepBlock><StepBlock kind="moving" on={running}>이동 방향을 <StepValue>{angle === null ? "?" : `${angle}°`}</StepValue> (으)로 정하기</StepBlock><StepBlock kind="moving" on={running}>이동 방향으로 50만큼 움직이기</StepBlock></div>
        <StepChoices label={`이동 방향 (키 ${at + 1} / ${WALKS.length})`} items={TURNS.map((n) => ({ id: n, label: `${n}°` }))} value={angle} disabled={running || solved} onChange={(n) => { reset(); setWent(false); setAngle(n); setNote(idle("방향을 정했어요. 키를 눌러 보세요.")); }} /></div>
    </div>
  </StepScreen>;
}

export const PROGRAMMING_STEPS: Record<string, ComponentType[]> = {
  pc4: [TeachPuppy, NameParts],
  pc0: [SameCommand],
  pc1: [BuildTranslator, SortDoor],
  pc2: [SnackBoxes, KeepAnswers],
  pc3: [WakeUp, PointWay],
};
