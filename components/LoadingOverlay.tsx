"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Loader2, Sparkles } from "lucide-react";

const LOADING_STEPS = [
  {
    title: "기출문제 형식 및 출제 원리 분석 중...",
    detail: "시험 분야, 선지 개수(4지/5지선다), 평가 역량과 함정 구조를 파악하고 있습니다.",
  },
  {
    title: "새로운 지문과 선지 창작 중...",
    detail: "원본 문장을 복제하지 않고 완전히 새로운 소재의 지문과 매력적인 오답 선지를 설계합니다.",
  },
  {
    title: "정답 검증 및 상세 해설 작성 중...",
    detail: "선지별 논리적 정오 검증과 학습용 출제 원리 분석 팁을 마무리하고 있습니다.",
  },
];

export default function LoadingOverlay() {
  const [activeStep, setActiveStep] = useState<number>(0);

  useEffect(() => {
    const firstTimer = window.setTimeout(() => setActiveStep(1), 3500);
    const secondTimer = window.setTimeout(() => setActiveStep(2), 9000);
    return () => {
      window.clearTimeout(firstTimer);
      window.clearTimeout(secondTimer);
    };
  }, []);

  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <div className="flex flex-col items-center text-center">
        <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
          <Sparkles className="h-8 w-8 animate-pulse" />
        </div>
        <h2 className="mt-5 text-lg font-bold text-slate-900">
          {LOADING_STEPS[activeStep].title}
        </h2>
        <p className="mt-2 max-w-md text-sm text-slate-600">
          {LOADING_STEPS[activeStep].detail}
        </p>
      </div>

      <div className="mt-8 space-y-3">
        {LOADING_STEPS.map((step, index) => {
          const isCompleted = index < activeStep;
          const isCurrent = index === activeStep;
          return (
            <div
              key={step.title}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-sm transition-colors ${
                isCurrent
                  ? "border-indigo-200 bg-indigo-50/70 text-indigo-900"
                  : isCompleted
                    ? "border-emerald-200 bg-emerald-50/60 text-emerald-900"
                    : "border-slate-200 bg-slate-50 text-slate-400"
              }`}
            >
              {isCompleted ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
              ) : isCurrent ? (
                <Loader2 className="h-5 w-5 shrink-0 animate-spin text-indigo-600" />
              ) : (
                <div className="h-5 w-5 shrink-0 rounded-full border-2 border-slate-300" />
              )}
              <span className="font-medium">{step.title}</span>
            </div>
          );
        })}
      </div>

      <p className="mt-6 text-center text-xs text-slate-400">
        업로드된 PDF는 메모리에서만 처리되며 분석 완료 즉시 안전하게 폐기됩니다.
      </p>
    </div>
  );
}
