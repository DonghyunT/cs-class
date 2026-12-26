import { buildNameProject } from "./name-entry";
import type { BoardLayout } from "./hamster-board";
import { CAT_SPRITE, CONTAINER_BLOCKS, ENTRYBOT_SPRITE, ENTRY_PALETTE, ENTRY_SPRITES, LIBRARY_SPRITES, MAX_ADDED_OBJECTS, MAX_FREE_OBJECTS, MISSION_BLOCKS, PALETTE_BLOCKS, ROBOT_PALETTE, TRUSTED_SPRITES, VALUE_BLOCKS, blockLabel, spritePictures } from "./entry-palette";

// `variables` shows A·B on the stage; `keyEvents` keeps the run waiting for arrow keys.
// `objects` missions grade every object's event code instead of only the dog's.
// `explore` marks an optional mission as free play (‘자유 탐구’) instead of a challenge.
// `hint` is the summary line, `steps` the folded assembly order and `tip` one 💡 reason. They write
// block chips as `type: text` (the Entry block type and the filled-in block a student builds);
// read them with `hintParts`/`hintPlain`. `failure` is the grader's plain failure message.
export type ProgrammingMission = { id: string; title: string; goal: string; hint: string; steps: readonly string[]; tip?: string; failure: string; experiment: string; optional?: true; explore?: true; variables?: true; keyEvents?: true; objects?: true; functions?: true; robot?: true; board?: BoardLayout };

