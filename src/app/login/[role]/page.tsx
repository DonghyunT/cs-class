import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LoginScreen } from "@/components/login-screen";
export function generateStaticParams() {
  return [{ role: "student" }, { role: "teacher" }];
}
export async function generateMetadata({ params }: { params: Promise<{ role: string }> }): Promise<Metadata> {
  const { role } = await params;
  return role === "teacher" ? { title: "교사 입장" } : role === "student" ? { title: "학생 입장" } : {};
}
export default async function LoginPage({
  params,
}: {
  params: Promise<{ role: string }>;
}) {
  const { role } = await params;
  if (role !== "student" && role !== "teacher") notFound();
  return <LoginScreen role={role} />;
}
