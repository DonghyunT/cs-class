import type { Metadata } from "next";
import { StudentLessonsScreen } from "@/components/student/dashboard";
export const metadata: Metadata = { title: "열린 수업" };
export default function LessonsPage() { return <StudentLessonsScreen />; }
