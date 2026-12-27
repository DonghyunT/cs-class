"use client";

import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { StepBlock, StepChoices, StepLoop, StepScreen, StepValue, again, good, idle, useRun, useStep } from "./concept-step-screen";
import styles from "./concept-steps.module.css";
import own from "./functions-steps.module.css";

// Activities of the functions lesson, in a rhythm room: a function is a beat with a name.
// They never use what a mission, a check question or the quiz asks about (calling 쿵·쿵·짝 twice, a triangle, windows, petals, a pentagon or a hexagon). See PRD §4.1.4.

type Beat = "쿵" | "짝" | "야!";
let soundOn = false, audio: AudioContext | undefined;
/** A drum, a clap or a shout, made on the spot; silent until the student turns the sound on. */
function drum(beat: string) {
  if (!soundOn) return;
  if (beat === "비트") { drum("쿵"); setTimeout(() => drum("짝"), 130); return; }
  audio ??= new AudioContext();
  const now = audio.currentTime, gain = audio.createGain();
  gain.gain.setValueAtTime(beat === "쿵" ? .7 : .25, now); gain.gain.exponentialRampToValueAtTime(.001, now + .2); gain.connect(audio.destination);
  let source: AudioScheduledSourceNode;
  if (beat === "짝") {
    const buffer = audio.createBuffer(1, audio.sampleRate * .15, audio.sampleRate), data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = audio.createBufferSource(); noise.buffer = buffer; source = noise;
  } else {
    const tone = audio.createOscillator(); tone.frequency.setValueAtTime(beat === "쿵" ? 140 : 520, now); tone.frequency.exponentialRampToValueAtTime(beat === "쿵" ? 45 : 700, now + .15); source = tone;
  }
  source.connect(gain); source.start(now); source.stop(now + .2);
}
function setSound(on: boolean) { soundOn = on; drum("쿵"); }
function SoundButton() {
  const [on, setOn] = useState(soundOn), Icon = on ? Volume2 : VolumeX;
  return <button type="button" className={own.sound} aria-pressed={on} onClick={() => { setSound(!on); setOn(!on); }}><Icon size={18} aria-hidden="true" />{on ? "소리 켜짐" : "소리 켜기"}</button>;
}

/** Plays beats one at a time, with their sound; `now` is the beat being played. */
function usePerform() {
  const { t, running, run, reset } = useRun(), [beats, setBeats] = useState<string[]>([]);
  const now = running ? Math.min(beats.length - 1, Math.floor(t)) : -1;
  useEffect(() => { if (now >= 0) drum(beats[now]); }, [now, beats]);
  return { now, running, reset, perform(next: string[], onEnd: () => void) { setBeats(next); run(next.length, Math.min(next.length * 420, 3800), onEnd); } };
}

const Beats = ({ beats, now = -1, name, off, wrong }: { beats: readonly string[]; now?: number; name: string; off?: boolean; wrong?: number }) =>
  <ol className={own.beats} aria-label={name}>{beats.map((beat, i) => <li key={i} className={own.beat} data-beat={beat} data-on={now === i ? "" : undefined} data-off={off ? "" : undefined} data-wrong={wrong === i ? "" : undefined}>{beat}</li>)}</ol>;
const Def = ({ children }: { children: ReactNode }) => <div className={styles.code}><div className={`${styles.block} ${own.def}`}>함수 정의하기 <StepValue>비트</StepValue></div>{children}</div>;
const Say = ({ beat, on }: { beat: string; on?: boolean }) => <div className={`${styles.block} ${own.inner}`} data-kind="looks" data-on={on ? "" : undefined}>‘{beat}’ 말하기</div>;
const Call = ({ on }: { on?: boolean }) => <div className={`${styles.block} ${own.call}`} data-on={on ? "" : undefined}>비트</div>;
const flip = (beat: Beat): Beat => beat === "쿵" ? "짝" : "쿵";
const same = (a: readonly string[], b: readonly string[]) => a.join() === b.join();

// ---- 1. 이름 하나로 ----

