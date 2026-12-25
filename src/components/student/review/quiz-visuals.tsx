import type { ReactNode } from "react";
import styles from "../concept-visual.module.css";

// Quiz pictures of the three algorithm lessons, keyed by question id (see QUIZ_VISUALS in ../concept-visual.tsx).
const Steps = ({ steps, arrows = true }: { steps: string[]; arrows?: boolean }) => <div className={styles.quizFlow}>
  {steps.map((text, i) => <span key={text} className={styles.quizFlowItem}>
    {arrows && i > 0 && <span className={styles.op}>→</span>}
    <span className={styles.quizChip}><b>{"①②③④"[i]}</b><span>{text}</span></span>
  </span>)}
</div>;
const Items = ({ items }: { items: string[] }) => <div className={styles.quizFlow}>{items.map((text) => <span key={text} className={styles.quizChip}>{text}</span>)}</div>;

// Same colours as the lesson's hands-on flowcharts (flowchart-concepts.module.css).
const TONES = {
  terminal: { fill: "#faf5ff", stroke: "#a855f7" },
  io: { fill: "#ecfdf5", stroke: "#087f5b" },
  process: { fill: "#eff6ff", stroke: "#3b82f6" },
  decision: { fill: "#fffbeb", stroke: "#a86605" },
};
type Node = { shape: keyof typeof TONES; x: number; y: number; w: number; h: number; text: string };
type Edge = { d: string; label?: string; x?: number; y?: number };

// `x` is a node's centre and `y` its top. 280 units wide, so its 15px text stays 14px or larger on a phone.
function Flowchart({ height, nodes, edges }: { height: number; nodes: Node[]; edges: Edge[] }) {
  return <svg viewBox={`0 0 280 ${height}`} width="280" height={height} style={{ display: "block", maxWidth: "100%", height: "auto" }} aria-hidden="true">
    <defs><marker id="quiz-flow" viewBox="0 0 10 10" refX="10" refY="5" markerUnits="userSpaceOnUse" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10z" fill="#526173" /></marker></defs>
    {edges.map((edge) => <g key={edge.d}>
      <path d={edge.d} fill="none" stroke="#526173" strokeWidth="2" markerEnd="url(#quiz-flow)" />
      {edge.label && <text x={edge.x} y={edge.y} textAnchor="middle" fontSize="15" fontWeight="700" fill="#334155">{edge.label}</text>}
    </g>)}
    {nodes.map(({ shape, x, y, w, h, text }) => <g key={text} transform={`translate(${x - w / 2} ${y})`}>
      {shape === "decision" ? <polygon points={`${w / 2},0 ${w},${h / 2} ${w / 2},${h} 0,${h / 2}`} {...TONES[shape]} strokeWidth="2" />
        : shape === "io" ? <polygon points={`12,0 ${w},0 ${w - 12},${h} 0,${h}`} {...TONES[shape]} strokeWidth="2" />
          : <rect width={w} height={h} rx={shape === "terminal" ? h / 2 : 0} {...TONES[shape]} strokeWidth="2" />}
      <text x={w / 2} y={h / 2 + 5} textAnchor="middle" fontSize="15" fontWeight="600" fill="#202938">{text}</text>
    </g>)}
  </svg>;
}

