import type { Metadata } from "next";
import { DashboardScreen } from "@/components/dashboard/dashboard";

export const metadata: Metadata = { title: "대시보드" };

export default async function TeacherPage({ searchParams }: { searchParams: Promise<{ classId?: string }> }) {
  const { classId } = await searchParams;
  return <DashboardScreen teacher classId={classId} />;
}
