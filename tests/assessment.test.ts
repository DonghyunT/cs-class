import { expect, test } from "@playwright/test";
import { crc32 } from "node:zlib";
import { ASSESSMENT_PARTS, assessmentPart, assessmentResult, assessmentScore, assessmentSheet, courseResult, courseSheet, formatScale, rowPercent, scoreOn, validateScale } from "../src/lib/classroom/assessment";
import { RELEASED_LESSONS } from "../src/lib/classroom/catalog";
import { assessmentLessons } from "../src/lib/classroom/assessment-items";
import { curriculumFor } from "../src/lib/classroom/curriculum";
import { overallPercent, progressForItems } from "../src/lib/classroom/progress";
import type { AssessmentRow, ExcusedLesson } from "../src/lib/classroom/types";
import { type XlsxSheet, xlsx } from "../src/lib/classroom/xlsx";

test("2026 수행평가는 최신 수업에서 문항과 필수 미션이 달라져도 당시 항목만 센다", () => {
  const curriculum = curriculumFor(2026);
  const criteria = assessmentLessons(curriculum);
  expect(criteria).toHaveLength(9);
  const live = RELEASED_LESSONS.find(lesson => lesson.id === "programming-13")!;
  const { concepts, quiz, practice } = live;
  try {
    live.concepts = [];
    live.quiz = [{ ...quiz[0], id: "renamed" }, ...quiz.slice(1), { ...quiz[0], id: "added" }];
    live.practice = { type: "none", title: "", description: "", blocks: [] };
    const old = assessmentLessons(curriculum);
    expect(old).toEqual(criteria);
    const first = old.find(lesson => lesson.id === live.id)!;
    const work = { conceptSolved: ["pc0"], quizSolved: ["language", "added"], submission: null, updatedAt: 1,
      missions: { name: { submission: true }, optional: { submission: true } } };
    expect(progressForItems(first, work)).toMatchObject({
      concept: { completed: 1, total: 5 }, quiz: { completed: 1, total: 5 }, practice: { completed: 1, total: 4 },
    });
    const next = assessmentLessons(curriculumFor(2027)).find(lesson => lesson.id === live.id)!;
    expect(progressForItems(next, work)).toMatchObject({ concept: { total: 0 }, quiz: { completed: 1, total: 6 }, practice: { total: 0 } });
  } finally {
    Object.assign(live, { concepts, quiz, practice });
  }
});

test("2026 두 영역의 평가 항목 수와 1문항 차이의 점수", () => {
  const curriculum = curriculumFor(2026);
  for (const course of curriculum.courses) {
    const lessons = assessmentLessons(curriculum).filter(l => course.lessonIds.includes(l.id));
    const progress = Object.fromEntries(lessons.map(l => [l.id, progressForItems(l, {
      conceptSolved: [...l.concepts], quizSolved: [...l.quiz], updatedAt: 1, submission: null,
      missions: Object.fromEntries((typeof l.practice === "string" ? [] : l.practice).map(id => [id, { submission: true }])),
    })]));
    const student = { uid: "sample", studentId: "20101", progress };
    const part = course.id === "programming" ? "programming" : "physical";
    const full = assessmentResult(student, course.lessonIds, [], part);
    expect([full.totals.concept.total, full.totals.quiz.total, full.totals.practice.total, full.score])
      .toEqual(part === "programming" ? [24, 25, 16, 40] : [20, 20, 12, 30]);
    progress[lessons[0].id].quiz.completed--;
    expect(assessmentResult(student, course.lessonIds, [], part)).toMatchObject({ percent: 98, score: full.score! - 2 });
  }
});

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

const values = (sheet: XlsxSheet) => sheet.rows.map((cells) => cells.map((cell) => cell.value));
const styles = (cells: XlsxSheet["rows"][number]) => cells.map((cell) => cell.style);

