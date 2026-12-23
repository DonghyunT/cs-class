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
export const useRegularLesson = () => useContext(RegularLesson);
export function useReviewAi(controller: ReviewController, mode: LessonMode = "student") {
  const [result, setResult] = useState<AiResult | null>(null), [error, setError] = useState(""), [remaining, setRemaining] = useState<number | null>(null);
  async function ask(task: AiTask, input: string, missionId?: string) {
    setError(""); setResult(null);
    if (mode === "preview") { setError("교사 미리보기에서는 AI를 호출하지 않아요. 직접 입력과 기본 구조 검사를 체험할 수 있어요."); return; }
    try { const reply = await controller.requestAi(task, input, missionId); if (reply) { setResult(reply.result); setRemaining(reply.remaining); return true; } else setError("작품이 바뀌었거나 저장을 완료하지 못했어요. 현재 입력을 확인하고 다시 요청해 주세요."); }
    catch (error) { setError(error instanceof Error ? error.message : "AI 도움을 받지 못했어요. 입력은 보존됩니다."); }
    return false;
  }
  const clear = useCallback(() => { setResult(null); setError(""); }, []);
  return { result, error, remaining, ask, clear };
}
export function ReviewSubmit({ controller, missionId, mode = "student" }: { controller: ReviewController; missionId?: string; mode?: LessonMode }) {
  const { draft, work } = controller, project = draft.reviewProject!, saved = missionId ? work.missions?.[missionId] : work;
  const valid = saved?.validation?.passed && sameReviewProject(project, saved.validation.reviewProject, missionId), submitted = sameReviewProject(project, saved?.submission?.reviewProject, missionId);
  const [focus, setFocus] = useState(0), feedback = useRef<HTMLDivElement>(null);
  const failed = useRef(false), regular = useRegularLesson();
  useEffect(() => { if (focus) { if (failed.current) (document.getElementById("work-action-error") ?? document.getElementById("work-save-error"))?.focus(); else feedback.current?.focus(); } }, [focus]);
  const [lookupError, setLookupError] = useState("");
  const review = work.review?.missionId === missionId ? work.review : undefined;
  const previous = work.lastReviewDecision?.missionId === missionId ? work.lastReviewDecision : undefined;
  const sameRequest = !!review && sameReviewProject(project, review.project, missionId);
  const pending = review?.status === "pending";
  const unavailable = controller.busy || controller.aiBusy || controller.actionBlocked;
  const canRequest = mode === "student" && !(sameRequest && (pending || review?.status === "approved")) &&
    !(submitted && saved?.submission?.approvedByTeacher) && basicReviewCheck(project, missionId).passed &&
    work.aiReview && work.aiReview.missionId === missionId && sameReviewProject(project, work.aiReview.project, missionId) && work.aiReview.verdict !== "pass";

  async function action(type: "validate-practice" | "submit-practice" | "request-review") {
    setLookupError("");
    const mission = missionId ? { missionId } : {};
    failed.current = !await controller.perform(type === "request-review"
      ? { type, ...mission, ...(review ? { expected: { id: review.id, status: review.status } } : {}) }
      : { type, ...mission });
    setFocus(value => value + 1);
  }
  async function refresh() {
    setLookupError("");
    try { failed.current = !await controller.refreshReview(); }
    catch { failed.current = false; setLookupError("확인 결과를 불러오지 못했어요. 잠시 후 다시 조회해 주세요."); }
    setFocus(value => value + 1);
  }

  return <section className={styles.panel} aria-label="작품 검증과 제출">
    <h3>{mode === "preview" ? "검증과 제출 체험" : regular ? "검증하고 제출해요" : "복습 기록 남기기"}</h3>
    <p className={styles.muted}>{mode === "preview" ? "이 창에서 기본 검증과 제출을 체험해요. AI·선생님 확인 요청은 사용하지 않으며 학생 기록에 반영되지 않아요." : regular ? "제출본과 현재 수정본은 따로 유지돼요." : "이 활동은 성적에 반영하지 않아요. 제출본과 현재 수정본은 따로 유지돼요."}</p>
    <div className={styles.actions}>
      <Button disabled={unavailable} onClick={() => void action("validate-practice")}>작품 검증</Button>
      <Button variant="outline" disabled={unavailable || !valid || submitted} onClick={() => void action("submit-practice")}>{submitted ? mode === "preview" ? "체험 제출 확인" : "이 작품 제출 완료" : mode === "preview" ? "체험 제출" : saved?.submission ? "수정한 작품 제출" : "작품 제출"}</Button>
      {mode === "student" && pending && <Button variant="outline" disabled={unavailable || controller.saveState === "saving" || controller.saveState === "failed"} onClick={() => void refresh()}>확인 결과 조회</Button>}
      {canRequest && <Button variant="outline" disabled={unavailable} onClick={() => void action("request-review")}>{pending ? "수정한 작품으로 요청 변경" : review ? "선생님께 다시 확인 요청" : "선생님 확인 요청"}</Button>}
    </div>
    <div id="review-action-feedback" ref={feedback} tabIndex={-1} role="status">
      {saved?.validation && sameReviewProject(project, saved.validation.reviewProject, missionId) && (saved.validation.passed || !(pending && sameRequest)) && <p className={styles.feedback}>{saved.validation.message}</p>}
      {submitted && <p>{mode === "preview" ? "체험 제출을 확인했어요. 학생 기록에는 반영되지 않아요." : regular ? "작품을 제출했어요." : "복습 작품을 제출했어요."}</p>}
      {saved?.submission && !submitted && <p className={styles.muted}>이전 제출본은 보존되어 있어요. 현재 작품을 다시 검증해 제출할 수 있어요.</p>}
      {pending && <p className={styles.muted}>선생님 확인 대기 중이에요. {sameRequest ? "요청본을 유지하며 수정본을 계속 편집할 수 있어요." : "선생님께는 이전 요청본만 전달됐어요."}</p>}
      {review?.status === "replaced" && <p>직접 제출해서 확인 요청이 끝났어요.</p>}
      {review && (review.status === "changes" || review.status === "approved") && <p className={styles.feedback}>
        <strong>{sameRequest ? "이 작품" : "이전 요청본"}에 대한 선생님의 {review.status === "approved" ? "승인" : "수정 안내"}</strong><br />{review.message}
      </p>}
      {previous && <p className={styles.muted}><strong>이전 선생님 {previous.status === "approved" ? "승인" : "수정 안내"}</strong><br />{previous.message}</p>}
      {lookupError && <p role="alert">{lookupError}</p>}
    </div>
  </section>;
}
