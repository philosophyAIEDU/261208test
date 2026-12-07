import type { Metadata } from "next";
import "katex/dist/katex.min.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "기출 변형 문제 스튜디오 | Neon Exam Studio",
  description:
    "어떠한 기출문제 PDF든 업로드하면 AI가 출제 원리를 파악해 저작권 침해 없이 새로운 변형 문제를 생성하고 풀이·채점·해설까지 제공하는 학습 플랫폼",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="min-h-screen bg-slate-50 font-sans text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
