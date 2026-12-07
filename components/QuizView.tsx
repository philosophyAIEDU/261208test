"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Award,
  BookOpen,
  CheckCircle2,
  FileDown,
  FileText,
  Lightbulb,
  Loader2,
  PlusCircle,
  Printer,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { exportElementToPdf, exportQuizToWord } from "@/lib/exportQuiz";
import type { DifficultyLevel, QuizQuestion } from "@/types/quiz";
import ExportSheet from "./ExportSheet";
import MathText from "./MathText";

const CIRCLED_NUMBERS = ["①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧"];

interface QuizViewProps {
  title: string;
  difficulty: DifficultyLevel;
  questions: QuizQuestion[];
  isRetryWrongMode: boolean;
  selectedAnswers: Record<number, number>;
  isGraded: boolean;
  onSelectAnswer: (questionNumber: number, optionIndex: number) => void;
  onGrade: () => void;
  onRetryWrongOnly: () => void;
  onResetToNew: () => void;
}

export default function QuizView({
  title,
  difficulty,
  questions,
  isRetryWrongMode,
  selectedAnswers,
  isGraded,
  onSelectAnswer,
  onGrade,
  onRetryWrongOnly,
  onResetToNew,
}: QuizViewProps) {
  const [includeAnswersInExport, setIncludeAnswersInExport] = useState<boolean>(isGraded);
  const [exportingType, setExportingType] = useState<"pdf" | "word" | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const exportSheetRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setIncludeAnswersInExport(isGraded);
  }, [isGraded]);

  const answeredCount = questions.filter(
    (q) => typeof selectedAnswers[q.questionNumber] === "number"
  ).length;

  const correctCount = isGraded
    ? questions.filter(
        (q) => selectedAnswers[q.questionNumber] === q.correctAnswerIndex
      ).length
    : 0;

  const wrongCount = isGraded ? questions.length - correctCount : 0;
  const scorePercent =
    isGraded && questions.length > 0
      ? Math.round((correctCount / questions.length) * 100)
      : 0;

  const handleDownloadPdf = async () => {
    if (!exportSheetRef.current || exportingType) return;
    setExportError(null);
    setExportingType("pdf");
    try {
      await exportElementToPdf(
        exportSheetRef.current,
        title,
        includeAnswersInExport
      );
    } catch {
      setExportError("PDF 파일을 생성하는 중 오류가 발생했습니다. 다시 시도해 주세요.");
    } finally {
      setExportingType(null);
    }
  };

  const handleDownloadWord = async () => {
    if (exportingType) return;
    setExportError(null);
    setExportingType("word");
    try {
      await exportQuizToWord({
        title,
        difficulty,
        questions,
        includeAnswers: includeAnswersInExport,
      });
    } catch {
      setExportError("Word(.docx) 파일을 생성하는 중 오류가 발생했습니다. 다시 시도해 주세요.");
    } finally {
      setExportingType(null);
    }
  };

  const handlePrint = () => {
    setExportError(null);
    window.print();
  };

  return (
    <>
      {/* Interactive Exam UI (hidden during print) */}
      <div className="mx-auto max-w-4xl space-y-6 print:hidden">
        {/* Exam Paper Header */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700 ring-1 ring-inset ring-indigo-200">
                  {difficulty === "harder" ? "심화 변형 모의고사" : "동일 수준 변형 모의고사"}
                </span>
                {isRetryWrongMode && (
                  <span className="rounded-md bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700 ring-1 ring-inset ring-amber-200">
                    오답 집중 재풀이 모드
                  </span>
                )}
              </div>
              <h1 className="mt-2.5 text-xl font-extrabold tracking-tight text-slate-900">
                {title}
              </h1>
              <p className="mt-1 text-xs text-slate-500">
                총 {questions.length}문항 · 응답 완료 {answeredCount}/{questions.length}문항
              </p>
            </div>

            <button
              type="button"
              onClick={onResetToNew}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              <PlusCircle className="h-4 w-4 text-indigo-600" />
              새 변형 문제 만들기
            </button>
          </div>

          {/* Export & Print Toolbar */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3">
            <label className="inline-flex cursor-pointer select-none items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={includeAnswersInExport}
                onChange={(e) => setIncludeAnswersInExport(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>다운로드·인쇄 시 정답 및 상세 해설 포함</span>
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={exportingType !== null}
                onClick={handleDownloadPdf}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {exportingType === "pdf" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                ) : (
                  <FileDown className="h-3.5 w-3.5 text-rose-600" />
                )}
                <span>PDF 다운로드</span>
              </button>

              <button
                type="button"
                disabled={exportingType !== null}
                onClick={handleDownloadWord}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {exportingType === "word" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                ) : (
                  <FileText className="h-3.5 w-3.5 text-blue-600" />
                )}
                <span>Word 다운로드</span>
              </button>

              <button
                type="button"
                disabled={exportingType !== null}
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Printer className="h-3.5 w-3.5 text-slate-600" />
                <span>인쇄하기</span>
              </button>
            </div>
          </div>

          {exportError && (
            <p className="mt-2.5 text-xs font-medium text-rose-600" role="alert">
              {exportError}
            </p>
          )}

          {/* Grading Result Banner */}
          {isGraded && (
            <div className="mt-5 rounded-xl border border-indigo-200 bg-gradient-to-r from-indigo-50 via-white to-blue-50 p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                    <Award className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                      채점 결과
                    </p>
                    <p className="mt-0.5 text-2xl font-extrabold text-slate-900">
                      {scorePercent}점{" "}
                      <span className="text-base font-semibold text-slate-600">
                        ({correctCount} / {questions.length} 정답)
                      </span>
                    </p>
                  </div>
                </div>

                {/* Answer Sheet Mini Grid */}
                <div className="flex flex-wrap items-center gap-2">
                  {questions.map((q) => {
                    const isCorrect =
                      selectedAnswers[q.questionNumber] === q.correctAnswerIndex;
                    return (
                      <a
                        key={q.questionNumber}
                        href={`#question-${q.questionNumber}`}
                        className={`flex h-9 w-9 flex-col items-center justify-center rounded-lg border text-xs font-bold transition-transform hover:scale-105 ${
                          isCorrect
                            ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                            : "border-rose-300 bg-rose-50 text-rose-700"
                        }`}
                        title={`${q.questionNumber}번 문항 (${isCorrect ? "정답" : "오답"})`}
                      >
                        <span>{q.questionNumber}</span>
                        <span className="text-[10px] leading-none">
                          {isCorrect ? "O" : "X"}
                        </span>
                      </a>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-indigo-100 pt-4">
                {wrongCount > 0 && (
                  <button
                    type="button"
                    onClick={onRetryWrongOnly}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-amber-700"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    오답만 다시 풀기 ({wrongCount}문항)
                  </button>
                )}
                <button
                  type="button"
                  onClick={onResetToNew}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-4 py-2 text-xs font-bold text-indigo-700 transition-colors hover:bg-indigo-50"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  새 변형 문제 만들기
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Question Cards */}
        <div className="space-y-6">
          {questions.map((question) => {
            const chosenIndex = selectedAnswers[question.questionNumber];
            const hasChosen = typeof chosenIndex === "number";
            const isCorrect = isGraded && chosenIndex === question.correctAnswerIndex;

            return (
              <article
                key={question.questionNumber}
                id={`question-${question.questionNumber}`}
                className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
              >
                {/* Question Header */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-8 min-w-[2rem] items-center justify-center rounded-lg bg-slate-900 px-2.5 text-sm font-extrabold text-white">
                      {question.questionNumber}
                    </span>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                      {question.detectedFormat}
                    </span>
                  </div>

                  {isGraded && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                        isCorrect
                          ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
                          : "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200"
                      }`}
                    >
                      {isCorrect ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          정답
                        </>
                      ) : (
                        <>
                          <XCircle className="h-3.5 w-3.5" />
                          오답 (정답: {CIRCLED_NUMBERS[question.correctAnswerIndex] ?? `${question.correctAnswerIndex + 1}번`})
                        </>
                      )}
                    </span>
                  )}
                </div>

                {/* Passage Box */}
                {question.passage.trim().length > 0 && (
                  <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/90 p-5 font-serif text-[15px] leading-7 text-slate-800">
                    <MathText text={question.passage} />
                  </div>
                )}

                {/* Question Prompt */}
                <h2 className="mt-5 text-base font-bold leading-relaxed text-slate-900 sm:text-[17px]">
                  <MathText text={question.questionText} />
                </h2>

                {/* Options List */}
                <div
                  className="mt-5 space-y-2.5"
                  role="radiogroup"
                  aria-label={`${question.questionNumber}번 문항 선지`}
                >
                  {question.options.map((option, optionIndex) => {
                    const isSelected = chosenIndex === optionIndex;
                    const isAnswerOption = optionIndex === question.correctAnswerIndex;
                    const labelSymbol = CIRCLED_NUMBERS[optionIndex] ?? `${optionIndex + 1}.`;

                    let buttonClasses =
                      "border-slate-200 bg-white text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/40";
                    if (isGraded) {
                      if (isAnswerOption) {
                        buttonClasses =
                          "border-emerald-400 bg-emerald-50/80 text-emerald-950 ring-1 ring-emerald-300";
                      } else if (isSelected && !isAnswerOption) {
                        buttonClasses =
                          "border-rose-300 bg-rose-50/80 text-rose-950 ring-1 ring-rose-200";
                      } else {
                        buttonClasses = "border-slate-200 bg-slate-50/50 text-slate-500";
                      }
                    } else if (isSelected) {
                      buttonClasses =
                        "border-indigo-600 bg-indigo-50/70 text-indigo-950 ring-1 ring-indigo-500";
                    }

                    return (
                      <button
                        key={optionIndex}
                        type="button"
                        disabled={isGraded}
                        onClick={() => onSelectAnswer(question.questionNumber, optionIndex)}
                        aria-checked={isSelected}
                        role="radio"
                        className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3.5 text-left text-sm leading-relaxed transition-all disabled:cursor-default ${buttonClasses}`}
                      >
                        <span
                          className={`mt-0.5 shrink-0 text-base font-bold leading-none ${
                            isGraded
                              ? isAnswerOption
                                ? "text-emerald-700"
                                : isSelected
                                  ? "text-rose-600"
                                  : "text-slate-400"
                              : isSelected
                                ? "text-indigo-600"
                                : "text-slate-500"
                          }`}
                        >
                          {labelSymbol}
                        </span>
                        <span className="flex-1">
                          <MathText text={option} />
                        </span>
                        {isGraded && isAnswerOption && (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        )}
                        {isGraded && isSelected && !isAnswerOption && (
                          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Graded Feedback */}
                {isGraded && (
                  <div className="mt-6 space-y-3 border-t border-slate-100 pt-5">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                        <BookOpen className="h-4 w-4 text-indigo-600" />
                        <span>상세 해설</span>
                      </div>
                      <div className="mt-2 text-sm leading-relaxed text-slate-700">
                        <MathText text={question.explanation} />
                      </div>
                    </div>

                    <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-900">
                        <Lightbulb className="h-4 w-4 text-indigo-600" />
                        <span>기출 형식 및 출제 원리 분석</span>
                      </div>
                      <div className="mt-2 text-sm leading-relaxed text-indigo-950/90">
                        <MathText text={question.structureAnalysis} />
                      </div>
                    </div>
                  </div>
                )}

                {!isGraded && !hasChosen && (
                  <p className="mt-3 text-right text-[11px] text-slate-400">
                    답안을 선택해 주세요
                  </p>
                )}
              </article>
            );
          })}
        </div>

        {/* Bottom Sticky Action Bar */}
        {!isGraded && (
          <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-lg backdrop-blur">
            <div className="text-xs font-medium text-slate-600">
              <span className="font-bold text-slate-900">{answeredCount}</span> /{" "}
              {questions.length}문항 답안 선택 완료
            </div>
            <button
              type="button"
              onClick={onGrade}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-indigo-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              채점하기
            </button>
          </div>
        )}
      </div>

      {/* Dedicated A4 Sheet for PDF Capture & Print */}
      <div
        aria-hidden="true"
        className="print-only-sheet pointer-events-none fixed left-[-9999px] top-0 z-[-1] opacity-0"
      >
        <ExportSheet
          ref={exportSheetRef}
          title={title}
          difficulty={difficulty}
          questions={questions}
          includeAnswers={includeAnswersInExport}
        />
      </div>
    </>
  );
}
