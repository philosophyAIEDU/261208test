"""PDF에서 영어 부분을 찾아 로컬 TTS(Kokoro)로 MP3를 만드는 핵심 로직.

인터넷은 처음 한 번 모델 파일(약 120MB)을 내려받을 때만 필요하고,
그 뒤로는 모든 작업이 이 컴퓨터 안에서만 이루어집니다.
"""

from __future__ import annotations

import re
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Callable, Iterable

import numpy as np

BASE_DIR = Path(__file__).resolve().parent
MODEL_DIR = BASE_DIR / "models"
OUTPUT_DIR = BASE_DIR / "output"

_RELEASE = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
MODEL_FILES = {
    "kokoro-v1.0.int8.onnx": _RELEASE + "kokoro-v1.0.int8.onnx",  # 약 92MB
    "voices-v1.0.bin": _RELEASE + "voices-v1.0.bin",  # 약 28MB
}

# 영어 목소리 (a = 미국식, b = 영국식 / f = 여성, m = 남성)
VOICES = {
    "미국 여성 - Heart (추천)": ("af_heart", "en-us"),
    "미국 여성 - Bella": ("af_bella", "en-us"),
    "미국 여성 - Nicole": ("af_nicole", "en-us"),
    "미국 여성 - Sarah": ("af_sarah", "en-us"),
    "미국 남성 - Michael": ("am_michael", "en-us"),
    "미국 남성 - Adam": ("am_adam", "en-us"),
    "미국 남성 - Eric": ("am_eric", "en-us"),
    "영국 여성 - Emma": ("bf_emma", "en-gb"),
    "영국 여성 - Isabella": ("bf_isabella", "en-gb"),
    "영국 남성 - George": ("bm_george", "en-gb"),
    "영국 남성 - Daniel": ("bm_daniel", "en-gb"),
}

SAMPLE_RATE = 24000


# ---------------------------------------------------------------------------
# 1. PDF에서 영어 구간 찾기
# ---------------------------------------------------------------------------

@dataclass
class Segment:
    page: int  # 1부터 시작
    text: str

    def label(self, idx: int) -> str:
        preview = self.text if len(self.text) <= 140 else self.text[:137] + "..."
        return f"[{idx:03d}] p.{self.page} | {preview}"


# 한글·한자·일본어 등 CJK 문자
_CJK = re.compile(r"[ᄀ-ᇿ㄰-㆏가-힣぀-ヿ一-鿿]")
_EN_WORD = re.compile(r"[A-Za-z][A-Za-z'’\-]*")
# 문단 안에서 CJK 문자를 기준으로 잘라 영어 덩어리를 얻는다
_SPLIT_CJK = re.compile(
    r"[ᄀ-ᇿ㄰-㆏가-힣぀-ヿ一-鿿]+"
)
# 영어 구간 앞뒤에 붙은 번호·기호 등 군더더기
_EDGE_JUNK = re.compile(r"^[\s\d①②③④⑤⑥⑦⑧⑨⑩()\[\]<>.,:;·•\-–—*#/|]+|[\s(\[<·•\-–—*#/|]+$")


def parse_pages(spec: str, page_count: int) -> list[int]:
    """'1-3, 5' 같은 문자열을 0부터 시작하는 페이지 번호 목록으로 바꾼다. 비어 있으면 전체."""
    spec = (spec or "").strip()
    if not spec:
        return list(range(page_count))
    pages: list[int] = []
    for part in re.split(r"[,\s]+", spec):
        if not part:
            continue
        if "-" in part or "~" in part:
            a, b = re.split(r"[-~]", part, maxsplit=1)
            start = int(a) if a else 1
            end = int(b) if b else page_count
        else:
            start = end = int(part)
        for p in range(max(1, start), min(page_count, end) + 1):
            if p - 1 not in pages:
                pages.append(p - 1)
    return pages


def _clean_block(text: str) -> str:
    # 줄 끝 하이픈으로 끊긴 단어 잇기: "exam-\nple" -> "example"
    text = re.sub(r"(\w)-\n(\w)", r"\1\2", text)
    text = text.replace("­", "")
    text = re.sub(r"\s*\n\s*", " ", text)
    text = re.sub(r"[ \t]+", " ", text)
    return text.strip()


def _english_chunks(text: str, min_words: int) -> Iterable[str]:
    for piece in _SPLIT_CJK.split(text):
        piece = _EDGE_JUNK.sub("", piece).strip()
        if not piece:
            continue
        words = _EN_WORD.findall(piece)
        if len(words) < min_words:
            continue
        letters = sum(c.isalpha() for c in piece)
        if letters == 0 or sum(len(w) for w in words) / max(letters, 1) < 0.8:
            continue
        yield piece


