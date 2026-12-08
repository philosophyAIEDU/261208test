/**
 * PDF 영어 → MP3 (브라우저 안에서 동작하는 로컬 AI)
 *
 * - PDF 글자 읽기: pdf.js
 * - 음성 AI: Kokoro-82M (kokoro-js, Web Worker 안에서 실행)
 * - MP3 변환: lamejs
 *
 * 모든 처리는 사용자의 브라우저(기기) 안에서만 일어나며 PDF는 서버로 전송되지 않는다.
 * 라이브러리는 실행 시점에 CDN에서 불러온다(번들러 호환성 문제 회피).
 */

const PDFJS_VERSION = "4.10.38";
const PDFJS_URL = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}/build/pdf.min.mjs`;
const PDFJS_WORKER_URL = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}/build/pdf.worker.min.mjs`;
const KOKORO_URL = "https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js";
const LAME_URL = "https://cdn.jsdelivr.net/npm/@breezystack/lamejs@1.2.7/+esm";
const KOKORO_MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";

export const SAMPLE_RATE = 24000;

export const VOICES: { id: string; label: string }[] = [
  { id: "af_heart", label: "🇺🇸 미국 여성 · Heart (추천)" },
  { id: "af_bella", label: "🇺🇸 미국 여성 · Bella" },
  { id: "af_nicole", label: "🇺🇸 미국 여성 · Nicole (속삭이듯)" },
  { id: "af_sarah", label: "🇺🇸 미국 여성 · Sarah" },
  { id: "am_michael", label: "🇺🇸 미국 남성 · Michael" },
  { id: "am_adam", label: "🇺🇸 미국 남성 · Adam" },
  { id: "am_eric", label: "🇺🇸 미국 남성 · Eric" },
  { id: "bf_emma", label: "🇬🇧 영국 여성 · Emma" },
  { id: "bf_isabella", label: "🇬🇧 영국 여성 · Isabella" },
  { id: "bm_george", label: "🇬🇧 영국 남성 · George" },
  { id: "bm_daniel", label: "🇬🇧 영국 남성 · Daniel" },
];

// URL 문자열 변수로 import 해야 webpack이 건드리지 않는다.
function importFromUrl<T>(url: string): Promise<T> {
  return import(/* webpackIgnore: true */ url) as Promise<T>;
}

// ---------------------------------------------------------------------------
// 1. PDF에서 영어 구간 찾기
// ---------------------------------------------------------------------------

export interface EnglishSegment {
  id: number;
  page: number;
  text: string;
}

interface PdfTextItem {
  str: string;
  transform: number[];
  width: number;
  height: number;
}
interface PdfPage {
  getTextContent(): Promise<{ items: unknown[] }>;
}
interface PdfDoc {
  numPages: number;
  getPage(n: number): Promise<PdfPage>;
  destroy(): Promise<void>;
}
interface PdfJs {
  GlobalWorkerOptions: { workerPort: Worker | null };
  getDocument(src: { data: ArrayBuffer }): { promise: Promise<PdfDoc> };
}

let pdfjsPromise: Promise<PdfJs> | null = null;
function loadPdfJs(): Promise<PdfJs> {
  if (!pdfjsPromise) {
    pdfjsPromise = importFromUrl<PdfJs>(PDFJS_URL).then((lib) => {
      // 다른 출처(CDN)의 워커는 바로 띄울 수 없으므로 같은 출처 blob 워커에서 불러온다.
      const blob = new Blob([`import "${PDFJS_WORKER_URL}";`], { type: "text/javascript" });
      lib.GlobalWorkerOptions.workerPort = new Worker(URL.createObjectURL(blob), { type: "module" });
      return lib;
    });
    pdfjsPromise.catch(() => {
      pdfjsPromise = null;
    });
  }
  return pdfjsPromise;
}