test("엑셀 시트: 제목 줄과 두 줄 머리글 아래 학생 줄을 두고, 개수는 '완료/전체'로 적어 덜 끝낸 칸을 표시", () => {
  const lessons = [{ id: "a", title: "변수", opened: true }, { id: "b", title: "조건 \"심화\"", opened: false }];
  const sheet = assessmentSheet(2026, "2학년 10반", "2026-12-11 10:30", lessons, [row("=HYPERLINK(1)", [5, 5, 4], [5, 5, 0]), row(undefined, [0, 0, 0], [0, 0, 0])], [], "programming");
  expect(sheet.name).toBe("프로그래밍");
  const [title, head, stages, first, second] = values(sheet);
  expect(title).toEqual(["2026학년도 2학년 10반 · 프로그래밍 수행평가(40점 만점) · 2026-12-11 10:30 기준"]);
  expect(head).toEqual(["반", "학번", "닉네임", "전체 진행률(%)", "점수", "반영 수업 수(전체 2)", "인정결석 제외 수업", "단계별 합계", "", "", "변수", "", "", "조건 \"심화\"", "", ""]);
  expect(stages).toEqual(["", "", "", "", "", "", "", "개념", "퀴즈", "실습", "개념", "퀴즈", "실습", "개념", "퀴즈", "실습"]);
  // Progress and score stay numbers; the nickname is kept as typed because the writer stores text, never a formula.
  expect(first).toEqual(["2학년 10반", 21001, "=HYPERLINK(1)", 85, 32, 2, "", "10/10", "10/10", "4/7", "5/5", "5/5", "4/4", "5/5", "5/5", "0/3"]);
  expect(second).toEqual(["2학년 10반", 21001, "", 0, 8, 2, "", "0/10", "0/10", "0/7", "0/5", "0/5", "0/4", "0/5", "0/5", "0/3"]);
  expect(styles(sheet.rows[3])).toEqual(["center", "center", "text", "center", "strong", "center", "text", "center", "center", "todo", "center", "center", "center", "center", "center", "todo"]);
  // Fixed columns span both header rows; a lesson's title spans its three stages.
  expect(sheet.merges).toEqual([...[0, 1, 2, 3, 4, 5, 6].map((column) => [1, column, 2, column]), [1, 7, 1, 9], [1, 10, 1, 12], [1, 13, 1, 15]]);
  expect(sheet.frozen).toEqual({ rows: 3, columns: 5 });
  for (const cells of sheet.rows.slice(1)) expect(cells).toHaveLength(sheet.widths.length);
});

test("엑셀 시트: 인정결석 수업은 사유와 함께 적고 그 수업 칸은 '인정', 진행률·점수는 남은 수업으로 계산", () => {
  const lessons = [{ id: "a", title: "변수", opened: true }, { id: "b", title: "조건", opened: true }];
  const students = [row("가", [5, 5, 4], [0, 0, 0]), { ...row("나", [0, 0, 0], [0, 0, 0]), uid: "v", studentId: "21002" }];
  const sheet = assessmentSheet(2026, "2학년 10반", "2026-12-11 10:30", lessons, students, [excuse("b", "field-trip"), excuse("a", null, "v"), excuse("b", "illness", "v")], "physical");
  expect(sheet.name).toBe("피지컬 컴퓨팅");
  const [title, , , first, second] = values(sheet);
  expect(title).toEqual(["2026학년도 2학년 10반 · 피지컬 컴퓨팅 수행평가(30점 만점) · 2026-12-11 10:30 기준"]);
  expect(first).toEqual(["2학년 10반", 21001, "가", 100, 30, 1, "조건(체험학습)", "5/5", "5/5", "4/4", "5/5", "5/5", "4/4", "인정", "인정", "인정"]);
  expect(styles(sheet.rows[3]).slice(-3)).toEqual(["excused", "excused", "excused"]);
  // Every lesson excused: percent and score stay blank for the teacher to decide.
  expect(second).toEqual(["2학년 10반", 21002, "나", null, null, 0, "변수 · 조건(질병)", "-", "-", "-", "인정", "인정", "인정", "인정", "인정", "인정"]);
});

