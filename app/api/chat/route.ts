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
  type ChatApiResponse,
  type ChatMessage,
  type DifficultyLevel,
  type GeminiModelId,
} from "@/types/quiz";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

const ALLOWED_MODELS: readonly GeminiModelId[] = [
  "gemini-3.5-flash-lite",
  "gemini-4-neon",
];

const CHAT_RESPONSE_SCHEMA: ResponseSchema = {
  type: SchemaType.OBJECT,
  properties: {
    reply: {
      type: SchemaType.STRING,
      description:
        "학습자의 출제 요청에 대한 친절하고 구체적인 한국어 응답 (원본 기출의 형식/유형 분석 결과 및 어떤 방식으로 변형 문제를 구성할지 제안)",
    },
    suggestedCount: {
      type: SchemaType.INTEGER,
      description:
        "대화에서 학습자가 요청하거나 추천되는 문항 수 (1~15 사이 정수. 언급이 없으면 0)",
    },
    suggestedDifficulty: {
      type: SchemaType.STRING,
      description:
        "대화 맥락상 적합한 난이도 ('same' 또는 'harder'). 4점짜리/킬러/심화/고난도 요청이면 'harder', 그 외에는 'same'",
    },
  },
  required: ["reply", "suggestedCount", "suggestedDifficulty"],
};

const CHAT_SYSTEM_INSTRUCTION = `당신은 기출문제 변형 출제 전문 AI 컨설턴트입니다.
학습자가 업로드한 기출문제 PDF(있는 경우)와 대화 내용을 바탕으로, 어떤 유형·단원·배점·난이도·문항 수로 새로운 변형 문제를 만들지 함께 설계합니다.

[절대 준수 원칙]
1. 저작권 보호를 위해 원본 기출문제의 지문이나 문장을 그대로 인용하거나 출력하지 마십시오. 오직 문항 유형, 출제 영역, 선지 구성, 난이도 특징 등 추상적 구조만 언급하세요.
2. 학습자가 "영어 문법 문제 10개", "미적분 4점짜리 문제", "빈칸 추론 위주로" 같은 구체적 요청을 하면, 해당 요청을 어떻게 반영해 변형 문제를 출제할지 명확하고 간결하게(3~5문장) 정리해 답변하세요.
3. 답변 마지막에는 "준비되셨으면 아래 [변형 문제 생성하기] 버튼을 눌러 바로 문제지를 만들어 보세요!"처럼 자연스럽게 다음 행동을 안내하세요.
4. suggestedCount에는 학습자가 언급한 문항 수(1~15 범위)를 넣고, 언급이 없으면 0을 넣으세요.
5. suggestedDifficulty에는 'harder'(심화/4점/킬러/고난도 요청 시) 또는 'same'을 넣으세요.`;

function parseModel(value: FormDataEntryValue | null): GeminiModelId {
  if (typeof value === "string") {
    const found = ALLOWED_MODELS.find((m) => m === value);
    if (found) return found;
  }
  return DEFAULT_GEMINI_MODEL;
}

