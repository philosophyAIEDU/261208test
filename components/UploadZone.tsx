"use client";

import React, { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Layers,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UploadCloud,
  X,
} from "lucide-react";
import {
  GEMINI_MODEL_OPTIONS,
  MAX_PDF_SIZE_BYTES,
  MAX_PDF_SIZE_MB,
  type ChatMessage,
  type DifficultyLevel,
  type GeminiModelId,
} from "@/types/quiz";
import PromptChatBox from "./PromptChatBox";

interface UploadZoneProps {
  selectedFile: File | null;
  questionCount: number;
  difficulty: DifficultyLevel;
  selectedModel: GeminiModelId;
  apiKey: string;
  chatMessages: ChatMessage[];
  draftPrompt: string;
  isChatting: boolean;
  errorMessage: string | null;
  isGenerating: boolean;
  onSelectFile: (file: File | null) => void;
  onChangeQuestionCount: (count: number) => void;
  onChangeDifficulty: (difficulty: DifficultyLevel) => void;
  onChangeModel: (model: GeminiModelId) => void;
  onChangeApiKey: (apiKey: string) => void;
  onChangeDraftPrompt: (prompt: string) => void;
  onSendChatMessage: (messageText?: string) => void;
  onClearChat: () => void;
  onOpenApiModal: () => void;
  onValidationError: (message: string | null) => void;
  onGenerate: () => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function UploadZone({
  selectedFile,
  questionCount,
  difficulty,
  selectedModel,
  apiKey,
  chatMessages,
  draftPrompt,
  isChatting,
  errorMessage,
  isGenerating,
  onSelectFile,
  onChangeQuestionCount,
  onChangeDifficulty,
  onChangeModel,
  onChangeApiKey,
  onChangeDraftPrompt,
  onSendChatMessage,
  onClearChat,
  onOpenApiModal,
  onValidationError,
  onGenerate,
}: UploadZoneProps) {
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [showApiKey, setShowApiKey] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const hasApiKey = apiKey.trim().length > 0;

  const validateAndSelect = (file: File | undefined) => {
    if (!file) return;

    const isPdf =
      file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      onSelectFile(null);
      onValidationError("PDF 형식의 파일(.pdf)만 업로드할 수 있습니다.");
      return;
    }

    if (file.size === 0) {
      onSelectFile(null);
      onValidationError("비어 있는 PDF 파일입니다. 정상적인 기출문제 파일을 선택해 주세요.");
      return;
    }

    if (file.size > MAX_PDF_SIZE_BYTES) {
      onSelectFile(null);
      onValidationError(
        `파일 크기(${formatFileSize(file.size)})가 최대 허용 용량(${MAX_PDF_SIZE_MB}MB)을 초과했습니다. Vercel 서버리스 환경 제한을 고려해 ${MAX_PDF_SIZE_MB}MB 이하의 PDF를 업로드해 주세요.`
      );
      return;
    }

    onValidationError(null);
    onSelectFile(file);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    validateAndSelect(file);
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    validateAndSelect(file);
    event.target.value = "";
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
          <Sparkles className="h-3.5 w-3.5" />
          입시 · 어학 · 자격증 · 공무원 · 전공 시험 전 분야 지원
        </span>
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          기출문제 PDF로 나만의 변형 실전 모의고사 만들기
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
          기출문제의 출제 원리와 선지 구조만 정확히 파악해, 저작권 걱정 없이 완전히 새로운
          지문과 선지로 구성된 유사 변형 문제를 즉시 생성합니다.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        {/* Inline User API Key Section */}
        <div
          className={`mb-6 rounded-xl border p-4 transition-colors ${
            hasApiKey
              ? "border-indigo-200 bg-indigo-50/40"
              : "border-amber-200 bg-amber-50/60"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <KeyRound
                className={`h-4 w-4 ${hasApiKey ? "text-indigo-600" : "text-amber-600"}`}
              />
              <label
                htmlFor="inline-gemini-api-key"
                className="text-xs font-bold text-slate-800"
              >
                1단계. 본인의 Gemini API 키 입력
              </label>
              {hasApiKey && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                  <CheckCircle2 className="h-3 w-3" />
                  브라우저 저장됨
                </span>
              )}
            </div>
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 hover:underline"
            >
              Google AI Studio에서 발급받기
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <div className="mt-2.5 flex items-center gap-2">
            <div className="relative flex-1">
              <input
                id="inline-gemini-api-key"
                type={showApiKey ? "text" : "password"}
                value={apiKey}
                onChange={(e) => onChangeApiKey(e.target.value)}
                placeholder="AIza... 형식의 Gemini API 키를 입력하세요"
                autoComplete="off"
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <button
                type="button"
                onClick={() => setShowApiKey((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
                aria-label={showApiKey ? "API 키 숨기기" : "API 키 표시"}
              >
                {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {hasApiKey && (
              <button
                type="button"
                onClick={onOpenApiModal}
                className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                관리
              </button>
            )}
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500">
            입력하신 API 키는 서버에 저장되지 않으며, 현재 사용 중인 브라우저(
            <code className="font-mono">localStorage</code>)에만 보관됩니다.
          </p>
        </div>

        {/* Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setIsDragging(false);
          }}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`group relative flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-all ${
            isDragging
              ? "border-indigo-500 bg-indigo-50/70"
              : selectedFile
                ? "border-indigo-300 bg-indigo-50/30"
                : "border-slate-300 bg-slate-50/60 hover:border-indigo-400 hover:bg-indigo-50/30"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            onChange={handleFileChange}
            className="hidden"
            aria-label="기출문제 PDF 파일 선택"
          />

          {selectedFile ? (
            <div
              className="flex w-full max-w-md items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-white px-4 py-3.5 shadow-xs"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex min-w-0 items-center gap-3 text-left">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  <FileText className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    PDF 문서 · {formatFileSize(selectedFile.size)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onSelectFile(null);
                  onValidationError(null);
                }}
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                aria-label="선택한 파일 제거"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200 transition-transform group-hover:scale-105">
                <UploadCloud className="h-6 w-6" />
              </div>
              <p className="mt-4 text-sm font-semibold text-slate-900">
                2단계. 기출문제 PDF를 이곳에 드래그하거나 클릭해서 선택하세요
              </p>
              <p className="mt-1 text-xs text-slate-500">
                PDF 파일 전용 · 최대 {MAX_PDF_SIZE_MB}MB (Vercel 서버리스 권장 용량)
              </p>
            </>
          )}
        </div>

        {/* Copyright Protection Badge */}
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs leading-relaxed text-emerald-900">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <p className="font-medium">
            업로드된 기출문제 PDF는 서버에 저장되지 않으며, 생성된 변형 문제는 현재 사용 중인
            브라우저에만 안전하게 보관됩니다.
          </p>
        </div>

        {/* Conversational Prompt & Examples Box */}
        <PromptChatBox
          messages={chatMessages}
          draftPrompt={draftPrompt}
          isChatting={isChatting}
          canChat={hasApiKey}
          onChangeDraft={onChangeDraftPrompt}
          onSendMessage={onSendChatMessage}
          onClearChat={onClearChat}
        />

        {/* AI Model Selection */}
        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
            <Cpu className="h-4 w-4 text-indigo-600" />
            <span>AI 모델 선택</span>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {GEMINI_MODEL_OPTIONS.map((option) => {
              const active = selectedModel === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onChangeModel(option.id)}
                  className={`flex flex-col items-start rounded-xl border p-3 text-left transition-all ${
                    active
                      ? "border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-500"
                      : "border-slate-200 bg-white hover:border-indigo-300"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span
                      className={`text-xs font-bold ${
                        active ? "text-indigo-950" : "text-slate-800"
                      }`}
                    >
                      {option.label}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        active
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {option.badge}
                    </span>
                  </div>
                  <span className="mt-1 text-[11px] leading-snug text-slate-500">
                    {option.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Options Grid */}
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Question Count */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <Layers className="h-4 w-4 text-indigo-600" />
                <span>생성할 변형 문제 수</span>
              </div>
              <span className="text-xs font-bold text-indigo-600">
                {questionCount}문항
              </span>
            </div>
            <div className="mt-3 grid grid-cols-5 gap-1.5">
              {[3, 5, 8, 10, 15].map((count) => {
                const active = questionCount === count;
                return (
                  <button
                    key={count}
                    type="button"
                    onClick={() => onChangeQuestionCount(count)}
                    className={`rounded-lg py-2 text-xs font-bold transition-all ${
                      active
                        ? "bg-indigo-600 text-white shadow-sm"
                        : "border border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
                    }`}
                  >
                    {count}문제
                  </button>
                );
              })}
            </div>
          </div>

          {/* Difficulty */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <TrendingUp className="h-4 w-4 text-indigo-600" />
              <span>난이도 조절</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChangeDifficulty("same")}
                className={`rounded-lg px-3 py-2 text-xs font-bold transition-all ${
                  difficulty === "same"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "border border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
                }`}
              >
                동일 수준
              </button>
              <button
                type="button"
                onClick={() => onChangeDifficulty("harder")}
                className={`rounded-lg px-3 py-2 text-xs font-bold transition-all ${
                  difficulty === "harder"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "border border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
                }`}
              >
                심화 변형
              </button>
            </div>
          </div>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs leading-relaxed text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <p className="font-medium">{errorMessage}</p>
          </div>
        )}

        {/* Submit Button */}
        <button
          type="button"
          disabled={!selectedFile || !hasApiKey || isGenerating}
          onClick={onGenerate}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-bold text-white shadow-sm transition-all hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
        >
          <Sparkles className="h-4 w-4" />
          <span>
            {!hasApiKey
              ? "먼저 Gemini API 키를 입력해 주세요"
              : !selectedFile
                ? "기출문제 PDF를 선택해 주세요"
                : "변형 문제 생성하기"}
          </span>
        </button>
      </div>
    </div>
  );
}
