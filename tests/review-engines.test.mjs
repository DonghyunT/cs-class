import test from 'node:test';
import assert from 'node:assert/strict';
import { initialSandwich, stepSandwich, reviewSandwich, parseSandwichCommand } from '../src/lib/classroom/review/sandwich-engine.mjs';

test('샌드위치: 명시하지 않은 준비 행동은 추가하지 않고 실패 뒤 상태를 보존한다', () => {
  const state = initialSandwich();
  assert.deepEqual(parseSandwichCommand('식빵 꺼내').actions, ['TAKE_BREAD']);
  assert.equal(stepSandwich(state, 'TAKE_BREAD').success, false);
  assert.equal(state.breadOnPlate, 0);
  assert.equal(stepSandwich(state, 'OPEN_BAG').success, true);
  assert.equal(stepSandwich(state, 'TAKE_BREAD').success, true);
  assert.equal(state.breadOnPlate, 1);
});
test('샌드위치: 다양한 속 재료와 넓은 면·뒤집기·포장 제거를 실제 실행으로 확인한다', () => {
  const state = initialSandwich();
  for (const action of ['OPEN_BAG', 'TAKE_BREAD', 'TAKE_BREAD', 'OPEN_JAM', 'SCOOP_JAM', 'SPREAD_JAM_BREAD1_FLAT', 'COVER_BREAD_NORMAL']) assert.equal(stepSandwich(state, action).success, true);
  assert.equal(state.completed, true);
  assert.equal(reviewSandwich(state).isFlawless, true);
  assert.equal(reviewSandwich({ ...state, cheesePlasticIncluded: true }).isFlawless, false);
  assert.equal(reviewSandwich({ ...state, bread1Spread: 'none' }).isFlawless, false);
});
test('샌드위치 규칙: 치즈 올리기·칼에 바르기는 한 동작으로 읽고 띄어 쓴 식빵 2를 구분한다', () => {
  assert.deepEqual(parseSandwichCommand('치즈를 식빵 위에 올려'), { type: 'ACTION', actions: ['PUT_CHEESE_BREAD1'] });
  assert.deepEqual(parseSandwichCommand('치즈를 식빵 2에 얹어').actions, ['PUT_CHEESE_BREAD2']);
  assert.deepEqual(parseSandwichCommand('치즈를 식빵 2 위에 올려').actions, ['PUT_CHEESE_BREAD2']);
  assert.deepEqual(parseSandwichCommand('칼에 딸기잼을 발라').actions, ['SCOOP_JAM']);
  // 빵에 바르는 문장과 빵만 올리는 문장은 전과 같이 읽는다.
  assert.equal(parseSandwichCommand('칼에 묻은 잼을 식빵에 발라').type, 'CLARIFY');
  assert.deepEqual(parseSandwichCommand('식빵 두 장을 접시에 올려').actions, ['TAKE_BREAD', 'TAKE_BREAD']);
});
test('샌드위치: 이미 두 장이면 식빵을 더 꺼내지 않고, 치즈만 넣은 샌드위치에는 도포를 칭찬하지 않는다', () => {
  const state = initialSandwich();
  for (const action of ['OPEN_BAG', 'TAKE_BREAD', 'TAKE_BREAD']) assert.equal(stepSandwich(state, action).success, true);
  assert.equal(stepSandwich(state, 'TAKE_BREAD').success, false);
  assert.equal(state.breadOnPlate, 2);
  for (const action of ['UNWRAP_CHEESE', 'PUT_CHEESE_BREAD1', 'COVER_BREAD_NORMAL']) assert.equal(stepSandwich(state, action).success, true);
  assert.equal(reviewSandwich(state).isFlawless, true);
  assert.doesNotMatch(reviewSandwich(state).review, /도포/);
});
test('샌드위치 규칙: 칼로 잼을 떠는 뜨기로, 칼로 빵에 발라는 뜨기로 읽지 않는다', () => {
  assert.deepEqual(parseSandwichCommand('칼로 딸기잼을 떠').actions, ['SCOOP_JAM']);
  assert.deepEqual(parseSandwichCommand('나이프로 땅콩버터를 떠').actions, ['SCOOP_PB']);
  assert.notDeepEqual(parseSandwichCommand('칼로 식빵 1의 넓은 면에 잼을 발라')?.actions, ['SCOOP_JAM']);
});
test('샌드위치: 비닐째 넣은 치즈는 비닐을 벗겨 다시 올리면 고쳐진다', () => {
  const state = initialSandwich();
  for (const action of ['OPEN_BAG', 'TAKE_BREAD', 'TAKE_BREAD', 'PUT_CHEESE_BREAD1', 'COVER_BREAD_NORMAL']) stepSandwich(state, action);
  assert.equal(reviewSandwich(state).isFlawless, false);
  stepSandwich(state, 'UNWRAP_CHEESE'); assert.equal(reviewSandwich(state).isFlawless, false);
  stepSandwich(state, 'PUT_CHEESE_BREAD1'); assert.equal(reviewSandwich(state).isFlawless, true);
});
test('샌드위치 규칙: 놔·잼 떠 같은 짧은 말도 한 동작으로 읽는다', () => {
  assert.deepEqual(parseSandwichCommand('식빵 두장 접시에 놔').actions, ['TAKE_BREAD', 'TAKE_BREAD']);
  assert.deepEqual(parseSandwichCommand('잼 떠').actions, ['SCOOP_JAM']);
  assert.deepEqual(parseSandwichCommand('땅콩버터 떠줘').actions, ['SCOOP_PB']);
  assert.deepEqual(parseSandwichCommand('치즈를 식빵 2 위에 놔').actions, ['PUT_CHEESE_BREAD2']);
  assert.notDeepEqual(parseSandwichCommand('잼을 떠서 식빵에 발라')?.actions, ['SCOOP_JAM']);
});
test('샌드위치 규칙: 빵칼은 칼로, 올려놓기는 치즈 동작으로 읽고 30개를 넘는 동작은 나누어 달라고 안내한다', () => {
  assert.deepEqual(parseSandwichCommand('빵칼에 딸기잼을 발라').actions, ['SCOOP_JAM']);
  assert.deepEqual(parseSandwichCommand('식빵 칼에 땅콩버터를 묻혀').actions, ['SCOOP_PB']);
  assert.equal(parseSandwichCommand('빵칼을 준비해'), null);
  assert.deepEqual(parseSandwichCommand('치즈를 식빵 위에 올려놓아').actions, ['PUT_CHEESE_BREAD1']);
  assert.deepEqual(parseSandwichCommand('치즈를 식빵 2 위에 얹어 놓아').actions, ['PUT_CHEESE_BREAD2']);
  // 치즈가 없는 문장과, 치즈와 식빵을 따로 다루는 문장은 전과 같이 읽는다.
  assert.deepEqual(parseSandwichCommand('식빵을 접시에 올려놓아').actions, ['TAKE_BREAD']);
  assert.deepEqual(parseSandwichCommand('식빵을 접시에 얹어 놓아').actions, ['TAKE_BREAD']);
  assert.equal(parseSandwichCommand('치즈를 넣고 식빵을 놓아').type, 'CLARIFY');
  assert.equal(parseSandwichCommand('치즈 비닐을 벗기고 식빵을 접시에 놓아').type, 'CLARIFY');
  // 치즈 동작은 올리는 말 하나만 가져가고, 한 문장에 식빵도 올리면 나누어 달라고 안내한다.
  assert.equal(parseSandwichCommand('식빵을 접시에 올려놓고 치즈를 식빵 위에 올려놓아').type, 'CLARIFY');
  assert.equal(parseSandwichCommand('치즈를 식빵 위에 올려 주고 식빵을 하나 더 올려').type, 'CLARIFY');
  assert.equal(parseSandwichCommand(Array(30).fill('봉지를 열어').join(', ')).actions.length, 30);
  assert.deepEqual(parseSandwichCommand(Array(31).fill('봉지를 열어').join(', ')), { type: 'CLARIFY', clarify_message: '한 번에 30개 동작까지만 실행할 수 있어요. 문장을 나누어 입력해 주세요.' });
});