const CJK_RUN = /[ᄀ-ᇿ㄰-㆏가-힣぀-ヿ一-鿿]+/g;
const EN_WORD = /[A-Za-z][A-Za-z'’-]*/g;
const EDGE_JUNK =
  /^[\s\d①②③④⑤⑥⑦⑧⑨⑩()[\]<>.,:;·•\-–—*#/|]+|[\s([<·•\-–—*#/|]+$/g;

/** "1-3, 5" → [1,2,3,5] (1부터). 비어 있으면 전체. */
export function parsePages(spec: string, pageCount: number): number[] {
  const s = spec.trim();
  if (!s) return Array.from({ length: pageCount }, (_, i) => i + 1);
  const pages: number[] = [];
  for (const part of s.split(/[,\s]+/).filter(Boolean)) {
    const m = part.match(/^(\d*)\s*[-~]\s*(\d*)$/);
    let start: number;
    let end: number;
    if (m) {
      start = m[1] ? Number(m[1]) : 1;
      end = m[2] ? Number(m[2]) : pageCount;
    } else if (/^\d+$/.test(part)) {
      start = end = Number(part);
    } else {
      throw new Error(`페이지 입력을 이해하지 못했어요: "${part}" (예: 1-3, 5)`);
    }
    for (let p = Math.max(1, start); p <= Math.min(pageCount, end); p++) {
      if (!pages.includes(p)) pages.push(p);
    }
  }
  return pages;
}

/** pdf.js 글자 조각들을 줄·문단 구조를 살린 문자열로 만든다. */
function pageItemsToText(rawItems: unknown[]): string {
  let out = "";
  let lastY: number | null = null;
  let lastEndX = 0;
  let lastH = 10;
  for (const raw of rawItems) {
    const item = raw as PdfTextItem;
    if (typeof item.str !== "string" || !item.transform) continue;
    const x = item.transform[4];
    const y = item.transform[5];
    const h = item.height || Math.abs(item.transform[3]) || 10;
    if (lastY !== null) {
      const dy = Math.abs(y - lastY);
      if (dy > Math.min(h, lastH) * 0.5) {
        out += dy > Math.max(h, lastH) * 1.9 ? "\n\n" : "\n";
      } else if (x - lastEndX > h * 0.15 && !/\s$/.test(out) && !/^\s/.test(item.str)) {
        out += " ";
      }
    }
    out += item.str;
    if (item.str.trim() || lastY === null) {
      lastY = y;
      lastH = h;
    }
    lastEndX = x + (item.width || 0);
  }
  return out;
}

function cleanBlock(text: string): string {
  return text
    .replace(/(\w)-\n(\w)/g, "$1$2") // 줄 끝 하이픈으로 끊긴 단어 잇기
    .replace(/­/g, "")
    .replace(/\s*\n\s*/g, " ")
    .replace(/[ \t]+/g, " ")
    .trim();
}

function englishChunks(text: string, minWords: number): string[] {
  const result: string[] = [];
  for (const rawPiece of text.split(CJK_RUN)) {
    const piece = rawPiece.replace(EDGE_JUNK, "").trim();
    if (!piece) continue;
    const words = piece.match(EN_WORD) ?? [];
    if (words.length < minWords) continue;
    const letters = piece.replace(/[^A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF]/g, "").length;
    const wordLetters = words.reduce((n, w) => n + w.length, 0);
    if (!letters || wordLetters / letters < 0.8) continue;
    result.push(piece);
  }
  return result;
}

export async function findEnglishInPdf(
  file: File,
  pagesSpec: string,
  minWords: number,
  onProgress?: (done: number, total: number) => void,
): Promise<{ segments: EnglishSegment[]; pageCount: number; hasText: boolean }> {
  const pdfjs = await loadPdfJs();
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  try {
    const pages = parsePages(pagesSpec, doc.numPages);
    const segments: EnglishSegment[] = [];
    let hasText = false;
    for (let i = 0; i < pages.length; i++) {
      const page = await doc.getPage(pages[i]);
      const content = await page.getTextContent();
      const text = pageItemsToText(content.items);
      if (text.trim()) hasText = true;
      for (const block of text.split(/\n{2,}/)) {
        for (const chunk of englishChunks(cleanBlock(block), minWords)) {
          segments.push({ id: segments.length + 1, page: pages[i], text: chunk });
        }
      }
      onProgress?.(i + 1, pages.length);
    }
    return { segments, pageCount: doc.numPages, hasText };
  } finally {
    await doc.destroy();
  }
}

// ---------------------------------------------------------------------------
// 2. 음성 AI (Kokoro) — Web Worker 안에서 실행해 화면이 멈추지 않게 한다
// ---------------------------------------------------------------------------

const WORKER_SOURCE = `
import { KokoroTTS } from "${KOKORO_URL}";
let tts = null;
self.onmessage = async (e) => {
  const msg = e.data;
  try {
    if (msg.type === "load") {
      if (!tts) {
        const files = {};
        tts = await KokoroTTS.from_pretrained("${KOKORO_MODEL}", {
          dtype: "q8",
          device: "wasm",
          progress_callback: (p) => {
            if (p.status === "progress" && p.total) {
              files[p.file] = [p.loaded, p.total];
              let loaded = 0, total = 0;
              for (const k in files) { loaded += files[k][0]; total += files[k][1]; }
              self.postMessage({ type: "download", loaded, total });
            }
          },
        });
      }
      self.postMessage({ type: "ready" });
    } else if (msg.type === "generate") {
      const out = await tts.generate(msg.text, { voice: msg.voice, speed: msg.speed });
      const audio = out.audio;
      self.postMessage({ type: "audio", id: msg.id, audio, rate: out.sampling_rate }, [audio.buffer]);
    }
  } catch (err) {
    self.postMessage({ type: "error", id: msg.id, message: String((err && err.message) || err) });
  }
};
`;

type WorkerMsg =
  | { type: "download"; loaded: number; total: number }
  | { type: "ready" }
  | { type: "audio"; id: number; audio: Float32Array; rate: number }
  | { type: "error"; id?: number; message: string };

let worker: Worker | null = null;
let readyPromise: Promise<void> | null = null;
let nextId = 1;
const pending = new Map<number, { resolve: (a: Float32Array) => void; reject: (e: Error) => void }>();
let downloadListener: ((loaded: number, total: number) => void) | null = null;

function getWorker(): Worker {
  if (!worker) {
    const blob = new Blob([WORKER_SOURCE], { type: "text/javascript" });
    worker = new Worker(URL.createObjectURL(blob), { type: "module" });
    worker.onmessage = (e: MessageEvent<WorkerMsg>) => {
      const msg = e.data;
      if (msg.type === "download") downloadListener?.(msg.loaded, msg.total);
      if (msg.type === "audio") {
        pending.get(msg.id)?.resolve(msg.audio);
        pending.delete(msg.id);
      }
      if (msg.type === "error" && msg.id !== undefined) {
        pending.get(msg.id)?.reject(new Error(msg.message));
        pending.delete(msg.id);
      }
    };
  }
  return worker;
}

/** 음성 AI를 준비한다. 처음에만 모델(약 90MB)을 내려받고, 이후엔 브라우저에 저장된 것을 쓴다. */
export function loadVoiceModel(onDownload?: (loaded: number, total: number) => void): Promise<void> {
  downloadListener = onDownload ?? null;
  if (!readyPromise) {
    const w = getWorker();
    readyPromise = new Promise<void>((resolve, reject) => {
      const handler = (e: MessageEvent<WorkerMsg>) => {
        if (e.data.type === "ready") {
          w.removeEventListener("message", handler);
          resolve();
        } else if (e.data.type === "error" && e.data.id === undefined) {
          w.removeEventListener("message", handler);
          reject(new Error(e.data.message));
        }
      };
      w.addEventListener("message", handler);
      w.addEventListener(
        "error",
        () => reject(new Error("음성 AI 프로그램을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.")),
        { once: true },
      );
      w.postMessage({ type: "load" });
    });
    readyPromise.catch(() => {
      // 실패하면 다음 시도 때 처음부터 다시 준비한다.
      readyPromise = null;
      worker?.terminate();
      worker = null;
    });
  }
  return readyPromise;
}

function speak(text: string, voice: string, speed: number): Promise<Float32Array> {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    getWorker().postMessage({ type: "generate", id, text, voice, speed });
  });
}

