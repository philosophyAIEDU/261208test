"use client";

import React, { useEffect, useState } from "react";
import ApiKeyModal from "@/components/ApiKeyModal";
import Header from "@/components/Header";
import HistoryDrawer from "@/components/HistoryDrawer";
import LoadingOverlay from "@/components/LoadingOverlay";
import QuizView from "@/components/QuizView";
import UploadZone from "@/components/UploadZone";
import {
  clearQuizHistory,
  deleteQuizRecord,
  loadQuizHistory,
  loadStoredApiKey,
  prependQuizRecord,
  saveStoredApiKey,
  updateQuizRecordScore,
} from "@/lib/storage";
import {
  DEFAULT_GEMINI_MODEL,
  type ApiErrorResponse,
  type ChatApiResponse,
  type ChatMessage,
  type DifficultyLevel,
  type GeminiModelId,
  type GenerateQuizResponse,
  type QuizQuestion,
  type QuizSetRecord,
} from "@/types/quiz";

function buildSetTitle(fileName: string, questions: QuizQuestion[]): string {
  const baseName = fileName.replace(/\.pdf$/i, "").trim();
  const formatHint = questions[0]?.detectedFormat?.split("·")[0]?.trim() ?? "";
  if (baseName) {
    return `${baseName} 변형 모의고사`;
  }
  return formatHint ? `${formatHint} 변형 모의고사` : "기출 변형 모의고사";
}

