import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating,
  State,
  type Card as FsrsCard,
  type Grade,
} from "ts-fsrs";
import type {
  CardRecord,
  CardStateNumber,
  RatingNumber,
  ReviewSchedulePreview,
} from "@/types/card";

const scheduler = fsrs(
  generatorParameters({
    enable_fuzz: true,
    enable_short_term: true,
    maximum_interval: 3650,
  })
);

export function dbCardToFsrsCard(row: CardRecord): FsrsCard {
  if (row.reps === 0 && row.state === 0) {
    return createEmptyCard(new Date(row.due));
  }
  return {
    due: new Date(row.due),
    stability: row.stability,
    difficulty: row.difficulty,
    elapsed_days: row.elapsed_days,
    scheduled_days: row.scheduled_days,
    learning_steps: row.learning_steps ?? 0,
    reps: row.reps,
    lapses: row.lapses,
    state: row.state as State,
    last_review: row.last_review ? new Date(row.last_review) : undefined,
  };
}

function ratingNumberToGrade(rating: RatingNumber): Grade {
  switch (rating) {
    case 1:
      return Rating.Again;
    case 2:
      return Rating.Hard;
    case 3:
      return Rating.Good;
    case 4:
      return Rating.Easy;
  }
}

export function scheduleReview(row: CardRecord, rating: RatingNumber, now = new Date()) {
  const fsrsCard = dbCardToFsrsCard(row);
  const grade = ratingNumberToGrade(rating);
  const record = scheduler.next(fsrsCard, now, grade);

  return {
    updatedFields: {
      state: record.card.state as CardStateNumber,
      due: record.card.due.toISOString(),
      stability: record.card.stability,
      difficulty: record.card.difficulty,
      elapsed_days: record.card.elapsed_days,
      scheduled_days: record.card.scheduled_days,
      learning_steps: record.card.learning_steps ?? 0,
      reps: record.card.reps,
      lapses: record.card.lapses,
      last_review: (record.card.last_review ?? now).toISOString(),
    },
    logFields: {
      card_id: row.id,
      rating,
      state: record.log.state,
      elapsed_days: record.log.elapsed_days,
      scheduled_days: record.log.scheduled_days,
      reviewed_at: now.toISOString(),
    },
  };
}

export function formatIntervalKo(dueDate: Date, now: Date): string {
  const diffMs = Math.max(0, dueDate.getTime() - now.getTime());
  const diffMin = Math.round(diffMs / 60000);
  if (diffMin < 1) return "곧";
  if (diffMin < 60) return `${diffMin}분`;
  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 24) return `${diffHours}시간`;
  const diffDays = Math.round(diffHours / 24);
  if (diffDays < 30) return `${diffDays}일`;
  const diffMonths = Math.round(diffDays / 30);
  if (diffMonths < 12) return `${diffMonths}개월`;
  const diffYears = (diffDays / 365).toFixed(1).replace(/\.0$/, "");
  return `${diffYears}년`;
}

export function getReviewPreviews(
  row: CardRecord,
  now = new Date()
): ReviewSchedulePreview {
  const fsrsCard = dbCardToFsrsCard(row);
  const result = scheduler.repeat(fsrsCard, now);

  return {
    1: formatIntervalKo(result[Rating.Again].card.due, now),
    2: formatIntervalKo(result[Rating.Hard].card.due, now),
    3: formatIntervalKo(result[Rating.Good].card.due, now),
    4: formatIntervalKo(result[Rating.Easy].card.due, now),
  };
}
