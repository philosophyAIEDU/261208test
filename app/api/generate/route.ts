import { NextRequest, NextResponse } from "next/server";
import {
  GoogleGenerativeAI,
  SchemaType,
  type ResponseSchema,
} from "@google/generative-ai";
import {
  DEFAULT_GEMINI_MODEL,
  MAX_PDF_SIZE_BYTES,
  MAX_PDF_SIZE_MB,
  type ChatMessage,
  type DifficultyLevel,
  type GeminiModelId,
  type GenerateQuizResponse,
  type QuizQuestion,
} from "@/types/quiz";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

const ALLOWED_MODELS: readonly GeminiModelId[] = [
  "gemini-3.5-flash-lite",
  "gemini-4-neon",
];

const RESPONSE_SCHEMA: ResponseSchema = {
  type: SchemaType.ARRAY,
  description: "저작권 침해 없이 새롭게 창작된 기출 변형 객관식 문항 배열",
  items: {
    type: SchemaType.OBJECT,
    properties: {
      questionNumber: {
        type: SchemaType.INTEGER,
        description: "1부터 순차적으로 증가하는 문제 번호",
      },
      detectedFormat: {
        type: SchemaType.STRING,
        description:
          "파악된 기출문제의 형식 및 영역 태그 (예: '지문 추론형 · 5지선다', '사례 적용형 · 4지선다', '수리 계산형 · 5지선다')",
      },
      passage: {
        type: SchemaType.STRING,
        description:
          "새롭게 창작된 제시문, 지문, 조건 또는 보기 박스 내용. 제시문이 필요 없는 단문형 문제라면 빈 문자열('')",
      },
      questionText: {
        type: SchemaType.STRING,
        description: "새롭게 창작된 발문 (질문 본문)",
      },
      options: {
        type: SchemaType.ARRAY,
        description:
          "원본 기출문제에서 자동 감지된 선지 개수(4개 또는 5개)에 정확히 맞춘 새로운 선택지 문자열 배열 (앞에 ①, ② 같은 번호 기호는 붙이지 말 것)",
        items: {
          type: SchemaType.STRING,
        },
      },
      correctAnswerIndex: {
        type: SchemaType.INTEGER,
        description: "정답 선지의 0-기반 인덱스 (0 이상 options.length 미만)",
      },
      explanation: {
        type: SchemaType.STRING,
        description:
          "정답인 이유와 각 오답 선지가 틀린 이유를 논리적으로 설명하는 상세 해설",
      },
      structureAnalysis: {
        type: SchemaType.STRING,
        description:
          "원본 기출문제의 어떤 출제 원리·문항 구조·함정 설계 방식을 반영하여 변형했는지 설명하는 학습 전략 팁 (원본 지문 문장은 인용 금지)",
      },
    },
    required: [
      "questionNumber",
      "detectedFormat",
      "passage",
      "questionText",
      "options",
      "correctAnswerIndex",
      "explanation",
      "structureAnalysis",
    ],
  },
};

