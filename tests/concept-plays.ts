import { expect, type Page } from "@playwright/test";

// How each activity of the step-by-step concept frame is played: first a wrong try and its answer, then what opens the next screen.
// concept-steps.spec.ts plays them; a lesson joins the frame's tests by adding its list to PLAYS.

export const press = (page: Page, name: string | RegExp) => page.locator("#panel-concept").getByRole("button", { name, exact: typeof name === "string" }).click();
export const next = (page: Page) => page.locator("#panel-concept").getByRole("button", { name: "다음", exact: true });
export const says = (page: Page, text: string) => expect(page.locator("#panel-concept [role=status]").first()).toContainText(text, { timeout: 8000 });
export const title = (page: Page) => page.locator("#panel-concept h3");
export const rail = (page: Page) => page.getByRole("navigation", { name: "개념 목록", exact: true }).getByRole("button");
const stepUp = async (page: Page, label: string, times: number) => { for (let i = 0; i < times; i++) await press(page, `${label} 늘리기`); };

export type Screen = { concept: string; title: string; play: (page: Page) => Promise<void> };
const LOOPS: Screen[] = [
  { concept: "lc0", title: "깃발까지 도장 4개를 찍어 보세요", play: async (page) => {
    await press(page, "이동 방향으로 50만큼 움직이기"); await says(page, "아직 도장이 없어요");
    for (let i = 0; i < 4; i++) { await press(page, "도장 찍기"); if (i === 0) { await press(page, "도장 찍기"); await says(page, "이미 찍었어요"); } if (i === 3) await says(page, "한 번 더 움직여 깃발에"); await press(page, "이동 방향으로 50만큼 움직이기"); }
    await says(page, "블록을 8개나 썼네요");
  } },
  { concept: "lc0", title: "되풀이되는 묶음을 골라 보세요", play: async (page) => {
    await press(page, "1번째 도장 찍기"); await press(page, "4번 해 보기"); await says(page, "한자리에만 찍었어요");
    await press(page, "2번째 50만큼 움직이기"); await press(page, "4번 해 보기"); await says(page, "블록 8개가 3개로 줄었어요");
    await stepUp(page, "반복 횟수", 1); await says(page, "도장이 5개가 됐어요");
  } },
  { concept: "lc1", title: "3번 반복하면 어떤 선이 그려질까요?", play: async (page) => {
    await expect(page.getByRole("button", { name: "실행해서 비교하기", exact: true })).toBeDisabled();
    // Each guess, the right one too, shows as a dotted line before anything runs.
    const dotted = page.locator("#panel-concept [data-guess]"); await expect(dotted).toHaveCount(0);
    for (const [label, id] of [["계단 세 칸", "stairs"], ["계단 한 칸", "one"], ["비스듬한 선", "slope"], ["크게 꺾인 선", "corner"]]) { await press(page, label); await expect(dotted).toHaveCount(1); await expect(dotted).toHaveAttribute("data-guess", id); await expect(dotted).toHaveAttribute("d", /^M70 235\S/); }
    await says(page, "점선이 내가 예상한 선이에요");
    await press(page, "실행해서 비교하기"); await says(page, "묶음을 통째로 되풀이해요");
    // A wrong guess may go on, but it is not marked as right.
    await expect(page.locator("#panel-concept [data-tone]:has(button)")).toHaveAttribute("data-tone", "idle");
  } },
  { concept: "lc1", title: "대답만 바꿔서 두 번 실행해 보세요", play: async (page) => {
    await press(page, "이 대답으로 실행하기"); await says(page, "3번 반복했어요");
    await press(page, "이 대답으로 실행하기"); await says(page, "다른 수로 바꿔 보세요");
    await stepUp(page, "내 대답", 2); await press(page, "이 대답으로 실행하기"); await says(page, "3번, 5번 반복했어요");
  } },
  { concept: "lc1", title: "별을 딱 12개 찍어 보세요", play: async (page) => {
    await press(page, "실행하기"); await says(page, "2 × 2 = 4개예요. 더 찍으려면");
    await stepUp(page, "바깥 횟수", 1); await stepUp(page, "안쪽 횟수", 2); await press(page, "실행하기"); await says(page, "3 × 4 = 12개예요");
  } },
  { concept: "lc2", title: "각도를 움직여 세모를 닫아 보세요", play: async (page) => {
    const slider = page.getByRole("slider"); await slider.focus();
    await slider.press("Home"); await says(page, "세모 안쪽의 각이에요"); await slider.press("End"); await says(page, "출발점을 지나쳤어요");
    for (let i = 0; i < 3; i++) await slider.press("ArrowLeft");
    await says(page, "세모가 닫혔어요"); await expect(next(page)).toBeEnabled(); await expect(slider).toBeFocused();
  } },
  { concept: "lc2", title: "표를 보고 팔각형의 각도를 찾아보세요", play: async (page) => {
    await press(page, "135°"); await says(page, "세 바퀴나 돌아서 별 모양"); await press(page, "30°"); await says(page, "모두 240°만 돌았어요"); await press(page, "90°"); await says(page, "네모를 두 번 그렸어요");
    await press(page, "45°"); await says(page, "45° × 8 = 360°");
  } },
  { concept: "lc2", title: "찾은 규칙을 한 문장으로 만들어 보세요", play: async (page) => {
    for (const word of ["변의 수", "360°", "한 번에 도는 각도"]) await press(page, word);
    await press(page, "십각형에 써 보기"); await says(page, "네모에 넣어 볼까요?");
    // Only the pressed word comes out; the right third word stays.
    await press(page, /^1번째 칸/); await press(page, /^2번째 칸/); for (const word of ["360°", "변의 수"]) await press(page, word);
    await press(page, "십각형에 써 보기"); await says(page, "360 ÷ 10 = 36°");
  } },
  { concept: "lc3", title: "로봇이 벽에 닿으면 멈추게 해 보세요", play: async (page) => {
    await press(page, "10 < 20"); await press(page, "실행하기"); await says(page, "처음부터 참이에요");
    await press(page, "10 > 20"); await press(page, "실행하기"); await says(page, "참이 될 수 없어요");
    await press(page, "벽에 닿았는가?"); await press(page, "실행하기"); await says(page, "조건이 참이 돼서 반복이 끝났어요");
  } },
  { concept: "lc3", title: "‘계속 반복하기’에서 빠져나오게 해 보세요", play: async (page) => {
    await press(page, "이동 방향을 180°만큼 회전하기"); await press(page, "실행하기"); await says(page, "왔다 갔다");
    await press(page, "반복 중단하기"); await press(page, "실행하기"); await says(page, "만나 빠져나왔어요");
  } },
  { concept: "lc4", title: "무대를 클릭해 나무를 키워 보세요", play: async (page) => {
    await press(page, /^무대 클릭하기/); await says(page, "‘1 = 5’는 거짓이라");
    for (let i = 0; i < 4; i++) await press(page, /^무대 클릭하기/); await says(page, "나무가 자랐어요");
    await press(page, /^무대 클릭하기/); await says(page, "‘6 = 5’는 거짓이라");
  } },
  { concept: "lc4", title: "3씩 더해도 5에서 나무가 자랄까요?", play: async (page) => {
    await expect(page.getByRole("button", { name: /^무대 클릭하기/ })).toBeDisabled(); await press(page, "자라요");
    for (let i = 0; i < 2; i++) await press(page, /^무대 클릭하기/); await says(page, "5를 건너뛰었어요");
    await stepUp(page, "조건의 숫자", 4); for (let i = 0; i < 3; i++) await press(page, /^무대 클릭하기/); await says(page, "3씩 더하면 9를 딱 만나요");
  } },
];