export const REVIEW_QUIZ_VISUALS: Record<string, { label: string; node: ReactNode }> = {
  aq2: {
    label: "학생 정보 네 가지: 이름, 체육복 크기, 좋아하는 노래, 사는 동네",
    node: <Items items={["이름", "체육복 크기", "좋아하는 노래", "사는 동네"]} />,
  },
  aq3: {
    label: "① 화분이 시들었어요, ② 물은 하루에 한 컵만 줘요, ③ 화분이 싱싱해요",
    node: <Steps arrows={false} steps={["화분이 시들었어요", "물은 하루에 한 컵만 줘요", "화분이 싱싱해요"]} />,
  },
  dq1: {
    label: "① 물뿌리개를 든다, ② 화분 위에서 기울인다 순서",
    node: <Steps steps={["물뿌리개를 든다", "화분 위에서 기울인다"]} />,
  },
  dq2: {
    label: "① 신발을 신는다, ② 양말을 신는다, ③ 신발 끈을 묶는다 순서",
    node: <Steps steps={["신발을 신는다", "양말을 신는다", "신발 끈을 묶는다"]} />,
  },
  dq3: {
    label: "① 종이를 한 장 꺼낸다, ② 비행기를 접는다, ③ ①로 돌아간다 순서",
    node: <Steps steps={["종이를 한 장 꺼낸다", "비행기를 접는다", "①로 돌아간다"]} />,
  },
  dq5: {
    label: "놀이 규칙: 공을 5번 던져요. 던질 때마다 공이 골대에 들어가면 점수를 1점 올려요",
    node: <Items items={["공을 5번 던져요", "던질 때마다 공이 골대에 들어가면 점수를 1점 올려요"]} />,
  },
  cq1: {
    label: "① 두 수를 입력받아요, ② 두 수를 곱해요, ③ 결과를 보여 줘요 순서",
    node: <Steps steps={["두 수를 입력받아요", "두 수를 곱해요", "결과를 보여 줘요"]} />,
  },
  cq3: {
    label: "순서도: 시작, 기온 입력, ‘기온이 10 이하인가?’ 판단. 예이면 두꺼운 옷 추천, 아니오이면 얇은 옷 추천을 보여 주고 종료",
    node: <Flowchart height={264} nodes={[
      { shape: "terminal", x: 140, y: 2, w: 80, h: 28, text: "시작" },
      { shape: "io", x: 140, y: 46, w: 116, h: 32, text: "기온 입력" },
      { shape: "decision", x: 140, y: 94, w: 210, h: 58, text: "기온이 10 이하인가?" },
      { shape: "io", x: 68, y: 178, w: 132, h: 32, text: "두꺼운 옷 추천" },
      { shape: "io", x: 212, y: 178, w: 132, h: 32, text: "얇은 옷 추천" },
      { shape: "terminal", x: 140, y: 234, w: 80, h: 28, text: "종료" },
    ]} edges={[
      { d: "M140 30V46" }, { d: "M140 78V94" },
      { d: "M35 123H22V178", label: "예", x: 38, y: 162 }, { d: "M245 123H258V178", label: "아니오", x: 230, y: 162 },
      { d: "M68 210V248H100" }, { d: "M212 210V248H180" },
    ]} />,
  },
  cq4: {
    label: "순서도: 시작, 주사위 던지기, ‘6이 나왔는가?’ 판단. 예이면 종료, 아니오이면 주사위 던지기로 돌아감",
    node: <Flowchart height={218} nodes={[
      { shape: "terminal", x: 130, y: 2, w: 80, h: 28, text: "시작" },
      { shape: "process", x: 130, y: 48, w: 136, h: 32, text: "주사위 던지기" },
      { shape: "decision", x: 130, y: 98, w: 170, h: 58, text: "6이 나왔는가?" },
      { shape: "terminal", x: 130, y: 188, w: 80, h: 28, text: "종료" },
    ]} edges={[
      { d: "M130 30V48" }, { d: "M130 80V98" }, { d: "M130 156V188", label: "예", x: 146, y: 177 },
      { d: "M215 127H262V64H198", label: "아니오", x: 236, y: 148 },
    ]} />,
  },
  cq5: {
    label: "순서도: 시작, 남은 초를 1 줄이기, ‘0초가 되었는가?’ 판단. 예와 아니오 화살표가 모두 남은 초를 1 줄이기로 돌아가고, 종료로 가는 화살표는 없음",
    node: <Flowchart height={206} nodes={[
      { shape: "terminal", x: 140, y: 2, w: 80, h: 28, text: "시작" },
      { shape: "process", x: 140, y: 48, w: 156, h: 32, text: "남은 초를 1 줄이기" },
      { shape: "decision", x: 140, y: 98, w: 176, h: 58, text: "0초가 되었는가?" },
      { shape: "terminal", x: 140, y: 176, w: 80, h: 28, text: "종료" },
    ]} edges={[
      { d: "M140 30V48" }, { d: "M140 80V98" },
      { d: "M52 127H18V64H62", label: "예", x: 32, y: 148 }, { d: "M228 127H262V64H218", label: "아니오", x: 248, y: 148 },
    ]} />,
  },
};
