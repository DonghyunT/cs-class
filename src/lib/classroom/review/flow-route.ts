export type Port = "top" | "right" | "bottom" | "left";
export type Point = { x: number; y: number };
export type Box = Point & { width: number; height: number };

const outward: Record<Port, Point> = { top: { x: 0, y: -1 }, right: { x: 1, y: 0 }, bottom: { x: 0, y: 1 }, left: { x: -1, y: 0 } };

function directPath(source: Point, fromPort: Port, target: Point, toPort: Port) {
  const { x: x1, y: y1 } = source, { x: x2, y: y2 } = target, start = `M${x1},${y1}`, loop = y2 <= y1 + 14;
  // V1's orthogonal routing, using the persisted side rather than changing the graph.
  if (fromPort === "bottom") {
    if (toPort === "top") {
      if (loop) { const x = x2 < x1 - 30 ? Math.min(x1 - 40, x2 - 55) : Math.max(x1 + 40, x2 + 55); return `${start} V${y1 + 16} H${x} V${y2 - 20} H${x2} V${y2}`; }
      return `${start} V${(y1 + y2) / 2} H${x2} V${y2}`;
    }
    if (toPort === "left") return x2 < x1 ? `${start} V${(y1 + y2) / 2} H${x2 - 25} V${y2} H${x2}` : `${start} V${y2} H${x2}`;
    if (toPort === "right") return x2 > x1 ? `${start} V${(y1 + y2) / 2} H${x2 + 25} V${y2} H${x2}` : `${start} V${y2} H${x2}`;
    return `${start} V${Math.max(y1, y2) + 25} H${x2} V${y2}`;
  }
  if (fromPort === "right" || fromPort === "left") {
    const sign = fromPort === "right" ? 1 : -1, ahead = sign * (x2 - x1) > 25, outside = sign > 0 ? Math.max : Math.min;
    if (toPort === "top") {
      if (loop) return sign * (x2 - x1) < -25 ? `${start} H${x1 + sign * 22} V${Math.min(y1, y2) - 22} H${x2} V${y2}` : `${start} H${outside(x1 + sign * 35, x2 + sign * 55)} V${y2 - 20} H${x2} V${y2}`;
      return ahead ? `${start} H${x2} V${y2}` : `${start} H${outside(x1 + sign * 35, x2 + sign * 45)} V${(y1 + y2) / 2} H${x2} V${y2}`;
    }
    if (toPort === (sign > 0 ? "left" : "right")) return ahead ? `${start} H${(x1 + x2) / 2} V${y2} H${x2}` : `${start} H${x1 + sign * 35} V${(y1 + y2) / 2} H${x2 - sign * 25} V${y2} H${x2}`;
    if (toPort === fromPort) return `${start} H${outside(x1, x2) + sign * 45} V${y2} H${x2}`;
    return `${start} H${x2} V${y2}`;
  }
  if (toPort === "right" && x1 > x2 && y1 > y2 || toPort === "left" && x1 < x2 && y1 > y2) return `${start} V${y2} H${x2}`;
  return toPort === "top" ? `${start} V${Math.min(y1, y2) - 25} H${x2} V${y2}` : `${start} V${y1 - 20} H${(x1 + x2) / 2} V${y2} H${x2}`;
}

export function pathPoints(path: string): Point[] {
  const points: Point[] = [];
  for (const [, command, value] of path.matchAll(/([MHV])([^MHV\s]+)/g)) {
    const last = points.at(-1), [first, second] = value.split(",").map(Number);
    points.push(command === "M" ? { x: first, y: second } : command === "H" ? { x: first, y: last!.y } : { x: last!.x, y: first });
  }
  return points;
}
/** Does the line run through the inside of a symbol? Touching an edge, as every port does, is fine. */
export function runsThrough(path: string, boxes: Box[]) {
  return pathPoints(path).some((b, index, points) => {
    const a = points[index - 1]; if (!a) return false;
    return boxes.some(box => Math.min(a.x, b.x) < box.x + box.width - 1 && Math.max(a.x, b.x) > box.x + 1 && Math.min(a.y, b.y) < box.y + box.height - 1 && Math.max(a.y, b.y) > box.y + 1);
  });
}

const near = (a: number, b: number) => Math.abs(a - b) < 7;
type Segment = { a: Point; b: Point; flat: boolean };
const segments = (path: string): Segment[] => pathPoints(path).flatMap((b, index, points) => { const a = points[index - 1]; return !a || a.x === b.x && a.y === b.y ? [] : [{ a, b, flat: a.y === b.y }]; });

