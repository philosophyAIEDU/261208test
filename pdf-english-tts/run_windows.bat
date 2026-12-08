@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo === PDF 영어 -^> MP3 (로컬 AI) ===

if exist ".venv\Scripts\python.exe" goto run

echo [1/2] 처음 실행: 프로그램 설치 중... 몇 분 걸릴 수 있습니다.
set "PY="
py -3.12 -c "pass" >nul 2>&1 && set "PY=py -3.12" && goto make
py -3.13 -c "pass" >nul 2>&1 && set "PY=py -3.13" && goto make
py -3.11 -c "pass" >nul 2>&1 && set "PY=py -3.11" && goto make
py -3.10 -c "pass" >nul 2>&1 && set "PY=py -3.10" && goto make
python -c "import sys; sys.exit(not ((3,10) <= sys.version_info[:2] <= (3,13)))" >nul 2>&1 && set "PY=python" && goto make
echo.
echo Python 3.10 ~ 3.13 이 필요합니다. https://www.python.org/downloads/ 에서 3.12 를 설치해 주세요.
echo 설치할 때 "Add python.exe to PATH" 를 꼭 체크하세요.
pause
exit /b 1

:make
%PY% -m venv .venv
".venv\Scripts\python.exe" -m pip install --upgrade pip
".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 (
    echo 설치 실패. 인터넷 연결을 확인하고 .venv 폴더를 지운 뒤 다시 실행해 주세요.
    pause
    exit /b 1
)

:run
echo [2/2] 실행 중... 브라우저가 자동으로 열립니다. (끄려면 이 창을 닫으세요)
".venv\Scripts\python.exe" app.py
pause
