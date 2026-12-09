import { NextRequest, NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { getSupabaseServer } from "@/lib/supabase";
import { regenerateExampleForCard } from "@/lib/gemini";
import { getErrorMessage } from "@/lib/error-utils";
import type { CardRecord } from "@/types/card";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const supabase = getSupabaseServer();
    const body = (await req.json()) as Record<string, unknown>;

    if (body.action === "regenerate_example") {
      const { data: existing, error: findErr } = await supabase
        .from("cards")
        .select("*")
        .eq("id", id)
        .single();
      if (findErr || !existing) {
        return NextResponse.json({ error: "카드를 찾을 수 없습니다." }, { status: 404 });
      }
      const card = existing as CardRecord;
      const regen = await regenerateExampleForCard(
        card.word,
        card.reading,
        card.meaning_ko,
        card.example_ja
      );
      const { data: updated, error: updErr } = await supabase
        .from("cards")
        .update(regen)
        .eq("id", id)
        .select("*")
        .single();
      if (updErr) throw updErr;
      return NextResponse.json({ card: updated });
    }

    if (body.action === "reset_progress") {
      const { data: updated, error } = await supabase
        .from("cards")
        .update({
          state: 0,
          due: new Date().toISOString(),
          stability: 0,
          difficulty: 0,
          elapsed_days: 0,
          scheduled_days: 0,
          learning_steps: 0,
          reps: 0,
          lapses: 0,
          last_review: null,
        })
        .eq("id", id)
        .select("*")
        .single();
      if (error) throw error;
      return NextResponse.json({ card: updated });
    }

    const allowedFields = [
      "word",
      "reading",
      "ruby_html",
      "pos",
      "meaning_ko",
      "example_ja",
      "example_ruby_html",
      "example_ko",
      "nuance_note",
      "user_context",
      "tags",
    ] as const;

    const patch: Record<string, unknown> = {};
    for (const key of allowedFields) {
      if (key in body) {
        patch[key] = body[key];
      }
    }

    const { data, error } = await supabase
      .from("cards")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();

    if (error) throw error;
    return NextResponse.json({ card: data });
  } catch (err) {
    console.error("[PATCH /api/cards/[id]]", err);
    return NextResponse.json(
      { error: getErrorMessage(err, "카드 수정 실패") },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const supabase = getSupabaseServer();
    const { error } = await supabase.from("cards").delete().eq("id", id);
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/cards/[id]]", err);
    return NextResponse.json(
      { error: getErrorMessage(err, "카드 삭제 실패") },
      { status: 500 }
    );
  }
}