const CONDITIONALS: Screen[] = [
  { concept: "cc0", title: "쿠키 13개를 4개씩 담아 보세요", play: async (page) => {
    await press(page, "한 봉지에 4개씩 담기"); await press(page, "다 담았어요"); await says(page, "한 봉지를 더 담을 수 있어요");
    for (let i = 0; i < 2; i++) await press(page, "한 봉지에 4개씩 담기"); await press(page, "한 봉지에 4개씩 담기"); await says(page, "한 봉지를 채울 수 없어요");
    await press(page, "다 담았어요"); await says(page, "남은 수 1이 나머지예요");
  } },
  { concept: "cc0", title: "괄호를 넣어 구슬 20개를 만들어 보세요", play: async (page) => {
    await press(page, "2 + (3 × 4)"); await says(page, "괄호가 없어도 먼저"); await press(page, "(2 + 3 × 4)"); await says(page, "식 전체를 묶으면");
    await press(page, "(2 + 3) × 4"); await says(page, "5 × 4 = 20이에요");
  } },
  { concept: "cc1", title: "두 에어컨이 다르게 판단하는 온도를 찾아보세요", play: async (page) => {
    const slider = page.getByRole("slider"); await slider.focus(); await slider.press("End"); await says(page, "둘 다 참이에요"); await slider.press("Home"); await says(page, "둘 다 거짓이에요");
    for (let i = 0; i < 6; i++) await slider.press("ArrowRight"); await says(page, "딱 26도예요"); await expect(next(page)).toBeEnabled(); await expect(slider).toBeFocused();
  } },
  { concept: "cc1", title: "12살까지만 할인되게 해 보세요", play: async (page) => {
    for (const [sign, reply] of [["=", "딱 12살만"], ["<", "12살이 할인을 못 받았어요"], [">", "거꾸로 됐어요"], ["≤", "12살까지 할인받았어요"]]) { await press(page, sign); await press(page, "세 사람 확인하기"); await says(page, reply); }
  } },
  { concept: "cc2", title: "스위치로 두 가지 불빛을 만들어 보세요", play: async (page) => {
    await press(page, /^스위치 1/); await says(page, "‘또는’ 전등만 켜졌어요"); await press(page, /^스위치 1/); await says(page, "둘 다 거짓이에요");
    await press(page, /^스위치 1/); await press(page, /^스위치 2/); await says(page, "둘 다 켜야 참이에요");
  } },
  { concept: "cc2", title: "규칙대로 문이 열리게 해 보세요", play: async (page) => {
    await press(page, "그리고"); await says(page, "학생증만 있는 친구가 못 들어갔어요"); await press(page, "또는"); await says(page, "하나만 있어도"); await press(page, "다음 규칙");
    await press(page, "(이)가 아니다"); await says(page, "조건 하나를 뒤집을 때"); await press(page, "그리고"); await says(page, "둘 다 맞아야"); await press(page, "다음 규칙");
    await press(page, "또는"); await says(page, "이을 것이 없어요"); await press(page, "(이)가 아니다"); await says(page, "비가 안 오는 날에 문이 열려요");
  } },
  { concept: "cc3", title: "내가 컴퓨터가 되어 실행해 보세요", play: async (page) => {
    await press(page, "우산 챙기기"); await says(page, "맨 위부터 차례대로"); await press(page, "알람 끄기"); await press(page, "모자 쓰기"); await says(page, "조건이 참이에요"); await press(page, "우산 챙기기");
    await press(page, "계단 한 층 내려가기"); await press(page, "우산 챙기기"); await says(page, "계단은 1번 내려갔고"); for (let i = 0; i < 2; i++) await press(page, "계단 한 층 내려가기"); await says(page, "되풀이하면 반복 구조예요");
  } },
  { concept: "cc3", title: "생활 속 일에 맞는 흐름을 골라 보세요", play: async (page) => {
    await press(page, "순차 구조"); await says(page, "길이 갈라지는 그림"); await press(page, "선택 구조"); await press(page, "다음 일"); await press(page, "선택 구조"); await says(page, "고르는 조건이 없어요"); await press(page, "반복 구조"); await press(page, "다음 일");
    await press(page, "반복 구조"); await says(page, "되돌아가지 않아요"); await press(page, "순차 구조"); await says(page, "차례대로 하는 순차 구조예요");
  } },
  { concept: "cc4", title: "로봇 청소기를 두 길로 모두 보내 보세요", play: async (page) => {
    await press(page, "실행하기"); await says(page, "70 < 20은 거짓이라"); const slider = page.getByRole("slider"); await slider.focus(); for (let i = 0; i < 5; i++) await slider.press("ArrowLeft");
    await press(page, "실행하기"); await says(page, "20 < 20은 거짓이라"); await slider.press("ArrowLeft"); await press(page, "실행하기"); await says(page, "10 < 20은 참이라"); await says(page, "한쪽만 실행해요");
  } },
  { concept: "cc4", title: "0도일 때 ‘패딩’이라고 말하게 고쳐 보세요", play: async (page) => {
    const swap = page.getByRole("button", { name: "↕ 조건과 말을 함께 바꾸기", exact: true }); await expect(swap).toBeDisabled();
    await press(page, "세 온도로 실행하기"); await says(page, "0도에 긴팔이 나왔어요"); await swap.click(); await press(page, "세 온도로 실행하기"); await says(page, "먼저 참이 된 쪽만");
  } },
];

