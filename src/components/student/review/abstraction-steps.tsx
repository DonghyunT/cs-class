"use client";

import { useState, type ComponentType } from "react";
import { StepChoices, StepScreen, Stepper, again, good, idle, useRounds, useRun, useStep } from "../concept-step-screen";
import styles from "../concept-steps.module.css";
import own from "./abstraction-steps.module.css";

// Activities of the abstraction lesson: strip a park map, keep one fact for a purpose, get off a desert island, and split up a class film.
// They never use what a check question or the quiz asks about (a transfer station, being late, a trip, a bus, gym clothes, a plant, a talent show, a map to a house). See PRD §4.3.

// ---- 1. 핵심만 남기기 ----

type Layer = "road" | "name" | "tree" | "people" | "flag" | "bench";
const LAYERS: { id: Layer; label: string; core?: string }[] = [
  { id: "tree", label: "나무" }, { id: "road", label: "길", core: "길을 덜어냈더니 어디로 걸어야 할지 알 수 없어요. 길을 다시 넣어 주세요." },
  { id: "people", label: "사람들" }, { id: "flag", label: "깃발 장식" },
  { id: "name", label: "이름", core: "이름을 덜어냈더니 어디가 롤러코스터인지 알 수 없어요. 이름을 다시 넣어 주세요." }, { id: "bench", label: "벤치" },
];
const TREES = [[62, 40], [128, 96], [150, 30], [208, 70], [250, 122], [300, 118], [36, 120], [90, 168], [180, 196], [262, 206], [352, 158], [372, 96], [222, 24]];
const PEOPLE = [[70, 206], [104, 196], [128, 176], [146, 156], [168, 146], [188, 134], [212, 120], [234, 98], [262, 84], [292, 72], [112, 122], [98, 98], [228, 160], [268, 172], [300, 184], [84, 218], [176, 158], [246, 110]];
function StripMap() {
  const { pass } = useStep();
  const [gone, setGone] = useState<Layer[]>([]), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("지도가 복잡하죠? 아래에서 덜어낼 것을 눌러 보세요."));
  const has = (id: Layer) => !gone.includes(id);
  function toggle(id: Layer) {
    const next = has(id) ? [...gone, id] : gone.filter((item) => item !== id), missing = LAYERS.find((layer) => layer.core && next.includes(layer.id)), layer = LAYERS.find((item) => item.id === id)!;
    setGone(next);
    if (missing) return setNote(again(missing.core!));
    if (next.length === LAYERS.filter((item) => !item.core).length) { setDone(true); setNote(good("필요한 것만 남으니 길이 한눈에 보여요. 이렇게 핵심만 남기는 것이 추상화예요.")); return pass(); }
    setNote(idle(next.includes(id) ? `‘${layer.label}’, 덜어냈어요. 롤러코스터까지 가는 길은 그대로 보여요. 더 덜어낼 것이 있나요?` : `‘${layer.label}’, 다시 넣었어요. ${layer.core ? "길을 찾을 때 꼭 필요해요. 다른 것을 덜어내 보세요." : "길을 찾을 때 꼭 필요한가요?"}`));
  }
  return <StepScreen title="지도에서 필요 없는 것을 덜어내 보세요" lead="입구에서 롤러코스터까지 걸어가려고 해요. 길을 찾는 데 필요한 것만 남겨요." note={note}>
    <div className={styles.split}>
      <svg className={`${styles.stage} ${own.park}`} viewBox="0 0 400 240" role="img" aria-label={`놀이공원 지도. 지금 보이는 것: ${LAYERS.filter((layer) => has(layer.id)).map((layer) => layer.label).join(", ")}`}>
        {has("road") && <g className={own.road}><path d="M52 212C110 206 128 160 190 134S270 84 320 66" /><path d="M150 152C110 130 104 100 84 78" /><path d="M208 126C240 150 270 170 318 188" /></g>}
        <g className={own.ride}><path d="M52 212m-16 8v-26l16 -12l16 12v26z" /><path d="M300 62l14 -30l14 30l14 -40l16 40" /><path d="M60 72l24 -24l24 24zM66 72v18M102 72v18M84 72v18" /><circle cx="338" cy="194" r="22" /><path d="M338 172v44M316 194h44M322 178l32 32M354 178l-32 32" /></g>
        {has("tree") && TREES.map(([x, y]) => <g key={`${x}-${y}`} className={own.tree}><path d={`M${x} ${y}v14`} /><circle cx={x} cy={y - 4} r="12" /></g>)}
        {has("bench") && [[116, 60], [196, 172], [286, 146], [160, 218]].map(([x, y]) => <path key={x} className={own.bench} d={`M${x} ${y}h24M${x} ${y + 7}h24M${x + 3} ${y + 7}v7M${x + 21} ${y + 7}v7`} />)}
        {has("flag") && <g className={own.flags}><path d="M0 14C80 34 130 30 200 12S330 8 400 26" />{Array.from({ length: 13 }, (_, i) => <path key={i} d={`M${12 + i * 30} ${18 + (i % 3) * 3}l8 16l8 -16z`} data-odd={i % 2 ? "" : undefined} />)}</g>}
        {has("people") && PEOPLE.map(([x, y], i) => <g key={`${x}-${y}`} className={own.person} data-shirt={i % 3}><circle cx={x} cy={y - 8} r="5" /><path d={`M${x - 6} ${y + 9}q0 -12 6 -12t6 12z`} /></g>)}
        {has("name") && <g className={own.names}><text x="52" y="236" textAnchor="middle">입구</text><text x="334" y="84" textAnchor="middle">롤러코스터</text><text x="84" y="108" textAnchor="middle">회전목마</text><text x="338" y="234" textAnchor="middle">관람차</text></g>}
      </svg>
      <div className={styles.pane}>
        <p className={styles.case}><small>목적</small>롤러코스터까지 가는 길 찾기</p>
        <div className={`${styles.choices} ${own.layers}`} role="group" aria-label="지도에 보이는 것">{LAYERS.map((layer) => <button key={layer.id} type="button" aria-pressed={has(layer.id)} disabled={done} onClick={() => toggle(layer.id)}><span>{layer.label}</span><small>{has(layer.id) ? "보임" : "덜어냄"}</small></button>)}</div>
      </div>
    </div>
  </StepScreen>;
}

