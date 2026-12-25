import type { ReactNode } from "react";
import { BoardMap, Hamster } from "./board-map";
import { BrickConceptPlay } from "./brick-concept-play";
import { REVIEW_QUIZ_VISUALS } from "./review/quiz-visuals";
import styles from "./concept-visual.module.css";

// Small pictures for the common concept screen of the conditionals and loops lessons; brick-breaker's are small things to play with.
// The functions lesson shows hands-on experiences instead (function-concepts.tsx).
// Keyed by concept id; lessons without an entry (the algorithm lessons, programming-13) show nothing.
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
// The pet lesson's hand in front of the robot, and the follow-the-hand code its quiz reads.
const Hand = ({ x = 0, y = 0 }: { x?: number; y?: number }) => <g transform={`translate(${x} ${y})`}><ellipse rx="15" ry="9" fill="#fde2c4" stroke="#9c4221" strokeWidth="2" /><text y="4" textAnchor="middle" fontSize="11" fontWeight="800" fill="#7c2d12">손</text></g>;
const PetFollowCode = () => (
  <div className={styles.nest} style={{ background: "#2563eb" }}>
    <div>만일 왼쪽 근접 센서 &gt; 오른쪽 근접 센서 이라면</div>
    <div className={styles.inner}>
      <div className={styles.block} data-kind="hardware">왼쪽 바퀴 10 · 오른쪽 바퀴 40</div>
    </div>
    <div className={styles.nestLabel}>아니면</div>
    <div className={styles.inner}>
      <div className={styles.block} data-kind="hardware">왼쪽 바퀴 40 · 오른쪽 바퀴 10</div>
    </div>
  </div>
);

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
  cc0: { label: "괄호 안의 6 + 4를 먼저 계산해 10, 그다음 2로 나누어 5가 되는 과정", node: <Row><Tile sub="A + B">( 6 + 4 )</Tile><Op>→</Op><Tile tone="purple">10</Tile><Op>÷</Op><Tile>2</Tile><Row><Op>=</Op><Tile tone="true">5</Tile></Row></Row> },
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
  // The line-following & treasure-hunt lesson (`hamster-line`).
  sc0: {
    label: "바닥 센서 값 비교: 검은 선 위는 빛을 많이 흡수해 작은 값 15, 흰 바탕 위는 빛을 많이 반사해 큰 값 85가 나옴",
    node: (
      <div className={styles.robotVisual}>
        <div className={styles.robotMain}>
          <svg viewBox="0 0 280 148" width="280" height="148" aria-hidden="true">
            <rect x="8" y="10" width="122" height="128" rx="14" fill="#ffffff" stroke="#dce5f2" strokeWidth="2" />
            <rect x="26" y="24" width="86" height="16" rx="4" fill="#1f2937" />
            <rect x="44" y="92" width="50" height="16" rx="6" fill="#0f766e" />
            <text x="69" y="84" textAnchor="middle" fontSize="18" fontWeight="800" fill="#0f766e">15</text>
            <text x="69" y="126" textAnchor="middle" fontSize="13" fontWeight="700" fill="#334155">검은 선 위</text>
            <rect x="150" y="10" width="122" height="128" rx="14" fill="#ffffff" stroke="#dce5f2" strokeWidth="2" />
            <rect x="168" y="24" width="86" height="16" rx="4" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
            <rect x="186" y="60" width="50" height="48" rx="6" fill="#2563eb" />
            <text x="211" y="54" textAnchor="middle" fontSize="18" fontWeight="800" fill="#1e40af">85</text>
            <text x="211" y="126" textAnchor="middle" fontSize="13" fontWeight="700" fill="#334155">흰 바탕 위</text>
          </svg>
          <div className={styles.robotTags}>
            <Tag title="검은 선 위" text="빛 흡수 · 작은 값 (예: 15)" />
            <Tag tone="blue" title="흰 바탕 위" text="빛 반사 · 큰 값 (예: 85)" />
          </div>
        </div>
      </div>
    ),
  },
  sc1: {
    label: "0부터 100 사이에서 검은 선 15와 흰 바탕 85의 중간인 50을 기준값으로 정하면, 50 미만은 검은 선, 50 이상은 흰 바탕으로 나눔",
    node: (
      <div className={styles.robotVisual}>
        <svg viewBox="0 0 320 110" width="320" height="110" aria-hidden="true">
          <rect x="18" y="42" width="142" height="14" rx="7" fill="#cbd5e1" />
          <rect x="160" y="42" width="142" height="14" rx="7" fill="#dbeafe" />
          <line x1="160" y1="22" x2="160" y2="76" stroke="#b45309" strokeWidth="3" strokeDasharray="5 4" />
          <circle cx="62" cy="49" r="9" fill="#1f2937" />
          <circle cx="258" cy="49" r="9" fill="#ffffff" stroke="#2563eb" strokeWidth="3" />
          <text x="62" y="84" textAnchor="middle" fontSize="13" fontWeight="800" fill="#1f2937">검정 15</text>
          <text x="160" y="16" textAnchor="middle" fontSize="13" fontWeight="800" fill="#b45309">기준값 50</text>
          <text x="258" y="84" textAnchor="middle" fontSize="13" fontWeight="800" fill="#1e40af">흰색 85</text>
          <text x="90" y="102" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0f766e">센서 &lt; 50 (선 위)</text>
          <text x="230" y="102" textAnchor="middle" fontSize="12" fontWeight="700" fill="#2563eb">센서 ≥ 50 (흰 바탕)</text>
        </svg>
        <div className={styles.robotTags}>
          <Tag tone="true" title="기준값 50" text="검은 선과 흰 바탕의 중간값" />
        </div>
      </div>
    ),
  },
  sc2: {
    label: "교차점 없는 보물섬 트랙에서 선 따라가기를 켠 뒤 손 찾음?이 될 때까지 기다렸다가 정지·노란 LED·소리를 내는 3단계 흐름",
    node: (
      <div className={styles.robotVisual}>
        <div className={styles.robotMain}>
          <svg viewBox="0 0 220 132" width="220" height="132" aria-hidden="true">
            <rect x="24" y="22" width="172" height="88" rx="44" fill="none" stroke="#1f2937" strokeWidth="10" />
            <g transform="translate(66 22) rotate(90)"><Hamster facing={0} /></g>
            <circle cx="166" cy="44" r="14" fill="#fef08a" stroke="#ca8a04" strokeWidth="3" />
            <text x="166" y="49" textAnchor="middle" fontSize="14" fontWeight="900" fill="#854d0e">★</text>
            <text x="166" y="16" textAnchor="middle" fontSize="12" fontWeight="800" fill="#854d0e">보물</text>
          </svg>
          <div className={styles.robotTags}>
            <Tag tone="blue" title="① 선 따라가기" text="켜 두고 바로 다음 줄로" />
            <Tag title="② 될 때까지 기다리기" text="보물(손 찾음?) 만날 때까지" />
            <Tag tone="true" title="③ 발견 신호" text="정지하기 → LED → 소리" />
          </div>
        </div>
      </div>
    ),
  },
  sc3: {
    label: "두 바퀴 속도가 같으면 직진하고, 왼쪽 10 오른쪽 40이면 왼쪽으로, 왼쪽 40 오른쪽 10이면 오른쪽으로 휘어짐",
    node: (
      <div className={styles.timeline}>
        {[
          { step: "왼쪽 30 · 오른쪽 30", way: "똑바로 직진", tone: "blue", d: "M 0 34 L 0 -30", head: "M -8 -20 L 0 -34 L 8 -20" },
          { step: "왼쪽 10 · 오른쪽 40", way: "왼쪽으로 휘어요", tone: "teal", d: "M 10 34 Q 10 -6 -22 -24", head: "M -14 -28 L -26 -26 L -18 -14" },
          { step: "왼쪽 40 · 오른쪽 10", way: "오른쪽으로 휘어요", tone: "teal", d: "M -10 34 Q -10 -6 22 -24", head: "M 18 -14 L 26 -26 L 14 -28" },
        ].map((item) => (
          <div key={item.step} className={styles.timelineStep} data-tone={item.tone}>
            <svg viewBox="-40 -42 80 84" width="72" height="76" aria-hidden="true">
              <path d={item.d} fill="none" stroke="#2563eb" strokeWidth="5" strokeLinecap="round" />
              <path d={item.head} fill="none" stroke="#2563eb" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <small>{item.step}</small>
            <strong>{item.way}</strong>
          </div>
        ))}
      </div>
    ),
  },
  sc4: {
    label: "계속 반복 안에서 바닥 센서 읽기, 기준값 비교, 바퀴 속도 조정을 되풀이하며 검은 선 가장자리를 따라가는 되먹임 제어",
    node: (
      <div className={styles.robotVisual}>
        <div className={styles.robotMain}>
          <svg viewBox="0 0 240 132" width="240" height="132" aria-hidden="true">
            <path d="M 16 96 Q 90 28 164 68 T 226 42" fill="none" stroke="#1f2937" strokeWidth="14" strokeLinecap="round" />
            <path d="M 24 88 Q 52 54 74 62 T 118 46 T 164 60 T 208 42" fill="none" stroke="#0f9488" strokeWidth="3.5" strokeDasharray="6 4" />
            <g transform="translate(118 52) rotate(72)"><Hamster facing={0} /></g>
          </svg>
          <div className={styles.robotTags}>
            <Tag title="① 바닥 센서 확인" text="선 위인가? 흰 바탕인가?" />
            <Tag tone="blue" title="② 바퀴 속도 조정" text="반대쪽으로 살짝 틀기" />
            <Tag tone="true" title="③ 계속 반복" text="커브에서도 스스로 따라가요" />
          </div>
        </div>
      </div>
    ),
  },
  // The pet-robot lesson (`hamster-pet`).
  tc0: {
    label: "근접 센서 값 비교: 손이 멀리 있으면 3, 한 뼘 거리에서는 12, 바로 앞에서는 70으로 가까울수록 큰 값이 나옴",
    node: (
      <div className={styles.timeline}>
        {[
          { step: "손이 멀리 있을 때", value: "값 3", tone: "blue", hand: -64 },
          { step: "한 뼘 거리일 때", value: "값 12", tone: "blue", hand: -44 },
          { step: "바로 앞일 때", value: "값 70", tone: "teal", hand: -26 },
        ].map((item) => (
          <div key={item.step} className={styles.timelineStep} data-tone={item.tone}>
            <svg viewBox="-40 -76 80 120" width="72" height="108" aria-hidden="true">
              <line x1="-7" y1="-14" x2="-7" y2={item.hand + 9} stroke="#0f9488" strokeWidth="2.5" strokeDasharray="4 3" />
              <line x1="7" y1="-14" x2="7" y2={item.hand + 9} stroke="#0f9488" strokeWidth="2.5" strokeDasharray="4 3" />
              <Hand y={item.hand} />
              <Hamster y={22} facing={0} />
            </svg>
            <small>{item.step}</small>
            <strong>{item.value}</strong>
          </div>
        ))}
      </div>
    ),
  },
  tc1: {
    label: "근접 센서 값의 수직선: 한 뼘 거리 12는 기준값 30보다 작아 ‘센서 > 30’이 거짓, 바로 앞 70은 30보다 커서 참. 기준값을 키우면 더 가까이 와야 참",
    node: (
      <div className={styles.robotVisual}>
        <svg viewBox="0 0 320 110" width="320" height="110" aria-hidden="true">
          <rect x="18" y="42" width="107" height="14" rx="7" fill="#cbd5e1" />
          <rect x="125" y="42" width="177" height="14" rx="7" fill="#99f6e4" />
          <line x1="125" y1="22" x2="125" y2="76" stroke="#b45309" strokeWidth="3" strokeDasharray="5 4" />
          <circle cx="61" cy="49" r="9" fill="#64748b" />
          <circle cx="267" cy="49" r="9" fill="#0f766e" />
          <text x="61" y="84" textAnchor="middle" fontSize="13" fontWeight="800" fill="#334155">한 뼘 12</text>
          <text x="125" y="16" textAnchor="middle" fontSize="13" fontWeight="800" fill="#b45309">기준값 30</text>
          <text x="267" y="84" textAnchor="middle" fontSize="13" fontWeight="800" fill="#115e59">바로 앞 70</text>
          <text x="66" y="102" textAnchor="middle" fontSize="12" fontWeight="700" fill="#475569">센서 &gt; 30 거짓</text>
          <text x="214" y="102" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0f766e">센서 &gt; 30 참 (가깝다)</text>
        </svg>
        <div className={styles.robotTags}>
          <Tag tone="blue" title="기준값을 키우면" text="더 가까이 와야 참" />
          <Tag title="기준값을 줄이면" text="멀리서도 참" />
        </div>
      </div>
    ),
  },
  tc2: {
    label: "왼쪽 근접 센서 65·오른쪽 20이면 손은 왼쪽 앞, 왼쪽 20·오른쪽 70이면 손은 오른쪽 앞. 손에 가까운 쪽 센서 값이 더 큼",
    node: (
      <div className={styles.timeline}>
        {[
          { step: "왼쪽 65 · 오른쪽 20", way: "손은 왼쪽 앞", hand: -24, left: "65", right: "20" },
          { step: "왼쪽 20 · 오른쪽 70", way: "손은 오른쪽 앞", hand: 24, left: "20", right: "70" },
        ].map((item) => (
          <div key={item.step} className={styles.timelineStep} data-tone="teal">
            <svg viewBox="-52 -62 104 106" width="94" height="96" aria-hidden="true">
              <Hand x={item.hand} y={-46} />
              <text x="-36" y="-12" textAnchor="middle" fontSize="15" fontWeight="800" fill={item.hand < 0 ? "#0f766e" : "#64748b"}>{item.left}</text>
              <text x="36" y="-12" textAnchor="middle" fontSize="15" fontWeight="800" fill={item.hand > 0 ? "#0f766e" : "#64748b"}>{item.right}</text>
              <Hamster y={22} facing={0} />
            </svg>
            <small>{item.step}</small>
            <strong>{item.way}</strong>
          </div>
        ))}
      </div>
    ),
  },
  tc3: {
    label: "세 갈래 판단: 먼저 두 값이 모두 20보다 작으면 손이 없으니 정지, 아니면 왼쪽 값이 더 클 때 왼쪽으로, 그 밖에는 오른쪽으로 휘기",
    node: (
      <div className={styles.timeline}>
        {[
          { step: "① 두 값이 모두 20보다 작다", way: "손 없음 → 정지", tone: "blue", d: "", head: "" },
          { step: "② 왼쪽 값이 더 크다", way: "왼쪽으로 휘기", tone: "teal", d: "M 10 34 Q 10 -6 -22 -24", head: "M -14 -28 L -26 -26 L -18 -14" },
          { step: "③ 둘 다 아니다", way: "오른쪽으로 휘기", tone: "teal", d: "M -10 34 Q -10 -6 22 -24", head: "M 18 -14 L 26 -26 L 14 -28" },
        ].map((item) => (
          <div key={item.step} className={styles.timelineStep} data-tone={item.tone}>
            <svg viewBox="-40 -42 80 84" width="72" height="76" aria-hidden="true">
              {item.d ? <>
                <path d={item.d} fill="none" stroke="#0f9488" strokeWidth="5" strokeLinecap="round" />
                <path d={item.head} fill="none" stroke="#0f9488" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
              </> : <rect x="-22" y="-22" width="44" height="44" rx="10" fill="#dbeafe" stroke="#2563eb" strokeWidth="4" />}
            </svg>
            <small>{item.step}</small>
            <strong>{item.way}</strong>
          </div>
        ))}
      </div>
    ),
  },
  tc4: {
    label: "반응 설계표: 다가오면 초록 불과 삐 소리와 빙글 돌기, 떠나면 정지하고 불 끄기. 다 만든 뒤 짝이 써 보고 기준값이나 반응을 고침",
    node: (
      <div className={styles.robotVisual}>
        <div className={styles.robotMain}>
          <svg viewBox="-44 -46 88 92" width="88" height="92" aria-hidden="true">
            <circle cx="-26" cy="-26" r="7" fill="#4ade80" stroke="#15803d" strokeWidth="2" />
            <circle cx="26" cy="-26" r="7" fill="#4ade80" stroke="#15803d" strokeWidth="2" />
            <path d="M -30 30 A 36 36 0 0 0 30 30" fill="none" stroke="#0f9488" strokeWidth="3.5" strokeLinecap="round" strokeDasharray="6 4" />
            <path d="M 22 36 L 31 29 L 33 40" fill="none" stroke="#0f9488" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            <Hamster facing={0} />
          </svg>
          <div className={styles.robotTags}>
            <Tag tone="true" title="다가오면" text="초록 불 · 삐 소리 · 빙글 돌기" />
            <Tag title="떠나면" text="정지 · 불 끄기" />
            <Tag tone="blue" title="짝이 써 본 뒤" text="기준값이나 반응 고치기" />
          </div>
        </div>
      </div>
    ),
  },
};

