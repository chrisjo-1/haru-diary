import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "하루 일기장",
  description: "하루 한 편, 나만 보는 일기장. 캘린더, 검색, 번역, 음성 입력, 알림을 지원합니다.",
  applicationName: "하루 일기장",
  appleWebApp: { capable: true, title: "하루 일기장", statusBarStyle: "default" },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&display=swap" />
        <script src="/speech-keepalive.js" defer />
      </head>
      <body>{children}</body>
    </html>
  );
}
