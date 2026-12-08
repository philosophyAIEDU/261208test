# 기출 변형 문제 생성 스튜디오 (Neon Exam Studio)

입시, 어학, 자격증, 공무원, 전공 시험 등 어떠한 분야의 기출문제 PDF라도 업로드하면 **`gemini-4-neon`** 모델이 문항 형식과 출제 원리를 자동으로 분석해, 저작권 침해 없이 완전히 새로운 소재와 선지로 구성된 유사 변형 문제를 생성하고 즉시 풀이·채점·해설까지 학습할 수 있는 풀스택 웹 애플리케이션입니다.

## 핵심 저작권 보호 아키텍처 (Zero-Storage & Client-Only Persistence)

1. **원본 PDF 무저장(Zero-Storage)**: 업로드된 PDF는 서버 디스크나 외부 DB에 절대 저장되지 않으며, 메모리에서 Base64 인코딩 후 API 호출 완료 즉시 폐기됩니다. 서버 로그에도 PDF 원문이 기록되지 않습니다.
2. **브라우저 전용 학습 보관함**: 생성된 변형 문제 세트와 채점 결과는 오직 현재 사용 중인 브라우저의 `localStorage`에만 저장됩니다.
3. **창작 기반 변형 생성**: 원본 지문이나 선지를 복제하지 않고, 시험 영역·선지 수(4지/5지선다)·출제 논리만 추출하여 완전히 새로운 지문과 선지를 창작합니다.

## 기술 스택

- **Framework**: Next.js 14 (App Router), React 18, TypeScript 5
- **Styling**: Tailwind CSS, Lucide React
- **AI SDK**: `@google/generative-ai` (기본: `gemini-3.5-flash-lite`, 선택: `gemini-4-neon`)
- **Math Rendering**: KaTeX (`$...$`, `$$...$$` 수식 지원)
- **Deploy**: GitHub + Vercel Serverless (`maxDuration = 60`)

## 로컬 개발 환경 실행

```bash
# 1. 패키지 설치
npm install

# 2. 환경 변수 설정
cp .env.example .env.local
# .env.local 파일을 열어 GEMINI_API_KEY 값을 입력하세요.

# 3. 개발 서버 실행
npm run dev
```

브라우저에서 `http://localhost:3000`으로 접속합니다.
(`.env.local`에 API 키를 설정하지 않은 경우, 웹 화면 우측 상단 **API 설정** 버튼에서 임시 API 키를 브라우저 `localStorage`에 입력해 바로 테스트할 수 있습니다.)

## GitHub 및 Vercel 프로덕션 배포 가이드

1. **GitHub 리포지토리 푸시**
   ```bash
   git init
   git add .
   git commit -m "feat: initial neon exam studio"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
   > `.gitignore`에 `.env.local`과 `node_modules`가 이미 포함되어 있어 민감한 키가 커밋되지 않습니다.

2. **Vercel 프로젝트 연결 및 배포**
   - [Vercel Dashboard](https://vercel.com/new)에서 방금 푸시한 GitHub 리포지토리를 Import합니다.
   - 이 앱은 **사용자가 사이트 화면에서 본인의 Gemini API 키를 직접 입력(BYOK)**하여 브라우저 `localStorage`에 보관하는 방식이므로, 별도의 서버 환경 변수 없이도 바로 배포할 수 있습니다.
   - (선택) 기본 서버 키를 함께 제공하고 싶다면 **Environment Variables**에 `GEMINI_API_KEY`를 추가할 수도 있습니다. 사용자가 사이트에 키를 입력한 경우 사용자 입력 키가 최우선으로 사용됩니다.
   - **Deploy** 버튼을 클릭하면 자동으로 빌드 및 배포가 완료됩니다.

3. **Vercel 서버리스 참고 사항**
   - Vercel Serverless Function 요청 본문 제한(4.5MB)을 고려해 PDF 업로드 최대 용량은 **4MB**로 설정되어 있습니다.
   - AI 변형 문제 생성에 충분한 응답 시간을 확보하기 위해 `/api/generate` 라우트에 `export const maxDuration = 60;`이 적용되어 있습니다.

## 부가 도구: PDF 영어 → MP3 (로컬 AI)

사이트의 **`/english-mp3`** 페이지에서 PDF 속 영어만 골라 MP3로 만들 수 있습니다. **설치할 것이 없습니다.**
pdf.js(PDF 읽기), Kokoro-82M(kokoro-js, 음성 AI), lamejs(MP3 변환)가 모두 사용자 브라우저 안에서 실행되므로 PDF는 서버로 전송되지 않습니다.
AI 모델(약 90MB)은 처음 한 번 Hugging Face에서 브라우저 캐시로 내려받습니다. 코드는 `app/english-mp3/`, `lib/englishMp3.ts`에 있습니다.

인터넷이 없는 PC용 파이썬 버전은 [`pdf-english-tts/`](pdf-english-tts/README.md) 폴더에 있습니다.
