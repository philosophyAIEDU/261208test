"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Download,
  FileText,
  Headphones,
  Laptop,
  ListChecks,
  Loader2,
  PencilLine,
  ShieldCheck,
  Square,
  Upload,
  Wifi,
} from "lucide-react";
import {
  SAMPLE_RATE,
  VOICES,
  findEnglishInPdf,
  loadVoiceModel,
  synthesize,
  toMp3,
  type EnglishSegment,
} from "@/lib/englishMp3";

const REPO_URL = "https://github.com/philosophyAIEDU/261208test/tree/main/pdf-english-tts";

type Busy = null | "find" | "model" | "voice" | "mp3";

function StepBadge({ n }: { n: number }) {
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-sm font-bold text-white">
      {n}
    </span>
  );
}

function Faq({ q, children }: { q: string; children: React.ReactNode }) {
  return (
    <details className="group rounded-xl border border-slate-200 bg-white px-4 py-3 open:shadow-sm">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold text-slate-800">
        {q}
        <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-2 text-sm leading-relaxed text-slate-600">{children}</div>
    </details>
  );
}

export default function EnglishMp3Page() {
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState("");
  const [minWords, setMinWords] = useState(3);
  const [segments, setSegments] = useState<EnglishSegment[]>([]);
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [text, setText] = useState("");
  const [voice, setVoice] = useState(VOICES[0].id);
  const [speed, setSpeed] = useState(1);
  const [pause, setPause] = useState(0.8);
  const [busy, setBusy] = useState<Busy>(null);
  const [progress, setProgress] = useState<{ value: number; label: string } | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "warn" | "error"; text: string } | null>(null);
  const [result, setResult] = useState<{ url: string; name: string; minutes: number } | null>(null);
  const stopRef = useRef(false);
  const textRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => () => {
    if (result) URL.revokeObjectURL(result.url);
  }, [result]);

  const wordCount = useMemo(() => (text.match(/[A-Za-z]+/g) ?? []).length, [text]);

  function pickFile(f: File | null | undefined) {
    if (!f) return;
    if (!/\.pdf$/i.test(f.name) && f.type !== "application/pdf") {
      setNotice({ kind: "error", text: "PDF 파일만 넣을 수 있어요." });
      return;
    }
    setFile(f);
    setSegments([]);
    setChecked(new Set());
    setNotice(null);
  }

  async function onFind() {
    if (!file) {
      setNotice({ kind: "error", text: "먼저 PDF 파일을 넣어 주세요." });
      return;
    }
    setBusy("find");
    setNotice(null);
    try {
      const { segments: found, hasText } = await findEnglishInPdf(file, pages, minWords, (d, t) =>
        setProgress({ value: d / t, label: `PDF 읽는 중… ${d}/${t}쪽` }),
      );
      setSegments(found);
      setChecked(new Set(found.map((s) => s.id)));
      if (found.length) {
        setText(found.map((s) => s.text).join("\n\n"));
        setNotice({
          kind: "ok",
          text: `영어 ${found.length}군데를 찾았어요. 필요 없는 것은 체크를 풀어 주세요.`,
        });
      } else if (!hasText) {
        setNotice({
          kind: "warn",
          text: "이 PDF는 사진(스캔)으로 만들어져서 글자를 읽을 수 없어요. 영어를 직접 복사해서 ③번 칸에 붙여 넣으면 MP3는 만들 수 있어요.",
        });
      } else {
        setNotice({
          kind: "warn",
          text: "영어를 찾지 못했어요. 페이지 범위를 비우거나 ‘최소 단어 수’를 1로 낮춰 보세요.",
        });
      }
    } catch (e) {
      setNotice({ kind: "error", text: e instanceof Error ? e.message : "PDF를 읽지 못했어요." });
    } finally {
      setBusy(null);
      setProgress(null);
    }
  }

  function applyChecked() {
    const picked = segments.filter((s) => checked.has(s.id)).map((s) => s.text);
    setText(picked.join("\n\n"));
    if (!picked.length) setNotice({ kind: "warn", text: "체크된 영어가 없어요." });
    textRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function toggle(id: number) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function onMake() {
    const paragraphs = text
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter((p) => /[A-Za-z]/.test(p));
    if (!paragraphs.length) {
      setNotice({ kind: "error", text: "읽을 영어가 비어 있어요. ③번 칸을 확인해 주세요." });
      return;
    }
    stopRef.current = false;
    setNotice(null);
    setResult(null);
    try {
      setBusy("model");
      setProgress({ value: 0, label: "AI 목소리 준비 중… (처음 한 번은 1~3분 걸려요)" });
      await loadVoiceModel((loaded, total) =>
        setProgress({
          value: loaded / total,
          label: `AI 목소리 내려받는 중 (처음 한 번만) ${(loaded / 1048576).toFixed(0)} / ${(total / 1048576).toFixed(0)} MB`,
        }),
      );

      setBusy("voice");
      setProgress({ value: 0, label: "읽는 중…" });
      const audio = await synthesize(
        paragraphs,
        { voice, speed, pauseSec: pause },
        (d, t) => setProgress({ value: d / t, label: `영어를 읽는 중… ${d} / ${t} 문장` }),
        () => stopRef.current,
      );

      setBusy("mp3");
      setProgress({ value: 1, label: "MP3 파일로 바꾸는 중…" });
      const blob = await toMp3(audio);
      const base = (file?.name.replace(/\.pdf$/i, "") || "english").replace(/[\\/:*?"<>|]+/g, "_");
      setResult({
        url: URL.createObjectURL(blob),
        name: `${base}_영어.mp3`,
        minutes: audio.length / SAMPLE_RATE / 60,
      });
      setNotice({ kind: "ok", text: "완성! 아래에서 들어 보고 ‘MP3 내려받기’를 누르세요." });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setNotice(
        msg === "STOPPED"
          ? { kind: "warn", text: "중지했어요." }
          : { kind: "error", text: `문제가 생겼어요: ${msg}` },
      );
    } finally {
      setBusy(null);
      setProgress(null);
    }
  }

  const noticeColor = {
    ok: "border-emerald-200 bg-emerald-50 text-emerald-800",
    warn: "border-amber-200 bg-amber-50 text-amber-800",
    error: "border-rose-200 bg-rose-50 text-rose-800",
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50/60 to-slate-50">
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800">
            <ArrowLeft className="h-4 w-4" /> 문제 스튜디오
          </Link>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
            <ShieldCheck className="h-3.5 w-3.5" /> PDF는 내 컴퓨터 밖으로 나가지 않아요
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-8 px-4 py-8">
        {/* ── 소개 ───────────────────────────────── */}
        <section className="text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg">
            <Headphones className="h-7 w-7" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            PDF 속 영어를 MP3로
          </h1>
          <p className="mt-3 text-lg text-slate-600">
            PDF를 넣으면 영어만 찾아 주고, 원하는 부분만 골라 <b>원어민 목소리 MP3</b>로 만들어 드려요.
          </p>
        </section>

        {/* ── 처음 오신 분께 ─────────────────────── */}
        <section className="rounded-2xl border-2 border-indigo-200 bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold text-slate-900">🙋 처음 오셨나요? 이것만 읽어 보세요</h2>

          <div className="mt-4 rounded-xl bg-indigo-50 p-4">
            <p className="text-lg font-bold text-indigo-900">✅ 아무것도 설치하지 않아도 돼요. (파이썬 필요 없음)</p>
            <p className="mt-1 text-sm leading-relaxed text-indigo-900/80">
              이 페이지를 연 것만으로 준비 끝이에요. 목소리를 만드는 AI가 <b>지금 보고 계신 브라우저 안에서</b> 직접
              돌아가요. 그래서 회원가입도, 결제도, API 키도 없고, 내 PDF가 어떤 서버로도 보내지지 않아요.
            </p>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="flex gap-3 rounded-xl border border-slate-200 p-3">
              <Laptop className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
              <p className="text-sm text-slate-700">
                <b>컴퓨터 + 크롬 또는 엣지</b>
                <br />
                휴대폰도 되지만 많이 느려요.
              </p>
            </div>
            <div className="flex gap-3 rounded-xl border border-slate-200 p-3">
              <Wifi className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
              <p className="text-sm text-slate-700">
                <b>처음 한 번 약 90MB 내려받기</b>
                <br />
                AI 목소리 파일이에요. 와이파이 권장. 두 번째부터는 바로 시작해요.
              </p>
            </div>
            <div className="flex gap-3 rounded-xl border border-slate-200 p-3">
              <FileText className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
              <p className="text-sm text-slate-700">
                <b>글자를 선택할 수 있는 PDF</b>
                <br />
                사진으로 찍은 PDF는 영어를 찾지 못해요. (아래 질문 참고)
              </p>
            </div>
          </div>

          <ol className="mt-5 grid gap-2 text-sm text-slate-700 sm:grid-cols-4">
            {[
              ["PDF 넣기", "파일을 끌어다 놓고 ‘영어 찾기’"],
              ["영어 고르기", "들을 것만 체크 그대로 두기"],
              ["확인하기", "읽을 글을 보고 필요하면 고치기"],
              ["MP3 만들기", "목소리 고르고 버튼 누르기"],
            ].map(([t, d], i) => (
              <li key={t} className="flex items-start gap-2 rounded-xl bg-slate-50 p-3">
                <StepBadge n={i + 1} />
                <span>
                  <b className="block text-slate-900">{t}</b>
                  {d}
                </span>
              </li>
            ))}
          </ol>
        </section>

        {/* ── ① PDF ─────────────────────────────── */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 flex items-center gap-3 text-lg font-bold">
            <StepBadge n={1} /> PDF 넣고 영어 찾기
          </h2>
          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              pickFile(e.dataTransfer.files?.[0]);
            }}
            className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 px-4 py-8 text-center transition-colors hover:bg-indigo-50"
          >
            <Upload className="h-8 w-8 text-indigo-500" />
            {file ? (
              <span className="font-semibold text-slate-800">📄 {file.name}</span>
            ) : (
              <>
                <span className="font-semibold text-slate-800">여기를 눌러 PDF를 고르거나, 파일을 끌어다 놓으세요</span>
                <span className="text-xs text-slate-500">PDF는 업로드되지 않고 이 브라우저 안에서만 읽어요</span>
              </>
            )}
            <input
              type="file"
              accept=".pdf,application/pdf"
              className="sr-only"
              onChange={(e) => pickFile(e.target.files?.[0])}
            />
          </label>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="text-sm">
              <span className="font-semibold text-slate-700">페이지 (비워 두면 전체)</span>
              <input
                value={pages}
                onChange={(e) => setPages(e.target.value)}
                placeholder="예: 1-3, 5"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-indigo-500 focus:outline-none"
              />
            </label>
            <label className="text-sm">
              <span className="font-semibold text-slate-700">
                최소 단어 수: {minWords}개{" "}
                <span className="font-normal text-slate-500">(이보다 짧은 영어는 건너뛰어요)</span>
              </span>
              <input
                type="range"
                min={1}
                max={10}
                value={minWords}
                onChange={(e) => setMinWords(Number(e.target.value))}
                className="mt-3 w-full accent-indigo-600"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={onFind}
            disabled={!!busy}
            className="mt-5 w-full rounded-xl bg-indigo-600 py-3 text-base font-bold text-white shadow hover:bg-indigo-700 disabled:opacity-50"
          >
            {busy === "find" ? "찾는 중…" : "🔍 영어 찾기"}
          </button>
        </section>

        {/* ── ② 고르기 ───────────────────────────── */}
        {segments.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-1 flex items-center gap-3 text-lg font-bold">
              <StepBadge n={2} /> 들을 영어 고르기
            </h2>
            <p className="mb-4 ml-11 text-sm text-slate-500">
              {segments.length}개 중 {checked.size}개 선택됨 · 필요 없는 것만 체크를 풀고 아래 버튼을 누르세요.
            </p>
            <div className="mb-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setChecked(new Set(segments.map((s) => s.id)))}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50"
              >
                전체 선택
              </button>
              <button
                type="button"
                onClick={() => setChecked(new Set())}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50"
              >
                전체 해제
              </button>
            </div>
            <ul className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
              {segments.map((s) => (
                <li key={s.id}>
                  <label
                    className={`flex cursor-pointer gap-3 rounded-xl border p-3 text-sm transition-colors ${
                      checked.has(s.id) ? "border-indigo-300 bg-indigo-50/60" : "border-slate-200 bg-white opacity-60"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked.has(s.id)}
                      onChange={() => toggle(s.id)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-indigo-600"
                    />
                    <span>
                      <span className="mr-2 rounded bg-slate-200 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600">
                        {s.page}쪽
                      </span>
                      {s.text}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={applyChecked}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 border-indigo-600 py-2.5 font-bold text-indigo-700 hover:bg-indigo-50"
            >
              <ListChecks className="h-5 w-5" /> 고른 것만 ③번 칸에 넣기
            </button>
          </section>
        )}

        {/* ── ③ 확인 ─────────────────────────────── */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-1 flex items-center gap-3 text-lg font-bold">
            <StepBadge n={3} /> 읽을 글 확인하기
          </h2>
          <p className="mb-3 ml-11 text-sm text-slate-500">
            <PencilLine className="mr-1 inline h-4 w-4" />
            여기 있는 글을 AI가 그대로 읽어요. 직접 고치거나, 다른 곳의 영어를 붙여 넣어도 돼요. 빈 줄은 잠깐 쉬어 가는
            곳이에요.
          </p>
          <textarea
            ref={textRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={10}
            placeholder="여기에 읽을 영어가 들어와요. 직접 붙여 넣어도 됩니다."
            className="w-full rounded-xl border border-slate-300 p-3 font-serif text-[15px] leading-relaxed focus:border-indigo-500 focus:outline-none"
          />
          <p className="mt-1 text-right text-xs text-slate-400">영어 단어 약 {wordCount}개</p>
        </section>

        {/* ── ④ MP3 ─────────────────────────────── */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 flex items-center gap-3 text-lg font-bold">
            <StepBadge n={4} /> 목소리 고르고 MP3 만들기
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="text-sm">
              <span className="font-semibold text-slate-700">목소리</span>
              <select
                value={voice}
                onChange={(e) => setVoice(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              <span className="font-semibold text-slate-700">
                속도: {speed.toFixed(2)}배 <span className="font-normal text-slate-500">(듣기 연습엔 0.8~0.9)</span>
              </span>
              <input
                type="range"
                min={0.5}
                max={1.5}
                step={0.05}
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="mt-3 w-full accent-indigo-600"
              />
            </label>
            <label className="text-sm">
              <span className="font-semibold text-slate-700">문단 사이 쉬는 시간: {pause.toFixed(1)}초</span>
              <input
                type="range"
                min={0}
                max={3}
                step={0.1}
                value={pause}
                onChange={(e) => setPause(Number(e.target.value))}
                className="mt-3 w-full accent-indigo-600"
              />
            </label>
          </div>

          {busy && busy !== "find" ? (
            <button
              type="button"
              onClick={() => (stopRef.current = true)}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-700 py-3 text-base font-bold text-white hover:bg-slate-800"
            >
              <Square className="h-4 w-4" /> 중지
            </button>
          ) : (
            <button
              type="button"
              onClick={onMake}
              disabled={!!busy}
              className="mt-5 w-full rounded-xl bg-indigo-600 py-3.5 text-lg font-bold text-white shadow hover:bg-indigo-700 disabled:opacity-50"
            >
              🎧 MP3 만들기
            </button>
          )}
          <p className="mt-2 text-center text-xs text-slate-500">
            만드는 동안 이 탭을 닫지 마세요. 수능 지문 한 개(약 150단어)는 컴퓨터에 따라 1~2분쯤 걸려요.
          </p>

          {result && (
            <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="mb-2 flex items-center gap-2 font-semibold text-emerald-800">
                <CheckCircle2 className="h-5 w-5" /> 완성! (길이 약 {Math.max(result.minutes, 0.1).toFixed(1)}분)
              </p>
              <audio controls src={result.url} className="w-full" />
              <a
                href={result.url}
                download={result.name}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 font-bold text-white hover:bg-emerald-700"
              >
                <Download className="h-5 w-5" /> MP3 내려받기
              </a>
            </div>
          )}
        </section>

        {/* ── 자주 묻는 질문 ─────────────────────── */}
        <section className="space-y-2">
          <h2 className="mb-3 text-xl font-bold text-slate-900">❓ 자주 묻는 질문</h2>
          <Faq q="정말 파이썬이나 프로그램을 설치하지 않아도 되나요?">
            네. 이 웹페이지만 있으면 돼요. AI 목소리 파일을 처음 한 번 브라우저가 알아서 내려받아 저장해 두고, 그다음부터는
            저장된 것을 써요. 파이썬 버전은 인터넷이 아예 없는 컴퓨터에서 쓰고 싶은 분들을 위한 선택 사항일 뿐이에요
            (맨 아래 참고).
          </Faq>
          <Faq q="처음 MP3를 만들 때 왜 이렇게 오래 걸려요?">
            처음 한 번은 AI 목소리 파일(약 90MB)을 내려받기 때문이에요. 진행 막대가 끝까지 차면 그다음부터는 금방
            시작돼요. 브라우저의 ‘인터넷 사용 기록 삭제’로 캐시를 지우면 다시 내려받아요.
          </Faq>
          <Faq q="‘영어를 찾지 못했어요’ 또는 ‘사진(스캔) PDF’라고 나와요.">
            PDF에서 마우스로 글자를 드래그해 보세요. 글자가 선택되지 않으면 사진으로 만든 PDF라서 컴퓨터가 글자를 읽을 수
            없어요. 이럴 땐 영어를 직접 타이핑하거나, 다른 곳(교재 파일, 웹페이지 등)에서 복사해 ③번 칸에 붙여 넣으면
            MP3는 그대로 만들 수 있어요.
          </Faq>
          <Faq q="한국어 해석이나 문제 번호도 같이 읽어요.">
            영어 사이에 섞인 한글은 자동으로 빠지지만, 영어로 된 번호·기호가 남을 수 있어요. ③번 칸에서 지우고 싶은 글자를
            그냥 지우면 돼요. 단어 하나짜리 영어(단어장 등)까지 읽고 싶으면 ‘최소 단어 수’를 1로 낮추세요.
          </Faq>
          <Faq q="휴대폰에서도 되나요?">
            될 수는 있지만 휴대폰은 계산이 느려서 오래 걸리고, 메모리가 부족해 멈출 수 있어요. 컴퓨터에서 만들고 MP3 파일을
            휴대폰으로 옮겨 듣는 것을 추천해요.
          </Faq>
          <Faq q="중간에 멈춘 것 같아요.">
            긴 글은 시간이 걸려요. 진행 막대의 숫자가 조금씩 올라가면 정상이에요. 숫자가 몇 분 동안 그대로라면 페이지를
            새로고침(F5)하고 글을 조금 나눠서 만들어 보세요.
          </Faq>
          <Faq q="내 PDF가 어딘가에 저장되거나 전송되나요?">
            아니요. PDF를 읽는 것도, 목소리를 만드는 것도 모두 내 컴퓨터의 브라우저 안에서 일어나요. 인터넷은 처음에 AI
            프로그램과 목소리 파일을 받을 때만 써요.
          </Faq>
          <Faq q="만든 MP3를 수업 자료로 나눠 줘도 되나요?">
            AI 목소리(Kokoro, Apache-2.0)는 자유롭게 쓸 수 있어요. 다만 읽은 <b>영어 지문 자체의 저작권</b>은 원래
            출판사·출제 기관에 있으니, 개인 학습이나 수업 안에서 쓰고 외부 공개·판매는 피해 주세요.
          </Faq>
          <Faq q="인터넷이 없는 컴퓨터에서 쓰고 싶어요. (고급)">
            파이썬으로 실행하는 오프라인 버전이 있어요. 설치 방법은{" "}
            <a href={REPO_URL} target="_blank" rel="noreferrer" className="font-semibold text-indigo-600 underline">
              여기 안내문
            </a>
            을 보세요. 이 웹페이지와 같은 AI 목소리를 씁니다.
          </Faq>
        </section>

        <p className="pb-6 text-center text-xs text-slate-400">
          AI 목소리: Kokoro-82M (Apache-2.0) · PDF 읽기: pdf.js · MP3: lamejs — 모두 브라우저 안에서 실행
        </p>
      </main>

      {/* ── 진행 상황 ───────────────────────────── */}
      {(progress || notice) && (
        <div className="fixed inset-x-0 bottom-0 z-40 p-3 sm:p-4">
          <div className="mx-auto max-w-2xl space-y-2">
            {notice && !progress && (
              <div
                role="status"
                className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg ${noticeColor[notice.kind]}`}
              >
                <span>{notice.text}</span>
                <button type="button" onClick={() => setNotice(null)} className="shrink-0 opacity-60 hover:opacity-100">
                  ✕
                </button>
              </div>
            )}
            {progress && (
              <div className="rounded-xl border border-indigo-200 bg-white px-4 py-3 shadow-lg">
                <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-600" /> {progress.label}
                </p>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all"
                    style={{ width: `${Math.round(progress.value * 100)}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