const SYSTEM_INSTRUCTION = `당신은 대한민국 및 국제 각종 시험(수능/입시, 어학, 국가자격증, 공무원, 전문직, 대학 전공 시험 등)의 출제 원리를 분석하는 최고 수준의 평가 문항 설계 전문가입니다.

[절대 준수: 저작권 보호 및 창작 원칙]
1. 사용자가 제공한 기출문제 PDF의 시험 분야, 문항 유형(지문 독해형, 사례 적용형, 개념 확인형, 자료 해석형, 계산형, 빈칸 추론형 등), 선지 개수(4지선다 또는 5지선다 자동 감지), 논리적 함정 설계 방식과 출제 의도만 추상화하여 분석하십시오.
2. 절대 원본 기출문제의 지문, 문장, 사례, 수치, 고유명사, 선지 텍스트를 그대로 복사하거나 일부 단어만 치환하는 수준(표절/단순 패러프레이징)에 그치지 마십시오.
3. 파악된 문항 구조와 평가 역량, 선지 개수(4개 또는 5개)는 정확히 유지하되, 완전히 새로운 주제·배경·소재·수치·선지를 처음부터 독창적으로 창작하십시오.
4. structureAnalysis 및 explanation에도 원본 기출문제의 문장이나 지문을 직접 인용하지 말고, 추상적인 출제 원리와 사고 과정만 설명하십시오.

[문항 품질 원칙]
- 모든 문항은 명확히 단 하나의 정답만 존재하도록 논리적 완결성을 갖추십시오.
- 오답 선지는 실제 시험처럼 그럴듯한 매력적 오답(개념 혼동, 범위 과잉/축소, 인과 역전, 계산 실수 유도 등)으로 설계하십시오.
- options 배열의 각 항목 앞에 '①', '1)', 'A.' 등의 번호 표기를 넣지 마십시오. UI에서 자동으로 번호를 부여합니다.
- 수식, 화학식, 회계/통계 공식 등이 필요한 경우 인라인 LaTeX 형식($...$)을 사용하여 깔끔하게 표기하십시오.
- 원본 기출문제가 영어 등 외국어 시험이라면 발문/지문/선지는 해당 시험 언어의 관례를 따르되, detectedFormat, explanation, structureAnalysis는 학습자가 이해하기 쉬운 자연스러운 한국어로 작성하십시오.`;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function normalizeQuestion(raw: unknown, index: number): QuizQuestion | null {
  if (!isRecord(raw)) return null;

  const detectedFormat =
    typeof raw.detectedFormat === "string" && raw.detectedFormat.trim()
      ? raw.detectedFormat.trim()
      : "기출 변형 문항";
  const passage = typeof raw.passage === "string" ? raw.passage.trim() : "";
  const questionText =
    typeof raw.questionText === "string" ? raw.questionText.trim() : "";
  const explanation =
    typeof raw.explanation === "string" ? raw.explanation.trim() : "";
  const structureAnalysis =
    typeof raw.structureAnalysis === "string"
      ? raw.structureAnalysis.trim()
      : "";

  if (!questionText || !Array.isArray(raw.options)) return null;

  const cleanedOptions = raw.options
    .filter((opt): opt is string => typeof opt === "string" && opt.trim().length > 0)
    .map((opt) => opt.trim().replace(/^(?:[①②③④⑤]|[1-5][.)]\s*|[A-Ea-e][.)]\s*)/, ""));

  if (cleanedOptions.length < 2) return null;

  const rawIndex =
    typeof raw.correctAnswerIndex === "number" && Number.isInteger(raw.correctAnswerIndex)
      ? raw.correctAnswerIndex
      : 0;
  const safeCorrectIndex =
    rawIndex >= 0 && rawIndex < cleanedOptions.length ? rawIndex : 0;

  return {
    questionNumber: index + 1,
    detectedFormat,
    passage,
    questionText,
    options: cleanedOptions,
    correctAnswerIndex: safeCorrectIndex,
    explanation: explanation || "정답 및 오답 선지에 대한 해설이 제공되지 않았습니다.",
    structureAnalysis:
      structureAnalysis || "원본 기출문제의 출제 원리와 문항 구조를 반영하여 변형했습니다.",
  };
}

function parseDifficulty(value: FormDataEntryValue | null): DifficultyLevel {
  return value === "harder" ? "harder" : "same";
}

function parseQuestionCount(value: FormDataEntryValue | null): number {
  if (typeof value !== "string") return 3;
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed)) return 3;
  return Math.min(15, Math.max(1, parsed));
}

function parseChatHistory(value: FormDataEntryValue | null): ChatMessage[] {
  if (typeof value !== "string") return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is ChatMessage =>
          typeof item === "object" &&
          item !== null &&
          ((item as ChatMessage).role === "user" ||
            (item as ChatMessage).role === "assistant") &&
          typeof (item as ChatMessage).content === "string" &&
          (item as ChatMessage).content.trim().length > 0
      )
      .slice(-12);
  } catch {
    return [];
  }
}

