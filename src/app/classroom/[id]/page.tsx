import { notFound } from "next/navigation";
import { findLesson } from "@/lib/classroom/catalog";
import { Classroom } from "@/components/classroom";
import { studentClassroom } from "@/lib/server/classroom";
import { isConfigured } from "@/lib/server/firebase";
import { ServiceError } from "@/lib/server/errors";
import { redirect } from "next/navigation";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string | string[] }>;
}) {
  const { id } = await params;
  const from = (await searchParams).from;
  const returnOrigin = from === "dashboard" ? "dashboard" : "lessons";
  const lesson = findLesson(id);
  if (!lesson) notFound();
  if (!isConfigured()) return <Classroom lesson={null} />;
  // Only the sign-in and the class's opened lessons gate the page; the screen loads the work itself.
  let opened: Awaited<ReturnType<typeof studentClassroom>>;
  try { opened = await studentClassroom(); }
  catch (error) {
    if (error instanceof ServiceError && error.status === 401) redirect("/login/student");
    if (error instanceof ServiceError && error.status === 403) redirect("/student");
    throw error;
  }
  if (!opened.classroom.openedLessonIds.includes(id)) redirect("/student");
  // This read also tells the screen which other lesson is the current one, so it does not ask again on opening.
  const otherCurrent = opened.lessons.find((item) => item.id === opened.classroom.currentLessonId && item.id !== id);
  return <Classroom lesson={lesson} returnOrigin={returnOrigin} otherCurrent={otherCurrent} />;
}