const slide = async (page: Page, key: string, times: number) => { const slider = page.getByRole("slider"); await slider.focus(); for (let i = 0; i < times; i++) await slider.press(key); };

const HAMSTER_ROBOT: Screen[] = [
  { concept: "hc0", title: "알아챈 센서를 찾아보세요", play: async (page) => {
    await press(page, "바닥 센서"); await says(page, "바닥 센서는 아래쪽만 봐요"); await press(page, "근접 센서"); await press(page, "다음 일");
    await press(page, "근접 센서"); await says(page, "지금은 앞에 아무것도 없어요"); await press(page, "밝기 센서"); await press(page, "다음 일");
    await press(page, "밝기 센서"); await says(page, "주변의 빛을 재요"); await press(page, "바닥 센서"); await says(page, "센서마다 알아채는 것이 달라요");
  } },
  { concept: "hc0", title: "손을 움직여 로봇을 깨워 보세요", play: async (page) => {
    await slide(page, "ArrowLeft", 1); await says(page, "아직 거짓이에요"); await slide(page, "Home", 1); await says(page, "로봇이 손을 찾았어요"); await expect(next(page)).toBeDisabled(); await slide(page, "End", 1); await says(page, "가까우면 참, 멀면 거짓");
  } },
  { concept: "hc1", title: "내가 코드가 되어 명령을 내려 보세요", play: async (page) => {
    const alarm = "‘경고 신호’ 명령 보내기", wait = "‘기다리기’ 명령 보내기";
    await press(page, alarm); await says(page, "‘아니면’ 아래 칸"); await press(page, wait); await press(page, wait); await says(page, "‘이라면’ 바로 아래 칸"); await press(page, alarm); await press(page, alarm); await press(page, wait); await says(page, "그것이 처리예요");
  } },
  { concept: "hc2", title: "로봇이 부탁을 들어주게 해 보세요", play: async (page) => {
    await press(page, "부저"); await says(page, "너무 시끄러워서"); await press(page, "LED"); await press(page, "다음 부탁"); await press(page, "LED"); await says(page, "눈을 가려서"); await press(page, "부저"); await press(page, "다음 부탁"); await press(page, "바퀴"); await says(page, "모두 출력이에요");
  } },
  { concept: "hc2", title: "기계의 세 단계를 채워 보세요", play: async (page) => {
    await press(page, "소독약을 칙 뿌려요"); await says(page, "출력이에요"); await press(page, "아래에 손이 온 것을 알아채요"); await press(page, "손이 있으면 뿌리기로 정해요"); await press(page, "소독약을 칙 뿌려요"); await press(page, "다음 기계");
    await press(page, "문 앞에 사람이 온 것을 알아채요"); await press(page, "사람이 있으면 열기로 정해요"); await press(page, "문을 옆으로 밀어 열어요"); await says(page, "로봇과 똑같죠?");
  } },
  { concept: "hc3", title: "로봇에게 명령이 닿게 해 보세요", play: async (page) => {
    await press(page, "명령 보내기"); await says(page, "USB 동글이 없어서"); await press(page, "작업실에서 ‘햄스터S 연결하기’"); await says(page, "연결할 수 없어요"); await press(page, "컴퓨터에 USB 동글 꽂기"); await press(page, "명령 보내기"); await says(page, "전원이 꺼져");
    await press(page, "로봇 전원 켜기"); await press(page, "명령 보내기"); await says(page, "서로 이어지지"); await press(page, "작업실에서 ‘햄스터S 연결하기’"); await press(page, "명령 보내기"); await says(page, "로봇이 움직였어요");
  } },
  { concept: "hc4", title: "LED가 켜지는 때를 맞혀 보세요", play: async (page) => { await press(page, "0초"); await press(page, "실행하기"); await says(page, "불은 3초에 켜졌어요"); } },
  { concept: "hc4", title: "5초에 별 위에서 삐 소리를 내 보세요", play: async (page) => {
    await press(page, "실행하기"); await says(page, "3초에 삐 소리가"); for (let i = 0; i < 2; i++) await press(page, "앞으로 늘리기"); await press(page, "실행하기"); await says(page, "별에 서지 않았어요");
    await press(page, "앞으로 줄이기"); await press(page, "뒤로 늘리기"); await press(page, "실행하기"); await says(page, "성공!");
  } },
];

