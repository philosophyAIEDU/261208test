export type DifficultyLevel = "same" | "harder";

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
  questions: QuizQuestion[];
  lastScore?: {
    correct: number;
    total: number;
    gradedAt: string;
  };
}

export interface GenerateQuizResponse {
  questions: QuizQuestion[];
}

export interface ApiErrorResponse {
  error: string;
}

export const MAX_PDF_SIZE_BYTES = 4 * 1024 * 1024; // 4MB (Vercel Serverless payload limit safe margin)
export const MAX_PDF_SIZE_MB = 4;
