import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/visuals";

export const metadata: Metadata = { title: "페이지를 찾을 수 없어요" };

export default function NotFound() {
  return <main id="main-content" className="flex min-h-dvh flex-col items-center justify-center gap-6 p-8 text-center">
    <Brand />
    <h1 className="text-2xl">페이지를 찾을 수 없어요.</h1>
    <p className="text-sm text-[#526173]">주소가 바뀌었거나 없는 화면이에요. 주소를 다시 확인하거나 교실에서 다시 들어가 주세요.</p>
    {/* The sign-in page sends whoever is signed in, teachers included, on to their own space. */}
    <Button nativeButton={false} render={<Link href="/login/student" />}>내 교실로 가기</Button>
    <Link href="/" className="inline-flex min-h-11 items-center">공개 홈으로</Link>
  </main>;
}
