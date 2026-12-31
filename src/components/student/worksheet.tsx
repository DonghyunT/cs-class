"use client";
import { useState } from "react";
import { CheckCircle2, ExternalLink, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { practiceMatches } from "@/lib/classroom/progress";
import type { Lesson, WorkAction } from "@/lib/classroom/types";
import { allFields, askedFields, isBlank, requiredFields, worksheetAnswerText, worksheetGaps, writtenLength, type Worksheet as Answers, type WorksheetAnswer, type WorksheetDef, type WorksheetField } from "@/lib/classroom/worksheet";
import type { LessonMode, WorkController } from "./work-controller";
import styles from "./worksheet.module.css";

const inputId = (fieldId: string) => `worksheet-${fieldId}`;
const timeLabel = (value: number) => new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Seoul" }).format(value);

// The answers to read, for the student's own submission and the teacher. A question taken out later shows if it was answered.
export function WorksheetAnswers({ def, worksheet }: { def: WorksheetDef; worksheet: Answers }) {
  return <dl className={styles.answers}>{allFields(def).filter((field) => !field.retired || !isBlank(worksheet.answers[field.id])).map((field) => <div key={field.id}>
    <dt>{field.label}{field.retired && " (지금은 없는 문항)"}</dt>
    <dd data-blank={isBlank(worksheet.answers[field.id])}>{worksheetAnswerText(field, worksheet.answers[field.id]) || "쓰지 않았어요"}</dd>
  </div>)}</dl>;
}

function Field({ field, answer, message, locked, onChange }: { field: WorksheetField; answer: WorksheetAnswer | undefined; message?: string; locked: boolean; onChange: (answer: WorksheetAnswer) => void }) {
  const id = inputId(field.id), note = `${id}-note`;
  const mark = <span className={styles.mark} data-required={field.required}>{field.required ? "필수" : "선택"}</span>;
  const alert = message && <span className={styles.gap}>{message}</span>;
  if (field.type === "text") {
    const value = typeof answer === "string" ? answer : "", written = writtenLength(value);
    return <div className={styles.field} data-gap={!!message}>
      <label htmlFor={id}>{field.label}{mark}</label>
      <textarea id={id} rows={4} value={value} maxLength={field.maxChars} placeholder={field.placeholder} disabled={locked} aria-required={field.required} aria-invalid={!!message} aria-describedby={note} onChange={(event) => onChange(event.target.value)} />
      <p id={note} className={styles.note}><span>{written}자{field.minChars > 0 && ` / ${field.minChars}자 이상`}</span>{alert}</p>
    </div>;
  }
  const { multiple } = field, picked = answer ? [answer].flat() : [];
  return <fieldset className={styles.field} data-gap={!!message} disabled={locked} aria-describedby={note}>
    <legend>{field.label}{mark}</legend>
    <div className={styles.options}>{field.options.map((option, index) => {
      const checked = picked.includes(option.id);
      return <label key={option.id} data-checked={checked}>
        <input id={index ? undefined : id} type={multiple ? "checkbox" : "radio"} name={id} checked={checked} disabled={!!multiple && !checked && picked.length >= multiple.max}
          onChange={() => onChange(!multiple ? option.id : checked ? picked.filter((item) => item !== option.id) : field.options.flatMap((item) => item.id === option.id || picked.includes(item.id) ? [item.id] : []))} />
        <span>{option.label}</span>
      </label>;
    })}</div>
    <p id={note} className={styles.note}>{multiple && <span>{multiple.min === multiple.max ? `${multiple.min}개` : `${multiple.min}~${multiple.max}개`} 고르기 · {picked.length}개 골랐어요</span>}{alert}</p>
  </fieldset>;
}

export function Worksheet({ lesson, controller, mode, locked, actionLocked, runAction }: { lesson: Lesson; controller: WorkController; mode: LessonMode; locked: boolean; actionLocked: boolean; runAction: (action: WorkAction, focusId: string) => Promise<void> }) {
  const { draft, work, update, busy } = controller, def = lesson.practice.worksheet!, preview = mode === "preview";
  // What is missing is pointed out only after the student tries to submit, then follows what they write.
  const [tried, setTried] = useState(false);
  const answers = draft.worksheet?.answers ?? {}, gaps = worksheetGaps(def, draft.worksheet), shown = tried ? gaps : [];
  const required = requiredFields(def), done = required.filter((field) => !gaps.some((gap) => gap.id === field.id)).length;
  const submitted = !!work.submission && practiceMatches(draft, work.submission);
  const focusField = (id: string) => document.getElementById(inputId(id))?.focus();
  function submit() {
    setTried(gaps.length > 0);
    if (gaps.length) focusField(gaps[0].id); else void runAction({ type: "submit-practice" }, "submitted-heading");
  }
  return <div className={styles.worksheet}>
    {work.submission?.worksheet && <div className={styles.submitted}>
      <CheckCircle2 size={20} aria-hidden="true" />
      <div>
        <strong id="submitted-heading" tabIndex={-1}>{preview ? "이 창에서 체험 제출을 확인했어요." : "제출한 활동지가 있어요."}</strong>
        <p>{preview ? "체험한 제출본은 초기화하거나 나가기 전까지 유지해요." : `${timeLabel(work.submission.submittedAt)} 제출 · 고치는 동안에도 제출본은 그대로 있어요.`}</p>
        <details><summary>제출한 답 보기</summary><WorksheetAnswers def={def} worksheet={work.submission.worksheet} /></details>
      </div>
    </div>}
    {def.sections.map((section) => ({ ...section, fields: section.fields.filter((field) => !field.retired) })).map((section) => <section key={section.id} className={styles.section} aria-labelledby={`worksheet-section-${section.id}`}>
      <h3 id={`worksheet-section-${section.id}`}>{section.title}</h3>
      {section.guide && <p className={styles.guide}>{section.guide}</p>}
      {!!section.links?.length && <div className={styles.links}>
        <ul>{section.links.map((link) => <li key={link.url}><a href={link.url} target="_blank" rel="noopener noreferrer">{link.label}<ExternalLink size={15} aria-hidden="true" /><span className={styles.srOnly}> (새 탭)</span></a>{link.note && <span>{link.note}</span>}</li>)}</ul>
        <p>다른 사이트로 이동해요. 이름이나 얼굴 사진은 올리지 마세요.</p>
      </div>}
      {section.fields.map((field) => <Field key={field.id} field={field} answer={answers[field.id]} message={shown.find((gap) => gap.id === field.id)?.message} locked={locked} onChange={(answer) => update({ ...draft, worksheet: { answers: { ...answers, [field.id]: answer } } })} />)}
    </section>)}
    <div className={styles.submit}>
      {shown.length > 0 && <div role="alert" className={styles.gaps}><strong>아직 마치지 않은 문항이 {shown.length}개 있어요.</strong><ul>{shown.map((gap) => <li key={gap.id}><button type="button" onClick={() => focusField(gap.id)}>{gap.label}</button><span>{gap.message}</span></li>)}</ul></div>}
      <p>{required.length ? `필수 ${required.length}개 중 ${done}개를 마쳤어요.` : `문항 ${askedFields(def).length}개가 모두 선택이에요.`}{work.submission && !submitted && " 고친 내용은 다시 제출해야 반영돼요."}</p>
      <Button disabled={actionLocked || submitted} onClick={submit}><Send size={16} aria-hidden="true" />{busy ? "처리 중…" : submitted ? preview ? "체험 제출 완료" : "제출 완료" : `${work.submission ? "고친 활동지" : "활동지"} ${preview ? "체험 제출" : "제출"}`}</Button>
    </div>
  </div>;
}
