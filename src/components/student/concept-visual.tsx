import type { ReactNode } from "react";
import { BoardMap, Hamster } from "./board-map";
import { BrickConceptPlay } from "./brick-concept-play";
import styles from "./concept-visual.module.css";

// Small pictures for the common concept screen of the conditionals and loops lessons; brick-breaker's are small things to play with.
// The functions lesson shows hands-on experiences instead (function-concepts.tsx).
// Keyed by concept id; lessons without an entry (reviews, programming-13) show nothing.
const Tile = ({ tone = "blue", sub, children }: { tone?: "blue" | "true" | "false" | "purple"; sub?: string; children: ReactNode }) => <b className={styles.tile} data-tone={tone}>{children}{sub && <small>{sub}</small>}</b>;
// `word` ops (AND, OR) are words: a `+` there read like addition.
const Op = ({ children, word }: { children: ReactNode; word?: true }) => <span className={word ? styles.opWord : styles.op}>{children}</span>;
const Card = ({ title, children }: { title: string; children: ReactNode }) => <div className={styles.card}><strong>{title}</strong>{children}</div>;
const Row = ({ children }: { children: ReactNode }) => <div className={styles.row}>{children}</div>;

// Entry-like block: `kind` picks the block category colour (flow, brush).
const Block = ({ kind = "flow", children }: { kind?: "flow" | "brush" | "hardware" | "warn" | "wrong"; children: ReactNode }) => <div className={styles.block} data-kind={kind}>{children}</div>;
// Entry's own rendering of a block thread, exported at 3x (public/concepts/) and shown at
// 1.226x its CSS size like cc4; the figure's aria-label carries the meaning.
const Capture = ({ src, width, height }: { src: string; width: number; height: number }) =>
  // eslint-disable-next-line @next/next/no-img-element -- bundled static capture
  <img className={styles.capture} src={`/concepts/${src}.png`} alt="" width={width} height={height} />;
const Nest = ({ kind = "flow", head, children }: { kind?: "flow"; head: ReactNode; children: ReactNode }) => <div className={styles.nest} data-kind={kind}><div>{head}</div><div className={styles.inner}>{children}</div></div>;

function Polygon({ n, label }: { n: number; label: string }) {
  const points = Array.from({ length: n }, (_, i) => { const angle = (i / n) * 2 * Math.PI - Math.PI / 2; return `${(40 + 32 * Math.cos(angle)).toFixed(1)},${(42 + 32 * Math.sin(angle)).toFixed(1)}`; }).join(" ");
  return <div className={styles.card}><svg viewBox="0 0 80 84" width="80" height="84"><polygon points={points} fill="#eaf2ff" stroke="#376fc8" strokeWidth="3" strokeLinejoin="round" /></svg><strong>{label}</strong><span>360 ÷ {n} = {360 / n}°</span></div>;
}

const box = { fill: "#fff", stroke: "#376fc8", strokeWidth: 2 };
// Control-structure arrows: a fixed-size head whose tip sits exactly on the path end.
const flowHead = <marker id="cv-flow" viewBox="0 0 10 10" refX="10" refY="5" markerUnits="userSpaceOnUse" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10z" fill="#526173" /></marker>;
const flow = { stroke: "#526173", strokeWidth: 2, fill: "none", markerEnd: "url(#cv-flow)" };

const RobotArt = ({ src, width, height }: { src: string; width: number; height: number }) =>
  // eslint-disable-next-line @next/next/no-img-element -- bundled static illustration
  <img className={styles.robotArt} src={`/concepts/${src}.png`} alt="" width={width} height={height} />;

const Tag = ({ tone, title, text }: { tone?: "blue" | "true" | "false"; title: string; text: string }) => <div className={styles.robotTag} data-tone={tone}><strong>{title}</strong><span>{text}</span></div>;

const IPO_STEPS = [
  { id: "input", label: "입력 · 센서" },
  { id: "process", label: "처리 · 코드" },
  { id: "output", label: "출력 · 동작" },
] as const;

function IpoBar({ active }: { active: "input" | "process" | "output" }) {
  return <div className={styles.ipoBar}>{IPO_STEPS.map((step, i) => <span key={step.id} className={styles.ipoRow}>{i > 0 && <Op>→</Op>}<span className={styles.ipoStep} data-active={active === step.id || undefined}>{step.label}{active === step.id && <small> · 지금 단계</small>}</span></span>)}</div>;
}

