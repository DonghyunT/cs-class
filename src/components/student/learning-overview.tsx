"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, ChartNoAxesColumn, ChevronDown, LayoutGrid } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/loading-state";
import { prioritizedLessons, resumeLabelFor } from "@/lib/classroom/lesson-navigation";
import { progressFor } from "@/lib/classroom/progress";
import { remainingFor } from "@/lib/classroom/achievements";
import { type CourseProgress, courseProgress } from "@/lib/classroom/course-progress";
import { curriculumById, curriculumOfClass } from "@/lib/classroom/curriculum";
import { useSession } from "@/components/session-provider";
import type { StudentDashboard } from "@/lib/classroom/types";
import { LearningStatus, ProgressSummary } from "./progress-summary";
import { ActivityProgressRing } from "./activity-progress-ring";
import styles from "./learning-overview.module.css";

// The courses of the student's school year, where its dashboard lists courses. Until the first answer the edition is
// read from the student's own class, which never changes, so the headings do not switch once it arrives.
function useCourses(data: StudentDashboard | null) {
  const { session } = useSession();
  const curriculum = data ? curriculumById(data.curriculum) : curriculumOfClass(session?.classId);
  if (curriculum.layout !== "courses") return null;
  return data ? courseProgress(curriculum, data.lessons, data.work, data.classroom.currentLessonId, data.term) : { current: null, courses: [] };
}
// One value, so one ring: a course's progress is the mean of its lessons, which three stage arcs would not add up to.
function CourseRing({ name, percent }: { name: string; percent: number }) {
  const length = 2 * Math.PI * 78;
  return <div className={styles.courseRing} role="img" aria-label={`${name} 강좌 진도 ${percent}%`}>
    <svg viewBox="0 0 180 180" aria-hidden="true"><circle cx="90" cy="90" r="78" />{percent > 0 && <circle cx="90" cy="90" r="78" transform="rotate(-90 90 90)" strokeDasharray={`${percent / 100 * length} ${length}`} data-fill={percent === 100 ? "done" : "part"} />}</svg>
    <div aria-hidden="true"><strong>{percent}<small>%</small></strong><span>강좌 진도</span></div>
  </div>;
}

