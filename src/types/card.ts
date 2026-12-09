export type CardStateNumber = 0 | 1 | 2 | 3; // 0:New, 1:Learning, 2:Review, 3:Relearning
export type RatingNumber = 1 | 2 | 3 | 4; // 1:Again, 2:Hard, 3:Good, 4:Easy

export interface CardRecord {
  id: string;
  word: string;
  reading: string;
  ruby_html: string;
  pos: string | null;
  meaning_ko: string;
  example_ja: string | null;
  example_ruby_html: string | null;
  example_ko: string | null;
  nuance_note: string | null;
  user_context: string | null;
  source_input: string | null;
  tags: string[];

  state: CardStateNumber;
  due: string;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  last_review: string | null;

  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface GeneratedCandidate {
  word: string;
  reading: string;
  ruby_html: string;
  pos: string;
  meaning_ko: string;
  example_ja: string;
  example_ruby_html: string;
  example_ko: string;
  nuance_note: string;
  tags: string[];
}

export interface GeneratedCardResponse {
  is_ambiguous: boolean;
  clarification_note: string;
  user_context: string | null;
  candidates: GeneratedCandidate[];
}

export interface PendingDraftRecord {
  id: string;
  telegram_chat_id: number;
  telegram_message_id: number | null;
  source_input: string;
  candidates: GeneratedCandidate[];
  user_context: string | null;
  created_at: string;
  expires_at: string;
}

export interface ReviewSchedulePreview {
  1: string; // Again label (e.g. "1분")
  2: string; // Hard
  3: string; // Good
  4: string; // Easy
}

export interface StudyStats {
  totalCards: number;
  dueCount: number;
  newCount: number;
  learningCount: number;
  reviewCount: number;
  reviewedToday: number;
  streakDays: number;
  recentCards: CardRecord[];
}
