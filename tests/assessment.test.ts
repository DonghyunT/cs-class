import { expect, test } from "@playwright/test";
import { ASSESSMENT_PARTS, assessmentCsv, assessmentPart, assessmentResult, assessmentScore, rowPercent } from "../src/lib/classroom/assessment";
import { RELEASED_LESSONS } from "../src/lib/classroom/catalog";
import { overallPercent } from "../src/lib/classroom/progress";
import type { AssessmentRow, ExcusedLesson } from "../src/lib/classroom/types";

const stage = (completed: number, total: number) => ({ completed, total, percent: 0 });
const row = (nickname: string | undefined, a: [number, number, number], b: [number, number, number]): AssessmentRow => ({
  uid: "u", studentId: "21001", ...(nickname === undefined ? {} : { nickname }),
  progress: {
    a: { concept: stage(a[0], 5), quiz: stage(a[1], 5), practice: stage(a[2], 4) },
    b: { concept: stage(b[0], 5), quiz: stage(b[1], 5), practice: stage(b[2], 3) },
  },
});

test("개념·퀴즈·실습은 항목 수와 상관없이 1/3씩, 모두 끝내야 100", () => {
  // 1/5, 2/5, 1/4 average 28.3%; counting items (4/14) would give 29%.
  expect(overallPercent([stage(1, 5), stage(2, 5), stage(1, 4)])).toBe(28);
  expect(overallPercent([stage(15, 15), stage(15, 15), stage(0, 10)])).toBe(66);
  expect(overallPercent([stage(30, 30), stage(30, 30), stage(29, 30)])).toBe(98);
  expect(overallPercent([stage(5, 5), stage(5, 5), stage(4, 4)])).toBe(100);
  // A stage without items is left out instead of counting as done or undone.
  expect(overallPercent([stage(2, 4), stage(0, 0), stage(1, 1)])).toBe(75);
  expect(overallPercent([stage(0, 0), stage(0, 0), stage(0, 0)])).toBe(0);
  // 19/20 in every stage is a true 95, which float math alone puts at 94.99999999999999.
  expect(overallPercent([stage(19, 20), stage(19, 20), stage(19, 20)])).toBe(95);
});

test("피지컬 컴퓨팅 점수는 100%만 30점, 5%마다 2점씩 내려가 최저 6점", () => {
  const table: [number, number][] = [[100, 30], [99, 28], [95, 28], [94, 26], [90, 26], [80, 22], [50, 10], [45, 8], [44, 6], [0, 6]];
  for (const [percent, score] of table) expect(assessmentScore(percent, "physical"), `${percent}%`).toBe(score);
});

test("프로그래밍 점수는 100%만 40점, 4%마다 2점씩 내려가 최저 8점", () => {
  const table: [number, number][] = [[100, 40], [99, 38], [96, 38], [95, 36], [92, 36], [91, 34], [80, 30], [50, 14], [44, 12], [43, 10], [40, 10], [39, 8], [0, 8]];
  for (const [percent, score] of table) expect(assessmentScore(percent, "programming"), `${percent}%`).toBe(score);
});

test("점수는 0~100% 모든 값에서 한 칸씩 센 값과 같고, 진행률이 오르면 내려가지 않으며 만점은 100%뿐", () => {
  for (const { id, max, step, floor } of ASSESSMENT_PARTS) {
    for (let percent = 0; percent <= 100; percent += 1) {
      // Counted the slow way: one 2-point cut for every started block of `step` percent short of 100.
      let cuts = 0;
      for (let short = 100 - percent; short > 0; short -= step) cuts += 1;
      const score = assessmentScore(percent, id);
      expect(score, `${id} ${percent}%`).toBe(Math.max(floor, max - 2 * cuts));
      expect(score === max, `${id} ${percent}% full marks`).toBe(percent === 100);
      if (percent > 0) expect(score, `${id} ${percent}% not below ${percent - 1}%`).toBeGreaterThanOrEqual(assessmentScore(percent - 1, id));
    }
    expect(assessmentScore(0, id)).toBe(floor);
  }
});

test("햄스터S 수업만 피지컬 컴퓨팅 수행평가에 들어가고 나머지 정규 수업은 프로그래밍", () => {
  const regular = RELEASED_LESSONS.filter((lesson) => lesson.mode !== "review").map((lesson) => lesson.id);
  expect(regular.filter((id) => assessmentPart(id) === "physical")).toEqual(["hamster-robot", "hamster-board", "hamster-line", "hamster-pet"]);
  expect(regular.filter((id) => assessmentPart(id) === "programming")).toHaveLength(regular.length - 4);
});

