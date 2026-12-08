import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PDF 영어 → MP3 | 설치 없이 쓰는 로컬 AI 음성",
  description:
    "PDF 속 영어만 골라 MP3로 만들어 주는 무료 도구. 프로그램 설치 없이 브라우저 안의 AI가 직접 읽어 주며, PDF는 어디에도 전송되지 않습니다.",
};

export default function EnglishMp3Layout({ children }: { children: React.ReactNode }) {
  return children;
}
