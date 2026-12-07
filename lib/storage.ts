import type { QuizSetRecord } from "@/types/quiz";

const HISTORY_STORAGE_KEY = "neon_exam_studio_history_v1";
const API_KEY_STORAGE_KEY = "neon_exam_studio_gemini_api_key_v1";

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function loadQuizHistory(): QuizSetRecord[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as QuizSetRecord[];
  } catch {
    return [];
  }
}

export function saveQuizHistory(records: QuizSetRecord[]): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function prependQuizRecord(record: QuizSetRecord): QuizSetRecord[] {
  const existing = loadQuizHistory();
  const updated = [record, ...existing].slice(0, 30);
  saveQuizHistory(updated);
  return updated;
}

export function updateQuizRecordScore(
  id: string,
  correct: number,
  total: number
): QuizSetRecord[] {
  const existing = loadQuizHistory();
  const updated = existing.map((item) =>
    item.id === id
      ? {
          ...item,
          lastScore: {
            correct,
            total,
            gradedAt: new Date().toISOString(),
          },
        }
      : item
  );
  saveQuizHistory(updated);
  return updated;
}

export function deleteQuizRecord(id: string): QuizSetRecord[] {
  const existing = loadQuizHistory();
  const updated = existing.filter((item) => item.id !== id);
  saveQuizHistory(updated);
  return updated;
}

export function clearQuizHistory(): QuizSetRecord[] {
  saveQuizHistory([]);
  return [];
}

export function loadStoredApiKey(): string {
  if (!isBrowser()) return "";
  try {
    return window.localStorage.getItem(API_KEY_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveStoredApiKey(apiKey: string): void {
  if (!isBrowser()) return;
  try {
    const trimmed = apiKey.trim();
    if (!trimmed) {
      window.localStorage.removeItem(API_KEY_STORAGE_KEY);
    } else {
      window.localStorage.setItem(API_KEY_STORAGE_KEY, trimmed);
    }
  } catch {
    // Ignore storage errors
  }
}