test("선택한 수업만 합쳐 진행률을 계산", () => {
  const value = row("민수", [5, 5, 4], [5, 5, 0]);
  // Practice 4/7 with concept and quiz done: (1 + 1 + 4/7) / 3 = 85.7%.
  expect(rowPercent(value, ["a", "b"])).toBe(85);
  expect(rowPercent(value, ["a"])).toBe(100);
  expect(rowPercent(value, ["b"])).toBe(66);
});

const excuse = (lessonId: string, reason: ExcusedLesson["reason"] = null, uid = "u"): ExcusedLesson => ({ uid, lessonId, reason, memo: "", excusedAt: 1, byRole: "teacher" });

test("인정결석으로 뺀 수업은 그 학생의 분자·분모에서 함께 빠짐", () => {
  const value = row("민수", [5, 5, 4], [0, 0, 0]);
  // (5/10 + 5/10 + 4/7) / 3 = 52.4%.
  expect(assessmentResult(value, ["a", "b"], [], "programming").percent).toBe(52);
  const result = assessmentResult(value, ["a", "b"], [excuse("b", "illness")], "programming");
  expect(result).toMatchObject({ counted: ["a"], percent: 100, score: 40, totals: { concept: { completed: 5, total: 5 }, quiz: { completed: 5, total: 5 }, practice: { completed: 4, total: 4 } } });
  expect(result.excused.map((item) => item.lessonId)).toEqual(["b"]);
  // Another student's excusal and a lesson outside the report change nothing.
  expect(assessmentResult(value, ["a", "b"], [excuse("b", null, "other"), excuse("c")], "programming").percent).toBe(52);
  // With every chosen lesson excused there is nothing to grade.
  expect(assessmentResult(value, ["a", "b"], [excuse("a"), excuse("b")], "programming")).toMatchObject({ counted: [], percent: null, score: null });
});

test("CSV는 개수를 숫자 칸에 두고, 수식으로 실행될 닉네임을 글자로 막음", () => {
  const lessons = [{ id: "a", title: "변수", opened: true }, { id: "b", title: "조건 \"심화\"", opened: false }];
  const csv = assessmentCsv("2학년 10반", lessons, [row("=HYPERLINK(1)", [5, 5, 4], [5, 5, 0]), row(undefined, [0, 0, 0], [0, 0, 0])], [], "programming");
  const [header, first, second] = csv.split("\r\n");
  expect(header).toBe([
    "반", "학번", "닉네임", "전체 진행률(%)", "점수", "반영 수업 수(전체 2)", "인정결석 제외 수업", "개념 완료", "개념 전체", "퀴즈 완료", "퀴즈 전체", "실습 완료", "실습 전체",
    "변수 개념(전체 5)", "변수 퀴즈(전체 5)", "변수 실습(전체 4)", "조건 \"\"심화\"\" 개념(전체 5)", "조건 \"\"심화\"\" 퀴즈(전체 5)", "조건 \"\"심화\"\" 실습(전체 3)",
  ].map((value) => `"${value}"`).join(","));
  expect(first).toBe(["2학년 10반", "21001", "'=HYPERLINK(1)", "85", "32", "2", "", "10", "10", "10", "10", "4", "7", "5", "5", "4", "5", "5", "0"].map((value) => `"${value}"`).join(","));
  expect(second).toBe(["2학년 10반", "21001", "", "0", "8", "2", "", "0", "10", "0", "10", "0", "7", "0", "0", "0", "0", "0", "0"].map((value) => `"${value}"`).join(","));
  expect(csv).not.toMatch(/"\d+\/\d+"/);
});

test("CSV: 인정결석 수업은 사유와 함께 적고, 그 수업 칸은 '인정', 진행률·점수는 남은 수업으로 계산", () => {
  const lessons = [{ id: "a", title: "변수", opened: true }, { id: "b", title: "조건", opened: true }];
  const students = [row("가", [5, 5, 4], [0, 0, 0]), { ...row("나", [0, 0, 0], [0, 0, 0]), uid: "v", studentId: "21002" }];
  const csv = assessmentCsv("2학년 10반", lessons, students, [excuse("b", "field-trip"), excuse("a", null, "v"), excuse("b", "illness", "v")], "physical");
  const [, first, second] = csv.split("\r\n");
  expect(first).toBe(["2학년 10반", "21001", "가", "100", "30", "1", "조건(체험학습)", "5", "5", "5", "5", "4", "4", "5", "5", "4", "인정", "인정", "인정"].map((value) => `"${value}"`).join(","));
  // Every lesson excused: percent and score stay blank for the teacher to decide.
  expect(second).toBe(["2학년 10반", "21002", "나", "", "", "0", "변수 · 조건(질병)", "0", "0", "0", "0", "0", "0", "인정", "인정", "인정", "인정", "인정", "인정"].map((value) => `"${value}"`).join(","));
});
