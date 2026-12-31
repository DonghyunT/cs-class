import { assembledIds } from "@/lib/classroom/assemble";
import { missionsFor, parseProgrammingProject } from "@/lib/classroom/programming-entry";
import { isReviewType, type ReviewProject } from "@/lib/classroom/review/project";
import type { Lesson, Question, WorkDraft } from "@/lib/classroom/types";
import { askedFields, worksheetAnswerText } from "@/lib/classroom/worksheet";
import { stableJson, workContent } from "./work-draft";

export const STAGE_LABELS = { concept: "개념", quiz: "퀴즈", practice: "실습" } as const;

const answerText = (question: Question, answer?: string) => question.assemble && answer ? `블록 ${assembledIds(answer).length}개 조립` : question.options.find((option) => option.id === answer)?.label ?? "미응답";
function projectText(project?: ReviewProject) {
  if (!project) return "아직 시작하지 않았어요";
  if (project.type === "sandwich") return `${project.commands.length}개 명령 · 작성 중: ${project.input}`;
  if (project.type === "abstraction") return `${project.current} → ${project.goal}`;
  if (project.type === "festival") return `하트 ${project.totalHearts}/${project.maxHearts}개`;
  return `${project.nodes.length}개 기호 · ${project.edges.length}개 연결`;
}

// Everything a save holds, in the lesson's order. `value` decides whether two saves differ: answers that read
// the same, such as "블록 3개 조립", can still be different work.
function draftItems(lesson: Lesson, draft: WorkDraft): { id: string; name: string; text: string; value: unknown }[] {
  const made = workContent(draft), { type } = lesson.practice;
  return [
    { id: "stage", name: "이어갈 단계", text: STAGE_LABELS[draft.stage], value: draft.stage },
    ...lesson.concepts.map((concept, i) => ({ id: `concept-${concept.id}`, name: `개념 ${i + 1}`, text: answerText(concept.question, draft.conceptAnswers[concept.id]), value: draft.conceptAnswers[concept.id] })),
    ...lesson.quiz.map((question, i) => ({ id: `quiz-${question.id}`, name: `퀴즈 ${i + 1}`, text: answerText(question, draft.quizAnswers[question.id]), value: draft.quizAnswers[question.id] })),
    ...(type === "programming" ? [...missionsFor(lesson.id).map((mission) => {
      const raw = draft.programming?.projects[mission.id];
      return { id: `mission-${mission.id}`, name: mission.title, text: raw ? `${parseProgrammingProject(raw)?.order.length ?? 0}개 블록` : "아직 시작하지 않았어요", value: made.programming?.projects[mission.id] };
    }), { id: "reflection", name: "오늘 발견한 것", text: draft.programming?.reflection || "미작성", value: draft.programming?.reflection || "" }] : isReviewType(type) ? [{ id: "project", name: lesson.mode === "review" ? "복습 작품" : "실습 작품", text: projectText(draft.reviewProject), value: made.reviewProject }]
      : type === "worksheet" ? askedFields(lesson.practice.worksheet!).map((field) => {
        const answer = draft.worksheet?.answers[field.id], text = worksheetAnswerText(field, answer);
        return { id: `worksheet-${field.id}`, name: field.label, text: text || "미작성", value: text };
      })
      : type === "entryjs" ? [{ id: "entry", name: "엔트리 블록", text: `${draft.practiceOrder.length}개 블록 조립됨`, value: [draft.practiceOrder, made.entryProject] }]
      : [{ id: "order", name: "실습 순서", text: draft.practiceOrder.map((id) => lesson.practice.blocks.find((block) => block.id === id)?.label).filter(Boolean).join(" → "), value: draft.practiceOrder }]),
  ];
}

// Only what differs between two saves, for the student choosing which one to continue with.
export function draftDifferences(lesson: Lesson, mine: WorkDraft, saved: WorkDraft) {
  const others = draftItems(lesson, saved);
  return draftItems(lesson, mine).flatMap(({ id, name, text, value }, index) => {
    const other = others[index];
    return stableJson(value) === stableJson(other.value) ? [] : [{ id, name, mine: text, saved: other.text, sameText: text === other.text }];
  });
}
