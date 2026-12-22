import type { Metadata } from "next";
import { DashboardScreen } from "@/components/dashboard/dashboard";
export const metadata: Metadata = { title: "대시보드" };
export default function StudentHome() {
  return <DashboardScreen />;
}