// Every mission across lessons, keyed by an id no other lesson reuses. Grading and
// saved records look missions up here; lessons list theirs in LESSON_MISSIONS.
export const PROGRAMMING_MISSIONS: readonly ProgrammingMission[] = [
  { id: "name", title: "강아지 이름 짓기", goal: "이름을 묻고, 입력한 이름을 말하게 해 주세요.", hint: "묻기·대답은 ‘자료’, 말하기는 ‘생김새’ 꾸러미에 있어요.", steps: ["시작하기 아래에 `ask_and_wait: 이름을 묻고 대답 기다리기`", "그 아래에 `dialog: 대답을 말하기`"], tip: "‘대답’에는 방금 입력한 이름이 들어 있어요.", failure: "질문 다음에 말하기를 연결하고, 말하기 안에 ‘대답’을 넣어 보세요.", experiment: "초코, 보리처럼 이름을 바꿔 가며 실행해 보세요." },
  { id: "multiply", title: "곱셈 계산기", goal: "두 수를 A와 B에 기억하고, 두 수의 곱을 말하게 해 주세요.", hint: "묻기·변수는 ‘자료’, 곱하기는 ‘계산’ 꾸러미에 있어요.", steps: ["첫 번째 수 묻기 → `set_variable: A를 대답으로 정하기`", "두 번째 수 묻기 → `set_variable: B를 대답으로 정하기`(A▾를 B로)", "말하기 안에 `calc_basic: A 값 x B 값`"], tip: "다시 물으면 대답이 바뀌니, 묻자마자 저장해요.", failure: "첫 질문의 대답을 A에 저장한 뒤 두 번째 수를 물어보세요. B를 물으면 ‘대답’이 바뀌어요.", experiment: "6과 4, 3과 7을 입력해 보세요. 입력을 바꾸면 결과도 달라지나요?", variables: true },
  { id: "move", title: "시작 버튼으로 움직이기", goal: "시작하기 버튼을 누르면 강아지가 오른쪽으로 10만큼 움직이게 해 주세요.", hint: "‘움직임’ 꾸러미에서 ‘방향을’ 말고 ‘이동 방향을’ 블록을 골라요.", steps: ["시작하기 아래에 `direction_absolute: 이동 방향을 90°로 정하기`", "그 아래에 `move_direction: 10만큼 움직이기`"], tip: "엔트리에서 90°는 오른쪽, 0°는 위쪽이에요.", failure: "시작하기 아래에 이동 블록을 연결해 보세요. 오른쪽 방향은 90°예요.", experiment: "실행 → 중지 → 다시 실행해 보세요. 시작 위치와 이동 결과를 비교해요." },
  { id: "keys", title: "방향키로 움직임 개선", goal: "네 방향키로 강아지를 각 방향으로 10만큼 움직이게 해 주세요.", hint: "‘시작’ 꾸러미의 키 블록으로 방향키마다 한 줄씩 만들어요.", steps: ["`when_some_key_pressed: 위쪽 화살표 키를 눌렀을 때` 놓기", "그 아래에 `direction_absolute: 이동 방향을 0°로 정하기` → `move_direction: 10만큼 움직이기`", "같은 줄 3개 더: 오른쪽 키 90° · 아래쪽 키 180° · 왼쪽 키 270°"], tip: "키는 블록의 ▾를 눌러 바꿔요.", failure: "‘키를 눌렀을 때’ 아래에 방향을 정하고 움직여요. 위 0°·오른쪽 90°·아래 180°·왼쪽 270°예요.", experiment: "실행 후 무대를 클릭하고 네 방향키를 눌러 보세요.", keyEvents: true },
  { id: "change", title: "도전 · 거스름돈 계산기", goal: "낸 돈과 물건값을 A와 B에 기억하고, ‘거스름돈은 1800원’처럼 거스름돈을 한 문장으로 말하게 해 주세요.", hint: "곱셈처럼 먼저 저장하고, 문장은 ‘계산’ 꾸러미의 합치기 블록으로 만들어요.", steps: ["낸 돈 묻기 → `set_variable: A를 대답으로 정하기`", "물건값 묻기 → `set_variable: B를 대답으로 정하기`(A▾를 B로)", "말하기 안에 `combine_something: 거스름돈은 과(와) 원 을(를) 합친 값`", "‘원’ 칸에 합치기를 하나 더 넣어 `calc_basic: A 값 - B 값`과 원 합치기"], tip: "빼기는 순서를 바꾸면 답이 달라져요. 낸 돈에서 물건값을 빼요.", failure: "낸 돈에서 물건값을 뺐는지(A 값 - B 값), 합치기 블록으로 거스름돈과 ‘원’을 한 문장에 넣었는지 확인해 보세요.", experiment: "5000과 3200, 1000과 1000을 넣어 보세요. 물건값이 낸 돈과 같으면 거스름돈은 얼마일까요?", optional: true, variables: true },
  // tests/fixtures/entry-legacy-keys.json pins the failure messages of name·multiply·average·move·keys; keep them byte-identical.
  { id: "average", title: "평균 계산기", goal: "두 수를 A와 B에 기억하고, 두 수의 평균 (A + B) ÷ 2를 말하게 해 주세요.", hint: "곱셈 계산기처럼 먼저 저장하고, ‘계산’ 블록 두 개를 겹쳐요.", steps: ["`when_run_button_click: 시작하기 버튼을 클릭했을 때` → 첫 번째 수 묻기 → `set_variable: A를 대답으로 정하기`", "두 번째 수 묻기 → `set_variable: B를 대답으로 정하기`", "말하기 안에 `calc_basic: (A 값 + B 값) / 2`"], tip: "더하기 블록을 나누기 블록의 왼쪽 칸에 넣어야 먼저 더해요.", failure: "덧셈 블록을 나눗셈 블록 안에 넣어, 두 수를 먼저 더한 뒤 2로 나눠요.", experiment: "6과 4의 평균은 5예요. -2와 5를 넣으면 어떻게 될까요?", variables: true },
  { id: "pass", title: "시험 합격/불합격", goal: "점수를 묻고, 60점 이상이면 ‘합격’, 아니면 ‘불합격’을 말하게 해 주세요.", hint: "만일 블록은 ‘흐름’, 비교 블록은 ‘판단’ 꾸러미에 있어요.", steps: ["`when_run_button_click: 시작하기 버튼을 클릭했을 때` → 점수 묻기 → `if_else: 만일 참(이)라면 아니면`", "조건 칸에 `boolean_basic_operator: 대답 ≥ 60`", "위 칸에 `dialog: 합격을 말하기`, 아래 칸에 `dialog: 불합격을 말하기`"], tip: "60점도 합격이니 ‘≥’(크거나 같다)를 골라요.", failure: "60에서 ‘합격’, 59에서 ‘불합격’이 나오는지 조건과 두 칸의 말을 확인해 보세요.", experiment: "59, 60, 100을 차례로 넣어 보세요. 60에서는 어떤 말이 나와야 할까요?" },
  { id: "freethrow", title: "자유투 평가", goal: "자유투 성공 개수를 묻고, 8개 이상이면 ‘훌륭해요!’, 5개 이상이면 ‘잘했어요!’, 그보다 적으면 ‘더 연습해 보자!’를 말하게 해 주세요.", hint: "‘아니면’ 칸 안에 만일 블록을 하나 더 넣어 세 갈래를 만들어요.", steps: ["`when_run_button_click: 시작하기 버튼을 클릭했을 때` → 성공 개수 묻기 → `if_else: 만일 참(이)라면 아니면`", "조건 칸에 `boolean_basic_operator: 대답 ≥ 8`, 위 칸에 `dialog: 훌륭해요!를 말하기`", "아니면 칸에 같은 만일 블록, 조건은 `boolean_basic_operator: 대답 ≥ 5`", "안쪽 위 칸에 `dialog: 잘했어요!를 말하기`, 아래 칸에 `dialog: 더 연습해 보자!를 말하기`"], tip: "8부터 확인해야 9개가 ‘잘했어요!’로 빠지지 않아요.", failure: "8에서 ‘훌륭해요!’, 5에서 ‘잘했어요!’, 4에서 ‘더 연습해 보자!’가 나오는지 조건 순서와 말을 확인해 보세요.", experiment: "4, 5, 7, 8을 차례로 넣어 보세요. 5와 8은 기준과 같은 수예요. 어떤 말이 나와야 할까요?" },
  { id: "square", title: "정사각형 그리기", goal: "그리기를 시작한 뒤 ‘4번 반복하기’로 100만큼 움직이고 90°씩 회전해, 한 변이 100인 정사각형을 그려 주세요.", hint: "선은 ‘붓’, 반복은 ‘흐름’ 꾸러미에 있어요.", steps: ["`when_run_button_click: 시작하기 버튼을 클릭했을 때` → `start_drawing: 그리기 시작하기`", "`repeat_basic: 4번 반복하기` 안에 `move_direction: 100만큼 움직이기`, `direction_relative: 90° 회전하기`"], failure: "‘그리기 시작하기’ 뒤에, 반복 안에서 100만큼 움직이고 90°씩 도는지 확인해 보세요.", experiment: "반복 안에 ‘1초 기다리기’를 넣으면 그리는 과정을 천천히 볼 수 있어요." },
  { id: "polygon", title: "정다각형 그리기", goal: "변의 수를 묻고, 대답만큼 반복하며 360 ÷ 대답만큼 회전해 정다각형을 그려 주세요.", hint: "정사각형과 같은 틀에, 숫자 대신 ‘대답’과 계산을 넣어요.", steps: ["`when_run_button_click: 시작하기 버튼을 클릭했을 때` → 변의 수 묻기 → `start_drawing: 그리기 시작하기`", "`repeat_basic: 대답번 반복하기` 안에 `move_direction: 70만큼 움직이기`, `direction_relative: 90° 회전하기`", "90° 자리에 `calc_basic: 360 / 대답` 넣기", "반복 아래에 `stop_drawing: 그리기 멈추기` 먼저 놓기", "그다음 도형이 보이게 `locate_xy: x: -150 y: 0 위치로 이동하기`"], tip: "한 바퀴 360°를 변의 수로 나눈 만큼씩 돌아요.", failure: "반복 횟수에 ‘대답’, 회전 각도에 360 / 대답을 넣고, 이동은 ‘그리기 멈추기’ 뒤에 했는지 확인해 보세요.", experiment: "3, 5, 6을 넣어 정삼각형·정오각형·정육각형이 그려지는지 보세요. 도형이 무대 밖으로 나가면 변의 길이를 줄여 보세요." },
  { id: "tree", title: "나무 키우기", goal: "무대를 클릭할 때마다 ‘클릭 수’를 1씩 늘리고, 클릭 수가 5, 10, 15, 20, 25가 될 때마다 나무를 다음 모양으로 바꿔 주세요. 다 자라면 나무가 ‘성공~!’을 말해요.", hint: "코드는 ‘나무’에 만들어요. 오브젝트 목록에서 나무를 먼저 골라요.", steps: ["`mouse_clicked: 마우스를 클릭했을 때` → `change_variable: 클릭 수에 1만큼 더하기`(A▾를 ‘클릭 수’로)", "`_if: 만일 참(이)라면` 조건 칸에 `boolean_basic_operator: 클릭 수 값 = 5`(여기도 A▾를 ‘클릭 수’로)", "만일 안에 `change_to_next_shape: 다음 모양으로 바꾸기`", "맨 아래 만일을 복제해 아래(바깥)에 붙이고, 5를 10으로 바꾸기", "같은 방법으로 15·20·25도 만들고, 25에는 `dialog: 성공~!을 말하기`도 넣기"], tip: "복제하면 그 아래 블록까지 함께 복제돼요.", failure: "코드를 ‘나무’에 만들었는지, ‘클릭 수’에 1씩 더하고 조건에서도 ‘클릭 수’를 골랐는지, 5·10·15·20·25에서 모양이 바뀌고 25에서 ‘성공~!’을 말하는지 확인해 보세요.", experiment: "4번·5번·6번째 클릭에서 나무 모양을 비교해 보세요. 25번 넘게 클릭해도 나무가 처음 모양으로 돌아가지 않는지도 보세요.", objects: true },
  { id: "safe", title: "도전 · 비밀번호 금고", goal: "대답이 1234가 될 때까지 비밀번호를 묻고, 맞히면 ‘금고가 열렸어요!’를 말하게 해 주세요.", hint: "반복은 ‘흐름’, 비교는 ‘판단’ 꾸러미에 있어요.", steps: ["`when_run_button_click: 시작하기 버튼을 클릭했을 때` → `repeat_while_true: 참이 될 때까지 반복하기`", "조건 칸에 `boolean_basic_operator: 대답 = 1234`, 반복 안에 `ask_and_wait: 비밀번호를 묻고 대답 기다리기`", "반복 아래(바깥)에 `dialog: 금고가 열렸어요!를 말하기`"], tip: "묻기가 반복 안에 있어야 틀릴 때마다 다시 물어요.", failure: "묻기가 반복 안에, ‘금고가 열렸어요!’ 말하기가 반복 아래(바깥)에 있는지 확인해 보세요.", experiment: "틀린 번호를 몇 번 넣은 뒤 1234를 넣어 보세요. 질문이 몇 번 나왔나요?", optional: true },
  { id: "escape", title: "도전 · 방탈출", goal: "1번·2번 문제를 풀었으면 1, 못 풀었으면 0을 묻고 A·B에 저장한 뒤, 하나라도 풀었으면 ‘탈출 성공!’, 아니면 ‘탈출 실패’를 말하게 해 주세요.", hint: "묻기·변수는 ‘자료’, 두 조건을 묶는 블록은 ‘판단’ 꾸러미에 있어요.", steps: ["`when_run_button_click: 시작하기 버튼을 클릭했을 때` → 1번 결과 묻기 → `set_variable: A를 대답으로 정하기`", "2번 결과 묻기 → `set_variable: B를 대답으로 정하기`", "`if_else: 만일 참(이)라면 아니면` 조건 칸에 `boolean_and_or: 참 또는 거짓`", "‘또는’의 두 칸에 `boolean_basic_operator: A 값 = 1`, `boolean_basic_operator: B 값 = 1`", "위 칸에 `dialog: 탈출 성공!을 말하기`, 아래 칸에 `dialog: 탈출 실패를 말하기`"], tip: "‘또는’은 하나만 참이어도 참, ‘그리고’는 둘 다 참이어야 참이에요.", failure: "1과 0, 0과 1에서 ‘탈출 성공!’, 0과 0에서 ‘탈출 실패’가 나오는지 A·B 저장과 조건을 확인해 보세요.", experiment: "1과 0, 0과 1, 0과 0을 넣어 보세요. 여유가 있으면 1과 1에서 어떻게 될지 먼저 예상해 보세요.", optional: true, variables: true },
  { id: "ride", title: "도전 · 놀이기구 탑승", goal: "키와 나이를 묻고 A·B에 저장한 뒤, 키가 130 이상이고 나이가 10 이상이면 ‘탈 수 있어요’, 아니면 ‘탈 수 없어요’를 말하게 해 주세요.", hint: "묻기·변수는 ‘자료’, 두 조건을 묶는 블록은 ‘판단’ 꾸러미에 있어요.", steps: ["`when_run_button_click: 시작하기 버튼을 클릭했을 때` → 키 묻기 → `set_variable: A를 대답으로 정하기`", "나이 묻기 → `set_variable: B를 대답으로 정하기`(A▾를 B로)", "`if_else: 만일 참(이)라면 아니면` 조건 칸에 `boolean_and_or: 참 그리고 참`", "‘그리고’의 두 칸에 `boolean_basic_operator: A 값 ≥ 130`, `boolean_basic_operator: B 값 ≥ 10`", "위 칸에 `dialog: 탈 수 있어요를 말하기`, 아래 칸에 `dialog: 탈 수 없어요를 말하기`"], tip: "130cm·10살도 탈 수 있으니 두 비교 모두 ‘≥’를 골라요.", failure: "130과 10에서 ‘탈 수 있어요’, 129와 10·130과 9에서 ‘탈 수 없어요’가 나오는지 A·B 저장과 ‘그리고’ 조건을 확인해 보세요.", experiment: "130과 10, 129와 10, 130과 9를 넣어 보세요. 기준과 같은 수에서는 어떤 말이 나와야 할까요?", optional: true, variables: true },
  { id: "cat-walk", title: "고양이 걸음", goal: "‘고양이 걸음’ 함수에 ‘다음 모양으로 바꾸기’를 넣고, ←·→ 키를 누르면 그 방향으로 10만큼 움직인 뒤 고양이 걸음을 부르게 해 주세요.", hint: "함수는 ‘함수’ 꾸러미의 ‘함수 만들기’로 만들어요.", steps: ["‘함수 만들기’ → 이름 칸에 ‘고양이 걸음’ 쓰기", "함수 안에 `change_to_next_shape: 다음 모양으로 바꾸기` → 함수 편집 창의 ‘저장’", "`when_some_key_pressed: 오른쪽 화살표 키를 눌렀을 때` → `move_x: x 좌표를 10만큼 바꾸기`", "그 아래에 ‘함수’ 꾸러미의 ‘고양이 걸음’ 블록 끼우기", "왼쪽 화살표 키로 같은 줄을 만들고 10을 -10으로"], tip: "키는 블록의 ▾를 눌러 바꿔요.", failure: "←·→ 키마다 10만큼 움직이고, 두 키 모두 ‘고양이 걸음’ 함수를 부르는지 확인해 보세요.", experiment: "실행 후 무대를 클릭하고 ←·→ 키를 번갈아 눌러 보세요. 걸을 때마다 모양이 바뀌어요.", keyEvents: true, functions: true },
  { id: "windows", title: "창문 두 개", goal: "‘창문 그리기’ 함수로 한 변이 50인 정사각형을 그리고, 위치를 옮겨 한 번 더 불러 서로 닿지 않는 창문 두 개를 만들어 주세요.", hint: "그리는 블록은 모두 ‘창문 그리기’ 함수 안에 넣어요.", steps: ["‘창문 그리기’ 함수 안: `start_drawing: 그리기 시작하기` → `repeat_basic: 4번 반복하기`", "반복 안에 `move_direction: 50만큼 움직이기`, `direction_relative: 90° 회전하기`", "반복 아래에 `stop_drawing: 그리기 멈추기` → 함수 편집 창의 ‘저장’", "`when_run_button_click: 시작하기 버튼을 클릭했을 때` → 창문 그리기", "그 아래 `move_x: x 좌표를 100만큼 바꾸기` → 창문 그리기 한 번 더"], failure: "창문 그리기 함수를 위치를 옮겨 두 번 부르고, 선은 모두 함수 안에서 그렸는지 확인해 보세요.", experiment: "한 창문만 크게 하려면 함수 안의 50만 바꾸면 될까요? 먼저 예상하고 실행해 본 뒤, 제출 전에는 50으로 되돌려 주세요.", functions: true },
  { id: "fix-shapes", title: "고장 난 도형 고치기", goal: "정호의 코드는 정사각형·정오각형·정육각형을 그려야 하는데 이상하게 그려져요. 디버깅해서 세 도형을 모두 완성해 주세요.", hint: "먼저 실행해 보고, 예상과 다른 곳을 찾아요.", steps: ["시작하기를 눌러 어느 도형이 이상한지 보기", "오각형이 사각형처럼 보이면: 360 ÷ 5 = 72° → `direction_relative: 72° 회전하기`", "육각형이 안 보이면: 시작하기 줄 맨 아래에 ‘육각형 그리기’ 끼우기", "다시 실행해 정사각형·정오각형·정육각형이 맞는지 확인하기"], tip: "함수 블록을 두 번 누르면 편집 창이 열려요.", failure: "세 도형이 모두 닫혔는지, 도형마다 자기 함수로 그리는지 확인해 보세요.", experiment: "오각형의 회전 각도를 다른 값으로 바꿔 보며 도형이 어떻게 달라지는지 보세요. 실험 뒤에는 72°로 되돌려 제출해 주세요.", functions: true },
  { id: "flower", title: "도전 · 꽃 피우기", goal: "‘꽃잎’ 함수로 한 변이 50인 정사각형을 그리고, 반복 안에서 6번 부르며 부를 때마다 60°씩 돌아 꽃을 만들어 주세요.", hint: "‘창문 그리기’처럼 함수를 만들고 반복 안에서 불러요.", steps: ["‘꽃잎’ 함수 안: `start_drawing: 그리기 시작하기` → `repeat_basic: 4번 반복하기`", "반복 안에 `move_direction: 50만큼 움직이기`, `direction_relative: 90° 회전하기`", "반복 아래에 `stop_drawing: 그리기 멈추기` → 함수 편집 창의 ‘저장’", "`when_run_button_click: 시작하기 버튼을 클릭했을 때` → `repeat_basic: 6번 반복하기`", "반복 안에 꽃잎 → `direction_relative: 60° 회전하기`"], failure: "반복 안에서 ‘꽃잎’을 6번 부르고, 부를 때마다 60°씩 도는지 확인해 보세요.", experiment: "6과 60을 8과 45로 바꾸면 어떤 꽃이 될까요? 제출은 6번·60°로 해 주세요.", optional: true, functions: true },
  { id: "paddle", title: "막대 움직이기", goal: "시작하기를 누르면 막대가 마우스의 x 좌표를 계속 따라가게 만들어요.", hint: "시작하기 아래 `repeat_inf: 계속 반복하기` 안에서 마우스 x로 이동해요.", steps: ["`when_run_button_click: 시작하기 버튼을 클릭했을 때` 아래에 `repeat_inf: 계속 반복하기`를 붙여요", "반복 안에 `locate_x: x: 10 위치로 이동하기`를 넣고 `coordinate_mouse: 마우스 x 좌푯값`을 넣어요"], tip: "x만 바꾸면 막대 높이는 그대로예요.", failure: "시작하기 아래 ‘계속 반복하기’ 안에서 ‘x: (마우스 x 좌푯값) 위치로 이동하기’를 실행해 막대가 마우스 x 좌푯값을 따라가게 해 주세요.", experiment: "시작하기를 누르고 무대 위에서 마우스를 좌우·위아래로 움직여 막대가 가로로만 따라오는지 확인해 보세요.", objects: true },
  { id: "ball", title: "통통 튀는 공 만들기", goal: "공을 클릭하면 움직이기 시작해 벽과 막대에서 튕기고, 아래쪽 벽에 닿으면 모든 코드를 멈추게 해요. 막대에서는 준비된 함수 ‘막대에서 튕기기’를 불러요.", hint: "공을 클릭하면 계속 움직이며 튕기고 아래쪽 벽에 닿으면 멈춰요.", steps: ["`when_object_click: 오브젝트를 클릭했을 때` 아래에 `repeat_inf: 계속 반복하기`를 붙여요", "반복 안에 `move_direction: 4만큼 움직이기`(10을 4로)와 `bounce_wall: 화면 끝에 닿으면 튕기기`를 넣어요", "반복 안 `_if: 만일 참(이)라면`에 `reach_something: 마우스포인터에 닿았는가?`(▾를 막대로)를 넣어요", "그 안에 ‘함수’ 꾸러미의 ‘막대에서 튕기기’를 넣어요", "반복 맨 아래 `_if: 만일 참(이)라면`에 `reach_something: 아래쪽 벽에 닿았는가?`, 안에 `stop_object: 모든 코드 멈추기`"], tip: "시작하기를 누른 뒤 공을 클릭해야 움직여요.", failure: "공의 ‘계속 반복하기’ 안에 이동·화면 끝 튕기기와 ‘막대에 닿았는가?’(▾를 막대로)일 때 ‘막대에서 튕기기’, ‘아래쪽 벽에 닿았는가?’일 때 ‘모든 코드 멈추기’를 모두 넣어 주세요.", experiment: "시작하기를 누르고 공을 클릭한 뒤 막대로 공을 받아 보세요. 일부러 놓쳐 아래쪽 벽에서 멈추는지도 확인해 보세요. 여유가 있으면 4를 5로 바꿔 더 빠르게 해 봐요.", objects: true, functions: true },
  { id: "brick", title: "벽돌 깨고 점수 올리기", goal: "벽돌1이 공에 닿으면 점수를 1 올리고 숨겨요. You win!의 승리 조건도 벽돌 수인 3으로 고쳐요.", hint: "공에 닿으면 점수를 올리고 숨겨요. You win!의 99는 3으로 고쳐요.", steps: ["벽돌1에 `when_run_button_click: 시작하기 버튼을 클릭했을 때`와 `repeat_inf: 계속 반복하기`를 붙여요", "반복 안 `_if: 만일 참(이)라면`에 `reach_something: 마우스포인터에 닿았는가?`(▾를 공으로)를 넣어요", "그 안에 `change_variable: A에 10만큼 더하기`(A▾를 점수로, 10을 1로)를 넣어요", "이어서 `hide: 모양 숨기기`를 넣어요", "오브젝트 목록에서 You win!을 눌러 `boolean_basic_operator: 점수 값 = 99`의 99를 3으로 고쳐요"], tip: "점수는 0에서 시작해요. 벽돌2를 눌러 완성된 코드를 보세요.", failure: "벽돌1이 공에 닿으면(▾를 공으로) 점수를 1 올리고 숨기는지, You win!의 99를 3으로 고쳐 승리 조건이 ‘점수 값 = 3’이고 ‘모든 코드 멈추기’로 끝나는지 확인해 보세요.", experiment: "시작하기를 누르고 공을 클릭해 벽돌 3개를 모두 깨면 You win!이 나타나며 멈추는지 확인해 보세요.", objects: true, functions: true },
  { id: "robot-go", title: "앞으로 갔다가 돌아오기", goal: "시작하기 버튼을 누르면 햄스터S가 앞으로 갔다가, 같은 시간만큼 뒤로 돌아오게 해 주세요.", hint: "동글과 로봇 전원을 켠 뒤 ‘하드웨어’의 ‘햄스터S 연결하기’를 눌러요.", steps: ["`when_run_button_click: 시작하기 버튼을 클릭했을 때` 아래 ‘하드웨어’ 이동 블록", "`hamsterlite_move_forward_for_secs: 앞으로 1초 이동하기`", "`hamsterlite_move_backward_for_secs: 뒤로 1초 이동하기`"], tip: "같은 시간만큼 움직여야 처음 자리로 돌아와요.", failure: "시작하기 아래에 ‘앞으로’ 블록과 ‘뒤로’ 블록을 차례로 붙이고, 두 블록의 초를 같게 맞춰 주세요.", experiment: "초를 바꾸면 얼마나 멀리 갈까요? 바닥을 바꿔도 처음 자리로 돌아올까요?", robot: true },
  { id: "robot-signal", title: "LED와 소리로 신호 보내기", goal: "LED를 켜고 앞으로 간 다음, 삐 소리를 내고 LED를 꺼서 출발과 도착을 알려 주세요.", hint: "‘하드웨어’ 꾸러미의 출력 블록 네 가지를 차례로 붙여요.", steps: ["`when_run_button_click: 시작하기 버튼을 클릭했을 때` 놓기", "그 아래 `hamsterlite_set_led_to: 양쪽 LED를 초록색으로 정하기`(왼쪽▾을 양쪽·초록색으로)", "`hamsterlite_move_forward_for_secs: 앞으로 1초 이동하기` → `hamsterlite_beep: 삐 소리내기`", "`hamsterlite_clear_led: 양쪽 LED 끄기`(왼쪽▾을 양쪽으로)"], tip: "LED와 소리는 로봇의 출력이에요.", failure: "시작하기 아래에 LED 켜기, 앞으로 이동, 삐 소리, LED 끄기 블록을 이 순서로 붙여 주세요. 앞으로 이동하는 초는 0보다 커야 해요.", experiment: "색이나 초를 바꾸면 어떤 신호처럼 보일까요?", robot: true },
  {
    id: "robot-sensor",
    title: "손 감지 경보기 만들기",
    goal: "근접 센서 앞에 손을 대면 LED를 켜고 삐 소리를 내고, 손을 떼면 LED를 끄는 경보기를 만들어 주세요.",
    hint: "‘흐름’의 반복·만일과 ‘하드웨어’의 ‘손 찾음?’을 함께 써요.",
    steps: [
      "`when_run_button_click: 시작하기 버튼을 클릭했을 때` → `repeat_inf: 계속 반복하기`",
      "반복 안에 `if_else: 만일 참(이)라면 아니면`, 조건에 `hamsterlite_hand_found: 손 찾음?`",
      "위 칸 `hamsterlite_set_led_to: 양쪽 LED를 빨간색으로 정하기`(왼쪽▾을 양쪽으로)·`hamsterlite_beep: 삐 소리내기`",
      "아래 칸 `hamsterlite_clear_led: 양쪽 LED 끄기`(왼쪽▾을 양쪽으로)",
    ],
    tip: "‘계속 반복하기’가 있어야 손을 댈 때마다 바로 알아채요.",
    failure: "시작하기 아래 ‘계속 반복하기’ 안에 ‘만일 손 찾음?이라면 / 아니면’을 넣고, 위 칸에 LED 켜기·삐 소리, 아래 칸에 LED 끄기를 넣어 주세요.",
    experiment: "실행한 뒤 햄스터S 앞에 손을 대었다 떼어 보세요. LED 색을 바꾸거나 한쪽만 켜면 어떻게 달라질까요?",
    robot: true,
  },
  // Free play instead of a challenge: no set answer, any robot block under a start block passes.
  { id: "robot-free", title: "탐구 · 햄스터S와 자유롭게 놀기", goal: "‘하드웨어’ 꾸러미의 블록을 마음껏 골라 햄스터S를 움직여 보세요. 정해진 답은 없어요.", hint: "‘하드웨어’ 꾸러미에서 궁금한 블록을 찾아 써 보세요.", steps: ["`when_run_button_click: 시작하기 버튼을 클릭했을 때` 아래에 궁금한 블록 붙이기", "소리: `hamsterlite_play_note_for: 도 4 음을 0.5 박자 연주하기`", "바퀴: `hamsterlite_set_both_wheels_to: 왼쪽 바퀴 30 오른쪽 바퀴 30 (으)로 정하기`", "그 아래 `wait_second: 2 초 기다리기` → `hamsterlite_stop: 정지하기`"], tip: "바퀴 속도 블록은 ‘기다리기’를 붙여야 그동안 굴러가요.", failure: "시작 블록 아래에 ‘하드웨어’ 꾸러미의 블록을 하나 이상 붙여 주세요.", experiment: "로봇이 책상에서 떨어지지 않게 넓은 곳에서 실행해요. 실행이 끝나면 로봇도 멈춰요. 집게·포트 블록은 부품이 없으면 반응하지 않아요.", optional: true, explore: true, robot: true },
  // The board lesson: one crossing per move, so the grader follows the line on the board (`board`) to the crossing it ends on.
  { id: "board-path", title: "도착 칸까지 가기", goal: "A1에서 위를 보고 출발한 햄스터S를 말판의 C3 칸까지 보내 주세요.", hint: "‘하드웨어’의 말판 블록으로 한 칸씩 움직여요.", steps: ["`when_run_button_click: 시작하기 버튼을 클릭했을 때` 아래에 말판 블록 붙이기", "`hamsterlite_move_forward_once: 말판 앞으로 한 칸 이동하기` 두 번이면 A3", "`hamsterlite_turn_once: 말판 오른쪽으로 한 번 돌기`(왼쪽▾을 오른쪽으로)", "앞으로 한 칸 두 번 더 가면 C3"], tip: "손으로 먼저 따라가 보면 실수를 찾기 쉬워요.", failure: "시작하기 아래에 말판 이동·돌기 블록을 이어 C3 칸에서 멈추게 해 주세요.", experiment: "로봇 가운데를 A1 교차점에 맞추고 실행해요. 다른 길로도 C3에 갈 수 있을까요? 블록이 가장 적은 길을 찾아보세요.", robot: true, board: { start: "A1", goal: "C3" } },
  { id: "board-avoid", title: "장애물 피해 가기", goal: "A3과 B2의 장애물을 피해 C3 칸까지 가고, 도착하면 마지막에 삐 소리를 내 주세요. ‘앞으로 한 칸’이 이어지는 곳은 모두 반복으로 묶어요.", hint: "같은 블록이 이어지면 ‘흐름’의 반복으로 묶어요.", steps: ["`when_run_button_click: 시작하기 버튼을 클릭했을 때` 아래에 말판 블록 붙이기", "`hamsterlite_turn_once: 말판 오른쪽으로 한 번 돌기`(왼쪽▾을 오른쪽으로)", "`repeat_basic: 2번 반복하기` 안에 `hamsterlite_move_forward_once: 말판 앞으로 한 칸 이동하기`", "`hamsterlite_turn_once: 말판 왼쪽으로 한 번 돌기` → 다시 2번 반복으로 두 칸", "마지막에 `hamsterlite_beep: 삐 소리내기`"], tip: "반복 안의 블록은 적힌 횟수만큼 실행돼요.", failure: "장애물 칸을 피해 C3까지 가고 마지막에 삐 소리를 내 주세요. ‘앞으로 한 칸’이 이어지는 곳은 모두 반복 블록으로 묶어요.", experiment: "A3·B2에 지우개를 놓고 실행해요. 제출한 뒤 지우개를 옮겨 실물로 다시 풀어 보세요. 다시 검증할 때는 코드를 A3·B2를 피하는 처음 길로 되돌려요. 미션 3 전에는 지우개를 치워요.", robot: true, board: { start: "A1", goal: "C3", blocked: ["A3", "B2"] } },
  { id: "board-music", title: "칸마다 연주하기", goal: "A1에서 도를 연주하고, 위로 한 칸 갈 때마다 레·미·파를 차례로 연주하며 A4까지 가 주세요.", hint: "연주 블록의 음 이름(도▾)을 바꿔 가며 써요.", steps: ["`when_run_button_click: 시작하기 버튼을 클릭했을 때` → `hamsterlite_play_note_for: 도 4 음을 0.5 박자 연주하기`", "`hamsterlite_move_forward_once: 말판 앞으로 한 칸 이동하기` → 레 음 연주(도▾를 레로)", "다시 한 칸 가서 미, 한 칸 더 가서 파 연주"], tip: "한 칸 가고 한 음, 순서를 지켜요.", failure: "A1에서 도, A2에서 레, A3에서 미, A4에서 파를 연주하도록 이동과 연주 블록을 번갈아 붙여 주세요.", experiment: "먼저 조건 검증과 제출을 해요. 그다음 실물 로봇에서 박자나 음 순서를 바꿔 보면 어떤 노래처럼 들릴까요? 다시 검증할 때는 도·레·미·파로 되돌려요.", robot: true, board: { start: "A1", goal: "A4", notes: { A1: "도", A2: "레", A3: "미", A4: "파" } } },
  { id: "board-free", title: "탐구 · 짝에게 말판 문제 내기", goal: "짝에게 도착 칸과 장애물 칸을 정해 문제를 내고, 짝이 낸 문제를 A1에서 출발하는 블록으로 풀어 보세요. 정해진 답은 없어요.", hint: "말판·연주·LED 블록을 마음껏 써 보세요.", steps: ["`when_run_button_click: 시작하기 버튼을 클릭했을 때` 아래에 말판 블록 붙이기", "돌 때는 `hamsterlite_turn_once: 말판 오른쪽으로 한 번 돌기`(▾로 방향 고르기)", "짝이 정한 칸까지 `hamsterlite_move_forward_once: 말판 앞으로 한 칸 이동하기`", "도착하면 `hamsterlite_beep: 삐 소리내기`"], tip: "문제를 내기 전에 손으로 길이 있는지 확인해요.", failure: "시작 블록 아래에 ‘하드웨어’ 꾸러미의 블록을 하나 이상 붙여 주세요.", experiment: "로봇을 출발 칸 교차점에 맞춰 놓고 실행해요. 짝의 코드가 도착 칸에서 멈췄나요? 실행은 120초까지라, 이동·돌기 8번 안에 풀 수 있는 문제를 내요.", optional: true, explore: true, robot: true, board: { start: "A1" } },
  {
    id: "line-measure",
    title: "보물지도 눈금 재기",
    goal: "계속 반복하면서 왼쪽 바닥 센서 값을 말하게 만들어 주세요. 오른쪽 바닥 센서도 좋아요.",
    hint: "‘흐름’의 반복, ‘생김새’의 말하기, ‘하드웨어’ 센서를 써요.",
    steps: [
      "`when_run_button_click: 시작하기 버튼을 클릭했을 때` 아래 `repeat_inf: 계속 반복하기`",
      "반복 안에 `dialog: 안녕을 말하기` 넣기",
      "안녕 칸에 `hamsterlite_value: 왼쪽 바닥 센서`(근접▾ 바꾸기)",
    ],
    tip: "검은 선 위는 작고, 흰 바탕 위는 큰 숫자가 나와요.",
    failure: "시작하기 아래 ‘계속 반복하기’ 안에서 ‘말하기’ 블록에 ‘왼쪽 바닥 센서’(또는 오른쪽 바닥 센서) 값을 넣어 주세요.",
    experiment: "실행한 뒤 로봇을 검은 선과 흰 바탕 위에 번갈아 올려 보세요. 두 값의 중간쯤을 다음 미션의 기준값으로 기억해 두어요.",
    robot: true,
  },
  {
    id: "line-treasure",
    title: "선 따라 보물찾기",
    goal: "검은 선을 따라가다 앞의 보물이 감지될 때까지 기다려 주세요. 보물을 만나면 정지한 뒤 LED를 켜고 소리를 내요.",
    hint: "‘하드웨어’ 선 따라가기 뒤 ‘될 때까지 기다리기’를 붙여요.",
    steps: [
      "`when_run_button_click: 시작하기 버튼을 클릭했을 때` 놓기",
      "`hamsterlite_follow_line_using: 검은색 선을 양쪽 바닥 센서로 따라가기`",
      "`wait_until_true: 참이 될 때까지 기다리기` 안에 `hamsterlite_hand_found: 손 찾음?`",
      "`hamsterlite_stop: 정지하기` → `hamsterlite_set_led_to: 양쪽 LED를 노란색으로 정하기`",
      "마지막에 `hamsterlite_play_note_for: 도 4 음을 0.5 박자 연주하기`",
    ],
    tip: "‘선 따라가기’ 뒤 바로 기다리기를 둬야 보물 앞에서 멈춰요.",
    failure: "‘검은색 선 따라가기’ 뒤에 ‘손 찾음?이 될 때까지 기다리기’, ‘정지하기’, LED 켜기, 소리 내기를 차례로 붙여 주세요.",
    experiment: "트랙 아무 곳에나 지우개나 종이컵(보물)을 놓고 실행해 보세요. 짝이 보물 자리를 몰래 바꿔도 로봇이 찾아 멈추나요?",
    robot: true,
  },
  {
    id: "line-diy",
    title: "보물 3개 연속 찾기",
    goal: "선을 따라가다 보물 3개를 차례로 찾아 주세요. 보물을 치우면 LED를 끄고 다시 출발해요.",
    hint: "미션 2 코드를 반복에 넣고 치울 때까지 기다려요.",
    steps: [
      "`when_run_button_click: 시작하기 버튼을 클릭했을 때` 아래 `repeat_basic: 3번 반복하기`",
      "반복 안에 `hamsterlite_follow_line_using: 검은색 선을 양쪽 바닥 센서로 따라가기`",
      "`wait_until_true: 참이 될 때까지 기다리기`에 `hamsterlite_hand_found: 손 찾음?` → `hamsterlite_stop: 정지하기`",
      "`hamsterlite_set_led_to: 양쪽 LED를 노란색으로 정하기` → `hamsterlite_beep: 삐 소리내기`",
      "다시 기다리기에 `boolean_not: 손 찾음?(이)가 아니다` → `hamsterlite_clear_led: 양쪽 LED 끄기`",
    ],
    tip: "보물을 치울 때까지 기다려야 한 자리에서 3번 끝나지 않아요.",
    failure: "반복 안에서 검은 선 따라가기·보물 기다리기·정지·LED 켜기·소리·보물 치움 기다리기·LED 끄기를 차례로 이어 주세요.",
    experiment: "짝이 보물 3개를 차례로 놓았다 치워 보며 모두 찾는지 확인해요. 구불구불 트랙에서 선을 놓치면 반복 위에 ‘선 따라가기 속도 정하기’ 블록을 붙여 속도를 낮춰 보세요.",
    robot: true,
  },
  {
    id: "line-free",
    title: "탐구 · 보물 탐험 업그레이드",
    goal: "‘선 따라가기’ 없이 바닥 센서와 바퀴 속도로 직접 라인트레이서를 만들거나, 나만의 보물 탐험 로봇으로 꾸며 보세요. 정해진 답은 없어요.",
    hint: "‘계속 반복하기’ 안에서 바닥 센서로 바퀴 속도를 나눠 봐요.",
    steps: [
      "`when_run_button_click: 시작하기 버튼을 클릭했을 때` → `repeat_inf: 계속 반복하기`",
      "`if_else: 만일 참(이)라면 아니면`에 `boolean_basic_operator: 왼쪽 바닥 센서 < 50`",
      "‘<’ 조건 왼쪽에 `hamsterlite_value: 왼쪽 바닥 센서` 넣기",
      "위 칸 `hamsterlite_set_both_wheels_to: 왼쪽 바퀴 40 오른쪽 바퀴 10 (으)로 정하기`",
      "아래 칸 `hamsterlite_set_both_wheels_to: 왼쪽 바퀴 10 오른쪽 바퀴 40 (으)로 정하기`",
    ],
    tip: "검은 선과 흰 바탕 값의 중간을 기준값(예: 50)으로 정해요.",
    failure: "시작 블록 아래에 ‘하드웨어’ 꾸러미의 블록을 하나 이상 붙여 주세요.",
    experiment: "직접 만든 라인트레이서에 보물 정지나 양쪽 바닥 센서를 더해 보세요. 실행 제한은 120초예요.",
    optional: true,
    explore: true,
    robot: true,
  },
  {
    id: "pet-measure",
    title: "손 거리 재기",
    goal: "계속 반복하면서 왼쪽 근접 센서 값을 말하게 만들어 주세요. 오른쪽 근접 센서도 좋아요.",
    hint: "‘흐름’의 반복, ‘생김새’의 말하기, ‘하드웨어’ 센서를 써요.",
    steps: [
      "`when_run_button_click: 시작하기 버튼을 클릭했을 때` 아래 `repeat_inf: 계속 반복하기`",
      "반복 안에 `dialog: 안녕을 말하기` 넣기",
      "안녕 칸에 `hamsterlite_value: 왼쪽 근접 센서` 넣기",
    ],
    tip: "손이 가까울수록 큰 숫자가 나와요.",
    failure: "시작하기 아래 ‘계속 반복하기’ 안에서 ‘말하기’ 블록에 ‘왼쪽 근접 센서’(또는 오른쪽 근접 센서) 값을 넣어 주세요.",
    experiment: "실행한 뒤 손을 멀리, 한 뼘 거리, 바로 앞에 대 보며 숫자를 확인해요. ‘가깝다’고 볼 기준값을 정해 기억해 두어요. ▾를 오른쪽 근접 센서로 바꿔서도 재 보세요.",
    robot: true,
  },
  {
    id: "pet-follow",
    title: "손 따라오기",
    goal: "왼쪽·오른쪽 근접 센서 값을 비교해, 값이 더 큰 쪽(손이 있는 쪽)으로 휘어 가게 만들어 주세요.",
    hint: "‘판단’의 비교 블록 양쪽에 근접 센서를 하나씩 넣어요.",
    steps: [
      "`when_run_button_click: 시작하기 버튼을 클릭했을 때` → `repeat_inf: 계속 반복하기`",
      "반복 안 `if_else: 만일 참(이)라면 아니면`, 조건은 `boolean_basic_operator: 왼쪽 근접 센서 > 오른쪽 근접 센서`",
      "비교(=▾을 >로) 두 칸에 `hamsterlite_value: 왼쪽 근접 센서`·`hamsterlite_value: 오른쪽 근접 센서`",
      "위 칸 `hamsterlite_set_both_wheels_to: 왼쪽 바퀴 10 오른쪽 바퀴 40 (으)로 정하기`",
      "아래 칸 `hamsterlite_set_both_wheels_to: 왼쪽 바퀴 40 오른쪽 바퀴 10 (으)로 정하기`",
    ],
    tip: "로봇은 더 느린 바퀴 쪽으로 휘어요.",
    failure: "‘계속 반복하기’ 안에서 왼쪽·오른쪽 근접 센서 값을 비교해, 손이 왼쪽에 있으면 왼쪽으로, 오른쪽에 있으면 오른쪽으로 휘도록 두 칸의 바퀴 속도를 정해 주세요.",
    experiment: "실행한 뒤 로봇 앞에서 손을 왼쪽·오른쪽으로 천천히 옮겨 보세요. 손을 치우면 로봇은 어떻게 되나요? 책상 가운데에서 실행하고, 끝으로 가면 로봇을 들어 올려요.",
    robot: true,
  },
  {
    id: "pet-character",
    title: "내 반려 로봇",
    goal: "손이 다가오면 ① LED 켜기 ② 삐 소리 내기 ③ 제자리 돌기를 모두 해서 반기고, 손이 떠나면 정지하고 LED를 끄는 반려 로봇을 만들어 주세요.",
    hint: "미션 1에서 정한 기준값으로 ‘가깝다’를 판단해요.",
    steps: [
      "`when_run_button_click: 시작하기 버튼을 클릭했을 때` → `repeat_inf: 계속 반복하기`",
      "`if_else: 만일 참(이)라면 아니면`에 `boolean_basic_operator: 왼쪽 근접 센서 > 30`",
      "‘>’ 앞 칸에 `hamsterlite_value: 왼쪽 근접 센서` 넣기(=▾은 >로)",
      "위 칸 `hamsterlite_set_led_to: 양쪽 LED를 초록색으로 정하기`·`hamsterlite_beep: 삐 소리내기`·`hamsterlite_turn_for_secs: 왼쪽으로 0.5초 돌기`",
      "아래 칸 `hamsterlite_stop: 정지하기` → `hamsterlite_clear_led: 양쪽 LED 끄기`",
    ],
    tip: "30은 예시예요. 미션 1에서 잰 값으로 바꿔요.",
    failure: "‘계속 반복하기’ 안에서 손이 가까운지 판단해, 가까우면 LED 켜기·소리 내기·돌기 세 가지를 모두 하고, 아니면 정지하고 LED를 끄게 해 주세요.",
    experiment: "손을 대었다 떼어 보세요. 너무 멀리서 반기면 기준값을 키우고, 잘 반기지 않으면 줄여요. LED 색, 소리, 도는 방향과 시간은 내 로봇답게 바꿔도 돼요. 도전: ‘돌기’ 자리에 미션 2의 ‘만일~아니면’을 넣으면 따라오며 반기는 로봇이 돼요.",
    robot: true,
  },
  {
    id: "pet-free",
    title: "탐구 · 짝의 로봇 써 보고 고치기",
    goal: "짝의 반려 로봇을 써 보고 한마디를 들은 뒤, 내 로봇을 고치거나 새 반응을 더해 보세요. 정해진 답은 없어요.",
    hint: "짝의 한마디 중 한 가지를 골라 고쳐요. 세 갈래 판단도 좋아요.",
    steps: [
      "`when_run_button_click: 시작하기 버튼을 클릭했을 때` → `repeat_inf: 계속 반복하기`",
      "`if_else: 만일 참(이)라면 아니면`에 `boolean_and_or: 참 그리고 참`",
      "앞 참에 `boolean_basic_operator: 왼쪽 근접 센서 < 20`",
      "뒤 참에 `boolean_basic_operator: 오른쪽 근접 센서 < 20`",
      "위 칸 `hamsterlite_stop: 정지하기`, 아래 칸에 미션 2의 ‘만일~아니면’",
    ],
    tip: "‘<’ 앞 칸에는 `hamsterlite_value: 왼쪽 근접 센서`를 넣어요.",
    failure: "시작 블록 아래에 ‘하드웨어’ 꾸러미의 블록을 하나 이상 붙여 주세요.",
    experiment: "짝과 로봇을 바꿔 써 보고 ‘이럴 때 이렇게 움직이면 좋겠다’를 한 가지씩 말해 주세요. 들은 말대로 기준값이나 반응을 고쳐 보세요. 실행 제한은 120초예요.",
    optional: true,
    explore: true,
    robot: true,
  },
  { id: "brick-bounce", title: "도전 · 벽돌에서도 튕기는 공", goal: "공이 벽돌1·벽돌2·벽돌3에 닿았을 때도 방향을 회전해 통통 튕기며 깨게 만들어요.", hint: "공의 `repeat_inf: 계속 반복하기` 안에 벽돌에 닿을 때 회전을 더해요.", steps: ["공의 반복 안에 `_if: 만일 참(이)라면`과 `reach_something: 마우스포인터에 닿았는가?`(▾를 벽돌1로)", "그 안에 `direction_relative: 180° 회전하기`를 넣어 벽돌에서 튕기게 해요", "아래에 벽돌2·벽돌3에 닿았을 때 180° 회전하는 만일도 더해요"], tip: "90°나 180° 회전 모두 벽돌에서 튕길 수 있어요.", failure: "공이 벽돌1·벽돌2·벽돌3에 닿았을 때도 이동 방향을 회전해 튕기도록 공의 반복 안에 조건을 넣어 주세요.", experiment: "시작하기를 누르고 공을 클릭해 공이 벽돌1·벽돌2·벽돌3을 깰 때마다 방향을 바꿔 튕겨 나오는지 확인해 보세요.", optional: true, objects: true, functions: true },
];

