"use client";

import React, { forwardRef } from "react";
import type { DifficultyLevel, QuizQuestion } from "@/types/quiz";
import MathText from "./MathText";

const CIRCLED_NUMBERS = ["①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧"];

interface ExportSheetProps {
  title: string;
  difficulty: DifficultyLevel;
  questions: QuizQuestion[];
  includeAnswers: boolean;
}

const ExportSheet = forwardRef<HTMLDivElement, ExportSheetProps>(function ExportSheet(
  { title, difficulty, questions, includeAnswers },
  ref
) {
  const difficultyLabel =
    difficulty === "harder" ? "심화 변형 모의고사" : "동일 수준 변형 모의고사";
  const dateLabel = new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date());

  return (
    <div
      ref={ref}
      className="bg-white p-8 text-slate-900"
      style={{ width: "794px" }}
    >
      {/* Exam Header */}
      <header className="border-b-2 border-slate-900 pb-4 text-center">
        <p className="text-xs font-semibold tracking-wider text-slate-500">
          {difficultyLabel}
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
          {title}
        </h1>
        <p className="mt-2 text-xs text-slate-600">
          총 {questions.length}문항 · 생성일 {dateLabel}
        </p>
      </header>

      {/* Questions */}
      <section className="mt-6 space-y-6">
        {questions.map((q) => (
          <div key={q.questionNumber} className="break-inside-avoid">
            <div className="flex items-baseline gap-2">
              <span className="text-base font-extrabold text-slate-900">
                {q.questionNumber}.
              </span>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                {q.detectedFormat}
              </span>
            </div>

            {q.passage.trim().length > 0 && (
              <div className="mt-2.5 rounded-lg border border-slate-300 bg-slate-50 p-4 font-serif text-[13px] leading-6 text-slate-800">
                <MathText text={q.passage} />
              </div>
            )}

            <p className="mt-2.5 text-sm font-bold leading-relaxed text-slate-900">
              <MathText text={q.questionText} />
            </p>

            <ol className="mt-2.5 space-y-1.5 pl-2 text-[13px] leading-relaxed text-slate-800">
              {q.options.map((opt, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="shrink-0 font-semibold text-slate-700">
                    {CIRCLED_NUMBERS[idx] ?? `${idx + 1}.`}
                  </span>
                  <span className="flex-1">
                    <MathText text={opt} />
                  </span>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </section>

      {/* Optional Answer & Explanation Section */}
      {includeAnswers && (
        <section className="mt-10 break-before-page border-t-2 border-indigo-600 pt-6">
          <h2 className="text-lg font-extrabold text-slate-900">정답 및 상세 해설</h2>

          <div className="mt-3 rounded-lg border border-indigo-200 bg-indigo-50/70 px-4 py-2.5 text-xs font-bold text-indigo-950">
            빠른 정답표:{" "}
            {questions
              .map(
                (q) =>
                  `${q.questionNumber}번 ${
                    CIRCLED_NUMBERS[q.correctAnswerIndex] ??
                    `${q.correctAnswerIndex + 1}번`
                  }`
              )
              .join("  |  ")}
          </div>

          <div className="mt-5 space-y-4">
            {questions.map((q) => (
              <div
                key={q.questionNumber}
                className="break-inside-avoid rounded-lg border border-slate-200 p-3.5"
              >
                <div className="flex items-center gap-2 text-xs font-bold">
                  <span className="text-slate-900">{q.questionNumber}번 문항</span>
                  <span className="text-emerald-700">
                    정답:{" "}
                    {CIRCLED_NUMBERS[q.correctAnswerIndex] ??
                      `${q.correctAnswerIndex + 1}번`}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                  <strong className="text-slate-900">[상세 해설] </strong>
                  <MathText text={q.explanation} />
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-indigo-950">
                  <strong className="text-indigo-700">[출제 원리 분석] </strong>
                  <MathText text={q.structureAnalysis} />
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
});

export default ExportSheet;
