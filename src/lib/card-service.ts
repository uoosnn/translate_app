import { getSupabaseServer } from "@/lib/supabase";
import { getReviewPreviews } from "@/lib/fsrs";
import type {
  CardRecord,
  GeneratedCandidate,
  ReviewSchedulePreview,
  StudyStats,
} from "@/types/card";

export async function findExistingCardByWord(
  word: string
): Promise<CardRecord | null> {
  const supabase = getSupabaseServer();
  const { data, error } = await supabase
    .from("cards")
    .select("*")
    .eq("word", word.trim())
    .eq("is_archived", false)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return (data as CardRecord | null) ?? null;
}

export async function insertCandidateCard(
  candidate: GeneratedCandidate,
  opts: { sourceInput?: string | null; userContext?: string | null } = {}
): Promise<CardRecord> {
  const supabase = getSupabaseServer();
  const nowIso = new Date().toISOString();

  const { data, error } = await supabase
    .from("cards")
    .insert({
      word: candidate.word,
      reading: candidate.reading,
      ruby_html: candidate.ruby_html,
      pos: candidate.pos || null,
      meaning_ko: candidate.meaning_ko,
      example_ja: candidate.example_ja || null,
      example_ruby_html: candidate.example_ruby_html || null,
      example_ko: candidate.example_ko || null,
      nuance_note: candidate.nuance_note || null,
      user_context: opts.userContext || null,
      source_input: opts.sourceInput || null,
      tags: candidate.tags ?? [],
      state: 0,
      due: nowIso,
      stability: 0,
      difficulty: 0,
      elapsed_days: 0,
      scheduled_days: 0,
      learning_steps: 0,
      reps: 0,
      lapses: 0,
      last_review: null,
    })
    .select("*")
    .single();

  if (error) throw error;
  return data as CardRecord;
}

function getKstDayKey(date: Date): string {
  // Asia/Seoul is UTC+9 year-round
  const kstMs = date.getTime() + 9 * 60 * 60 * 1000;
  return new Date(kstMs).toISOString().slice(0, 10);
}

function computeStreak(reviewedDates: string[]): number {
  if (reviewedDates.length === 0) return 0;
  const uniqueDays = new Set(
    reviewedDates.map((iso) => getKstDayKey(new Date(iso)))
  );

  const now = new Date();
  const todayKey = getKstDayKey(now);
  const yesterdayKey = getKstDayKey(new Date(now.getTime() - 86400000));

  let cursorMs: number;
  if (uniqueDays.has(todayKey)) {
    cursorMs = now.getTime();
  } else if (uniqueDays.has(yesterdayKey)) {
    cursorMs = now.getTime() - 86400000;
  } else {
    return 0;
  }

  let streak = 0;
  while (uniqueDays.has(getKstDayKey(new Date(cursorMs)))) {
    streak += 1;
    cursorMs -= 86400000;
  }
  return streak;
}

export async function getStudyDashboardData(): Promise<{
  stats: StudyStats;
  dueCards: Array<CardRecord & { previews: ReviewSchedulePreview }>;
}> {
  const supabase = getSupabaseServer();
  const now = new Date();
  const nowIso = now.toISOString();

  const [cardsRes, logsRes] = await Promise.all([
    supabase
      .from("cards")
      .select("*")
      .eq("is_archived", false)
      .order("created_at", { ascending: false }),
    supabase
      .from("review_logs")
      .select("reviewed_at")
      .gte("reviewed_at", new Date(now.getTime() - 90 * 86400000).toISOString())
      .order("reviewed_at", { ascending: false }),
  ]);

  if (cardsRes.error) throw cardsRes.error;
  if (logsRes.error) throw logsRes.error;

  const allCards = (cardsRes.data ?? []) as CardRecord[];
  const logs = (logsRes.data ?? []) as Array<{ reviewed_at: string }>;

  const dueRaw = allCards
    .filter((c) => new Date(c.due).getTime() <= now.getTime())
    .sort((a, b) => {
      // Learning/Relearning first, then overdue Review, then New
      const priority = (s: number) => (s === 1 || s === 3 ? 0 : s === 2 ? 1 : 2);
      const pa = priority(a.state);
      const pb = priority(b.state);
      if (pa !== pb) return pa - pb;
      return new Date(a.due).getTime() - new Date(b.due).getTime();
    });

  const newCount = allCards.filter((c) => c.state === 0).length;
  const learningCount = allCards.filter(
    (c) => c.state === 1 || c.state === 3
  ).length;
  const reviewCount = allCards.filter((c) => c.state === 2).length;

  const todayKey = getKstDayKey(now);
  const reviewedToday = logs.filter(
    (l) => getKstDayKey(new Date(l.reviewed_at)) === todayKey
  ).length;

  const streakDays = computeStreak(logs.map((l) => l.reviewed_at));

  const dueCards = dueRaw.map((card) => ({
    ...card,
    previews: getReviewPreviews(card, now),
  }));

  // Suppress unused variable warning for nowIso if needed
  void nowIso;

  return {
    stats: {
      totalCards: allCards.length,
      dueCount: dueRaw.length,
      newCount,
      learningCount,
      reviewCount,
      reviewedToday,
      streakDays,
      recentCards: allCards.slice(0, 5),
    },
    dueCards,
  };
}