// A hint string split into plain text and `{ type, text }` block chips.
export type HintPart = string | { type: string; text: string };
const CHIP = /`([A-Za-z_]+): ([^`]+)`/;
export const hintParts = (text: string): HintPart[] => text.split(CHIP).flatMap<HintPart>((part, i, all) => i % 3 === 1 ? [{ type: part, text: all[i + 1] }] : i % 3 === 2 || !part ? [] : [part]);
export const hintPlain = (text: string) => text.replace(new RegExp(CHIP, "g"), "$2");

// `active` missions are shown and can be checked. `retired` ones only keep old saved work readable.
const LESSON_MISSIONS: Readonly<Record<string, { active: readonly string[]; retired?: readonly string[] }>> = {
  // The average calculator moved to conditionals; earlier average work stays readable here.
  "programming-13": { active: ["name", "multiply", "move", "keys", "change"], retired: ["average"] },
  // The escape-room challenge was replaced by the ride check; earlier escape work stays readable.
  conditionals: { active: ["average", "pass", "freethrow", "ride"], retired: ["escape"] },
  loops: { active: ["square", "polygon", "tree", "safe"] },
  functions: { active: ["cat-walk", "windows", "fix-shapes", "flower"] },
  "brick-breaker": { active: ["paddle", "ball", "brick", "brick-bounce"] },
  "hamster-robot": { active: ["robot-go", "robot-signal", "robot-sensor", "robot-free"] },
  "hamster-board": { active: ["board-path", "board-avoid", "board-music", "board-free"] },
  "hamster-line": { active: ["line-measure", "line-treasure", "line-diy", "line-free"] },
  "hamster-pet": { active: ["pet-measure", "pet-follow", "pet-character", "pet-free"] },
};
// These lessons start without the dog: every object is equal and students pick from the Entry library.
const FREE_MISSIONS: ReadonlySet<string> = new Set([...LESSON_MISSIONS.conditionals.active, ...LESSON_MISSIONS.conditionals.retired!, ...LESSON_MISSIONS.loops.active, ...LESSON_MISSIONS.functions.active, ...LESSON_MISSIONS["brick-breaker"].active, ...LESSON_MISSIONS["hamster-robot"].active, ...LESSON_MISSIONS["hamster-board"].active, ...LESSON_MISSIONS["hamster-line"].active, ...LESSON_MISSIONS["hamster-pet"].active]);
export const isFreeMission = (id: string) => FREE_MISSIONS.has(id);
// Starter objects the mission needs; they cannot be deleted.
const BRICK_OBJECTS = ["paddle", "ball", "brick1", "brick2", "brick3", "youwin"] as const;
export const LOCKED_OBJECTS: Readonly<Record<string, readonly string[]>> = { tree: ["can", "tree"], paddle: BRICK_OBJECTS, ball: BRICK_OBJECTS, brick: BRICK_OBJECTS, "brick-bounce": BRICK_OBJECTS };
export const missionById = (id: string) => PROGRAMMING_MISSIONS.find((m) => m.id === id);
export const missionsFor = (lessonId: string) => (LESSON_MISSIONS[lessonId]?.active ?? []).map((id) => missionById(id)!);
export const requiredMissionsFor = (lessonId: string) => missionsFor(lessonId).filter((m) => !m.optional);
export const isLessonMission = (lessonId: string, id: string) => !!LESSON_MISSIONS[lessonId]?.active.includes(id);
export const isKnownLessonMission = (lessonId: string, id: string) => isLessonMission(lessonId, id) || !!LESSON_MISSIONS[lessonId]?.retired?.includes(id);
export const knownMissionCount = (lessonId: string) => (LESSON_MISSIONS[lessonId]?.active.length ?? 0) + (LESSON_MISSIONS[lessonId]?.retired?.length ?? 0);
export type EntryNode = { id?: string; type: string; params: unknown[]; statements?: EntryNode[][]; x?: number; y?: number };
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

// An object added from the sprite list or a starter project. The dog (`entrybot`) is fixed.
// `picture` is the shown shape's index; it is left out for the first shape so older keys stay the same.
export type AddedObject = {
  id: string; name: string; sprite: string; rotateMethod: "free" | "vertical" | "none";
  entity: { x: number; y: number; scaleX: number; scaleY: number; rotation: number; direction: number; visible: boolean };
  threads: EntryNode[][];
  picture?: number;
};

// Shape ids are rebuilt from the object id: the first is `<id>-pic` as before, then `<id>-pic2`, ….
export const pictureId = (objectId: string, index: number) => index ? `${objectId}-pic${index + 1}` : `${objectId}-pic`;

export function entryObjectModel(added: AddedObject): Record<string, unknown> {
  const sprite = TRUSTED_SPRITES.find((item) => item.id === added.sprite)!;
  const shapes = spritePictures(sprite), several = shapes.length > 1;
  const pictures = shapes.map((shape, i) => ({ id: pictureId(added.id, i), name: several ? `${sprite.name}_${i + 1}` : sprite.name, imageType: shape.file.endsWith(".png") ? "png" : "svg", fileurl: shape.file, thumbUrl: shape.file, dimension: { width: shape.width, height: shape.height } }));
  const shown = shapes[added.picture ?? 0];
  return {
    id: added.id, name: added.name, script: added.threads, objectType: "sprite", rotateMethod: added.rotateMethod, scene: "scene1",
    selectedPictureId: pictures[added.picture ?? 0].id, lock: false, sprite: { sounds: [], pictures },
    entity: { ...added.entity, regX: shown.width / 2, regY: shown.height / 2, width: shown.width, height: shown.height },
  };
}

// A new object from the sprite list, placed to the right of the dog and spread out.
// Dog-free lessons pick from the Entry library: objects get a similar size and backgrounds fill the stage.
export function newAddedObject(spriteId: string, existing: number, free = false): AddedObject | null {
  const sprite = free ? LIBRARY_SPRITES.find((item) => item.id === spriteId) : ENTRY_SPRITES.find((item) => item.id === spriteId);
  if (!sprite) return null;
  const id = `obj-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const background = "category" in sprite && sprite.category === "background";
  const scale = !free ? 0.5 : background ? Math.max(480 / sprite.width, 270 / sprite.height) : Math.min(1, 120 / Math.max(sprite.width, sprite.height));
  const size = Math.round(scale * 1000) / 1000;
  return { id, name: sprite.name, sprite: sprite.id, rotateMethod: "free", threads: [],
    entity: { x: background ? 0 : (free ? -120 : 100) + (existing % 3) * (free ? 120 : 50), y: background ? 0 : 60 - Math.floor(existing / 3) * 80, scaleX: size, scaleY: size, rotation: 0, direction: 90, visible: true } };
}