const QuizBoard = ({ layout }: { layout: Parameters<typeof BoardMap>[0]["layout"] }) =>
  <div className={styles.quizBoard}><BoardMap layout={layout} /></div>;

export const QUIZ_VISUALS: Record<string, { label: string; node: ReactNode }> = {
  // The algorithm lessons keep their quiz pictures in their own folder.
  ...REVIEW_QUIZ_VISUALS,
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
  sq1: {
    label: "검은 선 위에서 18을 읽은 바닥 센서와 흰 바탕 위의 물음표",
    node: (
      <svg viewBox="0 0 210 112" width="210" height="112" aria-hidden="true">
        <rect x="8" y="8" width="92" height="96" rx="12" fill="#fff" stroke="#dce5f2" strokeWidth="2" />
        <rect x="22" y="18" width="64" height="12" rx="4" fill="#1f2937" />
        <text x="54" y="62" textAnchor="middle" fontSize="22" fontWeight="800" fill="#0f766e">18</text>
        <text x="54" y="92" textAnchor="middle" fontSize="13" fontWeight="700" fill="#334155">검은 선</text>
        <rect x="110" y="8" width="92" height="96" rx="12" fill="#fff" stroke="#dce5f2" strokeWidth="2" />
        <rect x="124" y="18" width="64" height="12" rx="4" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
        <text x="156" y="62" textAnchor="middle" fontSize="22" fontWeight="800" fill="#2563eb">?</text>
        <text x="156" y="92" textAnchor="middle" fontSize="13" fontWeight="700" fill="#334155">흰 바탕</text>
      </svg>
    ),
  },
  sq2: {
    label: "수직선 위의 검은 선 14, 기준값 45, 흰 바탕 74",
    node: (
      <svg viewBox="0 0 220 96" width="220" height="96" aria-hidden="true">
        <rect x="14" y="40" width="96" height="12" rx="6" fill="#cbd5e1" />
        <rect x="110" y="40" width="96" height="12" rx="6" fill="#dbeafe" />
        <line x1="110" y1="22" x2="110" y2="66" stroke="#b45309" strokeWidth="3" strokeDasharray="4 3" />
        <circle cx="44" cy="46" r="8" fill="#1f2937" />
        <circle cx="176" cy="46" r="8" fill="#fff" stroke="#2563eb" strokeWidth="3" />
        <text x="44" y="82" textAnchor="middle" fontSize="13" fontWeight="800" fill="#1f2937">검정 14</text>
        <text x="110" y="16" textAnchor="middle" fontSize="13" fontWeight="800" fill="#b45309">기준 45</text>
        <text x="176" y="82" textAnchor="middle" fontSize="13" fontWeight="800" fill="#1e40af">흰색 74</text>
      </svg>
    ),
  },
  sq3: {
    label: "교차점 없는 보물섬 트랙과 4단계 블록: 검은색 선 따라가기, ①이 될 때까지 기다리기, 정지하기, 양쪽 LED 노란색 정하기",
    node: (
      <div className={styles.robotMain}>
        <svg viewBox="0 0 200 118" width="200" height="118" aria-hidden="true">
          <rect x="20" y="20" width="160" height="78" rx="39" fill="none" stroke="#1f2937" strokeWidth="9" />
          <g transform="translate(64 20) rotate(90)"><Hamster facing={0} /></g>
          <circle cx="152" cy="38" r="13" fill="#fef08a" stroke="#ca8a04" strokeWidth="3" />
          <text x="152" y="43" textAnchor="middle" fontSize="13" fontWeight="900" fill="#854d0e">★</text>
        </svg>
        <div className={styles.stack}>
          <div className={styles.block} data-kind="hardware">검은색 선을 양쪽 바닥 센서로 따라가기</div>
          <div className={styles.block} data-kind="flow"><span className={styles.quizBlank}>①</span>이(가) 될 때까지 기다리기</div>
          <div className={styles.block} data-kind="hardware">정지하기</div>
          <div className={styles.block} data-kind="hardware">양쪽 LED를 노란색으로 정하기</div>
        </div>
      </div>
    ),
  },
  sq4: {
    label: "왼쪽으로 휘어지며 나아가는 화살표와 왼쪽 바퀴·오른쪽 바퀴 물음표",
    node: (
      <div className={styles.quizFacing}>
        <svg viewBox="-48 -46 96 92" width="88" height="84" aria-hidden="true">
          <path d="M 16 36 Q 16 -4 -22 -24" fill="none" stroke="#2563eb" strokeWidth="5" strokeLinecap="round" />
          <path d="M -14 -29 L -27 -26 L -18 -14" fill="none" stroke="#2563eb" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <strong>왼쪽으로 휘어지기</strong>
      </div>
    ),
  },
  sq5: {
    label: "계속 반복하기 안에서 왼쪽 바닥 센서 < 50이면 왼쪽 바퀴 40·오른쪽 바퀴 10, 아니면 왼쪽 바퀴 10·오른쪽 바퀴 40으로 정하는 블록",
    node: (
      <div className={styles.nest}>
        <div>계속 반복하기</div>
        <div className={styles.nest} style={{ background: "#2563eb" }}>
          <div>만일 왼쪽 바닥 센서 &lt; 50이라면</div>
          <div className={styles.inner}>
            <div className={styles.block} data-kind="hardware">왼쪽 바퀴 40 · 오른쪽 바퀴 10</div>
          </div>
          <div className={styles.nestLabel}>아니면</div>
          <div className={styles.inner}>
            <div className={styles.block} data-kind="hardware">왼쪽 바퀴 10 · 오른쪽 바퀴 40</div>
          </div>
        </div>
      </div>
    ),
  },
  tq1: {
    label: "한 뼘 거리에서 12를 읽은 근접 센서와 센서 바로 앞의 물음표",
    node: (
      <svg viewBox="0 0 210 112" width="210" height="112" aria-hidden="true">
        <rect x="8" y="8" width="92" height="96" rx="12" fill="#fff" stroke="#dce5f2" strokeWidth="2" />
        <g transform="translate(54 26)"><ellipse rx="15" ry="9" fill="#fde2c4" stroke="#9c4221" strokeWidth="2" /></g>
        <text x="54" y="68" textAnchor="middle" fontSize="22" fontWeight="800" fill="#475569">12</text>
        <text x="54" y="92" textAnchor="middle" fontSize="13" fontWeight="700" fill="#334155">한 뼘 거리</text>
        <rect x="110" y="8" width="92" height="96" rx="12" fill="#fff" stroke="#dce5f2" strokeWidth="2" />
        <g transform="translate(156 34)"><ellipse rx="15" ry="9" fill="#fde2c4" stroke="#9c4221" strokeWidth="2" /></g>
        <text x="156" y="68" textAnchor="middle" fontSize="22" fontWeight="800" fill="#0f766e">?</text>
        <text x="156" y="92" textAnchor="middle" fontSize="13" fontWeight="700" fill="#334155">바로 앞</text>
      </svg>
    ),
  },
  tq2: {
    label: "계속 반복하기 안에서 왼쪽 근접 센서 > 오른쪽 근접 센서이면 왼쪽 바퀴 10·오른쪽 바퀴 40, 아니면 왼쪽 바퀴 40·오른쪽 바퀴 10으로 정하는 블록",
    node: <div className={styles.nest}><div>계속 반복하기</div><PetFollowCode /></div>,
  },
  tq3: {
    label: "계속 반복하기 안에서 왼쪽 근접 센서 > 오른쪽 근접 센서이면 왼쪽 바퀴 10·오른쪽 바퀴 40, 아니면 왼쪽 바퀴 40·오른쪽 바퀴 10으로 정하는 블록. 정지하기 블록은 없음",
    node: <div className={styles.nest}><div>계속 반복하기</div><PetFollowCode /></div>,
  },
  tq4: {
    label: "계속 반복하기 안에서 만일 ①이라면 정지하기, 아니면 왼쪽 근접 센서 > 오른쪽 근접 센서를 따져 왼쪽 바퀴 10·오른쪽 바퀴 40 또는 왼쪽 바퀴 40·오른쪽 바퀴 10으로 정하는 블록",
    node: (
      <div className={styles.nest}>
        <div>계속 반복하기</div>
        <div className={styles.nest} style={{ background: "#2563eb" }}>
          <div>만일 <span className={styles.quizBlank}>①</span>이라면</div>
          <div className={styles.inner}>
            <div className={styles.block} data-kind="hardware">정지하기</div>
          </div>
          <div className={styles.nestLabel}>아니면</div>
          <div className={styles.inner}><PetFollowCode /></div>
        </div>
      </div>
    ),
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
