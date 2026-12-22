import type { Metadata } from "next";
import { ScheduleScreen } from "@/components/dashboard/schedule";
export const metadata: Metadata = { title: "반 일정" };
export default function SchedulePage() { return <ScheduleScreen />; }