type Fact = "color" | "tall" | "wait" | "place" | "year";
const FACTS: { id: Fact; label: string }[] = [{ id: "color", label: "색깔" }, { id: "tall", label: "키 제한" }, { id: "wait", label: "기다리는 시간" }, { id: "place", label: "장소" }, { id: "year", label: "만든 해" }];
const RIDES: ({ name: string } & Record<Fact, string>)[] = [
  { name: "롤러코스터", color: "빨간색", tall: "140cm 이상", wait: "40분", place: "실외", year: "2015년" },
  { name: "유령의 집", color: "보라색", tall: "110cm 이상", wait: "25분", place: "실내", year: "2009년" },
  { name: "회전목마", color: "분홍색", tall: "제한 없음", wait: "10분", place: "실외", year: "1998년" },
  { name: "범퍼카", color: "파란색", tall: "130cm 이상", wait: "30분", place: "실내", year: "2020년" },
];
const PURPOSES: { text: string; fact: Fact; ask: string; fits: string[]; yes: string }[] = [
  { text: "비가 쏟아져요. 비를 맞지 않고 탈 놀이기구를 찾아요.", fact: "place", ask: "비를 맞는지", fits: ["유령의 집", "범퍼카"], yes: "‘장소’만 남기니 유령의 집과 범퍼카가 바로 보여요!" },
  { text: "곧 집에 가야 해요. 가장 빨리 탈 수 있는 놀이기구를 찾아요.", fact: "wait", ask: "얼마나 빨리 탈 수 있는지", fits: ["회전목마"], yes: "‘기다리는 시간’만 남기니 10분인 회전목마가 바로 보여요!" },
  { text: "키가 120cm인 동생이 탈 수 있는 놀이기구를 찾아요.", fact: "tall", ask: "동생이 탈 수 있는지", fits: ["유령의 집", "회전목마"], yes: "같은 놀이공원인데 목적이 바뀌니 남길 정보도 바뀌었어요." },
];
function KeepOneFact() {
  const [kept, setKept] = useState<Fact | null>(null);
  const { round, at, solved, note, setNote, win, more } = useRounds(PURPOSES, "목적을 읽고, 꼭 필요한 정보 하나를 골라 보세요.", { label: "다음 목적", note: "목적이 바뀌었어요. 이번에는 무엇이 필요할까요?" }, () => setKept(null));
  return <StepScreen title="목적에 맞는 정보 하나만 남겨 보세요" lead="고른 정보만 안내판에 남아요. 같은 놀이공원이라도 목적은 세 가지예요." note={note} run={more}>
    <div className={styles.split}>
      <div className={own.rides}>{RIDES.map((ride) => <div key={ride.name} data-fits={solved && round.fits.includes(ride.name) ? "" : undefined}>
        <strong>{ride.name}</strong><ul>{FACTS.filter((fact) => !kept || fact.id === kept).map((fact) => <li key={fact.id}><small>{fact.label}</small> {ride[fact.id]}</li>)}</ul>
      </div>)}</div>
      <div className={styles.pane}>
        <p className={styles.case}><small>목적 {at + 1} / {PURPOSES.length}</small>{round.text}</p>
        <StepChoices label="남길 정보" items={FACTS} value={kept} disabled={solved} onChange={(id) => { setKept(id); if (id === round.fact) win(round.yes); else setNote(again(`‘${FACTS.find((fact) => fact.id === id)!.label}’만 남겼더니 ${round.ask} 알 수 없어요. 다른 정보를 남겨 보세요.`)); }} />
      </div>
    </div>
  </StepScreen>;
}