// Reads a stored ZIP back through its central directory, checking each file's checksum the way Excel does.
function unzip(bytes: Uint8Array): Map<string, string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), end = bytes.length - 22, files = new Map<string, string>();
  expect(view.getUint32(end, true)).toBe(0x06054b50);
  let at = view.getUint32(end + 16, true);
  expect(at + view.getUint32(end + 12, true)).toBe(end);
  for (let index = 0; index < view.getUint16(end + 10, true); index += 1) {
    expect(view.getUint32(at, true)).toBe(0x02014b50);
    const size = view.getUint32(at + 24, true), nameLength = view.getUint16(at + 28, true), local = view.getUint32(at + 42, true);
    const name = Buffer.from(bytes.subarray(at + 46, at + 46 + nameLength)).toString("utf8");
    expect(view.getUint32(local, true)).toBe(0x04034b50);
    expect([view.getUint16(local + 8, true), view.getUint32(local + 18, true), view.getUint16(local + 26, true)]).toEqual([0, size, nameLength]);
    const data = bytes.subarray(local + 30 + nameLength, local + 30 + nameLength + size);
    expect(crc32(data), name).toBe(view.getUint32(at + 16, true));
    expect(view.getUint32(local + 14, true), name).toBe(crc32(data));
    files.set(name, Buffer.from(data).toString("utf8"));
    at += 46 + nameLength;
  }
  expect(at).toBe(end);
  return files;
}

test("xlsx: 체크섬이 맞는 ZIP에 시트를 나눠 담고, 글자는 수식이 되지 않는 글자 칸으로·숫자는 숫자 칸으로 적음", () => {
  const sheet = (name: string): XlsxSheet => ({
    name, widths: [10, 12], heights: { 0: 20 }, merges: [[0, 0, 0, 1]], frozen: { rows: 1, columns: 2 },
    rows: [[{ value: "=1+1 <&>\u0001\"", style: "text" }, { value: 3, style: "center" }, { value: "3/5", style: "todo" }, { value: null, style: "head" }, ...Array.from({ length: 24 }, () => ({ value: "", style: "plain" as const }))]],
  });
  const files = unzip(xlsx([sheet("프로그래밍"), sheet("a/b[c]")]));
  expect([...files.keys()]).toEqual(["[Content_Types].xml", "_rels/.rels", "xl/workbook.xml", "xl/_rels/workbook.xml.rels", "xl/styles.xml", "xl/worksheets/sheet1.xml", "xl/worksheets/sheet2.xml"]);
  // Characters Excel forbids in a sheet name become spaces.
  expect(files.get("xl/workbook.xml")).toContain('<sheets><sheet name="프로그래밍" sheetId="1" r:id="rId1"/><sheet name="a b c " sheetId="2" r:id="rId2"/></sheets>');
  expect(files.get("xl/_rels/workbook.xml.rels")).toContain('<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>');
  expect(files.get("[Content_Types].xml")).toContain('PartName="/xl/worksheets/sheet2.xml"');
  const xml = files.get("xl/worksheets/sheet1.xml")!;
  // Markup is escaped and the control character XML forbids is dropped.
  expect(xml).toContain('<row r="1" ht="20" customHeight="1"><c r="A1" s="3" t="inlineStr"><is><t xml:space="preserve">=1+1 &lt;&amp;&gt;&quot;</t></is></c><c r="B1" s="4"><v>3</v></c><c r="C1" s="7" t="inlineStr"><is><t xml:space="preserve">3/5</t></is></c><c r="D1" s="2"/>');
  expect(xml).toContain('<c r="Z1" s="0"/><c r="AA1" s="0"/><c r="AB1" s="0"/></row>');
  expect(xml).not.toContain("<f>");
  expect(xml).toContain('<pane xSplit="2" ySplit="1" topLeftCell="C2" activePane="bottomRight" state="frozen"/>');
  expect(xml).toContain('<mergeCells count="1"><mergeCell ref="A1:B1"/></mergeCells>');
  expect(xml).toContain('<col min="2" max="2" width="12" customWidth="1"/>');
  // Print settings come as the pair Excel itself writes, after the merged cells.
  expect(xml).toContain('</mergeCells><pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>');
  // Each of the eight styles the sheets use has its format.
  expect(files.get("xl/styles.xml")!.match(/<xf [^>]*xfId="0"/g)).toHaveLength(8);
});

