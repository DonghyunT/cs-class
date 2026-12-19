import { findLesson } from "./catalog";
import { regularIdsOf, type Curriculum } from "./curriculum";
import { progressItems, type ProgressItems } from "./progress";

// 2026-12-08 (#157). Keep these IDs independent of the live catalog, including retired missions.
// Course membership, scales and the stage-sum rule are fixed in the 2026 curriculum.
type AssessmentItems = ProgressItems & { title: string };
const items2026: Readonly<Record<string, AssessmentItems>> = {
  "programming-13": {
    title: "프로그래밍의 기초", concepts: ["pc4", "pc0", "pc1", "pc2", "pc3"],
    quiz: ["language", "flow", "variable", "answer", "signal"], practice: ["name", "multiply", "move", "keys"],
  },
  "conditionals": {
    title: "조건에 따라 달라지는 프로그램", concepts: ["cc0", "cc1", "cc2", "cc3", "cc4"],
    quiz: ["order", "pass", "and", "multi", "bug"], practice: ["average", "pass", "freethrow"],
  },
  "loops": {
    title: "반복으로 똑똑하게", concepts: ["lc0", "lc1", "lc2", "lc3", "lc4"],
    quiz: ["distance", "pentagon", "counter", "until", "nested"], practice: ["square", "polygon", "tree"],
  },
  "functions": {
    title: "나만의 명령, 함수", concepts: ["fc0", "fc1", "fc2", "fc3", "fc4"],
    quiz: ["calls", "repeat-call", "edit-definition", "reset-bug", "missing-call"], practice: ["cat-walk", "windows", "fix-shapes"],
  },
  "brick-breaker": {
    title: "변수와 조건으로 만드는 벽돌 깨기", concepts: ["bc0", "bc1", "bc2", "bc3"],
    quiz: ["bq1", "bq2", "bq3", "bq4", "bq5"], practice: ["paddle", "ball", "brick"],
  },
  "hamster-robot": {
    title: "햄스터S와 만나는 피지컬 컴퓨팅", concepts: ["hc0", "hc1", "hc2", "hc3", "hc4"],
    quiz: ["hq1", "hq2", "hq3", "hq4", "hq5"], practice: ["robot-go", "robot-signal", "robot-sensor"],
  },
  "hamster-board": {
    title: "햄스터S 말판 위 길 찾기", concepts: ["mc0", "mc1", "mc2", "mc3", "mc4"],
    quiz: ["mq1", "mq2", "mq3", "mq4", "mq5"], practice: ["board-path", "board-avoid", "board-music"],
  },
  "hamster-line": {
    title: "햄스터S 보물찾기 자율주행", concepts: ["sc0", "sc1", "sc2", "sc3", "sc4"],
    quiz: ["sq1", "sq2", "sq3", "sq4", "sq5"], practice: ["line-measure", "line-treasure", "line-diy"],
  },
  "hamster-pet": {
    title: "햄스터S 나를 따라오는 반려 로봇", concepts: ["tc0", "tc1", "tc2", "tc3", "tc4"],
    quiz: ["tq1", "tq2", "tq3", "tq4", "tq5"], practice: ["pet-measure", "pet-follow", "pet-character"],
  },
};

export function assessmentLessons(curriculum: Curriculum) {
  return regularIdsOf(curriculum).map(id => {
    if (curriculum.id === "2026") {
      const items = items2026[id];
      if (!items) throw new Error("Missing 2026 assessment items for " + id);
      return { id, ...items };
    }
    const lesson = findLesson(id);
    if (!lesson) throw new Error("Missing assessment lesson " + id);
    return { id, title: lesson.title, ...progressItems(lesson) };
  });
}