// ---- 2. 현재에서 목표로 ----

type Kind = "now" | "goal" | "rule";
const KINDS: { id: Kind; label: string }[] = [{ id: "now", label: "현재 상태" }, { id: "rule", label: "조건" }, { id: "goal", label: "목표 상태" }];
const NOTES: { text: string; kind: Kind }[] = [
  { text: "배가 부서져 무인도에 있다.", kind: "now" }, { text: "가족이 있는 집으로 돌아간다.", kind: "goal" }, { text: "밤에는 바다에 들어가지 않는다.", kind: "rule" },
  { text: "구조 신호를 아직 보내지 못했다.", kind: "now" }, { text: "물은 모두 일곱 병까지만 마신다.", kind: "rule" },
];
const NOT_THIS: Record<Kind, Partial<Record<Kind, string>>> = {
  now: { goal: "바라는 모습일까요? 이 일은 벌써 벌어졌어요.", rule: "지키자고 정한 약속일까요? 이 일은 벌써 벌어졌어요." },
  goal: { now: "벌써 이루어졌나요? 아직은 바라는 모습이에요.", rule: "가는 동안 지킬 약속일까요? 마지막에 이루고 싶은 모습이에요." },
  rule: { now: "벌써 벌어진 일일까요? 앞으로 계속 지킬 약속이에요.", goal: "이것만 지키면 끝날까요? 탈출하는 동안 계속 지킬 약속이에요." },
};
function SortNotes() {
  const { pass } = useStep();
  const [at, setAt] = useState(0), [note, setNote] = useState(idle("쪽지를 읽고 어느 칸에 붙일지 골라 보세요."));
  const done = at === NOTES.length, card = NOTES[Math.min(at, NOTES.length - 1)];
  function put(kind: Kind) {
    if (kind !== card.kind) return setNote(again(NOT_THIS[card.kind][kind]!));
    setAt(at + 1);
    if (at + 1 === NOTES.length) { setNote(good("어디에서 출발해 어디로 가는지, 무엇을 지켜야 하는지 한눈에 보여요.")); return pass(); }
    setNote(idle("맞아요! 칸에 붙였어요. 다음 쪽지를 읽어 보세요."));
  }
  return <StepScreen title="무인도 쪽지를 알맞은 칸에 붙여 보세요" lead="탈출 계획을 세우려고 쪽지 다섯 장을 썼어요. 하나씩 칸을 골라 붙여요." note={note}>
    <div className={styles.wide}>
      <div className={own.journey}>{KINDS.map(({ id, label }) => <section key={id} data-kind={id} aria-label={label}><strong>{label}</strong><small>{id === "now" ? "지금 벌어진 일" : id === "goal" ? "이루고 싶은 모습" : "가는 동안 지킬 것"}</small><ul>{NOTES.slice(0, at).filter((item) => item.kind === id).map((item) => <li key={item.text}>{item.text}</li>)}</ul></section>)}</div>
      {!done && <div className={own.sorter}><p className={styles.case}><small>쪽지 {at + 1} / {NOTES.length}</small>{card.text}</p><StepChoices label="붙일 칸" items={KINDS} value={null} onChange={put} /></div>}
    </div>
  </StepScreen>;
}