function MakeBeat() {
  const { pass } = useStep();
  const [beat, setBeat] = useState<Beat[]>(["쿵", "쿵", "쿵", "쿵"]), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("지금은 ‘쿵’뿐이라 심심해요. 칸을 눌러 바꿔 보세요."));
  const { now, running, perform } = usePerform();
  function call() {
    setNote(idle("“비트!” 하고 불렀어요."));
    perform(beat, () => {
      if (beat.every((item) => item === beat[0])) return setNote(again(`‘${beat[0]}’만 네 번 울렸어요. 쿵과 짝을 섞어서 내 비트를 만들어 보세요.`));
      setDone(true); setNote(good(`“비트!” 한마디에 ${beat.join("·")}을 차례로 했어요. 이렇게 이름을 붙인 명령 묶음이 함수예요.`)); pass();
    });
  }
  return <StepScreen title="나만의 비트를 만들고 불러 보세요" lead="칸을 누르면 쿵과 짝이 바뀌어요. 마음에 들면 이름 하나로 불러 보세요." note={note} run={done ? undefined : { label: "“비트!” 부르기", disabled: running, onClick: call }}>
    <div className={styles.split}>
      <div className={styles.pane}>
        <div className={`${own.lane} ${own.big}`}><strong>내 비트</strong><div className={own.beats}>{beat.map((item, i) => <button key={i} type="button" className={own.beat} data-beat={item} data-on={now === i ? "" : undefined} disabled={running || done} aria-label={`${i + 1}번째 칸 ${item}, 눌러서 바꾸기`} onClick={() => { setBeat(beat.map((old, j) => j === i ? flip(old) : old)); drum(flip(item)); setNote(idle("비트를 바꿨어요. 이름으로 불러 보세요.")); }}>{item}</button>)}</div></div>
        <SoundButton />
      </div>
      <Def>{beat.map((item, i) => <Say key={i} beat={item} on={now === i} />)}</Def>
    </div>
  </StepScreen>;
}

const SONG: Beat[] = ["쿵", "짝", "짝", "야!", "쿵", "짝", "짝", "쿵", "짝", "짝"];
const BUNDLES: { id: string; label: string; beats: Beat[] }[] = [{ id: "a", label: "짝·짝·야!", beats: ["짝", "짝", "야!"] }, { id: "b", label: "짝·쿵·짝", beats: ["짝", "쿵", "짝"] }, { id: "c", label: "쿵·짝·짝", beats: ["쿵", "짝", "짝"] }];
/** The song with every place the bundle fits written as one call. */
function shorten(bundle: Beat[]) {
  const out: string[] = [], inside: boolean[] = [];
  for (let i = 0; i < SONG.length;) if (same(SONG.slice(i, i + 3), bundle)) { out.push("비트"); inside.push(true, true, true); i += 3; } else { out.push(SONG[i]); inside.push(false); i++; }
  return { out, inside };
}
function ShorterSong() {
  const { pass } = useStep();
  const [pick, setPick] = useState<string | null>(null), done = pick === "c";
  const [note, setNote] = useState(idle("악보에서 여러 번 나오는 세 박자를 찾아보세요."));
  const result = pick ? shorten(BUNDLES.find((item) => item.id === pick)!.beats) : null;
  function choose(id: string) {
    setPick(id);
    const { out, inside } = shorten(BUNDLES.find((item) => item.id === id)!.beats), times = inside.filter(Boolean).length / 3;
    if (id !== "c") return setNote(again(`이 묶음은 악보에 ${times}번뿐이라 아직 ${out.length}줄이에요. 더 자주 나오는 묶음을 찾아보세요.`));
    setNote(good("열 줄이 네 줄로 줄었어요! 자주 쓰는 묶음에 이름을 붙이면 악보가 짧고 읽기 쉬워요.")); pass();
  }
  return <StepScreen title="긴 악보를 이름으로 줄여 보세요" lead="세 박자를 골라 ‘비트’라는 이름을 붙이면, 악보에서 그 자리가 모두 ‘비트’로 바뀌어요." note={note}>
    <div className={styles.wide}>
      <div className={own.lane} data-plain=""><strong>원래 악보 · 10줄</strong><ol className={own.beats} aria-label="원래 악보">{SONG.map((beat, i) => <li key={i} className={own.beat} data-beat={beat} data-in={result?.inside[i] ? "" : undefined}>{beat}</li>)}</ol></div>
      <StepChoices label="‘비트’로 묶을 세 박자" items={BUNDLES} value={pick} disabled={done} onChange={choose} />
      <div className={own.lane}><strong>줄인 악보 · {result ? `${result.out.length}줄` : "?"}</strong>{result ? <Beats beats={result.out} name="줄인 악보" /> : <div className={styles.blank}>묶음을 고르면 여기에 나와요</div>}</div>
    </div>
  </StepScreen>;
}