const go = "앞으로 한 칸", left = "왼쪽 돌기", right = "오른쪽 돌기";
const orders = async (page: Page, names: string[]) => { for (const name of names) await press(page, name); };
const HAMSTER_BOARD: Screen[] = [
  { concept: "mc0", title: "햄스터가 설 교차점을 눌러 보세요", play: async (page) => {
    await press(page, "교차점 B1"); await says(page, "출발한 곳이에요"); await press(page, "교차점 B2"); await says(page, "1칸이에요"); await press(page, "교차점 C2"); await says(page, "가는 길에 없어요"); await press(page, "교차점 B3"); await press(page, "다음 문제"); await press(page, "교차점 A3"); await says(page, "선 한 구간이 한 칸");
  } },
  { concept: "mc0", title: "두 로봇을 같은 자리에 세워 보세요", play: async (page) => {
    await slide(page, "End", 1); await says(page, "교차점을 지나쳤어요"); await slide(page, "Home", 1); await says(page, "교차점에 못 미쳤어요"); await slide(page, "ArrowRight", 8); await says(page, "우연히 같아요");
  } },
  { concept: "mc1", title: "깃발까지 두 가지 길로 가 보세요", play: async (page) => {
    await orders(page, [go, "출발하기"]); await says(page, "B2에 멈췄어요"); await orders(page, [left, go, go, "출발하기"]); await says(page, "말판 밖으로"); for (let i = 0; i < 3; i++) await press(page, "마지막 명령 빼기");
    await orders(page, [go, right, go, "출발하기"]); await says(page, "이번에는 다른 길로"); await orders(page, [go, go, right, go, "출발하기"]); await says(page, "아까와 같은 길");
    for (let i = 0; i < 4; i++) await press(page, "마지막 명령 빼기"); await orders(page, [right, go, left, go, go, "출발하기"]); await says(page, "모두 맞는 알고리즘");
  } },
  { concept: "mc2", title: "햄스터가 화살표 쪽을 보게 해 보세요", play: async (page) => {
    for (let i = 0; i < 3; i++) await press(page, "↱ 오른쪽으로 돌기"); await press(page, "다음 문제"); await press(page, "↱ 오른쪽으로 돌기"); await says(page, "왼쪽을 보게 됐어요"); await press(page, "처음 방향으로 되돌리기"); await press(page, "↰ 왼쪽으로 돌기"); await press(page, "다음 문제"); await press(page, "↱ 오른쪽으로 돌기"); await says(page, "햄스터가 보는 쪽을 기준");
  } },
  { concept: "mc3", title: "네모를 딱 한 바퀴 돌게 해 보세요", play: async (page) => {
    await press(page, "출발하기"); await says(page, "횟수를 늘려"); for (let i = 0; i < 3; i++) await press(page, "반복 횟수 늘리기"); await press(page, "출발하기"); await says(page, "횟수를 줄여"); await press(page, "반복 횟수 줄이기"); await press(page, "출발하기"); await says(page, "블록 3개로 끝냈어요");
  } },
  { concept: "mc3", title: "계단 한 단을 만들어 꼭대기까지 올라가 보세요", play: async (page) => {
    await orders(page, [go, right, go, "출발하기"]); await says(page, "말판 밖으로"); await orders(page, [left, "출발하기"]); await says(page, "꼭대기까지 올라갔어요");
  } },
  { concept: "mc4", title: "길이 어긋난 줄을 찾아 고쳐 보세요", play: async (page) => {
    await press(page, "말판 오른쪽으로 한 번 돌기"); await says(page, "아직 실행하지 않았어요"); for (let i = 0; i < 4; i++) await press(page, "한 줄 실행"); await press(page, "한 줄 실행"); await says(page, "말판 밖으로"); await page.getByRole("button", { name: "말판 앞으로 한 칸 이동하기" }).nth(2).click(); await says(page, "그 전에 이미"); await page.getByRole("button", { name: "말판 앞으로 한 칸 이동하기" }).first().click(); await says(page, "잘 가고 있어요");
    await press(page, "말판 오른쪽으로 한 번 돌기"); await says(page, "무엇으로 바꿀까요"); await press(page, go); await says(page, "C4까지"); await press(page, left); await says(page, "버그를 잡았어요");
  } },
];

