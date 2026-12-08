#!/usr/bin/env bash
# PDF 영어 -> MP3 (로컬 AI) 실행 스크립트 (macOS / Linux)
set -e
cd "$(dirname "$0")"

if [ ! -x .venv/bin/python ]; then
  echo "[1/2] 처음 실행: 프로그램 설치 중... 몇 분 걸릴 수 있습니다."
  PY=""
  for v in python3.12 python3.13 python3.11 python3.10 python3; do
    if command -v "$v" >/dev/null 2>&1 && "$v" -c 'import sys; sys.exit(not ((3,10) <= sys.version_info[:2] <= (3,13)))'; then
      PY="$v"; break
    fi
  done
  if [ -z "$PY" ]; then
    echo "Python 3.10 ~ 3.13 이 필요합니다. https://www.python.org/downloads/ 에서 3.12 를 설치해 주세요."
    exit 1
  fi
  "$PY" -m venv .venv
  .venv/bin/python -m pip install --upgrade pip
  .venv/bin/python -m pip install -r requirements.txt
fi

echo "[2/2] 실행 중... 브라우저가 자동으로 열립니다. (끄려면 Ctrl+C)"
exec .venv/bin/python app.py "$@"