// ---- 2. 정의와 호출 ----

function DefineThenCall() {
  const { pass } = useStep();
  const [body, setBody] = useState<Beat[]>([]), [saved, setSaved] = useState(false), [alone, setAlone] = useState(false), [called, setCalled] = useState(false), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("먼저 ‘비트’ 안에 넣을 말하기 블록을 두 개 이상 담아 보세요."));
  const { now, running, perform } = usePerform();
  function start() {
    if (!called) { setAlone(true); return setNote(again("아무 소리도 안 났어요. 시작하기 아래가 비어 있거든요. 정의는 불릴 때까지 기다려요. ‘비트’ 블록을 끼워 보세요.")); }
    setNote(idle("시작하기 아래의 ‘비트’가 정의를 불렀어요."));
    perform(body, () => { setDone(true); setNote(good(`‘비트’를 부르자 정의 안의 ${body.join("·")}이 울렸어요. 만드는 것은 정의, 부르는 것은 호출이에요.`)); pass(); });
  }
  const add = (beat: Beat) => { if (body.length > 3) return setNote(idle("네 개까지 담을 수 있어요. ‘저장하기’를 눌러 보세요.")); setBody([...body, beat]); drum(beat); setNote(idle(body.length === 3 ? "네 개를 다 담았어요. ‘저장하기’를 눌러 보세요." : body.length ? "더 담아도 되고, ‘저장하기’를 눌러도 돼요." : "좋아요. 하나 더 담아 보세요.")); };
  const goals: [string, boolean][] = [["함수 만들기", saved], ["정의만 두고 시작하기", alone], ["불러서 시작하기", done]];
  return <StepScreen title="함수를 만들어 무대에서 울려 보세요" lead="함수를 만들고 저장한 다음, 불러서 울려요. 세 가지를 차례로 해내요." note={note} run={done ? undefined : { label: "시작하기", disabled: !saved || running, onClick: start }}>
    <div className={styles.wide}>
      <ul className={styles.goals}>{goals.map(([goal, ok]) => <li key={goal} data-done={ok ? "" : undefined}>{goal}</li>)}</ul>
      <div className={styles.split}>
        <div className={styles.pane}>
          <Def>{body.length ? body.map((beat, i) => <Say key={i} beat={beat} on={now === i} />) : <div className={styles.blank}>여기에 블록을 담아요</div>}</Def>
          {!saved && <div className={own.row}>{(["쿵", "짝"] as const).map((beat) => <button key={beat} type="button" className={styles.plain} onClick={() => add(beat)}>‘{beat}’ 말하기 담기</button>)}
            <button type="button" className={styles.plain} disabled={body.length < 2} onClick={() => { setSaved(true); setNote(idle("함수가 생겼어요! 아직 부르지 않은 채로 ‘시작하기’를 눌러 보세요. 소리가 날까요?")); }}>저장하기</button></div>}
        </div>
        <div className={styles.pane}>
          <div className={styles.code}><StepBlock kind="event">시작하기 버튼을 클릭했을 때</StepBlock>{called ? <Call on={running} /> : <div className={styles.blank}>빈 자리</div>}</div>
          {alone && !called && <button type="button" className={styles.plain} onClick={() => { setCalled(true); setNote(idle("‘비트’를 부르는 블록을 끼웠어요. 다시 시작해 보세요.")); }}>‘비트’ 블록 끼우기</button>}
          <SoundButton />
        </div>
      </div>
    </div>
  </StepScreen>;
}