const FAR = 12, SUNSET = 5, BOTTLES = 7;
function RowHome() {
  const { pass } = useStep();
  const [speed, setSpeed] = useState(1), [ran, setRan] = useState(false), [done, setDone] = useState(false);
  const [note, setNote] = useState(idle("노 젓는 빠르기를 정하고 출발해 보세요."));
  const { t, running, run, reset } = useRun();
  const hours = FAR / speed, bottles = speed * 2, reach = Math.min(1, SUNSET / hours, BOTTLES / bottles);
  const part = ran ? t : 0, x = 74 + part * 250, sun = Math.min(1, part * hours / SUNSET), used = part * bottles, dark = ran && !running && hours > SUNSET;
  function start() {
    setRan(true); setNote(idle("출발! 해와 물병을 잘 보세요."));
    run(reach, 1800, () => {
      if (reach < 1) return setNote(again(hours > SUNSET ? `너무 느려서 도착하기 전에 해가 졌어요. ${hours}시간이나 걸리는 빠르기예요.` : `너무 빨리 저어 목이 말랐어요. 도착하기 전에 물 ${BOTTLES}병을 다 마셨어요.`));
      setDone(true); setNote(good(`${hours}시간 만에 물 ${bottles}병으로 도착했어요! 조건을 지키며 현재 상태에서 목표 상태로 갔어요.`)); pass();
    });
  }
  return <StepScreen title="조건을 지키며 집까지 노를 저어 보세요" lead="해가 지기 전에, 물 7병 안에서 도착해야 해요. 빨리 저을수록 물을 많이 마셔요." note={note} run={done ? undefined : { label: "출발하기", disabled: running, onClick: start }}>
    <div className={styles.split}>
      <svg className={styles.stage} viewBox="0 0 400 220" role="img" aria-label={`${!ran ? "뗏목이 무인도에 있어요" : done ? "뗏목이 집에 도착했어요" : running ? "뗏목이 가고 있어요" : "뗏목이 바다 가운데에서 멈췄어요"}`}>
        <rect width="400" height="220" fill={dark ? "#33416b" : "#dff1fd"} /><circle cx={60 + sun * 280} cy={34 + sun * sun * 92} r="17" fill="#fbbf24" />
        <rect y="140" width="400" height="80" fill={dark ? "#1e3a6e" : "#7cc0ea"} />
        <path d="M0 220V150Q34 128 66 158L76 220Z" fill="#f4d58d" /><path d="M28 142V96M28 98q-18 -8 -24 8M28 98q18 -8 24 8M28 98q-6 -16 -20 -12M28 98q8 -16 20 -10" fill="none" stroke="#2f7d4f" strokeWidth="6" strokeLinecap="round" />
        <path d="M400 220V152Q360 136 336 160L330 220Z" fill="#a7d08c" /><path d="M350 148V118L372 98L394 118V148Z" fill="#fff" stroke="#8a5a3b" strokeWidth="4" /><path d="M343 122L372 95L400 121" fill="none" stroke="#c2410c" strokeWidth="6" />
        <g transform={`translate(${x} 158)`}><path d="M-24 6H24M-24 13H24" stroke="#8a5a3b" strokeWidth="7" strokeLinecap="round" /><circle cy="-24" r="8" fill="#f2c9a1" /><path d="M-8 4Q-8 -14 0 -14T8 4Z" fill="#2f63b8" /><path d={`M4 -6L${20 + Math.sin(part * speed * 26) * 5} 16`} stroke="#6b4a2f" strokeWidth="4" strokeLinecap="round" /></g>
      </svg>
      <div className={styles.pane}>
        <p className={styles.monitor}><span>걸린 시간 <b>{(part * hours).toFixed(part * hours % 1 ? 1 : 0)}</b> / {SUNSET}시간</span><span>마신 물 <b>{Math.round(used)}</b> / {BOTTLES}병</span></p>
        <Stepper label="노 젓는 빠르기" value={speed} min={1} max={5} disabled={running || done} onChange={(value) => { reset(); setRan(false); setSpeed(value); setNote(idle("빠르기를 바꿨어요. 다시 출발해 보세요.")); }} />
      </div>
    </div>
  </StepScreen>;
}