const placed = (id: string, sprite: string, name: string, entity: Partial<AddedObject["entity"]>): AddedObject => ({ id, name, sprite, rotateMethod: "free", threads: [], entity: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0, direction: 90, visible: true, ...entity } });
// A mission's first project: the dog, the Entrybot for dog-free lessons, or the tree mission's
// watering can, growing tree and soil.
export function missionStarter(missionId: string): string {
  if (missionId === "tree") return buildProgrammingProject(undefined, [
    placed("can", "watering-can", "물뿌리개", { x: -150, y: 0, scaleX: 0.32, scaleY: 0.32 }),
    placed("tree", "tree-growth", "나무", { x: 110, y: -10, scaleX: 0.8, scaleY: 0.8 }),
    placed("soil", "soil", "흙", { scaleX: 0.5, scaleY: 0.5 }),
  ], -1, true);
  if (missionId === "cat-walk") return buildProgrammingProject(undefined, [placed("cat", CAT_SPRITE, "고양이", { scaleX: 0.5, scaleY: 0.5 })], -1);
  // Jeongho's shapes (textbook p.133) with two bugs: the pentagon turns 90° and the hexagon is never called.
  if (missionId === "fix-shapes") return buildProgrammingProject(undefined, [{ ...placed("bot", ENTRYBOT_SPRITE, "엔트리봇", { x: -200, scaleX: 0.3, scaleY: 0.3 }), threads: [[{ ...starterBlock("when_run_button_click", null), x: 40, y: 50 }, starterBlock("func_fsq1", null), starterBlock("move_x", starterNumber(130), null), starterBlock("func_fpe1", null), starterBlock("move_x", starterNumber(130), null)]] }], -1, false, [], [
    { id: "fsq1", name: "사각형 그리기", body: polygonBody(4, 90) }, { id: "fpe1", name: "오각형 그리기", body: polygonBody(5, 90) }, { id: "fhx1", name: "육각형 그리기", body: polygonBody(6, 60) },
  ]);
  if (BRICK_STARTERS[missionId]) return BRICK_STARTERS[missionId]();
  if (isFreeMission(missionId)) return buildProgrammingProject(undefined, [placed("bot", ENTRYBOT_SPRITE, "엔트리봇", { scaleX: 0.4, scaleY: 0.4 })], -1);
  return buildProgrammingProject();
}

