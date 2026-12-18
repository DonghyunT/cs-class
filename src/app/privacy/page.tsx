import type { Metadata } from "next";
import { PrivacyPolicy } from "@/components/home/privacy-policy";

export const metadata: Metadata = { title: "개인정보 처리방침 · CS Class" };

export default function PrivacyPage() {
  return <PrivacyPolicy />;
}
