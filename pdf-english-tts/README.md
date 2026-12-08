# 📖 PDF 영어 → 🎧 MP3 (로컬 AI)

> 💡 **대부분은 이 버전이 필요 없어요.** 사이트의 `/english-mp3` 페이지에서 설치 없이 똑같이 쓸 수 있습니다.
> 이 파이썬 버전은 인터넷이 없는 PC에서 쓰고 싶을 때만 사용하세요.

PDF를 넣으면 **영어 부분만 자동으로 찾아** 주고, 듣고 싶은 것만 골라 **MP3 파일 하나로** 만들어 줍니다.
음성은 인터넷 서비스가 아니라 **내 컴퓨터에 내려받은 AI(Kokoro TTS)** 가 만듭니다.

- 비용 없음, API 키 없음, PDF가 외부로 전송되지 않음
- 처음 한 번만 AI 음성 모델(약 120MB)을 자동으로 내려받고, 그 뒤엔 인터넷 없이도 동작
- 미국·영국 발음, 남/여 목소리 11종, 속도·문단 간격 조절
- GPU 없이 일반 노트북 CPU로 충분히 빠름

## 설치 & 실행

**준비물: Python 3.10 ~ 3.13** (3.12 추천) — https://www.python.org/downloads/
Windows에서는 설치 화면의 **"Add python.exe to PATH"** 를 꼭 체크하세요.

| 운영체제 | 실행 방법 |
| --- | --- |
| Windows | `run_windows.bat` 더블클릭 |
| macOS / Linux | 터미널에서 `./run_mac_linux.sh` |

처음 실행할 때 필요한 프로그램을 자동 설치합니다(몇 분). 이후에는 바로 켜집니다.
실행되면 브라우저에 `http://127.0.0.1:7860` 화면이 열립니다.

## 사용법

1. **PDF 올리기** → `영어 찾기`
   - 페이지 칸에 `1-3, 5` 처럼 적으면 해당 페이지만 찾습니다 (비우면 전체).
   - `최소 단어 수`: 이보다 짧은 영어(예: 단어 하나짜리 `abandon`)는 무시합니다. 단어장처럼 짧은 것도 원하면 1로 낮추세요.
2. **듣고 싶은 영어만 체크** → `선택 항목을 읽기 목록에 넣기`
3. **읽을 텍스트** 칸에서 필요하면 직접 고치거나 영어를 붙여 넣기 (빈 줄 = 문단 구분)
4. 목소리·속도 고르고 **`MP3 만들기`** → 미리 듣기 / 다운로드

만들어진 MP3는 `output/` 폴더에도 저장됩니다.

## 영어를 찾는 방식

PDF의 글자 블록을 읽어서 한글(한자·일본어 포함)이 나오는 지점을 경계로 자르고,
남은 덩어리 중 영어 단어가 `최소 단어 수` 이상인 것만 영어 구간으로 봅니다.
그래서 "18. 다음 글의 목적으로…" 같은 한국어 발문·선지는 빠지고 영어 지문만 남습니다.
줄 끝 하이픈으로 끊긴 단어(`exam-` / `ple`)도 이어 붙입니다.

## 자주 묻는 질문

- **"영어 문장을 찾지 못했습니다 … 스캔(이미지) PDF"** — 사진으로 찍은 PDF는 글자 정보가 없어서 읽을 수 없습니다. 영어를 복사해 ③ 칸에 직접 붙여 넣으면 MP3는 그대로 만들 수 있습니다.
- **모델 다운로드가 실패해요** — 회사·학교 방화벽이 GitHub를 막는 경우입니다. 아래 두 파일을 직접 받아 `models/` 폴더에 넣으세요.
  - https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.int8.onnx
  - https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
- **다시 설치하고 싶어요** — `.venv` 폴더를 지우고 실행 스크립트를 다시 실행하세요.

## 구성

```
pdf-english-tts/
├─ app.py             # 웹 화면 (Gradio)
├─ core.py            # 영어 추출 · 로컬 TTS · MP3 저장
├─ requirements.txt
├─ run_windows.bat
├─ run_mac_linux.sh
├─ models/            # (자동 생성) AI 음성 모델
└─ output/            # (자동 생성) 만들어진 MP3
```

사용한 오픈소스: [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache-2.0) · kokoro-onnx · PyMuPDF · Gradio · lameenc