// Where each object of a serialized project stands; the workspace's stage reset puts them back there.
export const objectPlaces = (project: string) => (JSON.parse(project) as { objects: { id: string; entity: { x: number; y: number } }[] }).objects.map(({ id, entity }) => ({ id, x: entity.x, y: entity.y }));

const starterBlock = (type: string, ...params: unknown[]): EntryNode => ({ type, params });
const starterNumber = (value: number, type = "number") => starterBlock(type, String(value));
// Pen down, `sides` sides of 50 turning `turn`° each, pen up.
const polygonBody = (sides: number, turn: number): EntryNode[] => [starterBlock("start_drawing", null), { ...starterBlock("repeat_basic", starterNumber(sides), null), statements: [[starterBlock("move_direction", starterNumber(50), null), starterBlock("direction_relative", starterNumber(turn, "angle"), null)]] }, starterBlock("stop_drawing", null)];
const SCORE_VARIABLE: StudentVariable = { id: "score", name: "점수", value: 0, visible: true, x: -210, y: -112, object: null };
const brickPaddle = (threads: EntryNode[][] = []) => ({ ...placed("paddle", "paddle", "막대", { x: 0, y: -115, scaleX: 0.75, scaleY: 0.75 }), threads });
const brickBall = (threads: EntryNode[][] = []) => ({ ...placed("ball", "ball", "공", { x: -19, y: -38, scaleX: 0.3, scaleY: 0.3, direction: 160 }), threads });
const brickItem = (n: 1 | 2 | 3, threads: EntryNode[][] = []) => ({ ...placed(`brick${n}`, "brick", `벽돌${n}`, { x: (n - 2) * 130, y: 90, scaleX: 0.85, scaleY: 0.85 }), threads });
// The win picture judges the win: a hidden brick's speech bubble would not show, and the picture stays until 정지하기.
const brickYouWin = (winAt?: number) => ({ ...placed("youwin", "you-win", "You win!", { scaleX: 0.8, scaleY: 0.8, visible: false }), threads: winAt === undefined ? [] : [[{ ...starterBlock("when_run_button_click", null), x: 40, y: 50 }, { ...starterBlock("repeat_inf", null, null), statements: [[{ ...starterBlock("_if", starterBlock("boolean_basic_operator", starterBlock("get_variable", "score"), "EQUAL", starterNumber(winAt)), null), statements: [[starterBlock("show", null), starterBlock("stop_object", "all", null)]] }]] }]] });
// The reflection is nested and hard to read, so students call it by name, as in the functions lesson.
const PADDLE_BOUNCE: ProgramFunction = { id: "pbounce", name: "막대에서 튕기기", body: [starterBlock("rotate_absolute", starterBlock("calc_basic", starterNumber(180), "MINUS", starterBlock("coordinate_object", null, "ball", null, "rotation")), null), starterBlock("rotate_relative", starterBlock("calc_rand", null, starterNumber(-30), null, starterNumber(30), null), null)] };
const paddleStarterThread = (): EntryNode[] => [{ ...starterBlock("when_run_button_click", null), x: 40, y: 50 }, { ...starterBlock("repeat_inf", null, null), statements: [[starterBlock("locate_x", starterBlock("coordinate_mouse", null, "x", null), null)]] }];
const ballStarterThread = (): EntryNode[] => [{ ...starterBlock("when_object_click", null), x: 40, y: 50 }, { ...starterBlock("repeat_inf", null, null), statements: [[starterBlock("move_direction", starterNumber(4), null), starterBlock("bounce_wall", null), { ...starterBlock("_if", starterBlock("reach_something", null, "paddle", null), null), statements: [[starterBlock("func_pbounce", null)]] }, { ...starterBlock("_if", starterBlock("reach_something", null, "wall_down", null), null), statements: [[starterBlock("stop_object", "all", null)]] }]] }];
const brickStarterThread = (delay = false): EntryNode[] => [{ ...starterBlock("when_run_button_click", null), x: 40, y: 50 }, { ...starterBlock("repeat_inf", null, null), statements: [[{ ...starterBlock("_if", starterBlock("reach_something", null, "ball", null), null), statements: [[...(delay ? [starterBlock("wait_second", starterNumber(0.05), null)] : []), starterBlock("change_variable", "score", starterNumber(1), null), starterBlock("hide", null)]] }]] }];
const BRICK_STARTERS: Readonly<Record<string, () => string>> = {
  paddle: () => buildProgrammingProject(undefined, [brickPaddle(), brickBall(), brickItem(1), brickItem(2), brickItem(3), brickYouWin()], -1, false, [SCORE_VARIABLE]),
  ball: () => buildProgrammingProject(undefined, [brickBall(), brickPaddle([paddleStarterThread()]), brickItem(1), brickItem(2), brickItem(3), brickYouWin()], -1, false, [SCORE_VARIABLE], [PADDLE_BOUNCE]),
  brick: () => buildProgrammingProject(undefined, [brickItem(1), brickItem(2, [brickStarterThread()]), brickItem(3, [brickStarterThread()]), brickBall([ballStarterThread()]), brickPaddle([paddleStarterThread()]), brickYouWin(99)], -1, false, [SCORE_VARIABLE], [PADDLE_BOUNCE]),
  "brick-bounce": () => buildProgrammingProject(undefined, [brickBall([ballStarterThread()]), brickItem(1, [brickStarterThread(true)]), brickItem(2, [brickStarterThread(true)]), brickItem(3, [brickStarterThread(true)]), brickPaddle([paddleStarterThread()]), brickYouWin(3)], -1, false, [SCORE_VARIABLE], [PADDLE_BOUNCE]),
};

// Same per-mission limit the server enforces on the normalized project.
export const MAX_PROJECT_BYTES = 32_768;
// Raw EntryJS exports carry ~600 bytes of metadata per block; the request schema accepts this much.
export const MAX_RAW_PROJECT_CHARS = 250_000;
const projectBytes = (project: unknown) => new TextEncoder().encode(JSON.stringify(project)).length;

// The tree mission's ‘클릭 수’ variable, shown on the stage.
export const COUNTER = { id: "cs-clicks", name: "클릭 수" } as const;
// The lesson's own variables: rebuilt on every save, so students cannot delete or rename them.
export const LESSON_VARIABLES: readonly string[] = ["cs-A", "cs-B", COUNTER.id];
// A variable a student made in the attribute tab. `object` is the owner of an ‘이 오브젝트에서 사용’ variable.
export type StudentVariable = { id: string; name: string; value: string | number; visible: boolean; x: number; y: number; object: string | null };
export const MAX_STUDENT_VARIABLES = 10;
// A plain Entry function (no parameters, return value or local variables). Entry keeps the body
// inside the definition block (`function_create.statements[0]`) and calls it as `func_<id>`.
export type ProgramFunction = { id: string; name: string; body: EntryNode[] };
export const MAX_FUNCTIONS = 10;
export const functionCallId = (type: string): string | null => /^func_([\w-]{1,30})$/.exec(type)?.[1] ?? null;
// Entry 4.0.23 `Entry.Utils.isNumber`.
export const entryNumeric = (v: unknown) => typeof v === "number" || typeof v === "string" && /^-?\d+\.?\d*(?:[eE][+-]?\d+)?$/.test(v);
// A variable's value as Entry keeps it after loading (`Entry.parseNumber`): numeric text becomes a number unless it
// starts with 0 (‘007’), and an empty value is 0. Saving it that way keeps a reload from changing the key.
const loadedValue = (v: string | number) => typeof v === "number" ? v : !v ? 0 : entryNumeric(v) && v[0] !== "0" ? Number(v) : v;
// A block can name a variable the project lacks: Entry keeps blocks whose variable was deleted (‘대상 없음’).
const variableId = (v: unknown): v is string => typeof v === "string" && /^[\w-]{1,30}$/.test(v);