// Shortest way with few corners over the lines just outside every symbol, keeping off the lines already drawn.
function detour(source: Point, fromPort: Port, target: Point, toPort: Port, boxes: Box[], offsets: number[], leave: number, margin: number, taken: Segment[] = []) {
  const stub = (point: Point, port: Port, length: number) => ({ x: point.x + outward[port].x * length, y: point.y + outward[port].y * length });
  // Half the room in front of the port at most: a symbol right beside it must not be entered.
  const room = (point: Point, port: Port) => Math.min(...boxes.map(({ x, y, width, height }) => {
    const across = outward[port].x ? point.y > y && point.y < y + height : point.x > x && point.x < x + width;
    const gap = port === "top" ? point.y - y - height : port === "bottom" ? y - point.y : port === "left" ? point.x - x - width : x - point.x;
    return across && gap >= 0 ? gap / 2 : Infinity;
  }));
  const a = stub(source, fromPort, Math.min(leave, room(source, fromPort))), b = stub(target, toPort, Math.min(20, room(target, toPort)));
  const lines = (values: number[]) => [...new Set(values)].sort((left, right) => left - right);
  const xs = lines([a.x, b.x, ...boxes.flatMap(box => offsets.flatMap(gap => [box.x - gap, box.x + box.width + gap]))]), ys = lines([a.y, b.y, ...boxes.flatMap(box => offsets.flatMap(gap => [box.y - gap, box.y + box.height + gap]))]);
  const columns = xs.length, at = (i: number, j: number) => j * columns + i;
  // [0] is the step to the right of a crossing, [1] the step down from it.
  const blocked = [new Uint8Array(columns * ys.length), new Uint8Array(columns * ys.length)];
  for (const { x, y, width, height } of boxes) for (let j = 0; j < ys.length; j++) {
    const box = { x: x - margin, y: y - margin, width: width + margin * 2, height: height + margin * 2 };
    const inRow = ys[j] > box.y && ys[j] < box.y + box.height, stepRow = j + 1 < ys.length && ys[j] < box.y + box.height && ys[j + 1] > box.y;
    if (inRow || stepRow) for (let i = 0; i < columns; i++) {
      if (inRow && i + 1 < columns && xs[i] < box.x + box.width && xs[i + 1] > box.x) blocked[0][at(i, j)] = 1;
      if (stepRow && xs[i] > box.x && xs[i] < box.x + box.width) blocked[1][at(i, j)] = 1;
    }
  }
  const busy = [new Uint8Array(columns * ys.length), new Uint8Array(columns * ys.length)];
  for (const line of taken) {
    const [low, high] = line.flat ? [Math.min(line.a.x, line.b.x), Math.max(line.a.x, line.b.x)] : [Math.min(line.a.y, line.b.y), Math.max(line.a.y, line.b.y)];
    const [along, across, level] = line.flat ? [xs, ys, line.a.y] : [ys, xs, line.a.x];
    for (let k = 0; k < across.length; k++) if (near(across[k], level)) for (let m = 0; m + 1 < along.length; m++) if (along[m] < high && along[m + 1] > low) busy[line.flat ? 0 : 1][line.flat ? at(m, k) : at(k, m)] = 1;
  }
  const size = columns * ys.length, cost = new Float64Array(size * 2).fill(Infinity), previous = new Int32Array(size * 2).fill(-1);
  const axis = (port: Port) => outward[port].x ? 0 : 1, first = at(xs.indexOf(a.x), ys.indexOf(a.y)) + axis(fromPort) * size, end = at(xs.indexOf(b.x), ys.indexOf(b.y));
  cost[first] = 0;
  const queue = [first];
  for (let head = 0; head < queue.length; head++) {
    const state = queue[head], cell = state % size, going = state < size ? 0 : 1, i = cell % columns, j = (cell - i) / columns;
    for (const [direction, next, open, length, step] of [
      [0, cell + 1, i + 1 < columns && !blocked[0][cell], xs[i + 1] - xs[i], cell], [0, cell - 1, i > 0 && !blocked[0][cell - 1], xs[i] - xs[i - 1], cell - 1],
      [1, cell + columns, j + 1 < ys.length && !blocked[1][cell], ys[j + 1] - ys[j], cell], [1, cell - columns, j > 0 && !blocked[1][cell - columns], ys[j] - ys[j - 1], cell - columns],
    ] as [number, number, boolean, number, number][]) {
      if (!open) continue;
      const to = next + direction * size, line = direction === going ? 0 : direction ? xs[i] : ys[j];
      // Turning on the line's own way out or in keeps it off the way out of the symbol next to it.
      const total = cost[state] + length + (busy[direction][step] ? 300 : 0) + (direction === going ? 0 : 60 + ((direction ? line === a.x || line === b.x : line === a.y || line === b.y) ? 0 : 8));
      if (total < cost[to]) { cost[to] = total; previous[to] = state; queue.push(to); }
    }
  }
  const straight = end + axis(toPort) * size, turned = end + (1 - axis(toPort)) * size, last = cost[straight] <= cost[turned] + 60 ? straight : turned;
  if (cost[last] === Infinity) return null;
  const points = [target];
  for (let state = last; state >= 0; state = previous[state]) { const cell = state % size; points.unshift({ x: xs[cell % columns], y: ys[Math.floor(cell / columns)] }); }
  points.unshift(source);
  for (let k = points.length - 2; k > 0; k--) if (points[k - 1].x === points[k + 1].x || points[k - 1].y === points[k + 1].y) points.splice(k, 1);
  return points.map((point, index) => index ? point.x === points[index - 1].x ? `V${point.y}` : `H${point.x}` : `M${point.x},${point.y}`).join(" ");
}