// ---- 3. 나누고 고르기 ----

type Team = "story" | "shoot" | "edit";
const TEAMS: { id: Team; label: string }[] = [{ id: "story", label: "이야기 짓기" }, { id: "shoot", label: "촬영하기" }, { id: "edit", label: "편집하기" }];
const JOBS: { text: string; team: Team; why: string }[] = [
  { text: "카메라 빌리기", team: "shoot", why: "카메라는 언제 쓰는 물건일까요?" }, { text: "주인공 정하기", team: "story", why: "찍기 전에 이야기에서 먼저 정할 일이에요." }, { text: "자막 넣기", team: "edit", why: "자막은 다 찍은 영상에 넣어요." },
  { text: "배우의 대사 쓰기", team: "story", why: "대사는 이야기의 한 부분이에요." }, { text: "필요 없는 장면 잘라 내기", team: "edit", why: "장면을 자르려면 먼저 다 찍어야 해요." }, { text: "조명 켜고 찍기", team: "shoot", why: "무엇을 할 때 조명이 필요할까요?" },
];
function ShareJobs() {
  const { pass } = useStep();
  const [split, setSplit] = useState(false), [at, setAt] = useState(0), [note, setNote] = useState(idle("먼저 통째로 시작하면 어떻게 될지 눌러 보세요."));
  const job = JOBS[Math.min(at, JOBS.length - 1)], done = at === JOBS.length;
  function give(team: Team) {
    if (team !== job.team) return setNote(again(job.why));
    setAt(at + 1);
    if (at + 1 === JOBS.length) { setNote(good("큰 문제가 작은 문제 세 개로 나뉘었어요! 이제 모둠마다 하나씩 풀면 돼요.")); return pass(); }
    setNote(idle(`맞아요! ${TEAMS.find((item) => item.id === team)!.label} 모둠이 맡았어요. 다음 일은요?`));
  }
  return <StepScreen title="‘우리 반 영화 만들기’를 나눠 보세요" lead="할 일 여섯 가지가 뒤섞여 있어요. 작은 문제 세 개로 나눠 모둠에 맡겨요." note={note} run={split ? undefined : { label: "통째로 시작하기", onClick: () => { setSplit(true); setNote(again("무엇부터 할지 몰라 모두 멈췄어요. 할 일을 하나씩 알맞은 모둠에 나눠 주세요.")); } }}>
    <div className={styles.wide}>
      {split ? <>
        <div className={own.teams}>{TEAMS.map(({ id, label }) => <section key={id} aria-label={label}><strong>{label}</strong><ul>{JOBS.slice(0, at).filter((item) => item.team === id).map((item) => <li key={item.text}>{item.text}</li>)}</ul></section>)}</div>
        {!done && <div className={own.sorter}><p className={styles.case}><small>할 일 {at + 1} / {JOBS.length}</small>{job.text}</p><StepChoices label="맡을 모둠" items={TEAMS} value={null} onChange={give} /></div>}
      </> : <div className={own.lump}><strong>우리 반 영화 만들기</strong><p>{JOBS.map((item) => <span key={item.text}>{item.text}</span>)}</p></div>}
    </div>
  </StepScreen>;
}

