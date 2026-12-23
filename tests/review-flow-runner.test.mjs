import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFlowRun, stepFlowRun } from '../src/lib/classroom/review/flow-runner.mjs';

test('자유 작품은 문자열 입력·대입·비교·출력을 실행하고 숫자 퍼즐 계약을 보존한다', () => {
  const p = { inputPolicy: 'auto', nodes: [{id:'start',shape:'terminal',text:'시작'}, {id:'in',shape:'io',text:'이름 입력'}, {id:'set',shape:'process',text:'인사 = "안녕 " + 이름'}, {id:'check',shape:'decision',text:'이름 == "테스트"'}, {id:'out',shape:'io',text:'인사 출력'}, {id:'end',shape:'terminal',text:'종료'}], edges: [{from:'start',to:'in',label:''},{from:'in',to:'set',label:''},{from:'set',to:'check',label:''},{from:'check',to:'out',label:'예'},{from:'check',to:'end',label:'아니오'},{from:'out',to:'end',label:''}] };
  let r=stepFlowRun(p,createFlowRun(p)); r=stepFlowRun(p,r);
  assert.equal(r.waiting.inputMode,'text');
  r=stepFlowRun(p,r,'테스트'); for(let i=0;i<4;i++) r=stepFlowRun(p,r);
  assert.equal(r.error,''); assert.equal(r.done,true); assert.ok(r.log.includes('출력: 안녕 테스트'));
  const numeric={...p,inputPolicy:undefined}; let n=stepFlowRun(numeric,createFlowRun(numeric)); n=stepFlowRun(numeric,n); n=stepFlowRun(numeric,n,'테스트'); assert.match(n.error,/숫자/);
});

test('직전값은 변수에 다시 대입할 때만 바뀌며 실행 경로와 출력 노드를 남긴다', () => {
  const p={nodes:[{id:'start',shape:'terminal',text:'시작'},{id:'one',shape:'process',text:'x = 1'},{id:'two',shape:'process',text:'x = 2'},{id:'out',shape:'io',text:'x 출력'},{id:'end',shape:'terminal',text:'종료'}],edges:[{from:'start',to:'one',label:''},{from:'one',to:'two',label:''},{from:'two',to:'out',label:''},{from:'out',to:'end',label:''}]};
  let r=createFlowRun(p); for(let i=0;i<3;i++) r=stepFlowRun(p,r);
  assert.equal(r.previousVars.x,1); r=stepFlowRun(p,r); assert.equal(r.previousVars.x,1);
  assert.deepEqual(r.activeEdge,{from:'out',to:'end',label:''}); assert.deepEqual(r.output,{nodeId:'out',text:'2'});
});

test('입력 오류는 같은 기호에서 입력을 고쳐 재시도하며 수식 비정상 수는 거부한다', () => {
  const p={nodes:[{id:'start',shape:'terminal',text:'시작'},{id:'in',shape:'io',text:'수 입력'},{id:'end',shape:'terminal',text:'종료'}],edges:[{from:'start',to:'in',label:''},{from:'in',to:'end',label:''}]};
  let r=stepFlowRun(p,createFlowRun(p)); r=stepFlowRun(p,r); r=stepFlowRun(p,r,'문자');
  assert.equal(r.waiting.kind,'input'); assert.match(r.error,/숫자/);
  r=stepFlowRun(p,r,'7'); assert.equal(r.error,''); assert.equal(r.vars['수'],7);
});
test('실제 연결을 따라 수식·입력·분기·출력을 실행한다', () => {
  const project = { nodes: [
    {id:'start',shape:'terminal',text:'시작'}, {id:'in',shape:'io',text:'키 입력'},
    {id:'d',shape:'decision',text:'키 >= 150'}, {id:'yes',shape:'io',text:"'탑승 가능' 출력"},
    {id:'no',shape:'io',text:"'탑승 불가' 출력"}, {id:'end',shape:'terminal',text:'종료'}
  ], edges: [{from:'start',to:'in',label:''},{from:'in',to:'d',label:''},{from:'d',to:'yes',label:'예'},{from:'d',to:'no',label:'아니오'},{from:'yes',to:'end',label:''},{from:'no',to:'end',label:''}] };
  let run=createFlowRun(project); run=stepFlowRun(project,run); run=stepFlowRun(project,run); assert.equal(run.waiting.kind,'input');
  run=stepFlowRun(project,run,'149'); run=stepFlowRun(project,run); run=stepFlowRun(project,run); run=stepFlowRun(project,run);
  assert.equal(run.done,true); assert.equal(run.vars['키'],149); assert.ok(run.log.some(text=>text.includes('탑승 불가')));
});
test('자연어 판단은 학생 선택을 기다리고 수식 오류·반복 한도를 알린다',()=>{
  const p={nodes:[{id:'start',shape:'terminal',text:'시작'},{id:'d',shape:'decision',text:'준비했나요?'},{id:'end',shape:'terminal',text:'종료'}],edges:[{from:'start',to:'d',label:''},{from:'d',to:'d',label:'아니오'},{from:'d',to:'end',label:'예'}]};
  let r=stepFlowRun(p,createFlowRun(p)); r=stepFlowRun(p,r); assert.equal(r.waiting.kind,'choice'); r=stepFlowRun(p,r,'예'); r=stepFlowRun(p,r); assert.equal(r.done,true);
  r={...createFlowRun(p),steps:300}; assert.match(stepFlowRun(p,r).error,/300/);
  const bad={nodes:[{id:'start',shape:'terminal',text:'시작'},{id:'x',shape:'process',text:'x = 1 / 0'},{id:'end',shape:'terminal',text:'종료'}],edges:[{from:'start',to:'x',label:''},{from:'x',to:'end',label:''}]};
  r=stepFlowRun(bad,createFlowRun(bad)); assert.match(stepFlowRun(bad,r).error,/0으로/);
});

