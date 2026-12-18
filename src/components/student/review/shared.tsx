"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { WorkController, LessonMode } from "../work-controller";
import { basicReviewCheck, sameReviewProject } from "@/lib/classroom/review/project";
import type { AiResult, AiTask } from "@/lib/classroom/review/ai";
import styles from "./review.module.css";
export type ReviewController = WorkController;
// Whether the lesson these practices belong to is a regular lesson of the class's school year. The practices were
// written for optional reviews, whose wording ("복습 기록", "성적에 반영하지 않아요") is wrong for a regular lesson.
export const RegularLesson = createContext(false);
export const useRecordWord = () => useContext(RegularLesson) ? "제출 기록" : "복습 기록";
export function useReviewAi(controller: ReviewController, mode: LessonMode = "student") {
  const [result, setResult] = useState<AiResult | null>(null), [error, setError] = useState(""), [remaining, setRemaining] = useState<number | null>(null);
  async function ask(task: AiTask, input: string, missionId?: string) {
    setError(""); setResult(null);
    if (mode === "preview") { setError("교사 미리보기에서는 AI를 호출하지 않아요. 직접 입력과 기본 구조 검사를 체험할 수 있어요."); return; }
    try { const reply = await controller.requestAi(task, input, missionId); if (reply) { setResult(reply.result); setRemaining(reply.remaining); } else setError("작품이 바뀌었거나 저장을 완료하지 못했어요. 현재 입력을 확인하고 다시 요청해 주세요."); }
    catch (error) { setError(error instanceof Error ? error.message : "AI 도움을 받지 못했어요. 입력은 보존됩니다."); }
  }
  const clear = useCallback(() => { setResult(null); setError(""); }, []);
  return { result, error, remaining, ask, clear };
}
export function ReviewSubmit({ controller, missionId, mode = "student" }: { controller: ReviewController; missionId?: string; mode?: LessonMode }) {
  const { draft, work } = controller, project = draft.reviewProject!, saved = missionId ? work.missions?.[missionId] : work;
  const valid = saved?.validation?.passed && sameReviewProject(project, saved.validation.reviewProject, missionId), submitted = sameReviewProject(project, saved?.submission?.reviewProject, missionId);
  const [focus, setFocus] = useState(0), feedback = useRef<HTMLDivElement>(null);
  const failed = useRef(false), regular = useContext(RegularLesson), record = useRecordWord();
  useEffect(() => { if (focus) { if (failed.current) document.getElementById("work-action-error")?.focus(); else feedback.current?.focus(); } }, [focus]);
  async function action(type: "validate-practice" | "submit-practice" | "request-review") { failed.current = !await controller.perform({ type, ...(missionId ? { missionId } : {}) }); setFocus(value => value + 1); }
  const canRequest = basicReviewCheck(project, missionId).passed && work.aiReview && sameReviewProject(project, work.aiReview.project, missionId) && work.aiReview.verdict !== "pass";
  return <section className={styles.panel} aria-label="작품 검증과 제출"><h3>{mode === "preview" ? "검증과 제출 체험" : `${record} 남기기`}</h3><p className={styles.muted}>{mode === "preview" ? "이 창에서 기본 검증과 제출을 체험해요. AI·선생님 확인 요청은 사용하지 않으며 학생 기록에 반영되지 않아요." : regular ? "제출본과 현재 수정본은 따로 유지돼요." : "이 활동은 성적에 반영하지 않아요. 제출본과 현재 수정본은 따로 유지돼요."}</p><div className={styles.actions}><Button disabled={controller.busy || controller.aiBusy || controller.actionBlocked} onClick={() => void action("validate-practice")}>작품 검증</Button><Button variant="outline" disabled={controller.busy || controller.aiBusy || controller.actionBlocked || !valid || submitted} onClick={() => void action("submit-practice")}>{submitted ? mode === "preview" ? "체험 제출 확인" : "이 작품 제출 완료" : mode === "preview" ? "체험 제출" : saved?.submission ? "수정한 작품 제출" : "작품 제출"}</Button>{mode === "student" && canRequest && <Button variant="outline" disabled={controller.busy || controller.aiBusy || controller.actionBlocked} onClick={() => void action("request-review")}>선생님 확인 요청</Button>}</div><div id="review-action-feedback" ref={feedback} tabIndex={-1} role="status">{saved?.validation && sameReviewProject(project, saved.validation.reviewProject, missionId) && <p className={styles.feedback}>{saved.validation.message}</p>}{submitted && <p>{mode === "preview" ? "체험 제출을 확인했어요. 학생 기록에는 반영되지 않아요." : regular ? "작품을 제출했어요." : "복습 작품을 제출했어요."}</p>}{saved?.submission && !submitted && <p className={styles.muted}>이전 제출본은 보존되어 있어요. 현재 작품을 다시 검증해 제출할 수 있어요.</p>}{work.review && <p className={styles.muted}>{work.review.status === "pending" ? "선생님 확인 대기 중이에요. 요청본을 유지하며 수정본을 계속 편집할 수 있어요." : work.review.message}</p>}</div></section>;
}