const HAMSTER_LINE: Screen[] = [
  { concept: "sc0", title: "깜깜한 방에서 검은 선을 찾아보세요", play: async (page) => {
    await press(page, "여기서 불 켜기"); await says(page, "흰 바탕이에요"); await slide(page, "ArrowRight", 21); await press(page, "여기서 불 켜기"); await says(page, "선에 가까워요"); await slide(page, "ArrowRight", 2); await press(page, "여기서 불 켜기"); await says(page, "불을 켜니 검은 선이에요");
  } },
  { concept: "sc1", title: "여섯 곳을 모두 맞히는 기준값을 정해 보세요", play: async (page) => { await slide(page, "End", 1); await says(page, "기준값이 너무 커요"); await slide(page, "Home", 1); await says(page, "기준값이 너무 작아요"); await slide(page, "ArrowRight", 30); await says(page, "모두 맞혔어요"); } },
  { concept: "sc2", title: "보물 바로 앞에서 멈춰 보세요", play: async (page) => {
    await press(page, "출발하기"); await says(page, "앞에서 멈췄어요"); for (let i = 0; i < 5; i++) await press(page, "기다리는 시간 늘리기"); await press(page, "출발하기"); await says(page, "치고 지나갔어요"); for (let i = 0; i < 2; i++) await press(page, "기다리는 시간 줄이기"); await press(page, "출발하기"); await says(page, "바로 앞에 멈췄어요");
  } },
  { concept: "sc2", title: "어디에 숨겨도 보물 앞에 멈추게 해 보세요", play: async (page) => {
    for (const [name, reply] of [["4초 기다리기", "못 맞춰요"], ["8초 기다리기", "보물을 지나쳤어요"], ["보물을 만날 때까지 기다리기", "세 번 모두 찾았어요"]]) { await press(page, name); await press(page, "세 번 달리기"); await says(page, reply); }
  } },
  { concept: "sc3", title: "두 바퀴를 조종해 보물에 닿아 보세요", play: async (page) => {
    await press(page, "달리기"); await says(page, "똑같이 더 빠르게"); await press(page, "왼쪽 바퀴 늘리기"); await press(page, "오른쪽 바퀴 늘리기"); await press(page, "달리기"); await says(page, "똑바로 가요"); await press(page, "다음 보물");
    await press(page, "오른쪽 바퀴 줄이기"); await press(page, "달리기"); await says(page, "어느 바퀴를 느리게"); await press(page, "오른쪽 바퀴 늘리기"); for (let i = 0; i < 2; i++) await press(page, "왼쪽 바퀴 줄이기"); await press(page, "달리기"); await press(page, "다음 보물");
    for (let i = 0; i < 3; i++) await press(page, "왼쪽 바퀴 늘리기"); for (let i = 0; i < 2; i++) await press(page, "오른쪽 바퀴 줄이기"); await press(page, "달리기"); await says(page, "더 느린 오른쪽 바퀴");
  } },
  { concept: "sc4", title: "내가 로봇이 되어 선 끝까지 가 보세요", play: async (page) => {
    await press(page, "↰ 왼쪽으로"); await says(page, "선 위예요");
    for (let i = 0; i < 8; i++) await press(page, await page.locator("#panel-concept [data-value=true]").count() ? "↱ 오른쪽으로" : "↰ 왼쪽으로"); await says(page, "되먹임 제어예요");
  } },
  { concept: "sc4", title: "커브에서도 선을 놓치지 않게 해 보세요", play: async (page) => {
    for (const [name, reply] of [["출발할 때 한 번만", "커브에서 선을 놓쳤어요"], ["가끔씩", "너무 멀리 벗어나서"], ["쉬지 않고 계속", "끝까지 따라갔어요"]]) { await press(page, name); await press(page, "달리기"); await says(page, reply); }
  } },
];