test('비밀번호는 원본처럼 문자열 그대로 비교하고 오답이면 입력으로 돌아간다', () => {
  const project = {
    nodes: [{id:'start',shape:'terminal',text:'시작'}, {id:'in',shape:'io',text:'비밀번호 입력'}, {id:'check',shape:'decision',text:'비밀번호 == 7777'}, {id:'end',shape:'terminal',text:'종료'}],
    edges: [{from:'start',to:'in',label:''}, {from:'in',to:'check',label:''}, {from:'check',to:'end',label:'예'}, {from:'check',to:'in',label:'아니오'}],
    textInputs: ['in'], textComparisons: {check: {variable:'비밀번호', expected:'7777'}}
  };
  let run = stepFlowRun(project, createFlowRun(project));
  for (const answer of ['1111', '07777', 'abc', ' 7777', '7777 ', '']) {
    run = stepFlowRun(project, run);
    assert.equal(run.waiting.inputMode, 'text');
    run = stepFlowRun(project, run, answer);
    assert.equal(run.vars['비밀번호'], answer);
    run = stepFlowRun(project, run);
    assert.equal(run.error, ''); assert.equal(run.current, 'in');
    assert.ok(run.log.at(-1).endsWith('아니오'));
  }
  run = stepFlowRun(project, run); run = stepFlowRun(project, run, '7777'); run = stepFlowRun(project, run); run = stepFlowRun(project, run);
  assert.equal(run.done, true); assert.equal(run.error, '');
});

test('문자열을 반복해 이어 붙이면 500자를 넘기 전에 멈추고 안내한다', () => {
  const project = { nodes: [{ id: 's', shape: 'terminal', text: '시작' }, { id: 'a', shape: 'process', text: '별 = "*"' }, { id: 'i', shape: 'process', text: 'i = 0' }, { id: 'd', shape: 'decision', text: 'i < 30' }, { id: 'b', shape: 'process', text: '별 = 별 + 별' }, { id: 'c', shape: 'process', text: 'i = i + 1' }, { id: 'e', shape: 'terminal', text: '종료' }],
    edges: [{ from: 's', to: 'a', label: '' }, { from: 'a', to: 'i', label: '' }, { from: 'i', to: 'd', label: '' }, { from: 'd', to: 'b', label: '예' }, { from: 'b', to: 'c', label: '' }, { from: 'c', to: 'd', label: '' }, { from: 'd', to: 'e', label: '아니오' }] };
  let run = createFlowRun(project);
  // 상한이 없던 때에도 이 검사가 메모리를 다 쓰지 않도록 500자를 넘으면 반복을 끝낸다.
  while (!run.done && !run.error && String(run.vars['별'] ?? '').length <= 500) run = stepFlowRun(project, run);
  assert.match(run.error, /글자/);
  assert.equal(run.vars['별'].length, 256);
});

test('실행할 수 없는 순서도는 고칠 기호의 이름을 알리고 그 기호를 가리킨다', () => {
  const p={nodes:[{id:'start',shape:'terminal',text:'시작'},{id:'a',shape:'process',text:'알람 끄기'},{id:'b',shape:'process',text:''},{id:'end',shape:'terminal',text:'종료'}],edges:[{from:'start',to:'a',label:''},{from:'b',to:'end',label:''}]};
  const r=createFlowRun(p);
  assert.equal(r.current,'b'); assert.match(r.error,/처리 기호의 내용이 비어 있어요/); assert.match(r.error,/고칠 점이 \d+가지 더 있어요/);
  const one=createFlowRun({nodes:p.nodes.filter(n=>n.id!=='b'),edges:[{from:'start',to:'a',label:''}]});
  assert.equal(one.current,'a'); assert.match(one.error,/'알람 끄기' 처리 기호/);
});

test('빠진 화살표 하나는 그 뒤 기호 수만큼 세지 않고, 외딴 기호는 지워도 된다고 알린다', () => {
  const nodes=[{id:'start',shape:'terminal',text:'시작'},{id:'d',shape:'decision',text:'졸린가?'},{id:'a',shape:'process',text:'세수'},{id:'b',shape:'process',text:'밥'},{id:'end',shape:'terminal',text:'종료'}];
  const edges=[{from:'d',to:'a',label:'예'},{from:'a',to:'d',label:''},{from:'d',to:'b',label:'아니오'},{from:'b',to:'end',label:''}];
  assert.match(createFlowRun({nodes,edges}).error,/고칠 점이 1가지 더 있어요/);
  const joined=[...edges,{from:'start',to:'d',label:''}];
  assert.ok(!createFlowRun({nodes,edges:joined}).error);
  const stray=createFlowRun({nodes:[...nodes,{id:'x',shape:'decision',text:'음'}],edges:joined});
  assert.equal(stray.current,'x'); assert.match(stray.error,/필요 없으면 지워 주세요\.$/);
});
