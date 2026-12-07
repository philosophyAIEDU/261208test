export type DifficultyLevel = "same" | "harder";

export type GeminiModelId = "gemini-3.5-flash-lite" | "gemini-4-neon";

export const DEFAULT_GEMINI_MODEL: GeminiModelId = "gemini-3.5-flash-lite";

export interface GeminiModelOption {
  id: GeminiModelId;
  label: string;
  badge: string;
  description: string;
}

export const GEMINI_MODEL_OPTIONS: readonly GeminiModelOption[] = [
  {
    id: "gemini-3.5-flash-lite",
    label: "Gemini 3.5 Flash Lite",
    badge: "기본",
    description: "빠른 속도와 가벼운 비용으로 변형 문제 생성",
  },
  {
    id: "gemini-4-neon",
    label: "Gemini 4 Neon",
    badge: "고정밀",
    description: "복잡한 지문·고난도 출제 원리 심층 분석",
  },
] as const;

export interface QuizQuestion {
  questionNumber: number;
  detectedFormat: string;
  passage: string;
  questionText: string;
  options: string[];
  correctAnswerIndex: number;
  explanation: string;
  structureAnalysis: string;
}

export interface QuizSetRecord {
  id: string;
  title: string;
  sourceLabel: string;
  createdAt: string;
  difficulty: DifficultyLevel;
  model?: GeminiModelId;
  questions: QuizQuestion[];
  lastScore?: {
    correct: number;
    total: number;
    gradedAt: string;
  };
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatApiResponse {
  reply: string;
  suggestedCount?: number;
  suggestedDifficulty?: DifficultyLevel;
}

export interface GenerateQuizResponse {
  questions: QuizQuestion[];
}

export interface ApiErrorResponse {
  error: string;
}

export const MAX_PDF_SIZE_BYTES = 4 * 1024 * 1024; // 4MB (Vercel Serverless payload limit safe margin)
export const MAX_PDF_SIZE_MB = 4;