function Tree({ stage, clicks }: { stage: number; clicks: string }) {
  const crown = [5, 9][stage], trunk = [8, 14][stage];
  return <div className={styles.tree}><svg viewBox="0 0 70 80" width="70" height="80"><rect x="31" y={72 - trunk} width="8" height={trunk} rx="2" fill="#8a6a4a" /><circle cx="35" cy={72 - trunk - crown + 4} r={crown} fill="#4fae7b" /><ellipse cx="35" cy="73" rx="22" ry="5" fill="#d9c3a4" /></svg><small>{clicks}</small></div>;
}

export const CONCEPT_VISUALS: Record<string, { label: string; node: ReactNode; interactive?: true }> = {
  cc0: { label: "괄호 안의 6 + 4를 먼저 계산해 10, 그다음 2로 나누어 5가 되는 과정", node: <Row><Tile sub="A + B">( 6 + 4 )</Tile><Op>→</Op><Tile tone="purple">10</Tile><Op>÷</Op><Tile>2</Tile><Op>=</Op><Tile tone="true">5</Tile></Row> },
  cc1: { label: "대답이 75일 때 75 ≥ 60은 참, 75 < 60은 거짓", node: <><Card title="75 ≥ 60"><Tile tone="true">참</Tile></Card><Card title="75 < 60"><Tile tone="false">거짓</Tile></Card></> },
  cc2: { label: "그리고(AND)는 둘 다 참일 때 참, 또는(OR)은 하나만 참이어도 참, 아니다(NOT)는 참을 거짓으로 뒤집음", node: <>
    <Card title="그리고 (AND)"><Row><Tile tone="true">참</Tile><Op word>AND</Op><Tile tone="true">참</Tile><Op>→</Op><Tile tone="true">참</Tile></Row><small>둘 다 참일 때만</small></Card>
    <Card title="또는 (OR)"><Row><Tile tone="false">거짓</Tile><Op word>OR</Op><Tile tone="true">참</Tile><Op>→</Op><Tile tone="true">참</Tile></Row><small>하나라도 참이면</small></Card>
    <Card title="아니다 (NOT)"><Row><Tile tone="true">참</Tile><Op>→</Op><Tile tone="false">거짓</Tile></Row><small>뒤집어요</small></Card></> },
  // Each arrow is its own path so every segment gets a head, and the tip stops at the box edge.
  cc3: { label: "순차는 위에서 아래로, 선택은 조건에 따라 참과 거짓으로 길이 갈라지고, 반복은 앞으로 되돌아가는 흐름", node: <>
    <Card title="순차"><svg viewBox="0 0 100 100" width="100" height="100" aria-hidden="true"><defs>{flowHead}</defs><rect x="30" y="4" width="40" height="20" rx="6" {...box} /><rect x="30" y="40" width="40" height="20" rx="6" {...box} /><rect x="30" y="76" width="40" height="20" rx="6" {...box} /><path d="M50 24V39" {...flow} /><path d="M50 60V75" {...flow} /></svg></Card>
    <Card title="선택"><svg viewBox="0 0 100 100" width="100" height="100" aria-hidden="true"><defs>{flowHead}</defs><path d="M50 4L74 24L50 44L26 24z" {...box} /><rect x="6" y="74" width="40" height="22" rx="6" {...box} /><rect x="54" y="74" width="40" height="22" rx="6" {...box} /><path d="M26 24V73" {...flow} /><path d="M74 24V73" {...flow} /><text x="22" y="52" textAnchor="end" fontSize="11" fontWeight="700" fill="#1d6b5a">참</text><text x="78" y="52" fontSize="11" fontWeight="700" fill="#a03a3a">거짓</text></svg></Card>
    <Card title="반복"><svg viewBox="0 0 100 100" width="100" height="100" aria-hidden="true"><defs>{flowHead}</defs><rect x="30" y="14" width="40" height="22" rx="6" {...box} /><rect x="30" y="62" width="40" height="22" rx="6" {...box} /><path d="M50 36V61" {...flow} /><path d="M70 73H86V25H71" {...flow} /></svg></Card></> },
  // The freethrow reference solution.
  cc4: { label: "만일 대답이 8 이상이면 훌륭해요, 아니면 만일 5 이상이면 잘했어요, 아니면 더 연습해 보자", node: <Capture src="conditionals-nested-if" width={320} height={287} /> },
  lc0: { label: "도장 찍기를 세 번 쓰는 것과, 3번 반복하기 안에 한 번만 쓰는 것이 같은 결과", node: <>
    <Card title="그냥 쓰면"><Block kind="brush">도장 찍기</Block><Block kind="brush">도장 찍기</Block><Block kind="brush">도장 찍기</Block></Card>
    <Op>=</Op>
    <Card title="반복으로 쓰면"><Nest head="3번 반복하기"><Block kind="brush">도장 찍기</Block></Nest></Card></> },
  // Captures avoid the mission assemblies: a triangle, not the square (4 · 100 · 90°); a wall, not the 1234 safe;
  // one '= 5' rule, not the tree's five. Entry draws the triangle point-down (right, then clockwise turns).
  lc1: { label: "3번 반복하기 안에 이동 방향으로 80만큼 움직이기와 이동 방향을 120°만큼 회전하기를 넣으면 변 세 개를 차례로 그려 정삼각형이 됨", node: <>
    <Capture src="loops-repeat-triangle" width={314} height={131} />
    <Op>→</Op>
    <svg viewBox="0 0 96 96" width="96" height="96" aria-hidden="true"><path d="M16 20H80L48 75.4z" fill="#eaf2ff" stroke="#376fc8" strokeWidth="3" strokeLinejoin="round" />{[[48, 13, "1"], [75, 58, "2"], [21, 58, "3"]].map(([x, y, n]) => <text key={n} x={x} y={y} textAnchor="middle" fontSize="14" fontWeight="700" fill="#2e5fab">{n}</text>)}</svg></> },
  lc2: { label: "정삼각형은 120도, 정사각형은 90도, 정팔각형은 45도씩 돌며 360을 변의 수로 나눈 값", node: <><Polygon n={3} label="정삼각형" /><Polygon n={4} label="정사각형" /><Polygon n={8} label="정팔각형" /></> },
  lc3: { label: "벽에 닿을 때까지 이동 방향으로 10만큼 움직이기를 되풀이하고, 벽에 닿으면 반복을 멈춘 뒤 도착!을 말함", node: <Capture src="loops-repeat-until" width={376} height={131} /> },
  lc4: { label: "마우스를 클릭했을 때(무대를 클릭할 때마다) 클릭 수에 1만큼 더하고, 클릭 수 값이 5가 되면 나무가 다음 모양으로 바뀌어 한 단계 자람", node: <>
    <Capture src="loops-count-variable" width={367} height={172} />
    <Tree stage={0} clicks="클릭 수 0" /><Op>→</Op><Tree stage={1} clicks="클릭 수 5" /></> },
  bc0: { interactive: true, label: "시작하면 점수가 0이 되고 벽돌을 깰 때마다 1씩 쌓이는 것을 눌러 보는 체험", node: <BrickConceptPlay id="bc0" /> },
  bc1: { interactive: true, label: "무대 위에서 마우스를 움직이면 막대가 x만 따라가고 y는 그대로인 것을 보는 체험", node: <BrickConceptPlay id="bc1" /> },
  bc2: { interactive: true, label: "공을 벽에 갖다 대면 아래쪽 벽에서만 참이 되는 것을 보는 체험", node: <BrickConceptPlay id="bc2" /> },
  bc3: { interactive: true, label: "벽돌을 누르면 점수가 오르고 벽돌이 숨으며, 모두 깨면 You win!이 나타나는 체험", node: <BrickConceptPlay id="bc3" /> },
  hc0: { label: "입력·처리·출력 중 입력 단계: 햄스터S가 근접 센서로 다가오는 손을 감지하고, 바닥·밝기 센서로 주변 정보를 받아들임", node: <div className={styles.robotVisual}><IpoBar active="input" /><div className={styles.robotMain}><RobotArt src="hamster-robot-input" width={560} height={418} /><div className={styles.robotTags}><div className={styles.robotTag}><strong>근접 센서</strong><span>손·벽 감지</span></div><div className={styles.robotTag}><strong>바닥 센서</strong><span>검은 선 감지</span></div><div className={styles.robotTag}><strong>밝기 센서</strong><span>빛의 세기</span></div></div></div></div> },
  hc1: { label: "입력·처리·출력 중 처리 단계: 컴퓨터의 엔트리 코드가 손 찾음? 조건을 판단해 참이면 경고 신호, 거짓이면 대기로 명령을 정함", node: <div className={styles.robotVisual}><IpoBar active="process" /><div className={styles.robotMain}><RobotArt src="hamster-robot-process" width={560} height={418} /><div className={styles.robotTags}><div className={styles.robotTag} data-tone="blue"><strong>조건 판단</strong><span>만일 손 찾음?이라면</span></div><div className={styles.robotTag} data-tone="true"><strong>참</strong><span>경고 신호</span></div><div className={styles.robotTag} data-tone="false"><strong>거짓</strong><span>대기</span></div></div></div></div> },
  hc2: { label: "입력·처리·출력 중 출력 단계: 햄스터S가 양쪽 바퀴로 이동하고 양쪽 LED 빛과 부저 삐 소리로 결과를 바깥에 나타냄", node: <div className={styles.robotVisual}><IpoBar active="output" /><div className={styles.robotMain}><RobotArt src="hamster-robot-output" width={560} height={560} /><div className={styles.robotTags}><div className={styles.robotTag}><strong>양쪽 바퀴</strong><span>이동·회전</span></div><div className={styles.robotTag}><strong>양쪽 LED</strong><span>색깔 빛</span></div><div className={styles.robotTag}><strong>부저</strong><span>삐 소리</span></div></div></div></div> },
  hc3: { label: "컴퓨터에 USB 동글을 꽂고 햄스터S 전원을 켠 뒤 작업실의 햄스터S 연결하기 버튼으로 무선 연결하는 순서", node: <div className={styles.robotVisual}><div className={styles.robotMain}><RobotArt src="hamster-robot-connect" width={560} height={313} /><div className={styles.robotTags}><div className={styles.robotTag}><strong>1. USB 동글 꽂기</strong><span>컴퓨터 포트 연결</span></div><div className={styles.robotTag}><strong>2. 로봇 전원 켜기</strong><span>스위치 확인</span></div><div className={styles.robotTag} data-tone="blue"><strong>3. 햄스터S 연결하기</strong><span>하드웨어 꾸러미</span></div></div></div></div> },
  hc4: { label: "0초부터 1초까지 앞으로 1초 이동하기를 끝낸 뒤에야 다음 블록인 삐 소리내기가 실행되는 시간 순서", node: <div className={styles.timeline}><div className={styles.timelineStep} data-tone="blue"><small>0초 ~ 1초</small><strong>앞으로 1초 이동하기</strong><span>움직이는 동안 기다려요</span></div><Op>→</Op><div className={styles.timelineStep} data-tone="teal"><small>1초 끝난 뒤</small><strong>삐 소리내기</strong><span>그다음 실행해요</span></div></div> },
  // The board lesson: the board itself, then turns and repeats as the robot and its blocks.
  mc0: { label: "4×4 말판의 A1 교차점에서 위를 보고 선 햄스터가 한 칸씩 A2, A3으로 가는 그림. 검은 선이 만나는 교차점에서 다음 교차점까지가 한 칸", node: <div className={styles.robotVisual}><div className={styles.robotMain}><BoardMap layout={{ start: "A1" }} paths={[{ spots: ["A1", "A2", "A3"] }]} /><div className={styles.robotTags}><Tag title="한 칸" text="교차점 → 다음 교차점" /><Tag title="A1 → A2 → A3" text="앞으로 한 칸씩" /><Tag tone="blue" title="출발할 때" text="로봇 가운데를 교차점에" /></div></div></div> },
  mc1: { label: "A1에서 C3까지 가는 두 길. 파란 길은 위로 두 칸 간 뒤 A3에서 오른쪽으로 돌아 두 칸, 초록 길은 먼저 오른쪽으로 돌아 두 칸 간 뒤 C1에서 왼쪽으로 돌아 두 칸. 목표에 닿는 길은 모두 맞는 알고리즘", node: <div className={styles.robotVisual}><div className={styles.robotMain}><BoardMap layout={{ start: "A1", goal: "C3" }} paths={[{ spots: ["A1", "A2", "A3", "B3", "C3"] }, { spots: ["A1", "B1", "C1", "C2", "C3"], tone: "teal" }]} /><div className={styles.robotTags}><Tag tone="blue" title="파란 길" text="한 칸⁠×2 → 오른쪽 돌기 → 한 칸⁠×2" /><Tag tone="true" title="초록 길" text="오른쪽 돌기 → 한 칸⁠×2 → 왼쪽 돌기 → 한 칸⁠×2" /><Tag title="목표에 닿으면" text="맞는 알고리즘" /></div></div></div> },
  mc2: { label: "위를 보던 햄스터가 오른쪽으로 한 번 돌면 오른쪽을, 한 번 더 돌면 아래를 보는 그림. 자리는 그대로이고 방향만 90°씩 바뀜", node: <div className={styles.timeline}>{[["처음", "위를 봐요"], ["오른쪽으로 한 번 돌기", "오른쪽을 봐요"], ["한 번 더 돌기", "아래를 봐요"]].map(([step, way], i) => <div key={step} className={styles.timelineStep} data-tone={i ? "teal" : "blue"}><svg viewBox="-40 -42 80 84" width="72" height="76" aria-hidden="true"><Hamster facing={i} /></svg><small>{step}</small><strong>{way}</strong></div>)}</div> },
  mc3: { label: "말판 앞으로 한 칸 이동하기 블록 세 개를 이어 붙인 코드와, 3번 반복하기 안에 그 블록 하나를 넣은 코드가 똑같이 세 칸을 간다는 비교", node: <Row><div className={styles.stack}><Block kind="hardware">말판 앞으로 한 칸 이동하기</Block><Block kind="hardware">말판 앞으로 한 칸 이동하기</Block><Block kind="hardware">말판 앞으로 한 칸 이동하기</Block></div><Op>=</Op><Nest head="3번 반복하기"><Block kind="hardware">말판 앞으로 한 칸 이동하기</Block></Nest></Row> },
  mc4: { label: "C3로 가야 하는데 말판 앞으로 한 칸 이동하기 블록만 네 개라 A1에서 A4까지 위로만 가는 빨간 길. 손으로 한 줄씩 따라가면 세 번째 블록부터 길이 달라지고 네 번째 블록에서 말판 밖으로 나가려 함. 두 번째 블록 뒤에 오른쪽으로 돌기를 넣어 고침", node: <div className={styles.robotVisual}><div className={styles.robotMain}><BoardMap layout={{ start: "A1", goal: "C3" }} paths={[{ spots: ["A1", "A2", "A3", "A4"], tone: "red" }]} /><div className={styles.robotTags}><div className={styles.stack}><Block kind="hardware">① 앞으로 한 칸 → A2</Block><Block kind="hardware">② 앞으로 한 칸 → A3</Block><Block kind="warn">③ 앞으로 한 칸 → A4 ✗</Block><Block kind="wrong">④ 앞으로 한 칸 → 말판 밖!</Block></div><Tag tone="true" title="고치기" text="② 뒤에 오른쪽으로 돌기" /></div></div></div> },
};

