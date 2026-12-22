"use client";

import { useRef, useState, type FormEvent, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SCALE_LIMITS, scaleProblem, scoreOn } from "@/lib/classroom/assessment";
import type { Course } from "@/lib/classroom/curriculum";
import type { StoredScale } from "@/lib/classroom/types";
import teacher from "./teacher.module.css";
import styles from "./assessment.module.css";

const DEFAULT_FIELDS = { max: "30", step: "5", deduct: "2", floor: "6" } as const;
const PREVIEW_PERCENTS = [100, 99, 90, 80, 50, 0] as const;

type ScaleFieldKey = keyof StoredScale;
const FIELDS: readonly { key: ScaleFieldKey; label: string; unit: string; limits: readonly [number, number] }[] = [
  { key: "max", label: "만점", unit: "점", limits: SCALE_LIMITS.max },
  { key: "step", label: "감점 기준 구간", unit: "%", limits: SCALE_LIMITS.step },
  { key: "deduct", label: "구간당 감점", unit: "점", limits: SCALE_LIMITS.deduct },
  { key: "floor", label: "최저점", unit: "점", limits: SCALE_LIMITS.floor },
];

const parseInteger = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : Number.NaN);

export function ScaleEditorDialog({ year, course, current, returnFocus, onSave, onReload, onClose }: {
  year: number;
  course: Course;
  current: StoredScale | null;
  returnFocus: RefObject<HTMLButtonElement | null>;
  onSave: (scale: StoredScale | null) => Promise<{ error: string | null; stale?: boolean }>;
  onReload: () => void;
  onClose: () => void;
}) {
  const [fields, setFields] = useState<Record<ScaleFieldKey, string>>(() =>
    current
      ? { max: String(current.max), step: String(current.step), deduct: String(current.deduct), floor: String(current.floor) }
      : { ...DEFAULT_FIELDS },
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [stale, setStale] = useState(false);
  const [clearing, setClearing] = useState(false);
  const pending = useRef(false);
  const maxInput = useRef<HTMLInputElement>(null);
  const clearCancel = useRef<HTMLButtonElement>(null);

  const parsed: Partial<StoredScale> = {
    max: parseInteger(fields.max),
    step: parseInteger(fields.step),
    deduct: parseInteger(fields.deduct),
    floor: parseInteger(fields.floor),
  };
  const problem = scaleProblem(parsed);
  const candidate = problem ? null : (parsed as StoredScale);
  const unchanged = !!candidate && !!current
    && candidate.max === current.max
    && candidate.step === current.step
    && candidate.deduct === current.deduct
    && candidate.floor === current.floor;

  function change(key: ScaleFieldKey, next: string) {
    setFields((previous) => ({ ...previous, [key]: next }));
    setError("");
    setStale(false);
  }

  async function submit(nextScale: StoredScale | null) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    setStale(false);
    const result = await onSave(nextScale);
    pending.current = false;
    setBusy(false);
    if (result.error) {
      setError(result.error);
      setStale(Boolean(result.stale));
    } else {
      onClose();
    }
  }

  function handleFormSubmit(event: FormEvent) {
    event.preventDefault();
    if (!busy && candidate && !unchanged) void submit(candidate);
  }

  return (
    <Dialog open onOpenChange={(next) => { if (!next && !pending.current) onClose(); }}>
      <DialogContent className={`${teacher.dialog} ${styles.scaleDialog}`} initialFocus={maxInput} finalFocus={returnFocus}>
        <DialogHeader>
          <DialogTitle>{course.name} {current ? "배점 수정" : "배점 설정"}</DialogTitle>
          <DialogDescription>
            {year}학년도 모든 반의 {course.name} 강좌에 함께 적용돼요. 100%일 때만 만점이고, 모자란 비율만큼 구간마다 감점해요.
          </DialogDescription>
        </DialogHeader>
        <form className={styles.scaleForm} noValidate onSubmit={handleFormSubmit}>
          <div className={styles.scaleGrid}>
            {FIELDS.map(({ key, label, unit, limits }) => (
              <div key={key} className={styles.scaleField}>
                <label htmlFor={`scale-${key}`}>{label} <small>({unit})</small></label>
                <input
                  ref={key === "max" ? maxInput : undefined}
                  id={`scale-${key}`}
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={fields[key]}
                  disabled={busy}
                  aria-invalid={problem?.key === key || undefined}
                  aria-describedby={problem?.key === key ? "scale-problem" : undefined}
                  placeholder={`${limits[0]}~${limits[1]}`}
                  onChange={(event) => change(key, event.target.value)}
                />
              </div>
            ))}
          </div>
          {problem ? (
            <p id="scale-problem" className={styles.scaleValidation} role="status">{problem.message}</p>
          ) : candidate && (
            <div className={styles.scalePreview} aria-live="polite">
              <div className={styles.scalePreviewHead}>
                <strong>점수 계산 미리 보기</strong>
                <span>{candidate.step}%가 모자랄 때마다 {candidate.deduct}점 감점</span>
              </div>
              <dl className={styles.scalePreviewList}>
                {PREVIEW_PERCENTS.map((percent) => (
                  <div key={percent}>
                    <dt>{percent}%</dt>
                    <dd>{scoreOn(percent, candidate)}점</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          {error && (
            <div className={styles.scaleError} role="alert">
              <p>{error}</p>
              {stale && (
                <Button type="button" variant="outline" disabled={busy} onClick={() => { onClose(); onReload(); }}>
                  최신 배점 불러오기
                </Button>
              )}
            </div>
          )}
          <DialogFooter className={styles.scaleFooter}>
            {current && (
              <Button type="button" variant="outline" className={styles.scaleClear} disabled={busy} onClick={() => setClearing(true)}>
                배점 비우기
              </Button>
            )}
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>취소</Button>
            <Button type="submit" disabled={busy || !candidate || unchanged}>
              {busy ? "저장 중" : "배점 저장"}
            </Button>
          </DialogFooter>
        </form>
        <AlertDialog open={clearing} onOpenChange={setClearing}>
          <AlertDialogContent className={`${teacher.dialog} ${styles.scaleDialog}`} initialFocus={clearCancel}>
            <AlertDialogHeader>
              <AlertDialogTitle>{course.name} 배점을 비울까요?</AlertDialogTitle>
              <AlertDialogDescription>{year}학년도 모든 반의 {course.name} 점수가 비워져요. 학생 진도와 인정결석 기록은 그대로 남아요.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel ref={clearCancel}>취소</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={() => { setClearing(false); void submit(null); }}>모든 반에서 비우기</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
}