// ---- 3. 반복과 함수 ----

type Part = "beat" | "shout" | "loop";
const PARTS: { id: Part; label: string }[] = [{ id: "beat", label: "비트" }, { id: "shout", label: "‘야!’ 말하기" }, { id: "loop", label: "4번 반복하기(비트)" }];
const unfold = (parts: Part[]) => parts.flatMap((part) => part === "loop" ? Array<string>(4).fill("비트") : [part === "beat" ? "비트" : "야!"]);
const SCORE = unfold(["loop", "shout", "beat"]), MOST = 3;
function ThreeBlocks() {
  const { pass } = useStep();
  const [parts, setParts] = useState<Part[]>([]), [played, setPlayed] = useState<string[] | null>(null), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("악보를 왼쪽부터 읽고, 필요한 블록을 차례로 눌러 보세요."));
  const { now, running, perform, reset } = usePerform();
  const wrong = played && !running ? SCORE.findIndex((unit, i) => played[i] !== unit) : -1;
  function change(next: Part[]) { reset(); setPlayed(null); setParts(next); setNote(idle(next.length === MOST ? "세 개를 다 썼어요. 연주해 보세요." : "블록을 바꿨어요. 더 담거나 연주해 보세요.")); }
  function play() {
    const units = unfold(parts); setPlayed(units); setNote(idle("만든 순서대로 연주하고 있어요."));
    perform(units, () => {
      const miss = SCORE.findIndex((unit, i) => units[i] !== unit);
      if (miss < 0 && units.length === SCORE.length) { setDone(true); setNote(good("연달아 나오는 비트는 반복으로, 떨어진 비트는 한 번 더 불러서 해결했어요. 반복 안에서도 함수를 부를 수 있어요.")); return pass(); }
      setNote(again(miss < 0 ? "악보가 끝났는데 더 연주했어요. 마지막 블록을 살펴보세요." : units[miss] ? `${miss + 1}번째는 ‘${SCORE[miss]}’인데 ‘${units[miss]}’를 연주했어요.` : parts.length === MOST ? `블록 세 개로 ${units.length}번째까지만 연주했어요. 연달아 나오는 비트를 한 블록으로 줄여 보세요.` : `${units.length}번째까지 맞아요. 그다음은 ‘${SCORE[miss]}’예요.`));
    });
  }
  return <StepScreen title="블록 세 개로 악보를 연주해 보세요" lead="비트는 이미 만든 함수예요. 부르고, 되풀이하면서 악보와 똑같이 연주해요." note={note} run={done ? undefined : { label: "연주하기", disabled: !parts.length || running, onClick: play }}>
    <div className={styles.split}>
      <div className={styles.pane}>
        <div className={styles.palette}>{PARTS.map((part) => <button key={part.id} type="button" className={`${styles.block} ${part.id === "beat" ? own.call : ""}`} data-kind={part.id === "beat" ? undefined : part.id === "loop" ? "flow" : "looks"} disabled={running || done || parts.length >= MOST} onClick={() => change([...parts, part.id])}>{part.label}</button>)}</div>
        <button type="button" className={styles.plain} disabled={!parts.length || running || done} onClick={() => change(parts.slice(0, -1))}>마지막 블록 빼기</button>
        <SoundButton />
      </div>
      <div className={styles.pane}>
        <div className={own.lane} data-plain=""><strong>연주할 악보</strong><Beats beats={SCORE} name="연주할 악보" now={now} wrong={wrong} /></div>
        <div className={styles.code}><StepBlock kind="event">시작하기 버튼을 클릭했을 때</StepBlock>{parts.map((part, i) => part === "loop" ? <StepLoop key={i} head={<><StepValue>4</StepValue>번 반복하기</>}><Call /></StepLoop> : part === "beat" ? <Call key={i} /> : <StepBlock key={i} kind="looks">‘야!’ 말하기</StepBlock>)}{parts.length < MOST && <div className={styles.blank}>{MOST - parts.length}개 더 넣을 수 있어요</div>}</div>
        {played && <div className={own.lane}><strong>내 연주</strong><Beats beats={played} name="내 연주" now={now} wrong={wrong} /></div>}
      </div>
    </div>
  </StepScreen>;
}