const QuizBoard = ({ layout }: { layout: Parameters<typeof BoardMap>[0]["layout"] }) =>
  <div className={styles.quizBoard}><BoardMap layout={layout} /></div>;

export const QUIZ_VISUALS: Record<string, { label: string; node: ReactNode }> = {
  hq3: {
    label: "① 가까이 온 손을 알아채요, ② 코드가 확인해요, ③ 빨간 LED를 켜요 순서",
    node: <div className={styles.quizFlow}>
      {[["①", "가까이 온 손을 알아채요"], ["②", "코드가 확인해요"], ["③", "빨간 LED를 켜요"]].map(([step, text], i) => (
        <span key={step} className={styles.quizFlowItem}>
          {i > 0 && <Op>→</Op>}
          <span className={styles.quizChip}><b>{step}</b><span>{text}</span></span>
        </span>
      ))}
    </div>,
  },
  mq1: {
    label: "4×4 말판의 A1 교차점에서 위를 보고 선 햄스터",
    node: <QuizBoard layout={{ start: "A1" }} />,
  },
  mq2: {
    label: "처음에 위쪽을 보고 선 햄스터",
    node: <div className={styles.quizFacing}>
      <svg viewBox="-40 -42 80 84" width="76" height="80" aria-hidden="true"><Hamster facing={0} /></svg>
      <strong>처음 방향 · 위쪽</strong>
    </div>,
  },
  mq3: {
    label: "4×4 말판의 A1 교차점에서 위를 보고 선 햄스터와 D1 도착 깃발",
    node: <QuizBoard layout={{ start: "A1", goal: "D1" }} />,
  },
  mq4: {
    label: "4×4 말판의 A1 교차점에서 위를 보고 선 햄스터와 A3 장애물",
    node: <QuizBoard layout={{ start: "A1", blocked: ["A3"] }} />,
  },
};

export const hasQuizVisual = (questionId: string) => questionId in QUIZ_VISUALS;

export function QuizVisual({ questionId }: { questionId: string }) {
  const visual = QUIZ_VISUALS[questionId];
  return visual ? <div className={styles.quizVisual} role="img" aria-label={visual.label}>{visual.node}</div> : null;
}

export function ConceptVisual({ conceptId }: { conceptId: string }) {
  const visual = CONCEPT_VISUALS[conceptId];
  // A role of img would hide the play area's buttons from screen readers.
  return visual ? <figure className={styles.visual} role={visual.interactive ? undefined : "img"} aria-label={visual.label}>{visual.node}</figure> : null;
}