export function LearningOverview({ data, loading, error }: { data: StudentDashboard | null; loading: boolean; error: boolean }) {
  const courses = useCourses(data);
  const regular = data?.lessons.filter(lesson => lesson.mode !== "review") ?? [];
  const parts = regular.map(lesson => progressFor(lesson, data!.work[lesson.id]));
  const stages = ([['concept', '개념'], ['quiz', '퀴즈'], ['practice', '실습']] as const).map(([stage, label]) => {
    const completed = parts.reduce((sum, progress) => sum + progress[stage].completed, 0);
    const total = parts.reduce((sum, progress) => sum + progress[stage].total, 0);
    return { stage, label, completed, total, percent: total ? Math.round(completed / total * 100) : 0 };
  });
  const completed = stages.reduce((sum, part) => sum + part.completed, 0);
  const total = stages.reduce((sum, part) => sum + part.total, 0);
  const current = data?.lessons.find(lesson => lesson.id === data.classroom.currentLessonId);
  const work = current ? data!.work[current.id] : undefined;
  const label = current ? progressFor(current, work).status === "completed" ? "다시 보기" : work?.updatedAt ? "이어하기" : "시작하기" : "열린 수업 보기";
  const waiting = !data && loading && !error;
  return <section className={styles.overview} aria-labelledby="learning-overview-heading" aria-describedby="learning-overview-scope">
    <div className={styles.current} data-loading={waiting || undefined}>
      <span className={styles.eyebrow}><BookOpen size={17} aria-hidden="true" />{data?.classroom.name && `${data.classroom.name} · `}이번 수업</span>
      <h2 id="current-heading">{current?.title ?? (waiting ? "이번 수업을 확인하고 있어요." : !data && error ? "이번 수업을 확인하지 못했어요." : "다음 수업을 기다리고 있어요.")}</h2>
      {waiting ? <div className={styles.currentLoading} aria-hidden="true"><Skeleton /><Skeleton /></div> : <p>{current?.description ?? "열린 수업에서 먼저 학습해도 좋아요."}</p>}
      {current && <div className={styles.resume}><LearningStatus lesson={current} work={work} />{label === "이어하기" && <span>{resumeLabelFor(current, work)}</span>}</div>}
      <Button nativeButton={false} aria-label={current && `${label} · ${current.title}`} render={<Link href={current ? `/classroom/${current.id}?from=dashboard` : "/student/lessons"} />}>{label}<ArrowRight size={17} aria-hidden="true" /></Button>
    </div>
    {courses ? <div className={styles.summary}>
      <h2 id="learning-overview-heading">지금 배우는 강좌</h2>
      {!data ? loading && !error ? <div className={styles.summaryLoading} aria-hidden="true"><Skeleton /><Skeleton /></div> : <p className={styles.empty}>수업 기록을 확인하면 진도가 보여요.</p> : courses.current ? <>
        <p className={styles.courseName}>{courses.current.course.name}</p>
        <CourseRing name={courses.current.course.name} percent={courses.current.percent} />
        <p className={styles.count}>수업 {courses.current.done}/{courses.current.lessons.length}개 완료</p>
      </> : <div className={styles.waiting}><BookOpen size={32} aria-hidden="true" /><p>아직 열린 수업이 없어요.</p></div>}
      <p id="learning-overview-scope" className="sr-only">이 강좌에 열린 수업 기준</p>
    </div> : <div className={styles.summary}>
      <h2 id="learning-overview-heading">나의 학습 진도</h2>
      {!data ? loading && !error ? <div className={styles.summaryLoading} aria-hidden="true"><Skeleton /><Skeleton /></div> : <p className={styles.empty}>수업 기록을 확인하면 진도가 보여요.</p> : total > 0 ? <>
        <ActivityProgressRing parts={stages} />
        <p className={styles.count}>필수 활동 {completed}/{total}개 완료</p>
      </> : <div className={styles.waiting}><BookOpen size={32} aria-hidden="true" /><p>아직 열린 정규 수업이 없어요.</p></div>}
      <p id="learning-overview-scope" className="sr-only">현재 열린 정규 수업 기준</p>
    </div>}
  </section>;
}

function CourseCard({ item, data, current }: { item: CourseProgress; data: StudentDashboard; current: boolean }) {
  const { course, next } = item, work = data.work[next.id], status = progressFor(next, work).status;
  const enter = item.allDone ? "다시 보기" : work?.updatedAt ? "이어하기" : "시작하기";
  return <article className={styles.course} data-done={item.allDone} aria-labelledby={`course-${course.id}`}>
    <div className={styles.courseHeading}><div>{current && <span className={styles.currentBadge}>지금</span>}<h3 id={`course-${course.id}`}>{course.name}</h3></div><span>수업 {item.done}/{item.lessons.length}개 완료</span></div>
    {/* The number is the value; the bar only pictures it. */}
    <div className={styles.courseMeter}><span aria-hidden="true"><span style={{ width: `${item.percent}%` }} /></span><strong><span className="sr-only">강좌 진도율 </span>{item.percent}%</strong></div>
    <p className={styles.courseNext}>{item.allDone ? "열린 수업을 모두 완료했어요." : <>{status === "not-started" ? "시작할" : "이어갈"} 수업: <b>{next.title}</b>{status === "in-progress" && ` · 남은 활동: ${remainingFor(next, work).join(" · ")}`}</>}</p>
    <Link className={styles.lessonLink} href={`/classroom/${next.id}?from=dashboard`} aria-label={`${enter} · ${next.title}`} title={`${next.title} · ${resumeLabelFor(next, work)}`}>{enter}<ArrowRight size={15} aria-hidden="true" /></Link>
  </article>;
}
function StudentCourseProgress({ data, loading, courses }: { data: StudentDashboard | null; loading: boolean; courses: CourseProgress[] }) {
  const shown = courses.filter(item => !item.past), past = courses.filter(item => item.past);
  return <section className={styles.lessons} aria-labelledby="lesson-progress-heading">
    <div className={styles.sectionHeading}><h2 id="lesson-progress-heading"><span className={styles.sectionIcon}><ChartNoAxesColumn size={20} aria-hidden="true" /></span>강좌별 학습 진도</h2><Link href="/student/lessons">수업 전체 보기<LayoutGrid size={15} aria-hidden="true" /></Link></div>
    {loading && !data && <div className={styles.loading} aria-hidden="true"><Skeleton /><Skeleton /><Skeleton /></div>}
    {!loading && !data && <p className={styles.empty}>수업 기록을 확인하면 진도가 보여요.</p>}
    {data && !courses.length && <p className={styles.empty}>수업이 열리면 강좌별 진도가 보여요.</p>}
    {data && shown.map((item, index) => <CourseCard key={item.course.id} item={item} data={data} current={index === 0} />)}
    {data && past.length > 0 && <details className={styles.pastCourses}><summary>지난 학기 강좌 {past.length}개<ChevronDown size={18} aria-hidden="true" /></summary>{past.map(item => <CourseCard key={item.course.id} item={item} data={data} current={false} />)}</details>}
    {data?.lessons.some(lesson => lesson.mode === "review") && <Link className={styles.reviewLink} href="/student/lessons">선택 복습 수업 둘러보기<ArrowRight size={15} aria-hidden="true" /></Link>}
  </section>;
}