const HAMSTER_PET: Screen[] = [
  { concept: "tc0", title: "센서 값이 40쯤 되는 곳에 손을 놓아 보세요", play: async (page) => { await slide(page, "ArrowLeft", 1); await says(page, "40보다 작으니"); await slide(page, "Home", 1); await says(page, "40보다 크니"); await slide(page, "ArrowRight", 9); await says(page, "값이 커져요"); } },
  { concept: "tc1", title: "놀러 온 친구만 반기게 해 보세요", play: async (page) => { await slide(page, "ArrowRight", 1); await says(page, "지나가는 사람까지"); await slide(page, "End", 1); await says(page, "친구도 못 알아봐요"); await slide(page, "ArrowLeft", 30); await says(page, "친구만 반겨요"); } },
  { concept: "tc2", title: "커튼 뒤에 숨은 손을 찾아보세요", play: async (page) => {
    await press(page, "왼쪽"); await says(page, "값이 더 작아요"); await press(page, "오른쪽"); await press(page, "다음 손"); await press(page, "한가운데"); await says(page, "두 값이 비슷해야"); await press(page, "왼쪽"); await press(page, "다음 손"); await press(page, "왼쪽"); await says(page, "다시 비교"); await press(page, "한가운데"); await says(page, "두 값이 같으면");
  } },
  { concept: "tc3", title: "로봇의 두뇌가 되어 길을 골라 보세요", play: async (page) => {
    const [stop, toLeft, toRight] = ["정지하기", "왼쪽으로 휘기", "오른쪽으로 휘기"];
    await press(page, stop); await says(page, "손이 있어요"); await press(page, toRight); await says(page, "다시 따져"); await press(page, toLeft); await press(page, toRight); await press(page, toLeft); await says(page, "모두 10보다 작아요"); await press(page, stop); await press(page, toLeft); await press(page, stop); await says(page, "세 갈래로 나뉘어요");
  } },
  { concept: "tc4", title: "나만의 반려 로봇 성격을 만들어 보세요", play: async (page) => {
    const when = (name: string) => page.getByRole("group", { name, exact: true }), come = when("손이 다가오면"), leave = when("손이 떠나면"), run = "손 가까이 대 보기";
    await come.getByRole("button", { name: /좌우로 흔들기/ }).click(); await leave.getByRole("button", { name: /좌우로 흔들기/ }).click(); await press(page, run); await says(page, "똑같이 반응해서"); await leave.getByRole("button", { name: /잠자기/ }).click(); await press(page, run); await says(page, "멋져요!");
  } },
  { concept: "tc4", title: "짝의 한마디를 듣고 고칠 곳을 찾아보세요", play: async (page) => {
    const [bar, compare, leave] = ["반기는 기준값", "왼쪽·오른쪽 비교", "떠날 때의 반응"];
    await press(page, leave); await says(page, "다가올 때의 이야기"); await press(page, bar); await press(page, "다음 한마디"); await press(page, bar); await says(page, "거꾸로 알았어요"); await press(page, compare); await press(page, "다음 한마디"); await press(page, compare); await says(page, "손이 없어진 다음"); await press(page, leave); await says(page, "어디를 고칠지 보여요");
  } },
];

