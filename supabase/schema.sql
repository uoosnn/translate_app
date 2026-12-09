-- ============================================================
-- 내 일상 일본어 단어장 (Telegram + PWA Anki) Supabase Schema
-- Supabase Dashboard -> SQL Editor에 전체 붙여넣기 후 Run 하세요.
-- ============================================================

-- 1. 단어 카드 + FSRS 스케줄링 상태 테이블
create table if not exists public.cards (
  id uuid primary key default gen_random_uuid(),

  -- 단어 콘텐츠
  word text not null,
  reading text not null,
  ruby_html text not null,
  pos text,
  meaning_ko text not null,
  example_ja text,
  example_ruby_html text,
  example_ko text,
  nuance_note text,
  user_context text,
  source_input text,
  tags text[] not null default '{}',

  -- FSRS 스케줄링 상태 (ts-fsrs Card 매핑)
  state smallint not null default 0,         -- 0:New, 1:Learning, 2:Review, 3:Relearning
  due timestamptz not null default now(),
  stability double precision not null default 0,
  difficulty double precision not null default 0,
  elapsed_days integer not null default 0,
  scheduled_days integer not null default 0,
  learning_steps integer not null default 0,
  reps integer not null default 0,
  lapses integer not null default 0,
  last_review timestamptz,

  -- 메타데이터
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_cards_due
  on public.cards (due)
  where is_archived = false;

create index if not exists idx_cards_word
  on public.cards (word);

create index if not exists idx_cards_created_at
  on public.cards (created_at desc);

-- 2. 복습 로그 테이블 (통계 및 스트릭 계산용)
create table if not exists public.review_logs (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards(id) on delete cascade,
  rating smallint not null,                  -- 1:Again, 2:Hard, 3:Good, 4:Easy
  state smallint not null,
  elapsed_days integer not null default 0,
  scheduled_days integer not null default 0,
  reviewed_at timestamptz not null default now()
);

create index if not exists idx_review_logs_reviewed_at
  on public.review_logs (reviewed_at desc);

create index if not exists idx_review_logs_card_id
  on public.review_logs (card_id);

-- 3. 텔레그램 모호한 입력 후보 대기 테이블
create table if not exists public.pending_drafts (
  id uuid primary key default gen_random_uuid(),
  telegram_chat_id bigint not null,
  telegram_message_id bigint,
  source_input text not null,
  candidates jsonb not null,
  user_context text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);

create index if not exists idx_pending_drafts_expires_at
  on public.pending_drafts (expires_at);

-- updated_at 자동 갱신 트리거
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_cards_updated_at on public.cards;
create trigger trg_cards_updated_at
  before update on public.cards
  for each row execute function public.set_updated_at();

-- ============================================================
-- [보안 권장 사항]
-- 1) 권장: Supabase Dashboard -> Project Settings -> API Keys에서
--    Secret key(sb_secret_...)를 복사해 Vercel의 SUPABASE_SERVICE_ROLE_KEY에
--    설정하면 아래 RLS를 켜도 서버 API는 정상 작동하고 외부 직접 접근은 차단됩니다.
--
-- alter table public.cards enable row level security;
-- alter table public.review_logs enable row level security;
-- alter table public.pending_drafts enable row level security;
--
-- 2) 만약 Publishable key(sb_publishable_...)만으로 빠르게 테스트할 때
--    "permission denied for table cards" 오류가 나면 아래 2줄을 실행하세요:
--
-- grant usage on schema public to anon, authenticated;
-- grant all on table public.cards, public.review_logs, public.pending_drafts to anon, authenticated;
-- ============================================================