// Entry places variable boxes from the stage centre with y growing downward: A·B and 클릭 수 sit top-left, clear of the
// answer box that opens along the bottom while a question waits.
export function buildProgrammingProject(threads?: EntryNode[][], added: AddedObject[] = [], mainIndex = 0, counter = false, variables: readonly StudentVariable[] = [], functions: readonly ProgramFunction[] = []): string {
  const p = JSON.parse(buildNameProject());
  if (functions.length) p.functions = functions.map((f) => ({ id: f.id, type: "normal", localVariables: [], useLocalVariables: false, content: JSON.stringify([[{ type: "function_create", x: 50, y: 30, params: [{ type: "function_field_label", params: [f.name, null] }, null], statements: [f.body] }]]) }));
  p.variables.push(...["A", "B"].map((name, i) => ({ id: `cs-${name}`, name, variableType: "variable", value: 0, visible: false, x: -210, y: -112 + i * 30, object: null, isCloud: false, isRealTime: false })));
  if (counter) p.variables.push({ id: COUNTER.id, name: COUNTER.name, variableType: "variable", value: 0, visible: true, x: -210, y: -112, object: null, isCloud: false, isRealTime: false });
  p.variables.push(...variables.map((v) => ({ ...v, variableType: "variable", isCloud: false, isRealTime: false })));
  if (threads) p.objects[0].script = threads;
  // Entry lists objects front to back; added objects keep their saved order around the dog.
  // A negative mainIndex is a dog-free project.
  if (mainIndex < 0) p.objects = added.map(entryObjectModel);
  else if (added.length) p.objects.splice(0, 1, ...added.slice(0, mainIndex).map(entryObjectModel), p.objects[0], ...added.slice(mainIndex).map(entryObjectModel));
  return JSON.stringify(p);
}

// The editor's media, objects and variables are fixed. Preserve incomplete
// literal inputs here; validity for execution is checked separately below.
// `key` compares whole saved works (validation/submission).
export function parseProgrammingProject(raw: unknown): { project: Record<string, unknown>; key: string; bytes: number; threads: EntryNode[][]; order: string[]; added: AddedObject[]; mainIndex: number; free: boolean; variables: StudentVariable[]; functions: ProgramFunction[] } | null {
  if (typeof raw !== "string" || raw.length > MAX_RAW_PROJECT_CHARS) return null;
  try {
    const p = JSON.parse(raw);
    if (!object(p) || !Array.isArray(p.objects) || p.objects.length < 1 || p.objects.length > MAX_FREE_OBJECTS || !p.objects.every(object)) return null;
    const shownFile = (o: Record<string, unknown>) => {
      const pictures = object(o.sprite) && Array.isArray(o.sprite.pictures) ? o.sprite.pictures.filter(object) : [];
      return (pictures.find((pic) => pic.id === o.selectedPictureId) ?? pictures[0])?.fileurl;
    };
    // A single object is the dog, as before objects could be added, unless it shows a trusted
    // sprite. Otherwise find the dog by id; a project without it is dog-free (mainIndex -1).
    const only = p.objects[0] as Record<string, unknown>;
    const single = p.objects.length === 1 && only.id !== "entrybot" && !TRUSTED_SPRITES.some((item) => spritePictures(item).some((shape) => shape.file === shownFile(only)));
    const mainIndex = single ? 0 : p.objects.findIndex((o: Record<string, unknown>) => o.id === "entrybot");
    if ((mainIndex >= 0 && p.objects.length > 1 + MAX_ADDED_OBJECTS) || p.objects.filter((o: Record<string, unknown>) => o.id === "entrybot").length > 1) return null;
    let count = 0;
    const reporters = ["text", "number", "angle", "get_canvas_input_value", "get_variable", "combine_something", "calc_basic"];
    const fail = (): never => { throw Error(); };
    const num = (v: unknown, min: number, max: number, fallback: number) => typeof v === "number" && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;
    // Variables students made; 대답·초시계 have other types. Cloud, real-time and slider settings are dropped (the editor hides them).
    const variables: StudentVariable[] = (Array.isArray(p.variables) ? p.variables : []).filter((v: unknown) => object(v) && ["variable", "slide"].includes(String(v.variableType)) && !LESSON_VARIABLES.includes(String(v.id))).map((v: Record<string, unknown>) => {
      // Entry allows 10 characters but numbers a copied name past that (`이름1`).
      const name = typeof v.name === "string" ? v.name.trim().slice(0, 20).trim() : "";
      const value = typeof v.value === "number" && Number.isFinite(v.value) || typeof v.value === "string" && v.value.length <= 180 ? loadedValue(v.value) : fail();
      // Text like ‘1e309’ loads as Infinity, which a saved project cannot hold.
      if (!variableId(v.id) || !name || (v.object != null && typeof v.object !== "string") || !Number.isFinite(typeof value === "number" ? value : 0)) throw Error();
      return { id: v.id, name, value, visible: v.visible !== false, x: num(v.x, -1000, 1000, 0), y: num(v.y, -1000, 1000, 0), object: typeof v.object === "string" ? v.object : null };
    });
    // The editor stops the add panel at MAX_STUDENT_VARIABLES, but copying an object copies its own variables, so the
    // count is left to MAX_PROJECT_BYTES, which tells the student to trim the work. Names are not checked: blocks use ids.
    if (new Set(variables.map((v) => v.id)).size < variables.length) return null;
    const rawFunctions: unknown[] = Array.isArray(p.functions) ? p.functions : [];
    if (rawFunctions.length > MAX_FUNCTIONS) return null;
    // Entry keeps functions in a plain object, so an id like __proto__ would not survive its own export,
    // and its editor strips a leading func_ from ids, so func_a would open a.
    const functionId = (v: unknown): v is string => variableId(v) && !(v in Object.prototype) && !v.startsWith("func_");
    const declared = new Set(rawFunctions.map((f) => object(f) && functionId(f.id) ? f.id : ""));
    // Entry drops a call whose function is gone (on delete and on load); dropping it here keeps reloads stable.
    const dangling = (n: unknown) => object(n) && typeof n.type === "string" && functionCallId(n.type) !== null && !declared.has(functionCallId(n.type)!);
    const live = (list: unknown[]) => list.filter((n) => !dangling(n));
    // The original blocks must match their own branch. Letting a malformed one fall
    // through to the generic rule would hand the interpreter and teacher view a shape they cannot read.
    const legacy = new Set([...reporters, "when_run_button_click", "when_some_key_pressed", "ask_and_wait", "set_variable", "move_direction", "direction_absolute", "dialog_time"]);
    function clean(value: unknown, expression = false, depth = 0): EntryNode {
      if (!object(value) || typeof value.type !== "string" || !Array.isArray(value.params) || ++count > 240 || depth > 8) throw Error();
      const { type, params } = value;
      const expr = (v: unknown) => clean(v, true, depth + 1);
      let next: unknown[];
      let statements: EntryNode[][] | undefined;
      if (expression && ["text", "number", "angle"].includes(type) && ["string", "number"].includes(typeof params[0]) && String(params[0]).length <= 180) next = [params[0]];
      else if (expression && type === "get_canvas_input_value") next = [null];
      else if (expression && type === "get_variable" && variableId(params[0])) next = [params[0]];
      else if (expression && type === "combine_something") next = [null, expr(params[1]), null, expr(params[3]), null];
      else if (expression && type === "calc_basic" && ["PLUS", "MINUS", "MULTI", "DIVIDE"].includes(String(params[1]))) next = [expr(params[0]), params[1], expr(params[2])];
      else if (!expression && type === "when_run_button_click") next = [null];
      else if (!expression && type === "when_some_key_pressed" && /^\d{1,3}$/.test(String(params[1])) && Number(params[1]) <= 255) next = [null, String(params[1])];
      else if (!expression && type === "ask_and_wait") next = [expr(params[0]), null];
      else if (!expression && type === "set_variable" && variableId(params[0])) next = [params[0], expr(params[1]), null];
      else if (!expression && ["move_direction", "direction_absolute"].includes(type)) next = [expr(params[0]), null];
      else if (!expression && type === "dialog_time" && ["speak", "think"].includes(String(params[2]))) next = [expr(params[0]), expr(params[1]), params[2], null];
      else if (!expression && declared.has(functionCallId(type) ?? "") && params.length <= 1 && params[0] == null) next = [null];
      // The branches above keep the original lesson blocks' saved shape and keys.
      // Other palette blocks keep their native params; only containers keep statements.
      else if (!legacy.has(type) && (PALETTE_BLOCKS.has(type) || VALUE_BLOCKS.has(type)) && params.length <= 8) {
        next = params.map((v) => v === null || v === undefined ? null : object(v) ? expr(v) : (typeof v === "string" && v.length <= 180) || (typeof v === "number" && Number.isFinite(v)) ? v : fail());
        const lists = CONTAINER_BLOCKS[type];
        if (lists) {
          const inner = value.statements ?? Array.from({ length: lists }, () => []);
          if (!Array.isArray(inner) || inner.length !== lists) throw Error();
          statements = inner.map((t: unknown) => { if (!Array.isArray(t) || t.length > 40) throw Error(); return live(t).map((n) => clean(n, object(n) && reporters.includes(String(n.type)), depth + 1)); });
        }
      }
      else throw Error();
      return { type, params: next, ...(statements ? { statements } : {}), ...(typeof value.id === "string" && /^[\w-]{1,80}$/.test(value.id) ? { id: value.id } : {}), ...(typeof value.x === "number" && Number.isFinite(value.x) ? { x: Math.max(-2000, Math.min(2000, value.x)) } : {}), ...(typeof value.y === "number" && Number.isFinite(value.y) ? { y: Math.max(-2000, Math.min(2000, value.y)) } : {}) };
    }
    const scriptOf = (o: Record<string, unknown>): EntryNode[][] => {
      const script = typeof o.script === "string" ? JSON.parse(o.script) : o.script ?? [];
      if (!Array.isArray(script) || script.length > 16) throw Error();
      // A line that held only dropped calls goes too, as in Entry.
      return script.filter((t: unknown) => !Array.isArray(t) || !t.length || live(t).length).map((t: unknown) => { if (!Array.isArray(t) || t.length > 40) throw Error(); return live(t).map((n) => clean(n, object(n) && reporters.includes(String(n.type)))); });
    };
    // Only plain functions: a ‘값 반환’ type, parameter fields or local variables are refused.
    const functions: ProgramFunction[] = rawFunctions.map((f) => {
      if (!object(f) || !functionId(f.id) || f.type !== "normal" || f.useLocalVariables === true || (Array.isArray(f.localVariables) && f.localVariables.length)) throw Error();
      const content = typeof f.content === "string" ? JSON.parse(f.content) : f.content;
      const head = Array.isArray(content) && Array.isArray(content[0]) ? content[0][0] : null;
      if (!object(head) || head.type !== "function_create" || !Array.isArray(head.params)) throw Error();
      let name = "", label: unknown = head.params[0];
      for (let i = 0; label != null; i++, label = (label as Record<string, unknown[]>).params[1]) {
        if (i > 10 || !object(label) || label.type !== "function_field_label" || !Array.isArray(label.params) || typeof label.params[0] !== "string") throw Error();
        name = `${name} ${label.params[0]}`;
      }
      // An emptied name label reads as Entry's default name instead of refusing the work.
      name = name.trim().slice(0, 20).trim() || "함수";
      const body = Array.isArray(head.statements) ? head.statements[0] ?? [] : [];
      if (!Array.isArray(body) || body.length > 40) throw Error();
      return { id: f.id, name, body: live(body).map((n) => clean(n, object(n) && reporters.includes(String(n.type)))) };
    });
    if (declared.size < functions.length) return null;
    const threads = mainIndex < 0 ? [] : scriptOf(p.objects[mainIndex]);
    const ids = new Set<string>();
    // Entry flips scaleX negative for vertical rotation; keep the sign and limit the size.
    const scale = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v !== 0 ? Math.sign(v) * Math.max(0.05, Math.min(5, Math.abs(v))) : 0.5;
    const added: AddedObject[] = p.objects.filter((_: unknown, i: number) => i !== mainIndex).map((o: Record<string, unknown>) => {
      if (typeof o.id !== "string" || !/^[\w-]{1,30}$/.test(o.id) || o.id === "entrybot" || ids.has(o.id)) throw Error();
      ids.add(o.id);
      const pictures = object(o.sprite) && Array.isArray(o.sprite.pictures) ? o.sprite.pictures.filter(object) : [];
      const picture = pictures.find((pic) => pic.id === o.selectedPictureId) ?? pictures[0];
      // Pictures are rebuilt from the trusted sprite list; no other image can be saved, and
      // every listed picture must belong to the same sprite.
      const sprite = TRUSTED_SPRITES.find((item) => spritePictures(item).some((shape) => shape.file === picture?.fileurl));
      // Entry's picture tab can duplicate a shape; keep each shape once.
      if (sprite) pictures.splice(0, pictures.length, ...pictures.filter((pic, i) => pictures.findIndex((other) => other.fileurl === pic.fileurl) === i));
      const files = sprite ? spritePictures(sprite).map((shape) => shape.file) : [];
      if (!sprite || pictures.length > files.length || !pictures.every((pic) => files.includes(String(pic.fileurl)))) throw Error();
      const shown = files.indexOf(String(picture!.fileurl));
      const e = object(o.entity) ? o.entity : {};
      return {
        id: o.id, name: typeof o.name === "string" && o.name.trim() ? o.name.trim().slice(0, 20).trim() : sprite.name, sprite: sprite.id,
        rotateMethod: o.rotateMethod === "vertical" || o.rotateMethod === "none" ? o.rotateMethod : "free",
        entity: { x: num(e.x, -1000, 1000, 0), y: num(e.y, -1000, 1000, 0), scaleX: scale(e.scaleX), scaleY: scale(e.scaleY), rotation: num(e.rotation, -3600, 3600, 0), direction: num(e.direction, -3600, 3600, 90), visible: e.visible !== false },
        threads: scriptOf(o),
        ...(shown ? { picture: shown } : {}),
      };
    });
    const semantic = (n: EntryNode): unknown => ({ type: n.type, params: n.params.map((v) => object(v) && typeof v.type === "string" ? semantic(v as EntryNode) : v), ...(n.statements ? { statements: n.statements.map((t) => t.map(semantic)) } : {}) });
    const flat = (t: EntryNode[]): string[] => t.flatMap((n) => [n.type, ...(n.statements ?? []).flatMap(flat)]);
    const code = (list: EntryNode[][]) => list.map((t) => t.map(semantic));
    // The click counter exists only in projects that started with it (the tree mission).
    const counter = Array.isArray(p.variables) && p.variables.some((v: unknown) => object(v) && v.id === COUNTER.id);
    if (ids.has("paddle") && !variables.some((v) => v.id === SCORE_VARIABLE.id)) variables.push(SCORE_VARIABLE);
    // An ‘이 오브젝트에서 사용’ variable belongs to an object in this project; the dog is always rebuilt as `entrybot`.
    if (variables.some((v) => v.object !== null && !(v.object === "entrybot" && mainIndex >= 0) && !ids.has(v.object))) return null;
    const project = JSON.parse(buildProgrammingProject(threads, added, mainIndex, counter, variables, functions));
    const free = mainIndex < 0;
    // Entry lists new variables first, so the key sorts them to stay the same after a reload.
    const sorted = [...variables].sort((a, b) => a.id < b.id ? -1 : 1);
    // Functions join the key only when the work has some, so works without them keep their key.
    // A project with only the dog's code keeps the plain code key (a dog-free project always has added objects).
    const functionKey = [...functions].sort((a, b) => a.id < b.id ? -1 : 1).map((f) => ({ id: f.id, name: f.name, body: f.body.map(semantic) }));
    const key = added.length || variables.length || functions.length ? JSON.stringify({ main: code(threads), mainIndex, added: added.map((o) => ({ ...o, threads: code(o.threads) })), ...(counter ? { counter } : {}), ...(variables.length ? { variables: sorted } : {}), ...(functions.length ? { functions: functionKey } : {}) }) : JSON.stringify(code(threads));
    return { project, threads, added, mainIndex, free, variables, functions, order: [...threads, ...added.flatMap((o) => o.threads)].flatMap(flat), key, bytes: projectBytes(project) };
  } catch { return null; }
}

