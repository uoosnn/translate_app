import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import type { GeneratedCandidate, GeneratedCardResponse } from "@/types/card";

const CandidateSchema = z.object({
  word: z.string().min(1),
  reading: z.string().min(1),
  ruby_html: z.string().min(1),
  pos: z.string().default("표현"),
  meaning_ko: z.string().min(1),
  example_ja: z.string().min(1),
  example_ruby_html: z.string().min(1),
  example_ko: z.string().min(1),
  nuance_note: z.string().default(""),
  tags: z.array(z.string()).default([]),
});

const ResponseSchema = z.object({
  is_ambiguous: z.boolean(),
  clarification_note: z.string().default(""),
  user_context: z.string().nullable().default(null),
  candidates: z.array(CandidateSchema).min(1).max(3),
});

const SYSTEM_PROMPT = `당신은 한국인을 위한 실생활 일본어 단어 카드 생성 도우미입니다.
사용자는 텔레그램으로 일본어 단어, 한국어 발음(소리나는 대로 적은 것), 한국어 뜻, 또는 애매하게 기억나는 표현을 보냅니다.
예: "니가이? 니갓떼이루?", "懐かしい", "어색하다 일본어로", "니가이 - 오늘 맥주 마시다 들음"

규칙:
1. 입력의 의도를 파악해 실제 일본인이 일상에서 자연스럽게 쓰는 표준 표제어(기본형/사전형)로 카드를 생성하세요.
2. 입력에 두 개 이상의 단어가 섞였거나, 한국어 발음 표기가 여러 일본어 표현과 혼동될 수 있으면(예: "니가이? 니갓떼이루?" → 苦い / 苦手 / 似ている) is_ambiguous를 true로 설정하고 유력한 후보 2~3개를 candidates에 담으세요. clarification_note에 왜 후보가 여러 개인지 1문장으로 친절히 설명하세요.
3. 입력이 명확한 단일 단어/표현이면 is_ambiguous를 false로, candidates에 가장 정확한 1개만 담으세요.
4. 입력에 상황 메모(예: "- 오늘 라멘집에서 들음", "(애니에서 나옴)")가 포함되어 있으면 user_context에 분리해서 담으세요. 없으면 null.
5. ruby_html과 example_ruby_html은 한자에만 정확한 HTML <ruby> 태그를 붙이세요.
   예: "<ruby>苦<rt>にが</rt></ruby>い", "このコーヒーはちょっと<ruby>苦<rt>にが</rt></ruby>いですね。"
   히라가나/가타카나/문장부호에는 <ruby>를 붙이지 마세요. XSS 방지를 위해 <ruby>, <rt> 외 다른 HTML 태그는 절대 사용하지 마세요.
6. example_ja는 실제 회화에서 바로 써먹을 수 있는 자연스럽고 짧은 1문장으로 만드세요.
7. nuance_note에는 한국인이 헷갈리기 쉬운 포인트, 비슷한 단어와의 차이, 실전 팁을 1~2문장으로 간결하게 적어주세요.
8. tags는 1~3개의 짧은 한국어 태그(예: ["음식", "형용사"], ["회화", "감정"])를 붙이세요.`;

function sanitizeRubyHtml(html: string): string {
  // Allow only <ruby>, </ruby>, <rt>, </rt> tags
  return html
    .replace(/<(?!\/?(?:ruby|rt)\b)[^>]*>/gi, "")
    .trim();
}

export async function generateCardsFromInput(
  rawInput: string
): Promise<GeneratedCardResponse> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY 환경변수가 설정되지 않았습니다.");
  }

  const ai = new GoogleGenAI({ apiKey });
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";

  const response = await ai.models.generateContent({
    model,
    contents: `사용자 입력: ${rawInput}`,
    config: {
      systemInstruction: SYSTEM_PROMPT,
      temperature: 0.3,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          is_ambiguous: { type: Type.BOOLEAN },
          clarification_note: { type: Type.STRING },
          user_context: { type: Type.STRING, nullable: true },
          candidates: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                word: { type: Type.STRING },
                reading: { type: Type.STRING },
                ruby_html: { type: Type.STRING },
                pos: { type: Type.STRING },
                meaning_ko: { type: Type.STRING },
                example_ja: { type: Type.STRING },
                example_ruby_html: { type: Type.STRING },
                example_ko: { type: Type.STRING },
                nuance_note: { type: Type.STRING },
                tags: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: [
                "word",
                "reading",
                "ruby_html",
                "pos",
                "meaning_ko",
                "example_ja",
                "example_ruby_html",
                "example_ko",
                "nuance_note",
                "tags",
              ],
            },
          },
        },
        required: [
          "is_ambiguous",
          "clarification_note",
          "user_context",
          "candidates",
        ],
      },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error("Gemini API에서 빈 응답을 받았습니다.");
  }

  const parsed = ResponseSchema.parse(JSON.parse(text));
  return {
    ...parsed,
    candidates: parsed.candidates.map((c) => ({
      ...c,
      ruby_html: sanitizeRubyHtml(c.ruby_html),
      example_ruby_html: sanitizeRubyHtml(c.example_ruby_html),
    })),
  };
}

export async function regenerateExampleForCard(
  word: string,
  reading: string,
  meaningKo: string,
  previousExample: string | null
): Promise<Pick<GeneratedCandidate, "example_ja" | "example_ruby_html" | "example_ko">> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY 환경변수가 설정되지 않았습니다.");
  }

  const ai = new GoogleGenAI({ apiKey });
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";

  const response = await ai.models.generateContent({
    model,
    contents: `일본어 단어 "${word}" (${reading}, 뜻: ${meaningKo})에 대해 이전 예문("${previousExample ?? "없음"}")과 다른, 일상 회화에서 자주 쓰이는 새 예문 1개를 만들어 주세요. 한자에만 <ruby><rt> 태그를 붙이세요.`,
    config: {
      temperature: 0.8,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          example_ja: { type: Type.STRING },
          example_ruby_html: { type: Type.STRING },
          example_ko: { type: Type.STRING },
        },
        required: ["example_ja", "example_ruby_html", "example_ko"],
      },
    },
  });

  const data = JSON.parse(response.text || "{}") as {
    example_ja: string;
    example_ruby_html: string;
    example_ko: string;
  };

  return {
    example_ja: data.example_ja,
    example_ruby_html: sanitizeRubyHtml(data.example_ruby_html),
    example_ko: data.example_ko,
  };
}