// ---- 4. 정의 고치기 ----

const OLD: Beat[] = ["쿵", "짝", "쿵", "쿵"], NEW: Beat[] = ["짝", "쿵", "쿵", "짝"], VERSES = ["1절", "2절", "3절"];
function EditOnce() {
  const { pass } = useStep();
  const [beat, setBeat] = useState(OLD), [heard, setHeard] = useState(OLD), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("세 절은 지금 옛 비트로 불러요. 어디를 고치면 될까요?"));
  const { now, running, perform } = usePerform();
  function play() {
    setHeard(beat); setNote(idle("1절부터 3절까지 차례로 부르고 있어요."));
    perform([...beat, ...beat, ...beat], () => {
      const miss = NEW.findIndex((item, i) => item !== beat[i]);
      if (miss >= 0) return setNote(again(same(beat, OLD) ? "세 절 모두 옛 비트 그대로예요. 정의의 칸을 눌러 새 비트로 바꿔 보세요." : `세 절 모두 ${miss + 1}번째 박자가 새 비트와 달라요. 정의를 다시 고쳐 보세요.`));
      setDone(true); setNote(good("정의 한 곳만 고쳤는데 세 절이 모두 바뀌었어요! 부르는 곳은 하나도 고치지 않았어요.")); pass();
    });
  }
  return <StepScreen title="한 곳만 고쳐서 세 절을 모두 바꿔 보세요" lead="1절, 2절, 3절은 모두 ‘비트’를 불러요. 세 절을 새 비트로 바꿔요." note={note} run={done ? undefined : { label: "세 절 연주하기", disabled: running, onClick: play }}>
    <div className={styles.split}>
      <div className={styles.pane}>
        <div className={own.lane} data-plain=""><strong>새 비트</strong><Beats beats={NEW} name="새 비트" /></div>
        <div className={own.lane}><strong>‘비트’의 정의</strong><div className={own.beats}>{beat.map((item, i) => <button key={i} type="button" className={own.beat} data-beat={item} disabled={running || done} aria-label={`정의의 ${i + 1}번째 박자 ${item}, 눌러서 바꾸기`} onClick={() => { setBeat(beat.map((old, j) => j === i ? flip(old) : old)); drum(flip(item)); setNote(idle("정의를 고쳤어요. 다시 연주해야 세 절에 나타나요.")); }}>{item}</button>)}</div></div>
        <SoundButton />
      </div>
      <div className={styles.pane}>{VERSES.map((verse, v) => <button key={verse} type="button" className={own.verse} disabled={running || done} aria-label={`${verse}: 비트 부르기. 지금 연주 ${heard.join(" ")}`} onClick={() => setNote(again(`${verse}에는 ‘비트’를 부르는 블록만 있어요. 무엇을 칠지는 정의에 적혀 있어요.`))}><strong>{verse} · ‘비트’ 부르기</strong><Beats beats={heard} name={`${verse} 연주`} now={now - v * 4} off={!running && !same(heard, beat)} /></button>)}</div>
    </div>
  </StepScreen>;
}

// ---- 5. 디버깅 ----

