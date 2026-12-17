import Link from "next/link";
import type { ClassSettings, Lesson } from "@/lib/classroom/types";
import styles from "./class-preparation-table.module.css";

// `locked`: a school year that is not operating can be read but not changed, so its classes offer no settings.
export function ClassPreparationTable({ classrooms, lessons, locked = false }: { classrooms: readonly ClassSettings[]; lessons: readonly Lesson[]; locked?: boolean }) {
  return <section className={styles.panel} aria-labelledby="class-preparation-heading">
    <h2 id="class-preparation-heading">담당 반 수업 준비</h2>
    <p>{locked ? "조회된 담당 반의 공개 설정이에요. 운영 학년도가 아니라서 보기만 할 수 있어요." : "조회된 담당 반의 공개 설정이에요. 반별 설정을 열어 이번 수업을 준비해 주세요."}</p>
    <table className={styles.table}>
      <caption className="sr-only">담당 반 수업 준비</caption>
      <thead><tr><th scope="col">반</th><th scope="col">이번 수업</th><th scope="col">열린 수업</th><th scope="col">설정</th></tr></thead>
      <tbody>{[...classrooms].sort((a, b) => a.id.localeCompare(b.id, "ko", { numeric: true })).map(classroom => <tr key={classroom.id}>
        <th scope="row">{classroom.name}</th>
        <td>{lessons.find(lesson => lesson.id === classroom.currentLessonId)?.title ?? "미지정"}</td>
        <td>{lessons.filter(lesson => classroom.openedLessonIds.includes(lesson.id)).length}개</td>
        <td>{locked ? "보기 전용" : <Link className={styles.settings} href={`/teacher/classes?${new URLSearchParams({ classId: classroom.id, manage: "1" })}`} aria-label={`${classroom.name} 설정 열기`}>설정 열기</Link>}</td>
      </tr>)}</tbody>
    </table>
  </section>;
}
