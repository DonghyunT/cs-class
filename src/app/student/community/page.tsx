import type { Metadata } from "next";
import { CommunityScreen } from "@/components/community/community";
export const metadata: Metadata = { title: "우리 반 Q&A" };
export default function StudentCommunity() { return <CommunityScreen />; }
