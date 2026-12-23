/* Shared structural validation and bounded, deterministic assessment execution. */
const shapeNames = { terminal: '단말', io: '입출력', decision: '판단', process: '처리' };
const isEmpty = block => typeof block.text !== 'string' || !block.text.trim() || block.text.trim() === '내용 입력';
function nameOf(block) {
  const text = isEmpty(block) ? '' : block.text.trim().replace(/\s+/g, ' ');
  return `${text ? `'${text.length > 20 ? `${text.slice(0, 20)}…` : text}' ` : ''}${shapeNames[block.shape]} 기호`;
}
/** The first thing to fix and how many more there are; the 점검 dialog lists them all. */
export function flowGraphMessage(issues) {
  return issues.length > 1 ? `${issues[0].message} 고칠 점이 ${issues.length - 1}가지 더 있어요.` : issues[0]?.message ?? '';
}
function validateFlowGraph(blocks = [], connections = []) {
  const issues = [];
  const add = (id, message) => issues.push({ blockId: id || null, message });
  if (!Array.isArray(blocks) || !Array.isArray(connections) || blocks.length > 200 || connections.length > 400) {
    return { valid: false, issues: [{ blockId: null, message: '순서도 자료의 크기나 형식을 확인해 주세요.' }] };
  }
  const nodes = new Map();
  for (const block of blocks) {
    if (!block || typeof block.id !== 'string' || !/^[\w-]+$/.test(block.id) || nodes.has(block.id) || !['terminal','io','decision','process'].includes(block.shape)) {
      add(null, '기호 정보를 확인해 주세요.'); continue;
    }
    nodes.set(block.id, block);
    if (isEmpty(block)) add(block.id, `${nameOf(block)}의 내용이 비어 있어요. 기호를 눌러 적어 주세요.`);
  }
  const starts = blocks.filter(b => b?.shape === 'terminal' && typeof b.text === 'string' && /^(?:시작|출발)/.test(b.text.trim().replace(/[!?.~]/g, '')));
  const ends = blocks.filter(b => b?.shape === 'terminal' && typeof b.text === 'string' && /^(?:종료|끝|마침|도착)/.test(b.text.trim().replace(/[!?.~]/g, '')));
  if (starts.length !== 1) add(null, '시작 기호를 하나 지정해 주세요.');
  if (!ends.length) add(null, '종료 기호를 확인해 주세요.');
  const out = new Map(), incoming = new Map(), alone = new Set();
  for (const edge of connections) {
    if (!edge || !nodes.has(edge.from) || !nodes.has(edge.to)) { add(null, '연결선 끝의 기호를 찾을 수 없습니다.'); continue; }
    if (!out.has(edge.from)) out.set(edge.from, []);
    out.get(edge.from).push(edge);
    if (!incoming.has(edge.to)) incoming.set(edge.to, []);
    incoming.get(edge.to).push(edge);
  }
  for (const [id, block] of nodes) {
    const exits = out.get(id) || [];
    if (!exits.length && !incoming.has(id) && !starts.includes(block) && !ends.includes(block)) { add(id, `${nameOf(block)}가 어디에도 이어지지 않았어요. 화살표로 잇거나, 필요 없으면 지워 주세요.`); alone.add(id); continue; }
    if (ends.includes(block)) { if (exits.length) add(id, `${nameOf(block)} 뒤로 나가는 화살표를 지워 주세요.`); }
    else if (block.shape === 'decision') {
      if (exits.length !== 2 || !exits.some(e => e.fromPort === 'yes') || !exits.some(e => e.fromPort === 'no')) add(id, `${nameOf(block)}에서 예·아니오 화살표를 하나씩 연결해 주세요.`);
    } else if (exits.length !== 1) add(id, `${nameOf(block)}에서 다음 기호로 가는 화살표를 하나 연결해 주세요.`);
  }
  if (starts.length === 1) {
    const visited = new Set(), visit = from => { const todo = [from]; while (todo.length) { const id = todo.pop(); if (visited.has(id)) continue; visited.add(id); (out.get(id)||[]).forEach(e=>todo.push(e.to)); } };
    visit(starts[0].id);
    // One missing arrow cuts off everything after it: name only the symbol it should reach.
    for (const [id, block] of [...nodes].sort(([a], [b]) => Number(incoming.has(a)) - Number(incoming.has(b)))) if (!visited.has(id) && !alone.has(id)) { add(id, `시작에서 ${nameOf(block)}까지 화살표가 이어지지 않았어요.`); visit(id); }
    // A missing arrow already explains every symbol before it that cannot reach 종료.
    const broken = issues.length > 0, canEnd = new Set(), back = ends.map(b=>b.id);
    while (back.length) { const id = back.pop(); if (canEnd.has(id)) continue; canEnd.add(id); (incoming.get(id)||[]).forEach(e=>back.push(e.from)); }
    for (const id of visited) {
      if (!broken && !canEnd.has(id)) add(id, `${nameOf(nodes.get(id))}에서 종료까지 이어지는 길이 없어요.`);
    }
  }
  return { valid: issues.length === 0, issues, nodes, out, startId: starts[0]?.id };
}


export { validateFlowGraph };