export function programmingProjectMatches(a: unknown, b: unknown) {
  const current = parseProgrammingProject(a), saved = parseProgrammingProject(b);
  return !!current && !!saved && current.key === saved.key;
}

const BLOCK_CATEGORY: Readonly<Record<string, string>> = Object.fromEntries([
  ...ENTRY_PALETTE.flatMap((group) => group.blocks.map((block) => [block, group.category])),
  ...ROBOT_PALETTE.blocks.slice(1).map((block) => [block, ROBOT_PALETTE.category]),
]);
export const entryBlockCategory = (type: string): string => BLOCK_CATEGORY[type] ?? (VALUE_BLOCKS.has(type) ? "calc" : "flow");

const DROPDOWN_LABELS: Readonly<Record<string, string>> = {
  color: "색깔", brightness: "밝기", transparency: "투명도",
  WIDTH: "가로", HEIGHT: "세로", width: "가로", height: "세로",
  speak: "말하기", think: "생각하기",
  START: "시작", STOP: "정지", RESET: "초기화", SHOW: "보이기", HIDE: "숨기기",
  self: "자신", entrybot: "강아지", mouse: "마우스 포인터", wall: "벽", wall_up: "위쪽 벽", wall_down: "아래쪽 벽", wall_right: "오른쪽 벽", wall_left: "왼쪽 벽", edge: "화면 끝", all: "모든 코드",
  thisThread: "이 코드", thisOnly: "자신의 코드", otherThread: "자신의 다른 코드", other_objects: "다른 오브젝트의 코드",
  paddle: "막대", ball: "공", brick1: "벽돌1", brick2: "벽돌2", brick3: "벽돌3",
  FRONT: "맨 앞", FORWARD: "앞으로", BACKWARD: "뒤로", BACK: "맨 뒤",
  QUOTIENT: "몫", MOD: "나머지",
  square: "제곱", root: "제곱근", sin: "사인", cos: "코사인", tan: "탄젠트", abs: "절댓값", floor: "버림", ceil: "올림", round: "반올림",
  toUpperCase: "대문자", toLowerCase: "소문자", toUpper: "대문자", toLower: "소문자",
  YEAR: "연도", MONTH: "월", DAY: "일", HOUR: "시", MINUTE: "분", SECOND: "초",
  number: "숫자", string: "문자", en: "영문", ko: "한글",
};
export const KEY_LABELS: Readonly<Record<string, string>> = { "37": "왼쪽", "38": "위쪽", "39": "오른쪽", "40": "아래쪽", "32": "스페이스", "13": "엔터" };
// Hamster-S dropdowns are saved as these codes; the names are the ones Entry shows on the blocks.
const ROBOT_SIDES: Readonly<Record<string, string>> = { LEFT: "왼쪽", RIGHT: "오른쪽", BOTH: "양쪽" };
const LED_COLORS: Readonly<Record<string, string>> = { "4": "빨간색", "6": "노란색", "2": "초록색", "3": "하늘색", "1": "파란색", "5": "자주색", "7": "하얀색" };
const COMPARE_LABELS: Readonly<Record<string, string>> = {
  EQUAL: "=", NOT_EQUAL: "≠", GREATER: ">", LESS: "<", SMALLER: "<", GREATER_OR_EQUAL: "≥", LESS_OR_EQUAL: "≤", SMALLER_OR_EQUAL: "≤",
};
const REPORTER_BLOCKS: ReadonlySet<string> = new Set([
  ...VALUE_BLOCKS,
  ...ENTRY_PALETTE.find((g) => g.category === "judgement")!.blocks,
  ...ENTRY_PALETTE.find((g) => g.category === "calc")!.blocks.filter((b) => !["choose_project_timer_action", "set_visible_project_timer"].includes(b)),
  "get_canvas_input_value", "get_variable", "hamsterlite_hand_found", "hamsterlite_boolean", "hamsterlite_value",
]);
// The other Hamster-S blocks as Entry words them: `%n` is the n-th saved value, shown through that slot's dropdown names.
const ROBOT_ONOFF: Readonly<Record<string, string>> = { OPEN: "열기", CLOSE: "닫기" };
const ROBOT_STATES: Readonly<Record<string, string>> = { TILT_FORWARD: "앞으로 기울임", TILT_BACKWARD: "뒤로 기울임", TILT_LEFT: "왼쪽으로 기울임", TILT_RIGHT: "오른쪽으로 기울임", TILT_FLIP: "거꾸로 뒤집음", TILT_NOT: "기울이지 않음", BATTERY_NORMAL: "배터리 정상", BATTERY_LOW: "배터리 부족", BATTERY_EMPTY: "배터리 없음" };
const ROBOT_SENSORS: Readonly<Record<string, string>> = { leftProximity: "왼쪽 근접 센서", rightProximity: "오른쪽 근접 센서", leftFloor: "왼쪽 바닥 센서", rightFloor: "오른쪽 바닥 센서", accelerationX: "x축 가속도", accelerationY: "y축 가속도", accelerationZ: "z축 가속도", light: "밝기", temperature: "온도", signalStrength: "신호 세기", inputA: "입력 A", inputB: "입력 B" };
const ROBOT_LINES: Readonly<Record<string, string>> = { BLACK: "검은색", WHITE: "하얀색" };
const ROBOT_WAYS: Readonly<Record<string, string>> = { ...ROBOT_SIDES, FRONT: "앞쪽", REAR: "뒤쪽" };
export const ROBOT_NOTES: Readonly<Record<string, string>> = { "4": "도", "5": "도♯(레♭)", "6": "레", "7": "레♯(미♭)", "8": "미", "9": "파", "10": "파♯(솔♭)", "11": "솔", "12": "솔♯(라♭)", "13": "라", "14": "라♯(시♭)", "15": "시" };
const ROBOT_PORTS: Readonly<Record<string, string>> = { A: "A", B: "B", AB: "A와 B" };
const ROBOT_MODES: Readonly<Record<string, string>> = { "0": "아날로그 입력", "1": "디지털 입력", "8": "서보 출력", "9": "PWM 출력", "10": "디지털 출력" };
const ROBOT_TEXT: Readonly<Record<string, readonly [string, ...(Readonly<Record<string, string>> | null)[]]>> = {
  hamsterlite_boolean: ["%1?", ROBOT_STATES], hamsterlite_value: ["%1", ROBOT_SENSORS],
  hamsterlite_turn_once: ["말판 %1으로 한 번 돌기", ROBOT_SIDES],
  hamsterlite_change_both_wheels_by: ["왼쪽 바퀴 %1 오른쪽 바퀴 %2만큼 바꾸기"], hamsterlite_set_both_wheels_to: ["왼쪽 바퀴 %1 오른쪽 바퀴 %2(으)로 정하기"],
  hamsterlite_change_wheel_by: ["%1 바퀴 %2만큼 바꾸기", ROBOT_SIDES], hamsterlite_set_wheel_to: ["%1 바퀴 %2(으)로 정하기", ROBOT_SIDES],
  hamsterlite_follow_line_using: ["%1 선을 %2 바닥 센서로 따라가기", ROBOT_LINES, ROBOT_SIDES], hamsterlite_follow_line_until: ["%1 선을 따라 %2 교차로까지 이동하기", ROBOT_LINES, ROBOT_WAYS],
  hamsterlite_play_note: ["%1 %2 음을 연주하기", ROBOT_NOTES], hamsterlite_play_note_for: ["%1 %2 음을 %3박자 연주하기", ROBOT_NOTES],
  hamsterlite_set_port_to: ["포트 %1를 %2으로 정하기", ROBOT_PORTS, ROBOT_MODES], hamsterlite_change_output_by: ["출력 %1를 %2만큼 바꾸기", ROBOT_PORTS], hamsterlite_set_output_to: ["출력 %1를 %2(으)로 정하기", ROBOT_PORTS],
  hamsterlite_gripper: ["집게 %1", ROBOT_ONOFF],
};

// Student variables are shown by the names in `names` (id → name, from `variableNames`); a deleted one as Entry shows it.
const variableName = (id: string, names: Readonly<Record<string, string>> = {}) => Object.hasOwn(names, id) ? names[id] : id === COUNTER.id ? COUNTER.name : id === SCORE_VARIABLE.id ? SCORE_VARIABLE.name : LESSON_VARIABLES.includes(id) ? id.replace("cs-", "변수 ") : "대상 없음";
export const variableNames = (variables: readonly StudentVariable[]): Record<string, string> => Object.fromEntries(variables.map((v) => [v.id, v.name]));
export const functionNamesOf = (functions: readonly ProgramFunction[]): Record<string, string> => Object.fromEntries(functions.map((f) => [f.id, f.name]));