def find_english(pdf_path: str, pages_spec: str = "", min_words: int = 3) -> list[Segment]:
    import pymupdf as fitz

    segments: list[Segment] = []
    with fitz.open(pdf_path) as doc:
        for pno in parse_pages(pages_spec, doc.page_count):
            page = doc[pno]
            blocks = page.get_text("blocks", sort=True)
            for b in blocks:
                if b[6] != 0:  # 이미지 블록 건너뛰기
                    continue
                cleaned = _clean_block(b[4])
                for chunk in _english_chunks(cleaned, min_words):
                    segments.append(Segment(page=pno + 1, text=chunk))
    return segments


def pdf_has_text(pdf_path: str) -> bool:
    import pymupdf as fitz

    with fitz.open(pdf_path) as doc:
        return any(page.get_text().strip() for page in doc)


# ---------------------------------------------------------------------------
# 2. 로컬 AI 음성 모델 (Kokoro, 오프라인)
# ---------------------------------------------------------------------------

def models_ready() -> bool:
    return all((MODEL_DIR / name).exists() for name in MODEL_FILES)


def download_models(report: Callable[[float, str], None] | None = None) -> None:
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    for name, url in MODEL_FILES.items():
        target = MODEL_DIR / name
        if target.exists():
            continue
        tmp = target.with_suffix(target.suffix + ".part")
        with urllib.request.urlopen(url) as resp, open(tmp, "wb") as f:
            total = int(resp.headers.get("Content-Length") or 0)
            done = 0
            while True:
                buf = resp.read(1 << 20)
                if not buf:
                    break
                f.write(buf)
                done += len(buf)
                if report and total:
                    report(done / total, f"AI 음성 모델 내려받는 중: {name} ({done >> 20}/{total >> 20} MB)")
        tmp.replace(target)


_kokoro = None


def get_tts():
    global _kokoro
    if _kokoro is None:
        if not models_ready():
            download_models()
        from kokoro_onnx import Kokoro

        _kokoro = Kokoro(
            str(MODEL_DIR / "kokoro-v1.0.int8.onnx"), str(MODEL_DIR / "voices-v1.0.bin")
        )
    return _kokoro


# ---------------------------------------------------------------------------
# 3. 음성 합성 + MP3 저장
# ---------------------------------------------------------------------------

_SENT_SPLIT = re.compile(r"(?<=[.!?])\s+(?=[\"'“‘(A-Z0-9])")


def _sentences(text: str, max_len: int = 400) -> list[str]:
    out: list[str] = []
    for sent in _SENT_SPLIT.split(text.strip()):
        sent = sent.strip()
        while len(sent) > max_len:  # 너무 긴 문장은 쉼표·공백에서 나눈다
            cut = max(sent.rfind(", ", 0, max_len), sent.rfind(" ", 0, max_len))
            cut = cut if cut > 0 else max_len
            out.append(sent[: cut + 1].strip())
            sent = sent[cut + 1 :].strip()
        if sent:
            out.append(sent)
    return out


def synthesize(
    paragraphs: list[str],
    voice_label: str,
    speed: float = 1.0,
    pause_sec: float = 0.8,
    report: Callable[[float, str], None] | None = None,
) -> np.ndarray:
    tts = get_tts()
    voice, lang = VOICES.get(voice_label, ("af_heart", "en-us"))
    sentence_gap = np.zeros(int(SAMPLE_RATE * 0.25), dtype=np.float32)
    para_gap = np.zeros(int(SAMPLE_RATE * pause_sec), dtype=np.float32)

    jobs = [(_sentences(p)) for p in paragraphs if p.strip()]
    total = sum(len(j) for j in jobs) or 1
    done = 0
    pieces: list[np.ndarray] = []
    for sents in jobs:
        for sent in sents:
            audio, sr = tts.create(sent, voice=voice, speed=speed, lang=lang)
            pieces.append(np.asarray(audio, dtype=np.float32))
            pieces.append(sentence_gap)
            done += 1
            if report:
                report(done / total, f"음성 만드는 중… {done}/{total} 문장")
        pieces.append(para_gap)
    if not pieces:
        raise ValueError("읽을 영어 문장이 없습니다.")
    return np.concatenate(pieces)


def save_mp3(audio: np.ndarray, path: Path, bitrate: int = 128) -> Path:
    import lameenc

    pcm = (np.clip(audio, -1.0, 1.0) * 32767).astype("<i2").tobytes()
    enc = lameenc.Encoder()
    enc.set_bit_rate(bitrate)
    enc.set_in_sample_rate(SAMPLE_RATE)
    enc.set_channels(1)
    enc.set_quality(2)
    data = enc.encode(pcm) + enc.flush()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return path