export type Route = { source: Point; fromPort: Port; target: Point; toPort: Port };

const within = (value: number, one: number, other: number) => value > Math.min(one, other) - 7 && value < Math.max(one, other) + 7;
/** How much two lines hide each other: a shared stretch, or a corner of one on the other. A plain crossing reads fine. */
function confusion(one: Segment[], other: Segment[]) {
  let score = 0;
  for (const p of one) for (const q of other) {
    if (p.flat === q.flat) {
      if (!near(p.flat ? p.a.y : p.a.x, q.flat ? q.a.y : q.a.x)) continue;
      const [from, to, start, end] = p.flat ? [p.a.x, p.b.x, q.a.x, q.b.x] : [p.a.y, p.b.y, q.a.y, q.b.y];
      const shared = Math.min(Math.max(from, to), Math.max(start, end)) - Math.max(Math.min(from, to), Math.min(start, end));
      if (shared > 0) score += 40 + shared;
    } else {
      const flat = p.flat ? p : q, upright = p.flat ? q : p, x = upright.a.x, y = flat.a.y;
      if (within(x, flat.a.x, flat.b.x) && within(y, upright.a.y, upright.b.y) && (near(x, flat.a.x) || near(x, flat.b.x) || near(y, upright.a.y) || near(y, upright.b.y))) score += 40;
    }
  }
  return score;
}

/**
 * Every line of a chart: V1's simple route, or a way around when that would hide behind a symbol or run into
 * another line, since either reads as a different flow. Lines to the same symbol may join.
 */
export function flowRoutes(routes: Route[], boxes: Box[], moving = false): string[] {
  const direct = routes.map(route => directPath(route.source, route.fromPort, route.target, route.toPort));
  const clear = direct.map(path => !runsThrough(path, boxes)), result = [...direct], placed: { target: Point; lines: Segment[] }[] = [];
  const straight = direct.map(path => new Set(pathPoints(path).map(point => point.x)).size === 1);
  // The plainest lines are placed first, so the others move aside for them.
  const rank = (index: number) => !clear[index] ? 2 : straight[index] ? 0 : 1;
  for (const index of routes.map((_, index) => index).sort((a, b) => rank(a) - rank(b) || a - b)) {
    const { source, fromPort, target, toPort } = routes[index];
    // shortcut: past 40 lines, and while a symbol is dragged, lines no longer look at each other, so drawing stays smooth; index the segments if charts get that big.
    const others = moving || routes.length > 40 ? [] : placed.filter(item => item.target.x !== target.x || item.target.y !== target.y);
    let best = "", lowest = Infinity;
    const consider = (path: string | null) => {
      if (!path || lowest === 0) return;
      const lines = segments(path), score = others.reduce((sum, item) => sum + confusion(lines, item.lines), 0);
      if (score < lowest) { lowest = score; best = path; }
    };
    if (clear[index]) consider(direct[index]);
    if (lowest) consider(detour(source, fromPort, target, toPort, boxes, [20], 20, 16));
    const taken = others.flatMap(item => item.lines);
    for (const leave of [20, 32, 10]) if (best && lowest) consider(detour(source, fromPort, target, toPort, boxes, [20, 32], leave, leave === 10 ? 8 : 16, taken));
    // Symbols too close for that room still get a line that stays outside them.
    if (!best) consider(detour(source, fromPort, target, toPort, boxes, [20], 20, 0));
    if (best) result[index] = best;
    placed.push({ target, lines: segments(result[index]) });
  }
  return result;
}