test("강좌별 배점은 구간당 감점 점수를 바꿔 계산할 수 있고 입력 범위를 검사함", () => {
  expect(scoreOn(100, { max: 30, step: 5, deduct: 3, floor: 6 })).toBe(30);
  expect(scoreOn(99, { max: 30, step: 5, deduct: 3, floor: 6 })).toBe(27);
  expect(scoreOn(95, { max: 30, step: 5, deduct: 3, floor: 6 })).toBe(27);
  expect(scoreOn(94, { max: 30, step: 5, deduct: 3, floor: 6 })).toBe(24);
  expect(scoreOn(50, { max: 30, step: 5, deduct: 1, floor: 0 })).toBe(20);
  expect(scoreOn(0, { max: 30, step: 5, deduct: 5, floor: 6 })).toBe(6);
  expect(scoreOn(90, { max: 25, step: 10, floor: 5 })).toBe(23);
  expect(scoreOn(0, { max: 10, step: 10, deduct: 1, floor: 10 })).toBe(10);

  expect(validateScale({ max: 30, step: 5, deduct: 3, floor: 6 })).toBeNull();
  expect(validateScale({ max: 100, step: 1, deduct: 1, floor: 0 })).toBeNull();
  expect(validateScale({ max: 10, step: 10, deduct: 10, floor: 10 })).toBeNull();
  expect(validateScale({ max: 0, step: 5, deduct: 2, floor: 0 })).toContain("만점");
  expect(validateScale({ max: 101, step: 5, deduct: 2, floor: 0 })).toContain("만점");
  expect(validateScale({ max: 30, step: 0, deduct: 2, floor: 0 })).toContain("감점 기준 구간");
  expect(validateScale({ max: 30, step: 5, deduct: 0, floor: 0 })).toContain("구간당 감점");
  expect(validateScale({ max: 30, step: 5, deduct: 31, floor: 0 })).toContain("만점(30점)보다 클 수 없어요");
  expect(validateScale({ max: 30, step: 5, deduct: 2, floor: -1 })).toContain("최저점");
  expect(validateScale({ max: 30, step: 5, deduct: 2, floor: 31 })).toContain("만점(30점)보다 클 수 없어요");
  expect(validateScale({ max: 30.5, step: 5, deduct: 2, floor: 6 })).toContain("만점");
  expect(formatScale({ max: 30, step: 5, deduct: 3, floor: 6 })).toBe("30점 만점 · 5% 모자랄 때마다 3점 감점 · 최저 6점");
});

test("수업 평균 강좌도 정한 배점으로 점수와 엑셀 시트를 계산하고 배점이 없으면 비움", () => {
  const lessons = [{ id: "a", title: "추상화", opened: true }, { id: "b", title: "알고리즘", opened: true }];
  const students = [row("가", [5, 5, 4], [5, 5, 0]), { ...row("나", [0, 0, 0], [0, 0, 0]), uid: "v", studentId: "21002" }];
  const scale = { max: 30, step: 5, deduct: 3, floor: 6 };
  // a is 100%, b is (1 + 1 + 0)/3 = 2/3 -> mean 5/6 = 83% -> 17% short -> ceil(17/5) = 4 cuts -> 30 - 12 = 18점.
  expect(courseResult(students[0], ["a", "b"], [], "lesson-mean", scale)).toMatchObject({ percent: 83, score: 18, done: 1 });
  expect(courseResult(students[0], ["a", "b"], [], "lesson-mean", undefined)).toMatchObject({ percent: 83, score: null, done: 1 });

  const withScale = courseSheet(2027, "2학년 1반", "2027-04-01 10:00", lessons, students, [excuse("a", "illness", "v"), excuse("b", "illness", "v")], { name: "알고리즘", scale }, "lesson-mean");
  const [title, , , first, second] = values(withScale);
  expect(title).toEqual(["2027학년도 2학년 1반 · 알고리즘 강좌 진도율(30점 만점) · 2027-04-01 10:00 기준"]);
  expect(first.slice(0, 8)).toEqual(["2학년 1반", 21001, "가", 83, 18, 2, 1, ""]);
  expect(second.slice(0, 8)).toEqual(["2학년 1반", 21002, "나", null, null, 0, 0, "추상화(질병) · 알고리즘(질병)"]);

  const withoutScale = courseSheet(2027, "2학년 1반", "2027-04-01 10:00", lessons, students, [], { name: "알고리즘" }, "lesson-mean");
  expect(values(withoutScale)[0]).toEqual(["2027학년도 2학년 1반 · 알고리즘 강좌 진도율(배점 미정) · 2027-04-01 10:00 기준"]);
  expect(values(withoutScale)[3].slice(3, 5)).toEqual([83, null]);
});
