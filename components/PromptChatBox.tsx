"use client";

import React, { useRef, useEffect } from "react";
import {
  Bot,
  Loader2,
  MessageSquareText,
  RotateCcw,
  Send,
  Sparkles,
  User,
} from "lucide-react";
import type { ChatMessage } from "@/types/quiz";

export const EXAMPLE_PROMPTS: readonly { label: string; prompt: string }[] = [
  {
    label: "영어 문법 10문제",
    prompt: "기출 문제와 비슷한 영어 문법 문제 10개 내주세요.",
  },
  {
    label: "미적분 10문제",
    prompt: "기출 문제와 비슷한 미적분 문제 10개 내주세요.",
  },
  {
    label: "미적분 4점짜리",
    prompt: "기출 문제 출제 원리를 반영해서 미적분 4점짜리 고난도 문제 5개 내주세요.",
  },
  {
    label: "영어 빈칸·순서 추론",
    prompt: "업로드한 기출 스타일로 빈칸 추론과 글의 순서 유형 5문제 만들어주세요.",
  },
  {
    label: "자격증 사례 적용형",
    prompt: "실제 시험처럼 사례 적용형 4지선다로 함정 선지를 포함해 8문제 내주세요.",
  },
] as const;

interface PromptChatBoxProps {
  messages: ChatMessage[];
  draftPrompt: string;
  isChatting: boolean;
  canChat: boolean;
  onChangeDraft: (value: string) => void;
  onSendMessage: (messageText?: string) => void;
  onClearChat: () => void;
}

export default function PromptChatBox({
  messages,
  draftPrompt,
  isChatting,
  canChat,
  onChangeDraft,
  onSendMessage,
  onClearChat,
}: PromptChatBoxProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isChatting]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draftPrompt.trim() || isChatting || !canChat) return;
    onSendMessage();
  };

  return (
    <div className="mt-6 rounded-xl border border-indigo-200 bg-indigo-50/30 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquareText className="h-4 w-4 text-indigo-600" />
          <h3 className="text-xs font-bold text-slate-900">
            3단계. Gemini와 대화하며 문제 형태·유형·배점 맞춤 요청
          </h3>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={onClearChat}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-slate-500 transition-colors hover:bg-white hover:text-slate-800"
          >
            <RotateCcw className="h-3 w-3" />
            대화 초기화
          </button>
        )}
      </div>

      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
        원하는 과목·단원·난이도(예: 4점짜리)·문항 수를 자연스럽게 입력하고{" "}
        <strong className="font-semibold text-indigo-700">AI와 상의</strong>하거나, 요청을 적은
        뒤 바로 아래{" "}
        <strong className="font-semibold text-slate-800">변형 문제 생성하기</strong>를 눌러도
        됩니다.
      </p>

      {/* Usage Examples Guide */}
      <div className="mt-3 rounded-lg border border-indigo-100 bg-white/90 p-3">
        <p className="flex items-center gap-1 text-[11px] font-bold text-indigo-700">
          <Sparkles className="h-3 w-3" />
          이렇게 요청해 보세요 (클릭하면 입력창에 바로 채워집니다)
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {EXAMPLE_PROMPTS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onChangeDraft(item.prompt)}
              className="rounded-full border border-indigo-200 bg-indigo-50/60 px-2.5 py-1 text-[11px] font-medium text-indigo-900 transition-colors hover:border-indigo-400 hover:bg-indigo-100"
              title={item.prompt}
            >
              “{item.prompt}”
            </button>
          ))}
        </div>
      </div>

      {/* Chat History Window */}
      {messages.length > 0 && (
        <div
          ref={scrollRef}
          className="mt-3 max-h-60 space-y-2.5 overflow-y-auto rounded-lg border border-slate-200 bg-white p-3"
        >
          {messages.map((msg, idx) => {
            const isUser = msg.role === "user";
            return (
              <div
                key={idx}
                className={`flex items-start gap-2 ${
                  isUser ? "justify-end" : "justify-start"
                }`}
              >
                {!isUser && (
                  <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
                    <Bot className="h-3.5 w-3.5" />
                  </div>
                )}
                <div
                  className={`max-w-[85%] whitespace-pre-line rounded-xl px-3 py-2 text-xs leading-relaxed ${
                    isUser
                      ? "bg-indigo-600 text-white"
                      : "border border-slate-200 bg-slate-50 text-slate-800"
                  }`}
                >
                  {msg.content}
                </div>
                {isUser && (
                  <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-700">
                    <User className="h-3.5 w-3.5" />
                  </div>
                )}
              </div>
            );
          })}

          {isChatting && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              </div>
              <span>Gemini가 기출 형식과 요청 사항을 분석해 답변 중입니다...</span>
            </div>
          )}
        </div>
      )}

      {/* Chat Input Form */}
      <form onSubmit={handleSubmit} className="mt-3 flex items-center gap-2">
        <input
          type="text"
          value={draftPrompt}
          onChange={(e) => onChangeDraft(e.target.value)}
          placeholder="예: 기출 문제와 비슷한 미적분 4점짜리 문제 10개 내주세요"
          className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 sm:text-sm"
        />
        <button
          type="submit"
          disabled={!canChat || !draftPrompt.trim() || isChatting}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
          title={
            !canChat
              ? "먼저 Gemini API 키를 입력해 주세요"
              : "Gemini에게 출제 방향을 질문하고 조율합니다"
          }
        >
          {isChatting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Send className="h-3.5 w-3.5" />
          )}
          <span>AI와 상의</span>
        </button>
      </form>
    </div>
  );
}
