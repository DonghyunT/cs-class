"use client";

import type { ReactNode } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { useSession } from "@/components/session-provider";
import { classLabel } from "@/lib/classroom/school-year.mjs";
import { dateLabel } from "./presentation";
import styles from "./teacher-toolbar.module.css";

// The classes to pick from. Before a class's records arrive, or when they are refused, the member's own classes still
// come from the session, so the screen is never stuck on a class that cannot be opened.
export function useClassOptions(classrooms: readonly { id: string; name: string }[] | undefined, classId?: string | null) {
  const { session } = useSession();
  const options = classrooms?.map(({ id, name }) => ({ value: id, label: name })) ?? session?.classIds.map((id) => ({ value: id, label: classLabel(id) })) ?? [];
  return classId && !options.some(({ value }) => value === classId) ? [{ value: classId, label: classLabel(classId) }, ...options] : options;
}

export function TeacherToolbar({ classId, classrooms, onClassChange, onRefresh, refreshing = false, updatedAt, children }: {
  classId?: string | null;
  classrooms?: readonly { id: string; name: string }[];
  onClassChange: (id: string) => void | Promise<void>;
  onRefresh: () => void | Promise<void>;
  refreshing?: boolean;
  updatedAt?: number | null;
  children?: ReactNode;
}) {
  const options = useClassOptions(classrooms, classId);
  return <div className={styles.toolbar}>
    <label className={styles.picker}><span>담당 반</span><Select label="담당 반" value={classId ?? ""} onValueChange={onClassChange} options={options} /></label>
    <div className={styles.tools}>
      <span className={styles.updated} role="status">{refreshing ? "확인 중…" : updatedAt ? `${dateLabel(updatedAt)} 확인` : "저장된 기록 확인"}</span>
      <Button variant="ghost" className={styles.refreshButton} aria-label="수업 새로고침" title="수업 새로고침" disabled={refreshing} onClick={onRefresh}><RefreshCw size={17} aria-hidden="true" /></Button>
      {children}
    </div>
  </div>;
}