function parseModel(value: FormDataEntryValue | null): GeminiModelId {
  if (typeof value === "string") {
    const found = ALLOWED_MODELS.find((m) => m === value);
    if (found) return found;
  }
  return DEFAULT_GEMINI_MODEL;
}

function mapGeminiErrorMessage(
  err: unknown,
  modelName: GeminiModelId
): { message: string; status: number } {
  const rawMessage = err instanceof Error ? err.message : "";
  const lower = rawMessage.toLowerCase();

  if (lower.includes("api_key_invalid") || lower.includes("api key not valid") || lower.includes("401")) {
    return {
      message: "입력된 Gemini API 키가 올바르지 않습니다. API 키를 다시 확인해 주세요.",
      status: 401,
    };
  }
  if (lower.includes("quota") || lower.includes("429") || lower.includes("resource_exhausted")) {
    return {
      message: "API 호출 한도를 초과했습니다. 잠시 후 다시 시도해 주세요.",
      status: 429,
    };
  }
  if (lower.includes("not found") || lower.includes("404")) {
    return {
      message: `요청한 모델(${modelName})에 접근할 수 없습니다. API 키의 모델 사용 권한을 확인하거나 다른 모델을 선택해 주세요.`,
      status: 404,
    };
  }
  if (lower.includes("safety") || lower.includes("blocked")) {
    return {
      message: "콘텐츠 안전 정책으로 인해 문제 생성이 중단되었습니다. 다른 PDF 파일로 시도해 주세요.",
      status: 422,
    };
  }

  return {
    message:
      "변형 문제 생성 중 오류가 발생했습니다. 네트워크 상태나 PDF 파일 형식을 확인한 뒤 다시 시도해 주세요.",
    status: 500,
  };
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  // Zero-Storage: hold PDF bytes strictly in local memory and clear immediately after API call.
  let base64Pdf = "";
  let selectedModel: GeminiModelId = DEFAULT_GEMINI_MODEL;

  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.includes("multipart/form-data")) {
      return NextResponse.json(
        { error: "올바른 파일 업로드 요청(multipart/form-data)이 아닙니다." },
        { status: 400 }
      );
    }

    const formData = await request.formData();
    const fileEntry = formData.get("file");

    if (!(fileEntry instanceof File)) {
      return NextResponse.json(
        { error: "업로드할 기출문제 PDF 파일을 선택해 주세요." },
        { status: 400 }
      );
    }

    const isPdfMime = fileEntry.type === "application/pdf";
    const isPdfName = fileEntry.name.toLowerCase().endsWith(".pdf");
    if (!isPdfMime && !isPdfName) {
      return NextResponse.json(
        { error: "PDF 형식의 파일(.pdf)만 업로드할 수 있습니다." },
        { status: 400 }
      );
    }

    if (fileEntry.size === 0) {
      return NextResponse.json(
        { error: "비어 있는 PDF 파일입니다. 정상적인 기출문제 PDF를 업로드해 주세요." },
        { status: 400 }
      );
    }

    if (fileEntry.size > MAX_PDF_SIZE_BYTES) {
      return NextResponse.json(
        {
          error: `파일 크기가 최대 허용 용량(${MAX_PDF_SIZE_MB}MB)을 초과했습니다. Vercel 서버리스 환경에서는 ${MAX_PDF_SIZE_MB}MB 이하의 PDF만 업로드할 수 있습니다.`,
        },
        { status: 413 }
      );
    }

    const headerApiKey = request.headers.get("x-gemini-api-key")?.trim() ?? "";
    const envApiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
    const apiKey = headerApiKey || envApiKey;

    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "Gemini API 키가 입력되지 않았습니다. 화면의 API 키 입력란 또는 우측 상단 [API 설정]에서 본인의 Gemini API 키를 입력해 주세요.",
        },
        { status: 401 }
      );
    }

    const questionCount = parseQuestionCount(formData.get("questionCount"));
    const difficulty = parseDifficulty(formData.get("difficulty"));
    selectedModel = parseModel(formData.get("model"));
    const customPromptEntry = formData.get("customPrompt");
    const customPrompt =
      typeof customPromptEntry === "string" ? customPromptEntry.trim() : "";
    const chatHistory = parseChatHistory(formData.get("chatHistory"));

    const arrayBuffer = await fileEntry.arrayBuffer();
    base64Pdf = Buffer.from(arrayBuffer).toString("base64");

    const difficultyInstruction =
      difficulty === "harder"
        ? "난이도는 원본 기출문제보다 한 단계 높은 '심화 변형' 수준으로 출제하십시오. 복합 개념 연결, 조건 추가, 정교한 함정 선지를 활용해 변별력을 높이십시오."
        : "난이도는 원본 기출문제와 '동일 수준'으로 유지하여 실전 감각을 정확히 기를 수 있도록 출제하십시오.";

    const chatSection =
      chatHistory.length > 0
        ? `\n[학습자와의 사전 출제 상담 내용]\n${chatHistory
            .map(
              (m) =>
                `${m.role === "user" ? "학습자" : "AI 출제 컨설턴트"}: ${m.content}`
            )
            .join("\n")}\n`
        : "";

    const customRequestSection = customPrompt
      ? `\n[학습자의 추가 출제 요청]\n${customPrompt}\n`
      : "";

    const userPrompt = `첨부된 기출문제 PDF의 시험 영역, 문항 유형, 선지 개수(4지선다/5지선다), 출제 원리를 분석한 뒤, 저작권 침해 없이 완전히 새로운 소재와 선지로 구성된 유사 변형 객관식 문제 ${questionCount}문항을 JSON 배열로 생성해 주세요.

- 생성 문항 수: 정확히 ${questionCount}문항
- 난이도 설정: ${difficultyInstruction}${chatSection}${customRequestSection}
- 학습자의 요청(특정 단원, 문항 유형, 배점 수준, 예: 영어 문법, 미적분 4점짜리 등)이 있다면 최우선으로 반영하되, 저작권 보호를 위해 원본 PDF의 지문·문장·사례·선지를 그대로 복제하지 말고 완전히 새로운 내용으로 창작하세요.
- 반드시 원본에서 감지된 선지 개수(4개 또는 5개)를 각 문항의 options 배열에 동일하게 맞추세요.`;

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: selectedModel,
      systemInstruction: SYSTEM_INSTRUCTION,
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
        temperature: 0.7,
      },
    });

    const result = await model.generateContent([
      {
        inlineData: {
          mimeType: "application/pdf",
          data: base64Pdf,
        },
      },
      { text: userPrompt },
    ]);

    // Immediately release PDF Base64 string from memory after model response
    base64Pdf = "";

    const rawText = result.response.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        {
          error:
            "AI 응답을 JSON 형식으로 해석하는 데 실패했습니다. 잠시 후 다시 시도해 주세요.",
        },
        { status: 502 }
      );
    }

    if (!Array.isArray(parsed)) {
      return NextResponse.json(
        { error: "생성된 문항 데이터 형식이 올바르지 않습니다. 다시 시도해 주세요." },
        { status: 502 }
      );
    }

    const questions: QuizQuestion[] = parsed
      .map((item, idx) => normalizeQuestion(item, idx))
      .filter((item): item is QuizQuestion => item !== null);

    if (questions.length === 0) {
      return NextResponse.json(
        {
          error:
            "유효한 변형 문제를 생성하지 못했습니다. 기출문제가 선명하게 담긴 PDF인지 확인 후 다시 시도해 주세요.",
        },
        { status: 502 }
      );
    }

    const payload: GenerateQuizResponse = { questions };
    return NextResponse.json(payload, { status: 200 });
  } catch (error: unknown) {
    const { message, status } = mapGeminiErrorMessage(error, selectedModel);
    return NextResponse.json({ error: message }, { status });
  } finally {
    // Ensure PDF buffer reference is always cleared
    base64Pdf = "";
  }
}