function createRecordId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `quiz_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export default function HomePage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>("same");
  const [selectedModel, setSelectedModel] = useState<GeminiModelId>(DEFAULT_GEMINI_MODEL);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [draftPrompt, setDraftPrompt] = useState<string>("");
  const [isChatting, setIsChatting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);

  const [history, setHistory] = useState<QuizSetRecord[]>([]);
  const [activeRecord, setActiveRecord] = useState<QuizSetRecord | null>(null);
  const [displayQuestions, setDisplayQuestions] = useState<QuizQuestion[]>([]);
  const [isRetryWrongMode, setIsRetryWrongMode] = useState<boolean>(false);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [isGraded, setIsGraded] = useState<boolean>(false);

  const [isHistoryOpen, setIsHistoryOpen] = useState<boolean>(false);
  const [isApiModalOpen, setIsApiModalOpen] = useState<boolean>(false);
  const [customApiKey, setCustomApiKey] = useState<string>("");

  const [timerAutoStartSignal, setTimerAutoStartSignal] = useState<number>(0);
  const [timerStopSignal, setTimerStopSignal] = useState<number>(0);

  useEffect(() => {
    setHistory(loadQuizHistory());
    setCustomApiKey(loadStoredApiKey());
  }, []);

  const handleSaveApiKey = (apiKey: string) => {
    saveStoredApiKey(apiKey);
    setCustomApiKey(apiKey);
    setErrorMessage(null);
  };

  const handleSendChatMessage = async (overrideText?: string) => {
    const content = (overrideText ?? draftPrompt).trim();
    if (!content) return;
    if (!customApiKey.trim()) {
      setErrorMessage("Gemini API 키를 먼저 입력해 주세요.");
      return;
    }

    const nextMessages: ChatMessage[] = [
      ...chatMessages,
      { role: "user", content },
    ];
    setChatMessages(nextMessages);
    setDraftPrompt("");
    setErrorMessage(null);
    setIsChatting(true);

    try {
      const formData = new FormData();
      formData.append("messages", JSON.stringify(nextMessages));
      formData.append("model", selectedModel);
      if (selectedFile) {
        formData.append("file", selectedFile);
      }

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "x-gemini-api-key": customApiKey.trim(),
        },
        body: formData,
      });

      const data: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const apiErr = data as ApiErrorResponse | null;
        setErrorMessage(
          apiErr?.error ?? "AI와 대화하는 중 오류가 발생했습니다. 다시 시도해 주세요."
        );
        return;
      }

      const payload = data as ChatApiResponse;
      if (payload?.reply) {
        setChatMessages((prev) => [
          ...prev,
          { role: "assistant", content: payload.reply },
        ]);
      }
      if (
        typeof payload?.suggestedCount === "number" &&
        payload.suggestedCount >= 1 &&
        payload.suggestedCount <= 15
      ) {
        setQuestionCount(payload.suggestedCount);
      }
      if (
        payload?.suggestedDifficulty === "same" ||
        payload?.suggestedDifficulty === "harder"
      ) {
        setDifficulty(payload.suggestedDifficulty);
      }
    } catch {
      setErrorMessage(
        "AI 상담 중 네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요."
      );
    } finally {
      setIsChatting(false);
    }
  };

  const handleClearChat = () => {
    setChatMessages([]);
    setDraftPrompt("");
  };

  const handleGenerate = async () => {
    if (!customApiKey.trim()) {
      setErrorMessage(
        "Gemini API 키를 먼저 입력해 주세요. 입력한 키는 현재 브라우저에만 안전하게 보관됩니다."
      );
      return;
    }

    if (!selectedFile) {
      setErrorMessage("업로드할 기출문제 PDF 파일을 먼저 선택해 주세요.");
      return;
    }

    setErrorMessage(null);
    setIsGenerating(true);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("questionCount", String(questionCount));
      formData.append("difficulty", difficulty);
      formData.append("model", selectedModel);
      if (draftPrompt.trim()) {
        formData.append("customPrompt", draftPrompt.trim());
      }
      if (chatMessages.length > 0) {
        formData.append("chatHistory", JSON.stringify(chatMessages));
      }

      const headers: HeadersInit = {};
      if (customApiKey.trim()) {
        headers["x-gemini-api-key"] = customApiKey.trim();
      }

      const response = await fetch("/api/generate", {
        method: "POST",
        headers,
        body: formData,
      });

      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const apiErr = data as ApiErrorResponse | null;
        setErrorMessage(
          apiErr?.error ??
            "변형 문제를 생성하지 못했습니다. 잠시 후 다시 시도해 주세요."
        );
        if (response.status === 401 && !customApiKey.trim()) {
          setIsApiModalOpen(true);
        }
        return;
      }

      const payload = data as GenerateQuizResponse;
      if (!payload || !Array.isArray(payload.questions) || payload.questions.length === 0) {
        setErrorMessage("생성된 문항이 비어 있습니다. 다른 PDF 파일로 다시 시도해 주세요.");
        return;
      }

      const newRecord: QuizSetRecord = {
        id: createRecordId(),
        title: buildSetTitle(selectedFile.name, payload.questions),
        sourceLabel: selectedFile.name,
        createdAt: new Date().toISOString(),
        difficulty,
        model: selectedModel,
        questions: payload.questions,
      };

      const updatedHistory = prependQuizRecord(newRecord);
      setHistory(updatedHistory);
      setActiveRecord(newRecord);
      setDisplayQuestions(newRecord.questions);
      setIsRetryWrongMode(false);
      setSelectedAnswers({});
      setIsGraded(false);
      setSelectedFile(null);
      setChatMessages([]);
      setDraftPrompt("");
      setTimerAutoStartSignal((prev) => prev + 1);
    } catch {
      setErrorMessage(
        "서버와 통신하는 중 네트워크 오류가 발생했습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSelectAnswer = (questionNumber: number, optionIndex: number) => {
    if (isGraded) return;
    setSelectedAnswers((prev) => ({
      ...prev,
      [questionNumber]: optionIndex,
    }));
  };

  const handleGrade = () => {
    setIsGraded(true);
    setTimerStopSignal((prev) => prev + 1);

    if (activeRecord && !isRetryWrongMode) {
      const correct = displayQuestions.filter(
        (q) => selectedAnswers[q.questionNumber] === q.correctAnswerIndex
      ).length;
      const updated = updateQuizRecordScore(
        activeRecord.id,
        correct,
        displayQuestions.length
      );
      setHistory(updated);
      const refreshed = updated.find((item) => item.id === activeRecord.id) ?? activeRecord;
      setActiveRecord(refreshed);
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleRetryWrongOnly = () => {
    const wrongQuestions = displayQuestions.filter(
      (q) => selectedAnswers[q.questionNumber] !== q.correctAnswerIndex
    );
    if (wrongQuestions.length === 0) return;

    setDisplayQuestions(wrongQuestions);
    setIsRetryWrongMode(true);
    setSelectedAnswers({});
    setIsGraded(false);
    setTimerAutoStartSignal((prev) => prev + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleResetToNew = () => {
    setActiveRecord(null);
    setDisplayQuestions([]);
    setIsRetryWrongMode(false);
    setSelectedAnswers({});
    setIsGraded(false);
    setErrorMessage(null);
    setTimerStopSignal((prev) => prev + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSelectHistoryRecord = (record: QuizSetRecord) => {
    setActiveRecord(record);
    setDisplayQuestions(record.questions);
    setIsRetryWrongMode(false);
    setSelectedAnswers({});
    setIsGraded(false);
    setErrorMessage(null);
    setTimerAutoStartSignal((prev) => prev + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteHistoryRecord = (id: string) => {
    const updated = deleteQuizRecord(id);
    setHistory(updated);
    if (activeRecord?.id === id) {
      handleResetToNew();
    }
  };

  const handleClearHistory = () => {
    const updated = clearQuizHistory();
    setHistory(updated);
    handleResetToNew();
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Header
        historyCount={history.length}
        hasCustomApiKey={customApiKey.trim().length > 0}
        onOpenHistory={() => setIsHistoryOpen(true)}
        onOpenApiModal={() => setIsApiModalOpen(true)}
        onGoHome={handleResetToNew}
        timerAutoStartSignal={timerAutoStartSignal}
        timerStopSignal={timerStopSignal}
      />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {isGenerating ? (
          <LoadingOverlay />
        ) : activeRecord && displayQuestions.length > 0 ? (
          <QuizView
            title={activeRecord.title}
            difficulty={activeRecord.difficulty}
            questions={displayQuestions}
            isRetryWrongMode={isRetryWrongMode}
            selectedAnswers={selectedAnswers}
            isGraded={isGraded}
            onSelectAnswer={handleSelectAnswer}
            onGrade={handleGrade}
            onRetryWrongOnly={handleRetryWrongOnly}
            onResetToNew={handleResetToNew}
          />
        ) : (
          <UploadZone
            selectedFile={selectedFile}
            questionCount={questionCount}
            difficulty={difficulty}
            selectedModel={selectedModel}
            apiKey={customApiKey}
            chatMessages={chatMessages}
            draftPrompt={draftPrompt}
            isChatting={isChatting}
            errorMessage={errorMessage}
            isGenerating={isGenerating}
            onSelectFile={setSelectedFile}
            onChangeQuestionCount={setQuestionCount}
            onChangeDifficulty={setDifficulty}
            onChangeModel={setSelectedModel}
            onChangeApiKey={handleSaveApiKey}
            onChangeDraftPrompt={setDraftPrompt}
            onSendChatMessage={handleSendChatMessage}
            onClearChat={handleClearChat}
            onOpenApiModal={() => setIsApiModalOpen(true)}
            onValidationError={setErrorMessage}
            onGenerate={handleGenerate}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500 print:hidden">
        <div className="mx-auto max-w-5xl px-4">
          원본 기출문제 PDF는 서버에 저장되지 않으며, 모든 변형 문제와 학습 기록은 사용자
          브라우저(<code className="font-mono text-slate-600">localStorage</code>)에만
          보관됩니다.
        </div>
      </footer>

      <HistoryDrawer
        isOpen={isHistoryOpen}
        records={history}
        activeRecordId={activeRecord?.id ?? null}
        onClose={() => setIsHistoryOpen(false)}
        onSelectRecord={handleSelectHistoryRecord}
        onDeleteRecord={handleDeleteHistoryRecord}
        onClearAll={handleClearHistory}
      />

      <ApiKeyModal
        isOpen={isApiModalOpen}
        currentApiKey={customApiKey}
        onClose={() => setIsApiModalOpen(false)}
        onSave={handleSaveApiKey}
      />
    </div>
  );
}
