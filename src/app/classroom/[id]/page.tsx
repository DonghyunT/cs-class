import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findLesson, lessonIn } from "@/lib/classroom/catalog";
import { curriculumOfClass } from "@/lib/classroom/curriculum";
import { Classroom } from "@/components/classroom";
import { studentClassroom } from "@/lib/server/classroom";
import { isConfigured } from "@/lib/server/firebase";
import { ServiceError } from "@/lib/server/errors";
import { redirect } from "next/navigation";
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  return { title: findLesson((await params).id)?.title };
}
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
  let opened: boolean, listed = lesson;
  try {
    const { classroom } = await studentClassroom();
    opened = classroom.openedLessonIds.includes(id);
    // The lesson as the student's school year lists it: a review of one year is a regular lesson of another.
    listed = lessonIn(curriculumOfClass(classroom.id), id) ?? lesson;
  }
  catch (error) {
    if (error instanceof ServiceError && error.status === 401) redirect("/login/student");
    if (error instanceof ServiceError && error.status === 403) redirect("/student");
    throw error;
  }
  if (!opened) redirect("/student");
  return <Classroom lesson={listed} returnOrigin={returnOrigin} />;
}
