import type { Metadata } from "next";
import { StudentBadgesScreen } from "@/components/student/badges-view";
export const metadata: Metadata = { title: "내 배지" };
export default function BadgesPage() { return <StudentBadgesScreen />; }
