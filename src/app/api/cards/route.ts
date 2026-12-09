import { NextRequest, NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { getSupabaseServer } from "@/lib/supabase";
import { generateCardsFromInput } from "@/lib/gemini";
import { insertCandidateCard } from "@/lib/card-service";
import { getErrorMessage } from "@/lib/error-utils";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = getSupabaseServer();
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim() || "";
    const stateParam = searchParams.get("state");

    let query = supabase
      .from("cards")
      .select("*")
      .eq("is_archived", false)
      .order("created_at", { ascending: false });

    if (stateParam !== null && stateParam !== "" && stateParam !== "all") {
      if (stateParam === "learning") {
        query = query.in("state", [1, 3]);
      } else {
        query = query.eq("state", Number(stateParam));
      }
    }

    if (q) {
      const escaped = q.replace(/[%_,]/g, "");
      query = query.or(
        `word.ilike.%${escaped}%,reading.ilike.%${escaped}%,meaning_ko.ilike.%${escaped}%,user_context.ilike.%${escaped}%`
      );
    }

    const { data, error } = await query.limit(200);
    if (error) throw error;

    return NextResponse.json({ cards: data ?? [] });
  } catch (err) {
    console.error("[GET /api/cards]", err);
    return NextResponse.json(
      { error: getErrorMessage(err, "카드 목록을 불러오지 못했습니다.") },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      rawInput?: string;
      word?: string;
      reading?: string;
      ruby_html?: string;
      pos?: string;
      meaning_ko?: string;
      example_ja?: string;
      example_ruby_html?: string;
      example_ko?: string;
      nuance_note?: string;
      user_context?: string;
      tags?: string[];
    };

    // Mode 1: AI-powered quick add from raw text (same pipeline as Telegram)
    if (body.rawInput && body.rawInput.trim()) {
      const generated = await generateCardsFromInput(body.rawInput.trim());
      if (generated.candidates.length === 1 && !generated.is_ambiguous) {
        const saved = await insertCandidateCard(generated.candidates[0], {
          sourceInput: body.rawInput.trim(),
          userContext: generated.user_context,
        });
        return NextResponse.json({ saved: [saved], ambiguous: false });
      }
      // Return candidates for user confirmation in UI
      return NextResponse.json({
        ambiguous: true,
        clarification_note: generated.clarification_note,
        user_context: generated.user_context,
        candidates: generated.candidates,
      });
    }

    // Mode 2: Direct save (selected candidate or manual entry)
    if (!body.word || !body.meaning_ko) {
      return NextResponse.json(
        { error: "단어(word)와 뜻(meaning_ko)은 필수입니다." },
        { status: 400 }
      );
    }

    const saved = await insertCandidateCard(
      {
        word: body.word.trim(),
        reading: (body.reading || body.word).trim(),
        ruby_html: (body.ruby_html || body.word).trim(),
        pos: body.pos?.trim() || "표현",
        meaning_ko: body.meaning_ko.trim(),
        example_ja: body.example_ja?.trim() || "",
        example_ruby_html:
          body.example_ruby_html?.trim() || body.example_ja?.trim() || "",
        example_ko: body.example_ko?.trim() || "",
        nuance_note: body.nuance_note?.trim() || "",
        tags: body.tags ?? [],
      },
      { userContext: body.user_context?.trim() || null }
    );

    return NextResponse.json({ saved: [saved], ambiguous: false });
  } catch (err) {
    console.error("[POST /api/cards]", err);
    return NextResponse.json(
      { error: getErrorMessage(err, "카드 생성 실패") },
      { status: 500 }
    );
  }
}
