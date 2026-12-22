import type { Metadata } from "next";
import { SettingsScreen } from "@/components/settings/settings";
export const metadata: Metadata = { title: "설정" };
export default function SettingsPage() { return <SettingsScreen teacher />; }
