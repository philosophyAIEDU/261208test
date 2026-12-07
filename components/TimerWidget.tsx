"use client";

import React, { useEffect, useState } from "react";
import { Pause, Play, RotateCcw, Timer } from "lucide-react";

interface TimerWidgetProps {
  autoStartSignal?: number;
  stopSignal?: number;
}

function formatSeconds(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function TimerWidget({
  autoStartSignal = 0,
  stopSignal = 0,
}: TimerWidgetProps) {
  const [seconds, setSeconds] = useState<number>(0);
  const [isRunning, setIsRunning] = useState<boolean>(false);

  useEffect(() => {
    if (autoStartSignal > 0) {
      setSeconds(0);
      setIsRunning(true);
    }
  }, [autoStartSignal]);

  useEffect(() => {
    if (stopSignal > 0) {
      setIsRunning(false);
    }
  }, [stopSignal]);

  useEffect(() => {
    if (!isRunning) return;
    const interval = window.setInterval(() => {
      setSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isRunning]);

  const handleReset = () => {
    setIsRunning(false);
    setSeconds(0);
  };

  return (
    <div
      className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700"
      aria-label="문항 풀이 스톱워치"
    >
      <Timer className="h-3.5 w-3.5 text-indigo-600" />
      <span className="min-w-[44px] text-center font-mono text-sm font-semibold tabular-nums text-slate-900">
        {formatSeconds(seconds)}
      </span>
      <button
        type="button"
        onClick={() => setIsRunning((prev) => !prev)}
        className="rounded p-1 text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-900"
        title={isRunning ? "타이머 일시정지" : "타이머 시작"}
        aria-label={isRunning ? "타이머 일시정지" : "타이머 시작"}
      >
        {isRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
      </button>
      <button
        type="button"
        onClick={handleReset}
        className="rounded p-1 text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-900"
        title="타이머 초기화"
        aria-label="타이머 초기화"
      >
        <RotateCcw className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