const PLAN: Beat[] = ["쿵", "짝", "짝", "쿵"], BUG = 2;
function CatchTheBug() {
  const { pass } = useStep();
  const [beat, setBeat] = useState<Beat[]>(PLAN.map((item, i) => i === BUG ? flip(item) : item)), [heard, setHeard] = useState<string[] | null>(null), [phase, setPhase] = useState<"run" | "find" | "fix" | "check" | "done">("run");
  const [note, setNote] = useState(idle("먼저 연주해서 계획한 악보와 견주어 보세요."));
  const { now, running, perform } = usePerform();
  const song = (part: Beat[]) => [...part, "야!", ...part], plan = song(PLAN);
  function play() {
    const next = song(beat); setHeard(next); setNote(idle("두 악보를 한 박자씩 견주어 보세요."));
    perform(next, () => {
      if (phase === "check") { setPhase("done"); setNote(good("오류를 찾고, 원인을 고치고, 다시 실행해서 확인했어요. 이 과정이 디버깅이에요.")); return pass(); }
      setPhase("find"); setNote(idle("어딘가 달라요. ‘실제 연주’에서 계획과 다른 박자를 눌러 보세요."));
    });
  }
  function find(i: number) {
    if (heard![i] === plan[i]) return setNote(again(`${i + 1}번째는 두 악보가 모두 ‘${plan[i]}’${plan[i] === "야!" ? "로" : "으로"} 같아요. 위아래가 다른 곳을 찾아보세요.`));
    setPhase("fix"); setNote(idle("찾았어요! 두 비트 모두 같은 자리가 틀렸어요. 원인이 되는 블록을 함수 정의에서 눌러 고쳐 보세요."));
  }
  function fix(i: number) {
    if (i !== BUG) return setNote(again(`정의의 ${i + 1}번째 박자는 계획과 같아요. 틀린 박자는 비트의 몇 번째였나요?`));
    setBeat(PLAN); setPhase("check"); setNote(idle("블록을 고쳤어요. 정말 나아졌는지 다시 연주해 확인해 보세요."));
  }
  const goals: [string, boolean][] = [["오류 찾기", ["fix", "check", "done"].includes(phase)], ["원인 고치기", ["check", "done"].includes(phase)], ["다시 실행해 확인하기", phase === "done"]];
  return <StepScreen title="악보와 다르게 울리는 곳을 잡아 보세요" lead="비트를 두 번 불렀는데 계획한 악보와 소리가 달라요." note={note} run={phase === "run" || phase === "check" ? { label: phase === "run" ? "연주하기" : "다시 연주하기", disabled: running, onClick: play } : undefined}>
    <div className={styles.wide}>
      <ul className={styles.goals}>{goals.map(([goal, ok]) => <li key={goal} data-done={ok ? "" : undefined}>{goal}</li>)}</ul>
      <div className={styles.split}>
        <div className={styles.pane}><Def>{beat.map((item, i) => <button key={i} type="button" className={`${styles.block} ${own.inner}`} data-kind="looks" disabled={phase !== "fix"} aria-label={`정의의 ${i + 1}번째 ‘${item}’ 말하기 고치기`} onClick={() => fix(i)}>‘{item}’ 말하기</button>)}</Def><SoundButton /></div>
        <div className={styles.pane}>
          <div className={own.lane} data-plain=""><strong>계획한 악보</strong><Beats beats={plan} name="계획한 악보" now={now} /></div>
          <div className={own.lane}><strong>실제 연주</strong>{heard ? <div className={own.beats}>{heard.map((item, i) => <button key={i} type="button" className={own.beat} data-beat={item} data-on={now === i ? "" : undefined} data-wrong={phase === "fix" && item !== plan[i] ? "" : undefined} data-off={phase === "check" && !running ? "" : undefined} disabled={phase !== "find" || running} aria-label={`실제 연주 ${i + 1}번째 ${item}`} onClick={() => find(i)}>{item}</button>)}</div> : <div className={styles.blank}>연주하면 여기에 나와요</div>}</div>
        </div>
      </div>
    </div>
  </StepScreen>;
}

