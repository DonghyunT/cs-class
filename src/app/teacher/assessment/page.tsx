import type { Metadata } from "next";
import { TeacherAssessmentView } from "@/components/teacher/assessment";
export const metadata: Metadata = { title: "수행평가" };
export default async function AssessmentPage({ searchParams }: { searchParams: Promise<{ classId?: string | string[] }> }) {
  const { classId } = await searchParams;
  return <TeacherAssessmentView classId={typeof classId === "string" ? classId : undefined} />;
}
