import type { Metadata } from "next";
import { ScheduleScreen } from "@/components/dashboard/schedule";
export const metadata: Metadata = { title: "반 일정" };
export default async function SchedulePage({ searchParams }: { searchParams: Promise<{ classId?: string }> }) {
  const { classId } = await searchParams;
  return <ScheduleScreen teacher classId={classId} />;
}
