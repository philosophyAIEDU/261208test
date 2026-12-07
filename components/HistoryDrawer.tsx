"use client";

import React from "react";
import { Calendar, FileCheck2, HardDrive, Trash2, X } from "lucide-react";
import type { QuizSetRecord } from "@/types/quiz";

interface HistoryDrawerProps {
  isOpen: boolean;
  records: QuizSetRecord[];
  activeRecordId: string | null;
  onClose: () => void;
  onSelectRecord: (record: QuizSetRecord) => void;
  onDeleteRecord: (id: string) => void;
  onClearAll: () => void;
}

function formatKoreanDate(isoString: string): string {
  try {
    const date = new Date(isoString);
    return new Intl.DateTimeFormat("ko-KR", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  } catch {
    return "";
  }
}

export default function HistoryDrawer({
  isOpen,
  records,
  activeRecordId,
  onClose,
  onSelectRecord,
  onDeleteRecord,
  onClearAll,
}: HistoryDrawerProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs">
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="내 브라우저 학습 보관함"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              내 브라우저 학습 보관함
            </h2>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
              <HardDrive className="h-3.5 w-3.5 text-emerald-600" />
              서버 미저장 · 현재 브라우저 localStorage 전용
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="보관함 닫기"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {records.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                <FileCheck2 className="h-6 w-6" />
              </div>
              <p className="mt-4 text-sm font-semibold text-slate-700">
                저장된 변형 문제 세트가 없습니다
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                기출문제 PDF로 변형 문제를 생성하면 이 브라우저에만 자동으로 보관되어 언제든
                다시 풀어볼 수 있습니다.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {records.map((record) => {
                const isActive = record.id === activeRecordId;
                const firstFormat = record.questions[0]?.detectedFormat ?? "변형 문제";

                return (
                  <li
                    key={record.id}
                    className={`rounded-xl border p-4 transition-all ${
                      isActive
                        ? "border-indigo-300 bg-indigo-50/50 ring-1 ring-indigo-200"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectRecord(record);
                          onClose();
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                            {record.questions.length}문항
                          </span>
                          <span className="rounded bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                            {record.difficulty === "harder" ? "심화 변형" : "동일 수준"}
                          </span>
                          {record.lastScore && (
                            <span className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                              최근 {record.lastScore.correct}/{record.lastScore.total}
                            </span>
                          )}
                        </div>
                        <p className="mt-2 truncate text-sm font-bold text-slate-900">
                          {record.title}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {firstFormat}
                        </p>
                        <p className="mt-2 flex items-center gap-1 text-[11px] text-slate-400">
                          <Calendar className="h-3 w-3" />
                          {formatKoreanDate(record.createdAt)}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteRecord(record.id)}
                        className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                        title="이 세트 삭제"
                        aria-label={`${record.title} 삭제`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {records.length > 0 && (
          <div className="border-t border-slate-200 px-5 py-3">
            <button
              type="button"
              onClick={onClearAll}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              보관함 전체 비우기
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
