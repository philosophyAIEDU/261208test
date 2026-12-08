"use client";

import React from "react";
import Link from "next/link";
import { BookOpenCheck, Headphones, History, KeyRound, ShieldCheck } from "lucide-react";
import TimerWidget from "./TimerWidget";

interface HeaderProps {
  historyCount: number;
  hasCustomApiKey: boolean;
  onOpenHistory: () => void;
  onOpenApiModal: () => void;
  onGoHome: () => void;
  timerAutoStartSignal: number;
  timerStopSignal: number;
}

export default function Header({
  historyCount,
  hasCustomApiKey,
  onOpenHistory,
  onOpenApiModal,
  onGoHome,
  timerAutoStartSignal,
  timerStopSignal,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur print:hidden">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2.5 text-left transition-opacity hover:opacity-85"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
            <BookOpenCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-slate-900">
                기출 변형 문제 스튜디오
              </span>
              <span className="hidden items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200 sm:inline-flex">
                <ShieldCheck className="h-3 w-3" />
                Zero-Storage
              </span>
            </div>
            <p className="text-xs text-slate-500">
              저작권 안전 · AI 기출 원리 분석 변형 학습지
            </p>
          </div>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <TimerWidget
            autoStartSignal={timerAutoStartSignal}
            stopSignal={timerStopSignal}
          />

          <Link
            href="/english-mp3"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 hover:text-slate-900"
          >
            <Headphones className="h-4 w-4 text-indigo-600" />
            <span>PDF 영어 → MP3</span>
          </Link>

          <button
            type="button"
            onClick={onOpenHistory}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 hover:text-slate-900"
          >
            <History className="h-4 w-4 text-indigo-600" />
            <span>내 보관함</span>
            {historyCount > 0 && (
              <span className="rounded-full bg-indigo-100 px-1.5 py-0.5 text-[11px] font-bold text-indigo-700">
                {historyCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenApiModal}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold shadow-sm transition-colors ${
              hasCustomApiKey
                ? "border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <KeyRound className="h-4 w-4" />
            <span className="hidden sm:inline">API 설정</span>
          </button>
        </div>
      </div>
    </header>
  );
}