const FUNCTIONS: Screen[] = [
  { concept: "fc0", title: "나만의 비트를 만들고 불러 보세요", play: async (page) => { await press(page, "“비트!” 부르기"); await says(page, "만 네 번 울렸어요"); await press(page, "2번째 칸 쿵, 눌러서 바꾸기"); await press(page, "“비트!” 부르기"); await says(page, "명령 묶음이 함수예요"); } },
  { concept: "fc0", title: "긴 악보를 이름으로 줄여 보세요", play: async (page) => { for (const [name, reply] of [["짝·쿵·짝", "아직 8줄이에요"], ["짝·짝·야!", "아직 8줄이에요"], ["쿵·짝·짝", "네 줄로 줄었어요"]]) { await press(page, name); await says(page, reply); } } },
  { concept: "fc1", title: "함수를 만들어 무대에서 울려 보세요", play: async (page) => {
    await press(page, "‘쿵’ 말하기 담기"); await press(page, "‘짝’ 말하기 담기"); await press(page, "저장하기"); await press(page, "시작하기"); await says(page, "아무 소리도 안 났어요"); await press(page, "‘비트’ 블록 끼우기"); await press(page, "시작하기"); await says(page, "부르는 것은 호출");
  } },
  { concept: "fc2", title: "블록 세 개로 악보를 연주해 보세요", play: async (page) => {
    const out = "마지막 블록 빼기", play = "연주하기";
    await orders(page, ["비트", "비트", "비트", play]); await says(page, "3번째까지만"); await orders(page, [out, out, out, "4번 반복하기(비트)", "비트", play]); await says(page, "5번째는 ‘야!’인데"); await orders(page, [out, "‘야!’ 말하기", play]); await says(page, "5번째까지 맞아요"); await orders(page, ["비트", play]); await says(page, "반복 안에서도 함수를");
  } },
  { concept: "fc3", title: "한 곳만 고쳐서 세 절을 모두 바꿔 보세요", play: async (page) => {
    const flip = (name: string) => press(page, `정의의 ${name}, 눌러서 바꾸기`);
    await press(page, "세 절 연주하기"); await says(page, "옛 비트 그대로"); await press(page, "2절: 비트 부르기"); await says(page, "블록만 있어요"); await flip("1번째 박자 쿵"); await press(page, "세 절 연주하기"); await says(page, "2번째 박자가"); await flip("2번째 박자 짝"); await flip("4번째 박자 쿵"); await press(page, "세 절 연주하기"); await says(page, "하나도 고치지 않았어요");
  } },
  { concept: "fc4", title: "악보와 다르게 울리는 곳을 잡아 보세요", play: async (page) => {
    await press(page, "연주하기"); await says(page, "어딘가 달라요"); await press(page, "실제 연주 1번째 쿵"); await says(page, "로 같아요"); await press(page, "실제 연주 3번째 쿵"); await press(page, "정의의 1번째 ‘쿵’ 말하기 고치기"); await says(page, "계획과 같아요"); await press(page, "정의의 3번째 ‘쿵’ 말하기 고치기"); await press(page, "다시 연주하기"); await says(page, "디버깅이에요");
  } },
  { concept: "fc4", title: "그림이 점선과 같아지게 고쳐 보세요", play: async (page) => {
    const run = "실행하기";
    await press(page, run); await says(page, "네모가 나왔어요"); await orders(page, ["8번", run]); await says(page, "두 번 겹쳐"); await orders(page, ["4번", "45°", run]); await says(page, "반만 그리다"); await orders(page, ["8번", "60만큼", run]); await says(page, "훨씬 커요"); await orders(page, ["30만큼", run]); await says(page, "점선과 딱 맞아요");
  } },
];