export function StudentLessonProgress({ data, loading }: { data: StudentDashboard | null; loading: boolean }) {
  const courses = useCourses(data);
  if (courses) return <StudentCourseProgress data={data} loading={loading} courses={courses.courses} />;
  return <StudentLessonCards data={data} loading={loading} />;
}
function StudentLessonCards({ data, loading }: { data: StudentDashboard | null; loading: boolean }) {
  const lessons = data ? prioritizedLessons(data.lessons, data.classroom.currentLessonId).filter(lesson => lesson.mode !== "review").slice(0, 3) : [];
  return <section className={styles.lessons} aria-labelledby="lesson-progress-heading">
    <div className={styles.sectionHeading}><h2 id="lesson-progress-heading"><span className={styles.sectionIcon}><ChartNoAxesColumn size={20} aria-hidden="true" /></span>수업별 학습 진도</h2><Link href="/student/lessons">수업 전체 보기<LayoutGrid size={15} aria-hidden="true" /></Link></div>
    {loading && !data && <div className={styles.loading} aria-hidden="true"><Skeleton /><Skeleton /><Skeleton /></div>}
    {!loading && !data && <p className={styles.empty}>수업 기록을 확인하면 진도가 보여요.</p>}
    {data && !lessons.length && <p className={styles.empty}>정규 수업이 열리면 단계별 진도가 보여요.</p>}
    {lessons.map(lesson => { const work = data!.work[lesson.id], status = progressFor(lesson, work).status, remaining = remainingFor(lesson, work), enter = status === "completed" ? "다시 보기" : work?.updatedAt ? "이어하기" : "시작하기"; return <article key={lesson.id} className={styles.lesson} data-status={status} aria-labelledby={`progress-${lesson.id}`}>
      <div className={styles.lessonHeading}><div>{lesson.id === data!.classroom.currentLessonId && <span className={styles.currentBadge}>이번</span>}<h3 id={`progress-${lesson.id}`} title={lesson.title}>{lesson.title}</h3></div><LearningStatus lesson={lesson} work={data!.work[lesson.id]} /></div>
      <div className={styles.lessonProgress}><ProgressSummary lesson={lesson} work={data!.work[lesson.id]} /></div>
      {status === "in-progress" && <p className={styles.remaining}>남은 활동: {remaining.join(" · ")}</p>}
      <Link className={styles.lessonLink} href={`/classroom/${lesson.id}?from=dashboard`} aria-label={`${enter} · ${lesson.title}`} title={resumeLabelFor(lesson, work)}>{enter}<ArrowRight size={15} aria-hidden="true" /></Link>
    </article>; })}
    {data?.lessons.some(lesson => lesson.mode === "review") && <Link className={styles.reviewLink} href="/student/lessons">선택 복습 수업 둘러보기<ArrowRight size={15} aria-hidden="true" /></Link>}
  </section>;
}
