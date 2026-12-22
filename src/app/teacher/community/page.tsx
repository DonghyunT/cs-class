import type { Metadata } from "next";
import { CommunityScreen } from "@/components/community/community";
export const metadata: Metadata = { title: "우리 반 Q&A" };
export default async function TeacherCommunity({ searchParams }: { searchParams: Promise<{ classId?: string }> }) {
  const { classId } = await searchParams;
  return <CommunityScreen teacher classId={classId} />;
}