const keys = async (page: Page, ...list: [string, number][]) => { const field = page.locator("#panel-concept").getByRole("application"); for (const [key, times] of list) for (let i = 0; i < times; i++) await field.press(key); };
const BRICKS: Screen[] = [
  { concept: "bc0", title: "점수판이 되어 점수를 기억해 보세요", play: async (page) => {
    const [zero, add, keep] = ["0으로 정하기", "5만큼 더하기", "그대로 두기"];
    await press(page, add); await says(page, "아직 벽돌을 깨지"); await press(page, zero); await press(page, keep); await says(page, "점수가 달라져야"); await press(page, add); await press(page, add); await says(page, "이번에는 벽에"); await press(page, keep); await press(page, add); await press(page, keep); await says(page, "지난 점수 10"); await press(page, zero); await says(page, "변수예요");
  } },
  { concept: "bc1", title: "좌표를 읽고 벽돌을 놓아 보세요", play: async (page) => {
    await keys(page, ["ArrowRight", 3], ["ArrowUp", 5], ["Enter", 1]); await says(page, "서로 바뀌었어요"); await keys(page, ["ArrowRight", 2], ["ArrowDown", 3], ["Enter", 1]); await press(page, "다음 벽돌");
    await keys(page, ["ArrowRight", 7], ["ArrowUp", 2], ["Enter", 1]); await says(page, "가운데에서 왼쪽"); await keys(page, ["ArrowLeft", 14], ["Enter", 1]); await press(page, "다음 벽돌");
    // The mouse places it as well: x 150 of -240–240 and y -100 of 135–-135.
    const field = page.locator("#panel-concept").getByRole("application"), box = (await field.boundingBox())!; await field.click({ position: { x: box.width * 390 / 480, y: box.height * 235 / 270 } }); await says(page, "x는 가로, y는 세로");
  } },
  { concept: "bc1", title: "막대를 옮겨 떨어지는 별을 받아 보세요", play: async (page) => {
    await keys(page, ["Enter", 1]); await says(page, "왼쪽으로 옮겨 보세요"); await keys(page, ["ArrowLeft", 8], ["Enter", 1]); await says(page, "다음 별 밑으로"); await keys(page, ["ArrowRight", 11], ["ArrowUp", 2], ["Enter", 1]); await says(page, "다음 별 밑으로"); await keys(page, ["ArrowRight", 6], ["Enter", 1]); await says(page, "별을 모두 받았어요");
  } },
  { concept: "bc2", title: "심판이 되어 참과 거짓을 가려 보세요", play: async (page) => {
    await press(page, "거짓"); await says(page, "맞닿아 있어요"); await press(page, "참"); await press(page, "다음 장면"); await press(page, "참"); await says(page, "떨어져 있어요"); await press(page, "거짓"); await press(page, "다음 장면"); await press(page, "참"); await says(page, "닿은 것은 벽돌"); await press(page, "거짓"); await says(page, "무엇에 닿았는지까지");
  } },
  { concept: "bc2", title: "공을 네 벽에 모두 대 보세요", play: async (page) => {
    await keys(page, ["ArrowUp", 6]); await says(page, "위쪽 벽은 아래쪽 벽이 아니라서"); await keys(page, ["ArrowDown", 12]); await says(page, "참이 됐어요"); await keys(page, ["ArrowUp", 5], ["ArrowLeft", 12]); await says(page, "왼쪽 벽은"); await keys(page, ["ArrowRight", 23]); await says(page, "아래쪽 벽에서만 참");
  } },
  { concept: "bc3", title: "벽돌 하나에 딱 1점만 오르게 해 보세요", play: async (page) => {
    await press(page, "시작하기"); await says(page, "5점이나 올랐어요"); for (const [name, reply] of [["공을 더 빠르게 하기", "3점이 올랐어요"], ["공 숨기기", "공이 사라져서"], ["벽돌 숨기기", "딱 1점!"]]) { await press(page, name); await press(page, "시작하기"); await says(page, reply); }
  } },
  { concept: "bc3", title: "벽돌을 다 깼을 때 ‘승리!’가 나오게 해 보세요", play: async (page) => {
    const start = "벽돌 깨기 시작";
    await press(page, start); await says(page, "3개나 남았는데"); await stepUp(page, "목표 개수", 4); await press(page, start); await says(page, "안 나와요"); await press(page, "목표 개수 줄이기"); await press(page, start); await says(page, "승리했어요!");
  } },
];

export const PLAYS: Record<string, Screen[]> = {
  conditionals: CONDITIONALS, loops: LOOPS, functions: FUNCTIONS, "brick-breaker": BRICKS, "hamster-robot": HAMSTER_ROBOT, "hamster-board": HAMSTER_BOARD, "hamster-line": HAMSTER_LINE, "hamster-pet": HAMSTER_PET,
};

/** Plays a concept's activities up to its check question. The page is on the concept's first screen. */
export async function playConcept(page: Page, lessonId: string, concept: string) {
  for (const screen of PLAYS[lessonId].filter((item) => item.concept === concept)) { await expect(title(page)).toHaveText(screen.title); await screen.play(page); await next(page).click(); }
  await expect(title(page)).toHaveText("배운 것을 확인해요");
}
