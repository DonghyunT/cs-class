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
    await press(page, "또는"); await says(page, "이을 것이 없어요"); await press(page, "(이)가 아니다"); await says(page, "맑은 날에 문이 열려요");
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
  { concept: "cc4", title: "90점이 금메달을 받게 고쳐 보세요", play: async (page) => {
    await press(page, "세 점수로 실행하기"); await says(page, "90점이 동메달을 받았어요"); await press(page, "↕ 두 조건 자리 바꾸기"); await press(page, "세 점수로 실행하기"); await says(page, "먼저 참이 된 쪽만");
  } },
];

export const PLAYS: Record<string, Screen[]> = { conditionals: CONDITIONALS, loops: LOOPS };

/** Plays a concept's activities up to its check question. The page is on the concept's first screen. */
export async function playConcept(page: Page, lessonId: string, concept: string) {
  for (const screen of PLAYS[lessonId].filter((item) => item.concept === concept)) { await expect(title(page)).toHaveText(screen.title); await screen.play(page); await next(page).click(); }
  await expect(title(page)).toHaveText("배운 것을 확인해요");
}
