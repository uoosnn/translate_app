import { NextRequest, NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { getSupabaseServer } from "@/lib/supabase";
import { scheduleReview } from "@/lib/fsrs";
import { getErrorMessage } from "@/lib/error-utils";
import type { CardRecord, RatingNumber } from "@/types/card";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      cardId?: string;
      rating?: RatingNumber;
    };

    if (!body.cardId || ![1, 2, 3, 4].includes(Number(body.rating))) {
      return NextResponse.json(
        { error: "유효한 cardId와 rating(1~4)이 필요합니다." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServer();
    const { data: card, error: fetchErr } = await supabase
      .from("cards")
      .select("*")
      .eq("id", body.cardId)
      .single();

    if (fetchErr || !card) {
      return NextResponse.json(
        { error: "카드를 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    const { updatedFields, logFields } = scheduleReview(
      card as CardRecord,
      body.rating as RatingNumber
    );

    const [updateRes, logRes] = await Promise.all([
      supabase
        .from("cards")
        .update(updatedFields)
        .eq("id", body.cardId)
        .select("*")
        .single(),
      supabase.from("review_logs").insert(logFields),
    ]);

    if (updateRes.error) throw updateRes.error;
    if (logRes.error) throw logRes.error;

    return NextResponse.json({
      card: updateRes.data,
      nextDue: updatedFields.due,
    });
  } catch (err) {
    console.error("[POST /api/study/review]", err);
    return NextResponse.json(
      { error: getErrorMessage(err, "복습 저장 실패") },
      { status: 500 }
    );
  }
}
