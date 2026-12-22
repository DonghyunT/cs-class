import type { Metadata } from "next";
import localFont from "next/font/local";
import { SessionProvider } from "@/components/session-provider";
import { NavigationProvider } from "@/components/navigation-provider";
import "./globals.css";
const pretendard = localFont({
  src: "./fonts/PretendardVariable.woff2",
  display: "swap",
  weight: "45 920",
  variable: "--font-pretendard",
});
export const metadata: Metadata = {
  title: { default: "CS Class · 즐거운 정보 교실", template: "%s · CS Class" },
  description: "생각하고, 시도하고, 발견하는 즐거운 정보 교실",
  robots: { index: false, follow: false },
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="ko"
      className={pretendard.variable}
      data-scroll-behavior="smooth"
    >
      <body>
        <a className="skip-link" href="#main-content">
          본문으로 바로가기
        </a>
        <SessionProvider><NavigationProvider>{children}</NavigationProvider></SessionProvider>
      </body>
    </html>
  );
}
