"""PDF 영어 → MP3 변환기 (로컬 AI)

실행: python app.py  → 브라우저에 http://127.0.0.1:7860 이 열립니다.
"""

from __future__ import annotations

import re
import time
from pathlib import Path

import gradio as gr

import core

HOW_TO = """
# 📖 PDF 영어 → 🎧 MP3 (로컬 AI)
1. **PDF를 올리고** `영어 찾기`를 누르세요. (페이지를 비워두면 전체 페이지)
2. 찾은 영어 문장 중 **듣고 싶은 것만 체크**하고 `선택 항목을 읽기 목록에 넣기`를 누르세요.
3. 아래 **읽을 텍스트**를 필요하면 직접 고치고(빈 줄 = 문단 구분), `MP3 만들기`를 누르세요.

음성은 이 컴퓨터 안의 AI(Kokoro)가 만듭니다. 처음 한 번만 모델 파일(약 120MB)을 내려받습니다.
"""


def on_find(pdf_file, pages, min_words):
    if not pdf_file:
        raise gr.Error("먼저 PDF 파일을 올려 주세요.")
    path = pdf_file if isinstance(pdf_file, str) else pdf_file.name
    try:
        segments = core.find_english(path, pages, int(min_words))
    except ValueError:
        raise gr.Error("페이지 입력 형식을 확인해 주세요. 예: 1-3, 5")
    if not segments:
        msg = "영어 문장을 찾지 못했습니다."
        if not core.pdf_has_text(path):
            msg += " 이 PDF는 스캔(이미지) PDF라 글자를 읽을 수 없습니다. 텍스트가 있는 PDF를 쓰거나, 아래 칸에 영어를 직접 붙여 넣어 주세요."
        return [], gr.update(choices=[], value=[]), msg, ""
    labels = [s.label(i + 1) for i, s in enumerate(segments)]
    pages_found = sorted({s.page for s in segments})
    msg = f"✅ 영어 구간 **{len(segments)}개**를 찾았습니다 (페이지: {', '.join(map(str, pages_found))}). 듣고 싶은 것만 체크하세요."
    text = "\n\n".join(s.text for s in segments)
    return segments, gr.update(choices=labels, value=labels), msg, text


def on_select_all(segments):
    labels = [s.label(i + 1) for i, s in enumerate(segments or [])]
    return gr.update(value=labels)


def on_apply(segments, chosen):
    chosen = set(chosen or [])
    picked = [s.text for i, s in enumerate(segments or []) if s.label(i + 1) in chosen]
    if not picked:
        gr.Warning("선택된 문장이 없습니다.")
    return "\n\n".join(picked)


def on_generate(text, voice, speed, pause, filename, progress=gr.Progress()):
    paragraphs = [p.strip() for p in re.split(r"\n\s*\n", text or "") if p.strip()]
    if not paragraphs:
        raise gr.Error("읽을 텍스트가 비어 있습니다.")

    if not core.models_ready():
        progress(0, desc="AI 음성 모델을 처음 내려받는 중입니다 (한 번만)…")
        try:
            core.download_models(lambda f, d: progress(f, desc=d))
        except Exception as e:  # 네트워크 문제 등
            raise gr.Error(f"모델을 내려받지 못했습니다: {e}")

    progress(0, desc="AI 음성 모델 불러오는 중…")
    audio = core.synthesize(
        paragraphs, voice, float(speed), float(pause), report=lambda f, d: progress(f, desc=d)
    )

    name = re.sub(r'[\\/:*?"<>|]+', "_", (filename or "").strip()) or time.strftime("english_%Y%m%d_%H%M%S")
    if not name.lower().endswith(".mp3"):
        name += ".mp3"
    out = core.save_mp3(audio, core.OUTPUT_DIR / name)
    minutes = len(audio) / core.SAMPLE_RATE / 60
    return str(out), str(out), f"🎧 완료! 길이 약 {minutes:.1f}분 · 저장 위치: `{out}`"


def build_ui() -> gr.Blocks:
    with gr.Blocks(title="PDF 영어 → MP3") as demo:
        segments_state = gr.State([])
        gr.Markdown(HOW_TO)

        with gr.Row():
            with gr.Column(scale=1):
                pdf = gr.File(label="① PDF 파일", file_types=[".pdf"])
                pages = gr.Textbox(label="페이지 (비우면 전체)", placeholder="예: 1-3, 5, 8~10")
                min_words = gr.Slider(1, 10, value=3, step=1, label="최소 단어 수 (이보다 짧은 영어는 무시)")
                find_btn = gr.Button("영어 찾기", variant="primary")
            with gr.Column(scale=2):
                status = gr.Markdown("PDF를 올린 뒤 `영어 찾기`를 누르세요.")
                picks = gr.CheckboxGroup(label="② 찾은 영어 구간 (듣고 싶은 것만 체크)", choices=[])
                with gr.Row():
                    all_btn = gr.Button("전체 선택", size="sm")
                    none_btn = gr.Button("전체 해제", size="sm")
                    apply_btn = gr.Button("선택 항목을 읽기 목록에 넣기 ⬇", size="sm", variant="secondary")

        text = gr.Textbox(
            label="③ 읽을 텍스트 (직접 수정·붙여넣기 가능, 빈 줄로 문단 구분)",
            lines=12,
            max_lines=30,
        )

        with gr.Row():
            voice = gr.Dropdown(list(core.VOICES), value=next(iter(core.VOICES)), label="목소리")
            speed = gr.Slider(0.5, 1.5, value=1.0, step=0.05, label="속도")
            pause = gr.Slider(0.0, 3.0, value=0.8, step=0.1, label="문단 사이 쉼(초)")
            filename = gr.Textbox(label="파일 이름", placeholder="비우면 자동 (english_날짜.mp3)")
        gen_btn = gr.Button("④ MP3 만들기 🎧", variant="primary", size="lg")

        result_msg = gr.Markdown()
        with gr.Row():
            player = gr.Audio(label="미리 듣기", type="filepath")
            download = gr.File(label="MP3 다운로드")

        find_btn.click(on_find, [pdf, pages, min_words], [segments_state, picks, status, text])
        all_btn.click(on_select_all, segments_state, picks)
        none_btn.click(lambda: gr.update(value=[]), None, picks)
        apply_btn.click(on_apply, [segments_state, picks], text)
        gen_btn.click(on_generate, [text, voice, speed, pause, filename], [player, download, result_msg])
    return demo


if __name__ == "__main__":
    import argparse

    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=7860)
    ap.add_argument("--no-browser", action="store_true")
    args = ap.parse_args()
    build_ui().launch(
        server_name="127.0.0.1",
        server_port=args.port,
        inbrowser=not args.no_browser,
        allowed_paths=[str(core.OUTPUT_DIR)],
    )