const KNOBS = { times: [{ id: 4, label: "4번" }, { id: 8, label: "8번" }], step: [{ id: 30, label: "30만큼" }, { id: 60, label: "60만큼" }], turn: [{ id: 45, label: "45°" }, { id: 90, label: "90°" }] } as const;
type Knobs = { times: number; step: number; turn: number };
/** The line the blocks draw, starting to the right and turning clockwise as in Entry. */
function draw({ times, step, turn }: Knobs) {
  let x = 160, y = 26, heading = 0;
  const points = [[x, y]];
  for (let i = 0; i < times; i++) { x += step * 2 * Math.cos(heading * Math.PI / 180); y += step * 2 * Math.sin(heading * Math.PI / 180); heading += turn; points.push([x, y]); }
  return points;
}
const line = (points: number[][]) => points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
const GOAL: Knobs = { times: 8, step: 30, turn: 45 };
function FixTheShape() {
  const { pass } = useStep();
  const [knobs, setKnobs] = useState<Knobs>({ times: 4, step: 30, turn: 90 }), [ran, setRan] = useState(false), [tried, setTried] = useState(false), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("그대로 실행해서 점선과 견주어 보세요."));
  const { t, running, run, reset } = useRun();
  const all = draw(knobs), whole = Math.floor(ran ? t : 0), part = t - whole;
  const shown = !ran ? all.slice(0, 1) : whole >= knobs.times ? all : [...all.slice(0, whole + 1), [all[whole][0] + (all[whole + 1][0] - all[whole][0]) * part, all[whole][1] + (all[whole + 1][1] - all[whole][1]) * part]];
  function start() {
    setRan(true); setNote(idle("블록대로 선을 그리고 있어요."));
    run(knobs.times, knobs.times * 300, () => {
      setTried(true);
      if (knobs.turn !== GOAL.turn) return setNote(again(knobs.times === 8 ? "네모를 두 번 겹쳐 그렸어요. 변의 수를 늘려도 네모예요. 모서리에서 꺾이는 정도를 살펴보세요." : "네모가 나왔어요. 점선은 모서리가 더 완만해요. 무엇이 꺾이는 정도를 정할까요?"));
      if (knobs.times !== GOAL.times) return setNote(again("꺾이는 정도는 점선과 맞아요! 그런데 반만 그리다 말았어요. 무엇이 선의 수를 정할까요?"));
      if (knobs.step !== GOAL.step) return setNote(again("모양은 맞는데 점선보다 훨씬 커요. 무엇이 선의 길이를 정할까요?"));
      setDone(true); setNote(good("점선과 딱 맞아요! 다른 점을 보고 원인이 되는 값을 찾아 고쳤어요.")); pass();
    });
  }
  const knob = (key: keyof Knobs, label: string) => <div><span>{label}</span><StepChoices label={label} items={KNOBS[key]} value={knobs[key]} disabled={!tried || running || done} onChange={(value: number) => { reset(); setRan(false); setKnobs({ ...knobs, [key]: value }); setNote(idle("값을 바꿨어요. 다시 실행해 확인해 보세요.")); }} /></div>;
  return <StepScreen title="그림이 점선과 같아지게 고쳐 보세요" lead="‘반짝이 그리기’ 함수가 점선과 다른 모양을 그려요. 값을 바꾸고 다시 실행해요." note={note} run={done ? undefined : { label: "실행하기", disabled: running, onClick: start }}>
    <div className={styles.split}>
      <svg className={`${styles.stage} ${own.room}`} viewBox="0 0 380 330" role="img" aria-label={ran && !running ? done ? "점선과 같은 팔각형" : "점선과 다른 모양" : "팔각형 모양의 점선"}>
        <path className={styles.ghost} d={line(draw(GOAL))} /><path className={own.pen} d={line(shown)} /><circle cx="160" cy="26" r="7" fill="#15803d" />
      </svg>
      <div className={own.knobs}>{knob("times", "반복 횟수")}{knob("step", "움직이는 거리")}{knob("turn", "회전하는 각도")}</div>
    </div>
  </StepScreen>;
}

export const FUNCTION_STEPS: Record<string, ComponentType[]> = {
  fc0: [MakeBeat, ShorterSong],
  fc1: [DefineThenCall],
  fc2: [ThreeBlocks],
  fc3: [EditOnce],
  fc4: [CatchTheBug, FixTheShape],
};
