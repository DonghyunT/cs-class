import { Hamster } from "./board-map";

// What the step-by-step activities of the four Hamster-S lessons draw with.

/** The robot from above, facing right unless `turn` (degrees, 0 = up) says otherwise. `led` lights both LEDs, `beep` sounds the buzzer. */
export const Robot = ({ x, y, turn = 90, size = 1.5, led, beep }: { x: number; y: number; turn?: number; size?: number; led?: string; beep?: boolean }) => <g transform={`translate(${x} ${y})`}>
  <g transform={`rotate(${turn}) scale(${size})`}>
    {led && [-13, 13].map((cx) => <circle key={cx} cx={cx} cy="-21" r="10" fill={led} opacity=".35" />)}
    <Hamster />
    {[-13, 13].map((cx) => <circle key={cx} cx={cx} cy="-21" r="3.6" fill={led ?? "#cbd5e1"} stroke="#475569" strokeWidth="1.2" />)}
  </g>
  {beep && <g><path d="M14 -62h54a10 10 0 0 1 10 10v16a10 10 0 0 1 -10 10h-38l-14 12v-12a10 10 0 0 1 -10 -10v-16a10 10 0 0 1 8 -10z" fill="#fff" stroke="#be185d" strokeWidth="2.5" /><text x="42" y="-38" textAnchor="middle" fontSize="17" fontWeight="800" fill="#be185d">삐!</text></g>}
</g>;

/** An open hand, fingers to the left. */
export const Palm = ({ x, y, turn = 0 }: { x: number; y: number; turn?: number }) => <g transform={`translate(${x} ${y}) rotate(${turn})`}>
  <path d="M34 -14H4a5 5 0 0 0 0 10H-8a5 5 0 0 0 0 10H-4a5 5 0 0 0 0 10H6a5 5 0 0 0 0 9H34q14 0 14 -19t-14 -20zM22 -14l-8 -13a5.500 5.500 0 0 1 9 -6l13 19" fill="#fde2c4" stroke="#9c4221" strokeWidth="2.5" strokeLinejoin="round" />
</g>;