const SENT_SPLIT = /(?<=[.!?]["'”’)]?)\s+(?=["'“‘(A-Z0-9])/;

export function splitSentences(text: string, maxLen = 300): string[] {
  const out: string[] = [];
  for (let sent of text.trim().split(SENT_SPLIT)) {
    sent = sent.trim();
    while (sent.length > maxLen) {
      let cut = Math.max(sent.lastIndexOf(", ", maxLen), sent.lastIndexOf(" ", maxLen));
      if (cut <= 0) cut = maxLen;
      out.push(sent.slice(0, cut + 1).trim());
      sent = sent.slice(cut + 1).trim();
    }
    if (sent) out.push(sent);
  }
  return out;
}

export async function synthesize(
  paragraphs: string[],
  opts: { voice: string; speed: number; pauseSec: number },
  onProgress: (done: number, total: number) => void,
  shouldStop: () => boolean,
): Promise<Float32Array> {
  const jobs = paragraphs.map((p) => splitSentences(p)).filter((s) => s.length);
  const total = jobs.reduce((n, s) => n + s.length, 0);
  const sentenceGap = new Float32Array(Math.round(SAMPLE_RATE * 0.25));
  const paraGap = new Float32Array(Math.round(SAMPLE_RATE * opts.pauseSec));
  const pieces: Float32Array[] = [];
  let done = 0;
  for (const sentences of jobs) {
    for (const s of sentences) {
      if (shouldStop()) throw new Error("STOPPED");
      pieces.push(await speak(s, opts.voice, opts.speed), sentenceGap);
      onProgress(++done, total);
    }
    pieces.push(paraGap);
  }
  const length = pieces.reduce((n, p) => n + p.length, 0);
  const all = new Float32Array(length);
  let offset = 0;
  for (const p of pieces) {
    all.set(p, offset);
    offset += p.length;
  }
  return all;
}

// ---------------------------------------------------------------------------
// 3. MP3 만들기
// ---------------------------------------------------------------------------

interface LameModule {
  Mp3Encoder: new (channels: number, rate: number, kbps: number) => {
    encodeBuffer(left: Int16Array): Int8Array | Uint8Array;
    flush(): Int8Array | Uint8Array;
  };
}

export async function toMp3(audio: Float32Array, kbps = 128): Promise<Blob> {
  const { Mp3Encoder } = await importFromUrl<LameModule>(LAME_URL);
  const enc = new Mp3Encoder(1, SAMPLE_RATE, kbps);
  const pcm = new Int16Array(audio.length);
  for (let i = 0; i < audio.length; i++) {
    const v = Math.max(-1, Math.min(1, audio[i]));
    pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
  }
  const chunks: BlobPart[] = [];
  const BLOCK = 1152 * 20;
  for (let i = 0; i < pcm.length; i += BLOCK) {
    const buf = enc.encodeBuffer(pcm.subarray(i, i + BLOCK));
    if (buf.length) chunks.push(Uint8Array.from(buf));
  }
  const end = enc.flush();
  if (end.length) chunks.push(Uint8Array.from(end));
  return new Blob(chunks, { type: "audio/mpeg" });
}