const NEEDS: { team: string; ask: string; infos: { id: string; label: string }[]; need: string; why: string; found: string; yes: string }[] = [
  { team: "촬영하기", ask: "운동장 장면은 무슨 요일에 찍을까?", infos: [{ id: "brand", label: "카메라 회사 이름" }, { id: "sky", label: "이번 주 날씨" }, { id: "font", label: "자막 글씨체" }], need: "sky", why: "그 정보로는 밖에서 찍기 좋은 날을 고를 수 없어요.", found: "수요일 비 · 목요일 맑음", yes: "날씨를 보니 맑은 목요일로 정할 수 있어요!" },
  { team: "이야기 짓기", ask: "대사를 몇 줄이나 쓸까?", infos: [{ id: "minutes", label: "영화 길이" }, { id: "lamp", label: "조명의 개수" }, { id: "shoes", label: "배우의 신발 색" }], need: "minutes", why: "그 정보로는 대사가 얼마나 필요한지 알 수 없어요.", found: "영화 길이 3분", yes: "3분짜리 영화이니 대사는 짧게 쓰면 돼요!" },
  { team: "편집하기", ask: "자막 글씨를 얼마나 크게 할까?", infos: [{ id: "actor", label: "배우의 나이" }, { id: "rain", label: "촬영한 날의 날씨" }, { id: "screen", label: "영화를 볼 화면 크기" }], need: "screen", why: "그 정보로는 자막이 잘 보일지 알 수 없어요.", found: "교실 TV로 봐요", yes: "작은 문제마다 필요한 정보가 달랐어요. 나눈 다음에 핵심만 고르면 쉬워져요." },
];
function PickInfo() {
  const [picked, setPicked] = useState<string | null>(null);
  const { round, at, solved, note, setNote, win, more } = useRounds(NEEDS, "모둠이 정할 것을 읽고, 필요한 정보를 하나 골라 보세요.", { label: "다음 모둠", note: "이번 모둠에는 어떤 정보가 필요할까요?" }, () => setPicked(null));
  return <StepScreen title="모둠마다 필요한 정보를 골라 주세요" lead="작은 문제로 나눴으니, 문제마다 필요한 정보만 챙겨 줘요." note={note} run={more}>
    <div className={styles.split}>
      <div className={own.teams} data-rows=""><section data-now="" aria-label={`${round.team} 모둠`}><strong>{round.team}</strong><p>“{round.ask}”</p><p className={own.found} data-found={solved ? "" : undefined}>{solved ? round.found : "정보를 기다리고 있어요"}</p></section></div>
      <div className={styles.pane}><p className={styles.case}><small>모둠 {at + 1} / {NEEDS.length}</small>어떤 정보를 줄까요?</p>
        <StepChoices label="줄 정보" items={round.infos} value={picked} disabled={solved} onChange={(id) => { setPicked(id); if (id === round.need) win(round.yes); else setNote(again(round.why)); }} /></div>
    </div>
  </StepScreen>;
}

export const ABSTRACTION_STEPS: Record<string, ComponentType[]> = {
  essential: [StripMap, KeepOneFact],
  state: [SortNotes, RowHome],
  decompose: [ShareJobs, PickInfo],
};