export function formatEntryNode(node: EntryNode, names: Readonly<Record<string, string>> = {}, functionNames: Readonly<Record<string, string>> = {}): string {
  const keyName = (v: unknown) => v === null || v === undefined ? "( )" : KEY_LABELS[String(v)] ?? `${v}번`;
  const val = (n: EntryNode, index: number): string => {
    const v = n.params[index];
    if (v === null || v === undefined) return "( )";
    if (object(v) && typeof v.type === "string") return expression(v as EntryNode);
    const s = String(v);
    if (s.startsWith("cs-") || s === SCORE_VARIABLE.id || Object.hasOwn(names, s)) return variableName(s, names);
    return DROPDOWN_LABELS[s] ?? s;
  };
  const robotText = (n: EntryNode): string | undefined => {
    const form = ROBOT_TEXT[n.type];
    return form && form[0].replace(/%(\d)/g, (_, slot) => { const labels = (form.slice(1) as (Readonly<Record<string, string>> | null)[])[Number(slot) - 1] ?? {}, saved = String(n.params[Number(slot) - 1]); return Object.hasOwn(labels, saved) ? labels[saved] : val(n, Number(slot) - 1); });
  };
  const expression = (n: EntryNode): string => {
    if (n.type === "get_canvas_input_value") return "대답";
    if (n.type === "get_variable") return n.params[0] ? variableName(String(n.params[0]), names) : "변수 값";
    // Shape ids end in -pic (1st), -pic2, -pic3, …
    if (n.type === "get_pictures") return n.params[0] ? `${Number(/-pic(\d*)$/.exec(String(n.params[0]))?.[1] || 1)}번` : "( )";
    if (n.type === "combine_something") return `${val(n, 1)} + ${val(n, 3)}`;
    if (n.type === "calc_basic") return `(${val(n, 0)} ${({ PLUS: "+", MINUS: "−", MULTI: "×", DIVIDE: "÷" })[n.params[1] as "PLUS"] ?? val(n, 1)} ${val(n, 2)})`;
    if (["text", "number", "angle", "color"].includes(n.type)) return String(n.params[0]);
    if (n.type === "True") return "참";
    if (n.type === "False") return "거짓";
    if (n.type === "boolean_basic_operator") return `(${val(n, 0)} ${COMPARE_LABELS[String(n.params[1])] ?? val(n, 1)} ${val(n, 2)})`;
    if (n.type === "boolean_and_or") return `(${val(n, 0)} ${n.params[1] === "OR" ? "또는" : "그리고"} ${val(n, 2)})`;
    if (n.type === "boolean_not") return `${val(n, 1)}(이)가 아니다`;
    if (n.type === "is_press_some_key") return `${keyName(n.params[0])} 키가 눌러져 있는가?`;
    if (n.type === "reach_something") return `${val(n, 1)}에 닿았는가?`;
    if (n.type === "is_type") return `${val(n, 0)}이(가) ${val(n, 2)}인가?`;
    if (n.type === "calc_rand") return `${val(n, 1)}부터 ${val(n, 3)} 사이의 무작위 수`;
    if (n.type === "coordinate_mouse") return `마우스 ${val(n, 1)} 좌푯값`;
    if (n.type === "coordinate_object") return n.params[1] ? `${val(n, 1)}의 ${val(n, 3)}` : "오브젝트의 좌표·값";
    if (n.type === "quotient_and_mod") return `${val(n, 1)} / ${val(n, 3)}의 ${val(n, 5)}`;
    if (n.type === "calc_operation") return `${val(n, 1)}의 ${val(n, 3)}`;
    if (n.type === "get_date") return `현재 ${val(n, 1)}`;
    if (n.type === "distance_something") return `${val(n, 1)}까지의 거리`;
    if (n.type === "length_of_string") return `${val(n, 1)}의 글자 수`;
    if (n.type === "count_match_string") return `${val(n, 0)}에서 ${val(n, 2)}의 개수`;
    if (n.type === "char_at") return `${val(n, 1)}의 ${val(n, 3)}번째 글자`;
    if (n.type === "substring") return `${val(n, 1)}의 ${val(n, 3)}~${val(n, 5)}번째 글자`;
    if (n.type === "index_of_string") return `${val(n, 1)}에서 ${val(n, 3)}의 위치`;
    if (n.type === "replace_string") return `${val(n, 1)}의 ${val(n, 3)}을(를) ${val(n, 5)}(으)로 바꾸기`;
    if (n.type === "reverse_of_string") return `${val(n, 1)} 뒤집기`;
    if (n.type === "change_string_case") return `${val(n, 1)}의 ${val(n, 3)} 바꾸기`;
    return robotText(n) ?? blockLabel(n.type);
  };
  const line = (n: EntryNode): string => {
    const callee = functionCallId(n.type);
    if (callee) return `‘${functionNames[callee] ?? "함수"}’ 부르기`;
    if (n.type === "when_run_button_click") return "시작하기 버튼을 클릭했을 때";
    if (n.type === "when_some_key_pressed") return `${keyName(n.params[1])} 키를 눌렀을 때`;
    if (n.type === "ask_and_wait") return `${expression(n.params[0] as EntryNode)} · 묻고 대답 기다리기`;
    if (n.type === "set_variable") return `${variableName(String(n.params[0]), names)}에 ${expression(n.params[1] as EntryNode)} 저장하기`;
    if (n.type === "change_to_next_shape") return n.params[0] === "prev" ? "이전 모양으로 바꾸기" : "다음 모양으로 바꾸기";
    if (n.type === "change_to_some_shape") return `${val(n, 0)} 모양으로 바꾸기`;
    if (n.type === "dialog_time") return `${expression(n.params[0] as EntryNode)} · ${expression(n.params[1] as EntryNode)}초 동안 ${n.params[2] === "speak" ? "말하기" : "생각하기"}`;
    if (n.type === "direction_absolute") return `이동 방향을 ${expression(n.params[0] as EntryNode)}°로 정하기`;
    if (n.type === "move_direction") return `이동 방향으로 ${expression(n.params[0] as EntryNode)}만큼 움직이기`;
    if (REPORTER_BLOCKS.has(n.type)) return `${expression(n)} · 아직 연결하지 않은 블록`;
    if (n.type === "repeat_while_true") return `${val(n, 0)}${n.params[1] === "while" ? "인 동안" : "이(가) 될 때까지"} 반복하기`;
    if (n.type === "wait_until_true") return `${val(n, 0)}이(가) 될 때까지 기다리기`;
    if (n.type === "stop_object") return n.params[0] ? `${val(n, 0)} 멈추기` : "코드 멈추기";
    if (n.type === "create_clone") return n.params[0] && n.params[0] !== "self" ? `${val(n, 0)}의 복제본 만들기` : "복제본 만들기";
    if (n.type === "move_xy_time") return `${val(n, 0)}초 동안 x: ${val(n, 1)} y: ${val(n, 2)}만큼 움직이기`;
    if (n.type === "locate_xy") return `x: ${val(n, 0)} y: ${val(n, 1)} 위치로 이동하기`;
    if (n.type === "locate_xy_time") return `${val(n, 0)}초 동안 x: ${val(n, 1)} y: ${val(n, 2)} 위치로 이동하기`;
    if (n.type === "locate") return `${val(n, 0)} 위치로 이동하기`;
    if (n.type === "locate_object_time") return `${val(n, 0)}초 동안 ${val(n, 1)} 위치로 이동하기`;
    if (n.type === "rotate_by_time") return `${val(n, 0)}초 동안 방향을 ${val(n, 1)}만큼 회전하기`;
    if (n.type === "direction_relative_duration") return `${val(n, 0)}초 동안 이동 방향을 ${val(n, 1)}만큼 회전하기`;
    if (n.type === "see_angle_object") return `${val(n, 0)} 쪽 바라보기`;
    if (n.type === "move_to_angle") return `${val(n, 0)} 방향으로 ${val(n, 1)}만큼 움직이기`;
    if (n.type === "dialog") return `${val(n, 0)}을(를) ${n.params[1] === "think" ? "생각하기" : "말하기"}`;
    if (n.type === "add_effect_amount") return `${val(n, 0)} 효과를 ${val(n, 1)}만큼 주기`;
    if (n.type === "change_effect_amount") return `${val(n, 0)} 효과를 ${val(n, 1)}(으)로 정하기`;
    if (n.type === "stretch_scale_size") return `${val(n, 0)} 크기를 ${val(n, 1)}만큼 늘이기`;
    if (n.type === "change_object_index") return n.params[0] ? `${val(n, 0)} 보내기` : "앞뒤 순서 바꾸기";
    if (n.type === "set_color") return n.params[0] !== null && n.params[0] !== undefined ? `그리기 색을 ${val(n, 0)}(으)로 정하기` : "그리기 색 정하기";
    if (n.type === "set_fill_color") return n.params[0] !== null && n.params[0] !== undefined ? `채우기 색을 ${val(n, 0)}(으)로 정하기` : "채우기 색 정하기";
    if (n.type === "change_variable") return `${n.params[0] ? variableName(String(n.params[0]), names) : "변수"}에 ${val(n, 1)}만큼 더하기`;
    if (n.type === "show_variable") return `${n.params[0] ? variableName(String(n.params[0]), names) : "변수"} 보이기`;
    if (n.type === "hide_variable") return `${n.params[0] ? variableName(String(n.params[0]), names) : "변수"} 숨기기`;
    if (n.type === "choose_project_timer_action" || n.type === "set_visible_project_timer") return n.params[1] ? `초시계 ${val(n, 1)}` : blockLabel(n.type);
    if (n.type === "set_visible_answer") return n.params[0] ? `대답 ${val(n, 0)}` : blockLabel(n.type);
    // The robot blocks with a dropdown: the rule below fills one blank only and would show the saved code.
    const picked = (labels: Readonly<Record<string, string>>, index: number) => n.params && Object.hasOwn(labels, String(n.params[index])) ? labels[String(n.params[index])] : val(n, index);
    if (n.type === "hamsterlite_turn_for_secs") return `${picked(ROBOT_SIDES, 0)}으로 ${val(n, 1)}초 돌기`;
    if (n.type === "hamsterlite_set_led_to") return `${picked(ROBOT_SIDES, 0)} LED를 ${picked(LED_COLORS, 1)}으로 정하기`;
    if (n.type === "hamsterlite_clear_led") return `${picked(ROBOT_SIDES, 0)} LED 끄기`;
    const robot = robotText(n);
    if (robot) return robot;
    const label = blockLabel(n.type);
    return label.includes("( )") ? label.replace("( )", val(n, 0)) : label;
  };
  try { return line(node); } catch { return "읽지 못한 블록"; }
}

export function programmingProjectLines(raw: unknown): string[] {
  const parsed = parseProgrammingProject(raw);
  if (!parsed) return ["작품을 읽지 못했어요. 저장된 원문은 보존돼요."];
  const names = variableNames(parsed.variables), functionNames = functionNamesOf(parsed.functions);
  // Inner blocks of repeat/if are listed under their block with └.
  const lines = (thread: EntryNode[], depth: number): string[] => thread.flatMap((n) => [
    `${depth ? `${"  ".repeat(depth - 1)}└ ` : ""}${formatEntryNode(n, names, functionNames)}`,
    ...(n.statements ?? []).flatMap((inner, i) => [...(i ? [`${"  ".repeat(depth)}아니면`] : []), ...lines(inner, depth + 1)]),
  ]);
  // Function definitions come first, then the dog's code; added objects follow with their names.
  return [...parsed.functions.flatMap((f) => [`함수 ‘${f.name}’`, ...lines(f.body, 1)]), ...parsed.threads.flatMap((thread) => lines(thread, 0)), ...parsed.added.flatMap((o) => {
    const code = o.threads.flatMap((thread) => lines(thread, 0));
    return code.length ? code.map((text) => `[${o.name}] ${text}`) : [`[${o.name}] 코드 없음`];
  })];
}

// Blocks students often reach for instead of the mission block.
// Absolute moves and ‘방향을 정하기’ (the object's rotation) do not mean the same in Entry.
const SIMILAR_BLOCKS: Record<string, string> = { locate_x: "move_x", move_x: "locate_x", locate_y: "move_y", rotate_absolute: "direction_absolute", hamsterlite_move_forward_for_secs: "hamsterlite_move_forward_once", hamsterlite_turn_for_secs: "hamsterlite_turn_once" };

// Graded lines start with a signal this mission's interpreter runs. Loose blocks
// and other event lines stay in the work but are not graded.
// Events an object mission's grader fires on every object.
const OBJECT_EVENTS = ["when_run_button_click", "mouse_clicked", "when_object_click"];

export function missionBlockIssue(id: string, raw: unknown): string | null {
  const p = parseProgrammingProject(raw), allowed = MISSION_BLOCKS[id], mission = missionById(id);
  // Free play accepts every block on any object, so nothing can be out of place.
  if (!p || !allowed || mission?.explore) return null;
  const starts = (t: EntryNode[]) => t[0]?.type === "when_run_button_click" || (!!mission?.keyEvents && t[0]?.type === "when_some_key_pressed" && ["37", "38", "39", "40"].includes(String(t[0].params[1])));
  // Dog-free projects grade the start line of whichever object owns it, so it must be one object.
  const owners = p.free && !mission?.objects ? p.added.filter((o) => o.threads.some(starts)) : [];
  if (owners.length > 1) return `시작하기 코드가 ${owners.slice(0, 3).map((o) => `‘${o.name}’`).join(", ")}에 나뉘어 있어요. 이번 미션의 시작하기 코드는 한 오브젝트에만 두세요.`;
  const graded = mission?.objects
    ? [...p.threads, ...p.added.flatMap((o) => o.threads)].filter((t) => OBJECT_EVENTS.includes(t[0]?.type))
    : (p.free ? p.added.flatMap((o) => o.threads) : p.threads).filter(starts);
  // A graded line's function calls are followed into their bodies, each function once.
  const bodies = new Map(p.functions.map((f) => [f.id, f.body])), entered = new Set<string>();
  const outside = (n: EntryNode): string | undefined => {
    const callee = functionCallId(n.type);
    if (callee) {
      if (entered.has(callee) || !bodies.has(callee)) return undefined;
      entered.add(callee);
      return bodies.get(callee)!.map(outside).find(Boolean);
    }
    return allowed.has(n.type) ? [...n.params.filter((v): v is EntryNode => object(v) && typeof v.type === "string"), ...(n.statements ?? []).flat()].map(outside).find(Boolean) : n.type;
  };
  const type = graded.flat().map(outside).find(Boolean);
  if (type) {
    const instead = SIMILAR_BLOCKS[type];
    return instead && allowed.has(instead) ? `이번 미션은 ‘${blockLabel(type)}’ 대신 ‘${blockLabel(instead)}’ 블록으로 확인해요. 바꿔서 다시 검증해 주세요.` : `이번 미션은 기본 블록으로 확인해요. ‘${blockLabel(type)}’ 블록을 빼고 다시 검증해 주세요.`;
  }
  const elsewhere = !p.free && !mission?.objects && !graded.length && p.added.find((o) => o.threads.some((t) => t[0]?.type === "when_run_button_click"));
  return elsewhere ? `강아지가 아니라 ‘${elsewhere.name}’에 시작하기 줄이 있어요. 오브젝트 목록에서 강아지를 고른 뒤 코드를 만들어 주세요.` : null;
}
