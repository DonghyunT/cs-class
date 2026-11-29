import { BOARD_COLUMNS, BOARD_SIZE, spotAt, type BoardLayout } from "@/lib/classroom/hamster-board";
import styles from "./board-map.module.css";

// The Hamster-S board: crossings A1–D4, row 1 at the bottom. Drawn for the mission brief and the board lesson's concepts.
const GAP = 55, LEFT = 40, BOTTOM = 190;
const point = (name: string) => { const { col, row } = spotAt(name); return { x: LEFT + col * GAP, y: BOTTOM - row * GAP }; };
const TONES = { blue: "#2563eb", teal: "#0f9488", red: "#dc2626" } as const;

// A cute hamster seen from above, nose and arrow towards `facing` (0 up, 1 right, 2 down, 3 left).
export const Hamster = ({ x = 0, y = 0, facing = 0 }: { x?: number; y?: number; facing?: number }) =>
  <g transform={`translate(${x} ${y}) rotate(${facing * 90})`}>
    <path d="M0 -36 L8 -26 L-8 -26 Z" fill="#2563eb" />
    <circle cx="-11" cy="-14" r="6.5" fill="#f6ad55" stroke="#9c4221" strokeWidth="1.5" />
    <circle cx="11" cy="-14" r="6.5" fill="#f6ad55" stroke="#9c4221" strokeWidth="1.5" />
    <ellipse cx="0" cy="0" rx="17" ry="19" fill="#fff7ea" stroke="#9c4221" strokeWidth="2" />
    <ellipse cx="0" cy="7" rx="10" ry="8" fill="#fde7c8" />
    <circle cx="-6.5" cy="-6" r="2.4" fill="#1f2937" />
    <circle cx="6.5" cy="-6" r="2.4" fill="#1f2937" />
    <ellipse cx="0" cy="-1" rx="2.6" ry="1.8" fill="#f472b6" />
    <circle cx="-11" cy="1" r="2.6" fill="#fbcfe8" />
    <circle cx="11" cy="1" r="2.6" fill="#fbcfe8" />
  </g>;

export type BoardPath = { spots: readonly string[]; tone?: "blue" | "teal" | "red" };

// The mission brief's words for the same picture, shown under it.
export const boardCaption = (layout: BoardLayout) => [
  `출발 ${layout.start}(위를 봐요)`,
  layout.goal && `도착 ${layout.goal}`,
  layout.blocked?.length && `장애물 ${layout.blocked.join("·")}`,
  layout.notes && `연주 ${Object.entries(layout.notes).map(([at, note]) => `${at} ${note}`).join(", ")}`,
].filter(Boolean).join(" · ");

export function BoardMap({ layout, paths = [], at = layout.start, facing = 0, caption }: { layout: BoardLayout; paths?: readonly BoardPath[]; at?: string; facing?: number; caption?: boolean }) {
  const steps = Array.from({ length: BOARD_SIZE }, (_, i) => i);
  const svg = <svg className={styles.board} viewBox="0 0 230 230" aria-hidden="true">
    <defs>
      {Object.entries(TONES).map(([tone, color]) => <marker key={tone} id={`board-arrow-${tone}`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill={color} /></marker>)}
    </defs>
    <rect x="12" y="4" width="214" height="206" rx="16" fill="#fffaf0" stroke="#ecd9b4" strokeWidth="2" />
    {steps.map((i) => <g key={i} stroke="#1f2937" strokeWidth="5" strokeLinecap="round"><line x1={LEFT + i * GAP} y1="12" x2={LEFT + i * GAP} y2="202" /><line x1="20" y1={BOTTOM - i * GAP} x2="218" y2={BOTTOM - i * GAP} /></g>)}
    {steps.map((i) => <text key={i} className={styles.label} x={LEFT + i * GAP} y="225" textAnchor="middle">{BOARD_COLUMNS[i]}</text>)}
    {steps.map((i) => <text key={i} className={styles.label} x="5" y={BOTTOM - i * GAP + 5}>{i + 1}</text>)}
    {paths.map((path, i) => { const tone = path.tone ?? "blue"; return <polyline key={i} points={path.spots.map((s) => { const p = point(s); return `${p.x},${p.y}`; }).join(" ")} fill="none" stroke={TONES[tone]} strokeWidth="4" strokeDasharray="7 5" strokeLinejoin="round" markerEnd={`url(#board-arrow-${tone})`} />; })}
    {layout.blocked?.map((s) => { const p = point(s); return <g key={s} transform={`translate(${p.x} ${p.y})`}><rect x="-15" y="-15" width="30" height="30" rx="7" fill="#fed7aa" stroke="#c2410c" strokeWidth="2.5" /><path d="M-7 -7L7 7M7 -7L-7 7" stroke="#c2410c" strokeWidth="3.5" strokeLinecap="round" /></g>; })}
    {layout.goal && (() => { const p = point(layout.goal); return <g transform={`translate(${p.x} ${p.y})`}><circle r="15" fill="#fee2e2" stroke="#dc2626" strokeWidth="2.5" strokeDasharray="5 3" /><line x1="0" y1="2" x2="0" y2="-26" stroke="#7f1d1d" strokeWidth="2.5" /><path d="M0 -26L19 -20L0 -13Z" fill="#ef4444" /></g>; })()}
    {layout.notes && Object.entries(layout.notes).map(([s, note]) => { const p = point(s); return <g key={s} transform={`translate(${p.x + 22} ${p.y + 22})`}><circle r="12" fill="#ede9fe" stroke="#7c3aed" strokeWidth="2" /><text className={styles.note} y="5" textAnchor="middle">{note}</text></g>; })}
    <Hamster {...point(at)} facing={facing} />
  </svg>;
  return caption ? <figure className={styles.figure}>{svg}<figcaption>{boardCaption(layout)}</figcaption></figure> : svg;
}