function parseMessages(raw: FormDataEntryValue | null): ChatMessage[] {
  if (typeof raw !== "string") return [];
  try {
    const parsed: unknown = JSON.parse(raw);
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

export async function POST(request: NextRequest): Promise<NextResponse> {
  // Zero-Storage: keep PDF strictly in memory and wipe immediately in finally
  let base64Pdf = "";

  try {
    const formData = await request.formData();
    const headerApiKey = request.headers.get("x-gemini-api-key")?.trim() ?? "";
    const envApiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
    const apiKey = headerApiKey || envApiKey;

    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "Gemini API 키가 입력되지 않았습니다. 먼저 상단 API 키 입력란에 본인의 Gemini API 키를 입력해 주세요.",
        },
        { status: 401 }
      );
    }

    const messages = parseMessages(formData.get("messages"));
    if (messages.length === 0) {
      return NextResponse.json(
        { error: "대화 메시지를 입력해 주세요." },
        { status: 400 }
      );
    }

    const selectedModel = parseModel(formData.get("model"));
    const fileEntry = formData.get("file");

    if (fileEntry instanceof File && fileEntry.size > 0) {
      const isPdf =
        fileEntry.type === "application/pdf" ||
        fileEntry.name.toLowerCase().endsWith(".pdf");
      if (!isPdf) {
        return NextResponse.json(
          { error: "PDF 형식의 파일(.pdf)만 첨부할 수 있습니다." },
          { status: 400 }
        );
      }
      if (fileEntry.size > MAX_PDF_SIZE_BYTES) {
        return NextResponse.json(
          {
            error: `파일 크기가 최대 허용 용량(${MAX_PDF_SIZE_MB}MB)을 초과했습니다.`,
          },
          { status: 413 }
        );
      }
      const buffer = await fileEntry.arrayBuffer();
      base64Pdf = Buffer.from(buffer).toString("base64");
    }

    const conversationTranscript = messages
      .map((m) => `${m.role === "user" ? "학습자" : "AI 출제 컨설턴트"}: ${m.content}`)
      .join("\n");

    const promptText = `${
      base64Pdf
        ? "첨부된 기출문제 PDF의 출제 형식과 영역을 참고하여 아래 학습자와의 대화에 이어서 응답해 주세요."
        : "아직 기출문제 PDF가 첨부되지 않았습니다. 일반적인 시험 출제 기준으로 안내하되, PDF를 첨부하면 더 정확히 형식을 맞출 수 있음을 자연스럽게 안내해 주세요."
    }

[대화 기록]
${conversationTranscript}

위 대화의 마지막 학습자 요청에 맞춰 구체적인 출제 방향을 제안해 주세요.`;

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: selectedModel,
      systemInstruction: CHAT_SYSTEM_INSTRUCTION,
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: CHAT_RESPONSE_SCHEMA,
        temperature: 0.6,
      },
    });

    const parts = base64Pdf
      ? [
          {
            inlineData: {
              mimeType: "application/pdf",
              data: base64Pdf,
            },
          },
          { text: promptText },
        ]
      : [{ text: promptText }];

    const result = await model.generateContent(parts);
    base64Pdf = "";

    const rawText = result.response.text();
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      return NextResponse.json<ChatApiResponse>(
        { reply: rawText.trim() || "요청 내용을 확인했습니다. 아래 버튼으로 문제를 생성해 보세요." },
        { status: 200 }
      );
    }

    const reply =
      typeof parsed.reply === "string" && parsed.reply.trim()
        ? parsed.reply.trim()
        : "요청하신 출제 방향을 확인했습니다. 아래 [변형 문제 생성하기] 버튼을 눌러 문제지를 생성해 보세요.";

    const rawCount =
      typeof parsed.suggestedCount === "number" && Number.isInteger(parsed.suggestedCount)
        ? parsed.suggestedCount
        : 0;
    const suggestedCount =
      rawCount >= 1 && rawCount <= 15 ? rawCount : undefined;

    const suggestedDifficulty: DifficultyLevel | undefined =
      parsed.suggestedDifficulty === "harder"
        ? "harder"
        : parsed.suggestedDifficulty === "same"
          ? "same"
          : undefined;

    const responsePayload: ChatApiResponse = {
      reply,
      suggestedCount,
      suggestedDifficulty,
    };

    return NextResponse.json(responsePayload, { status: 200 });
  } catch (error: unknown) {
    const rawMessage = error instanceof Error ? error.message.toLowerCase() : "";
    if (rawMessage.includes("api_key_invalid") || rawMessage.includes("401")) {
      return NextResponse.json(
        { error: "입력된 Gemini API 키가 올바르지 않습니다. 키를 다시 확인해 주세요." },
        { status: 401 }
      );
    }
    if (rawMessage.includes("429") || rawMessage.includes("quota")) {
      return NextResponse.json(
        { error: "API 호출 한도를 초과했습니다. 잠시 후 다시 시도해 주세요." },
        { status: 429 }
      );
    }
    return NextResponse.json(
      { error: "AI와 대화하는 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요." },
      { status: 500 }
    );
  } finally {
    base64Pdf = "";
  }
}
