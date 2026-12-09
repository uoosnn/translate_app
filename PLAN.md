# 🇯🇵 내 일상 일본어 단어장 (Telegram + PWA Anki) 프로젝트 계획서

## 1. 프로젝트 개요

### 1.1 배경 및 문제 의식
- JLPT 급수별(N1~N5) 기성 단어장은 **실제 내가 언제, 어디서 쓸지 모르는 단어**를 기계적으로 외우게 되어 학습 동기 저하와 에너지 낭비를 유발함.
- 일상(영상, 대화, 독서, 여행 등)에서 **지금 당장 궁금해진 표현**을 마찰 없이 수집하고, 망각 곡선에 맞춰 복습할 수 있는 개인 맞춤형 시스템이 필요함.

### 1.2 핵심 목표
1. **초저마찰 수집 (Telegram)**: 한국어 소리나는 대로(`"니가이? 니갓떼이루?"`), 일본어 원문, 한국어 뜻 등 어떤 형태로든 텔레그램에 던지면 AI가 정제된 학습 카드를 생성.
2. **Anki 모티브 복습 (SRS)**: 최신 간격 반복 알고리즘(FSRS)을 적용해 최소한의 복습으로 장기 기억 유지.
3. **실시간/자동 데이터 동기화**: 텔레그램으로 추가한 단어가 별도 수동 가져오기 없이 학습 앱에 자동 반영 (+ 구글 스프레드시트 백업 연동).
4. **재설치 없는 자동 업데이트 (PWA)**: 기능 개선이나 UI 변경 시 앱을 다시 설치할 필요 없이, 앱을 실행하면 최신 버전으로 자동 업데이트.

---

## 2. 전체 시스템 아키텍처 & 데이터 플로우

```mermaid
flowchart TD
    U["사용자 (일상 속 궁금한 표현 입력)"] --> TG["Telegram 봇"]
    TG -- "Webhook (POST)" --> API["Next.js API Route (Vercel)"]
    API -- "의도 추론 & 카드 JSON 생성" --> LLM["LLM (Gemini Flash / GPT-4o-mini)"]
    LLM --> API
    API -- "모호한 입력 시 인라인 버튼 확인" --> TG
    API -- "확정 카드 저장" --> DB["Supabase (PostgreSQL - 메인 DB)"]
    API -. "옵션: 1줄 자동 기록 (백업/열람용)" .-> GS["Google Sheets"]
    DB <--> PWA["PWA 학습 앱 (Next.js + Serwist)"]
    CRON["Vercel Cron (데일리 알림)"] -- "오늘 복습할 카드 알림" --> TG
```

### 구글 스프레드시트의 역할 재정의 (성능 & 편의성 균형)
- **단독 DB로 쓰지 않는 이유**: Anki 방식(SRS)은 카드를 복습할 때마다 난이도, 다음 복습일, 복습 이력을 매번 갱신해야 함. Google Sheets API는 응답 지연과 Rate Limit이 있어 복습 앱의 실시간 백엔드로는 부적합함.
- **하이브리드 전략**:
  - **메인 DB (Supabase)**: 단어 데이터 및 SRS 복습 상태의 원본(Source of Truth). 앱과 빠르게 동기화.
  - **Google Sheets (선택적 미러링)**: 텔레그램에서 카드가 확정될 때 시트에도 1줄씩 자동 추가(`append`)하여 엑셀처럼 전체 단어장을 한눈에 보거나 백업하는 용도로 활용.

---

## 3. 핵심 기능 상세 기획

### 3.1 텔레그램 수집 파이프라인

#### 1) 다양한 입력 형태 자동 해석
| 입력 예시 | 입력 유형 | AI 처리 방식 |
| :--- | :--- | :--- |
| `"니가이? 니갓떼이루?"` | 한국어 발음(모호함/혼동) | 유사 발음 후보(`苦い`, `苦手`, `似ている`) 추론 후 인라인 버튼으로 선택 유도 |
| `"懐かしい"` | 일본어 원문 | 읽기(후리가나), 한국어 뜻, 자연스러운 예문 즉시 생성 |
| `"어색하다 일본어로"` | 한국어 뜻 | 일상에서 가장 많이 쓰는 표현(`気まずい`, `ぎこちない`) 제안 |
| `"니가이 - 오늘 맥주 마시다 들음"` | 단어 + 상황 메모 | 단어 파싱과 동시에 사용자 맥락 메모를 카드에 함께 저장 |

#### 2) 텔레그램 인터랙션 플로우
- **명확한 입력**: 즉시 카드 초안 생성 후 DB 저장 → 미리보기 메시지와 함께 `[🔄 예문 재생성]` `[✏️ 수정]` `[🗑️ 삭제]` 버튼 표시.
- **모호하거나 여러 단어인 입력**: 임시 초안(`pending_drafts`) 저장 후 인라인 버튼으로 확인:
  - `[1. 苦い (쓰다) 저장]`
  - `[2. 苦手 (서투르다) 저장]`
  - `[📦 둘 다 저장]`
  - `[❌ 취소]`
- **중복 단어 감지**: 이미 내 단어장에 존재하는 표제어라면 새로 덮어쓰지 않고 기존 카드를 보여주며 `[메모/예문 추가]` 또는 `[다시 복습 큐에 넣기]` 옵션 제공.

#### 3) LLM Structured Output 스키마 (예시)
```json
{
  "is_ambiguous": true,
  "candidates": [
    {
      "word": "苦い",
      "reading": "にがい",
      "ruby_html": "<ruby>苦<rt>にが</rt></ruby>い",
      "pos": "い형용사",
      "meaning_ko": "쓰다 (맛이 쓰다, 경험이 쓰라리다)",
      "example_ja": "このコーヒーはちょっと苦いですね。",
      "example_ruby_html": "このコーヒーはちょっと<ruby>苦<rt>にが</rt></ruby>いですね。",
      "example_ko": "이 커피는 조금 쓰네요.",
      "nuance_note": "맛이 쓰다는 뜻 외에 '苦い経験(쓰라린 경험)'처럼도 자주 쓰임. '苦手(にがて, 서투름)'와 발음 주의."
    }
  ],
  "user_context": "맥주 마시다 들음"
}
```

---

### 3.2 학습 앱 (PWA — Anki 모티브)

#### 1) 간격 반복 알고리즘 (SRS)
- Anki 최신 표준 알고리즘인 **FSRS** (`ts-fsrs` 라이브러리) 채택.
- 복습 평가 4단계:
  - `다시 (Again)`: 바로 다시 출제 (단기 재학습)
  - `어려움 (Hard)`: 짧은 간격으로 재출제
  - `좋음 (Good)`: 표준 FSRS 간격 적용
  - `쉬움 (Easy)`: 간격 대폭 연장

#### 2) 플래시카드 UI/UX
- **앞면**:
  - 기본: 일본어 표제어(한자) 크게 표시 (설정에서 `한→일` 모드 전환 가능)
  - 후리가나 힌트 토글 버튼 (모르겠을 때만 살짝 확인)
- **뒷면 (탭/스페이스로 플립)**:
  - `<ruby>` 태그 기반 한자 + 후리가나
  - 한국어 뜻 & 품사 배지
  - 예문 (일본어 + 후리가나 + 한국어 해석)
  - **TTS 발음 재생** (단어 듣기 / 예문 듣기 — 1차: Web Speech API `ja-JP`, 2차: 고품질 TTS 옵션)
  - AI 뉘앙스 메모 & 내가 텔레그램에 남긴 **상황 메모**
- **조작성**: 모바일 터치 버튼 + 스와이프 제스처 + PC 키보드 단축키(`Space` 플립, `1~4` 평가).

#### 3) 데이터 자동 동기화
- 앱 실행(`visibilitychange` / 포커스 복귀) 시 자동으로 서버에서 새로 추가된 카드 및 복습 대상 카드를 페치.
- 상단 Pull-to-refresh 지원.
- (고도화 시) IndexedDB 로컬 캐싱으로 지하철 등 오프라인 환경에서도 복습 가능하고, 네트워크 복구 시 복습 결과를 일괄 동기화.

---

### 3.3 재설치 없는 자동 업데이트 전략 (PWA)

> **목표**: 코드를 수정하고 배포하면, 사용자는 별도 설치 파일이나 스토어 업데이트 없이 앱을 여는 것만으로 최신 기능/UI를 사용.

1. **배포 파이프라인**:
   - 코드 수정 → `git push` → Vercel 자동 빌드 및 배포 (약 1분 소요).
2. **Service Worker 업데이트 감지 (`Serwist`)**:
   - 앱 실행 또는 백그라운드에서 복귀할 때마다 브라우저가 `sw.js` 변경 여부를 자동 체크.
   - 새 버전이 감지되면 새 정적 자산(JS/CSS)을 백그라운드에서 다운로드.
3. **사용자 업데이트 적용 UX**:
   - **전략 A (학습 중이 아닐 때)**: 앱 진입 시 새 버전이 대기 중이면 즉시 `skipWaiting()` + 자동 리로드로 항상 최신 상태 유지.
   - **전략 B (학습 세션 도중일 때)**: 복습 흐름이 끊기지 않도록 하단에 토스트 배너 표시:
     > `"새로운 기능이 업데이트되었습니다." [지금 적용]`
   - 설정 화면에 현재 배포 버전(Git Commit SHA / 빌드 날짜) 및 `[업데이트 확인]` 버튼 제공.
4. **안전한 스키마 변경**:
   - DB 스키마 변경 시 하위 호환성(Expand & Contract 패턴)을 유지해 구버전 캐시 앱이 잠깐 통신하더라도 오류가 나지 않도록 설계.

---

## 4. 기술 스택 선정 (1인 개발 · 최소 비용 기준)

| 영역 | 기술 스택 | 선정 이유 |
| :--- | :--- | :--- |
| **Frontend / PWA** | Next.js (App Router, TypeScript), Tailwind CSS, Serwist | React 생태계, PWA 자동 업데이트 구축 용이, API Routes 통합 가능 |
| **Backend / API** | Next.js Route Handlers (Vercel Serverless) | 별도 백엔드 서버 관리 불필요, 텔레그램 Webhook 수신에 최적 |
| **Database** | Supabase (PostgreSQL) | 무료 티어 넉넉함, SQL/JSONB 지원, 추후 Realtime/Auth 확장 쉬움 |
| **SRS 엔진** | `ts-fsrs` | Anki 최신 FSRS 알고리즘의 TypeScript 공식 구현체 |
| **Telegram Bot** | Telegram Bot API (Webhook 방식) | 폴링 서버 불필요, 메시지 수신 시에만 서버리스 함수 실행 |
| **AI / LLM** | Gemini 2.5 Flash (또는 GPT-4o-mini) | 빠르고 저렴함, JSON Structured Output 및 일본어/한국어 처리 우수 |
| **Sheets 연동 (옵션)** | Google Sheets API v4 (Service Account) | 카드 생성 시 단방향 백업/열람용 시트에 자동 행 추가 |
| **스케줄링 (알림)** | Vercel Cron Jobs | 매일 지정 시간에 오늘 복습할 카드 개수를 텔레그램으로 알림 |

---

## 5. 데이터베이스 스키마 초안 (Supabase / PostgreSQL)

### 5.1 `cards` (단어 카드 + FSRS 상태)
```sql
create table cards (
  id uuid primary key default gen_random_uuid(),
  -- 단어 콘텐츠
  word text not null,                 -- 예: 苦い
  reading text not null,              -- 예: にがい
  ruby_html text not null,            -- 예: <ruby>苦<rt>にが</rt></ruby>い
  pos text,                           -- 품사
  meaning_ko text not null,           -- 한국어 뜻
  example_ja text,                    -- 일본어 예문
  example_ruby_html text,             -- 후리가나 포함 예문
  example_ko text,                    -- 예문 해석
  nuance_note text,                   -- AI 뉘앙스/혼동 어휘 메모
  user_context text,                  -- 사용자가 텔레그램에 남긴 상황 메모
  source_input text,                  -- 최초 텔레그램 원본 입력
  tags text[] default '{}',           -- 태그 (음식, 애니, 회화 등)

  -- FSRS 스케줄링 상태 (ts-fsrs Card 객체 매핑)
  state smallint not null default 0,  -- 0:New, 1:Learning, 2:Review, 3:Relearning
  due timestamptz not null default now(),
  stability double precision not null default 0,
  difficulty double precision not null default 0,
  elapsed_days integer not null default 0,
  scheduled_days integer not null default 0,
  reps integer not null default 0,
  lapses integer not null default 0,
  last_review timestamptz,

  -- 메타데이터
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_cards_due on cards (due) where is_archived = false;
create index idx_cards_word on cards (word);
```

### 5.2 `review_logs` (복습 이력 & 통계용)
```sql
create table review_logs (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references cards(id) on delete cascade,
  rating smallint not null,           -- 1:Again, 2:Hard, 3:Good, 4:Easy
  state smallint not null,
  elapsed_days integer not null,
  scheduled_days integer not null,
  reviewed_at timestamptz not null default now()
);
```

### 5.3 `pending_drafts` (텔레그램 인라인 버튼 대기용)
```sql
create table pending_drafts (
  id uuid primary key default gen_random_uuid(),
  telegram_chat_id bigint not null,
  telegram_message_id bigint,
  source_input text not null,
  candidates jsonb not null,          -- LLM이 생성한 후보 카드 배열
  user_context text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);
```

---

## 6. PWA 화면 구성 (IA)

| 경로 | 화면명 | 주요 기능 |
| :--- | :--- | :--- |
| `/` | **홈 (대시보드)** | 오늘 복습할 카드 수, 신규 카드 수, 연속 학습일(Streak), `[복습 시작]` 메인 CTA, 최근 텔레그램으로 추가된 단어 미리보기 |
| `/study` | **플래시카드 학습** | 카드 앞/뒤 플립, 후리가나 토글, TTS 듣기, `Again / Hard / Good / Easy` 평가, 남은 카드 프로그레스 바, 세션 완료 요약 |
| `/cards` | **전체 단어장** | 검색(한자/히라가나/한국어 뜻), 상태별 필터(신규/학습중/복습중), 카드 직접 추가·수정·삭제 |
| `/settings` | **설정 & 업데이트** | 하루 신규 카드 제한 수, 학습 방향(`일→한` / `한→일`), TTS 속도, 구글 시트 연동 상태, **현재 앱 버전 & 수동 업데이트 확인** |

---

## 7. 단계별 개발 로드맵

### Phase 0: 환경 세팅 (0.5일)
- [ ] Next.js (TypeScript + Tailwind CSS) 프로젝트 초기화
- [ ] Supabase 프로젝트 생성 및 테이블/인덱스 SQL 적용
- [ ] Telegram `@BotFather`에서 봇 생성 및 토큰 발급
- [ ] Vercel 연동 및 환경변수 설정 (`TELEGRAM_BOT_TOKEN`, `TELEGRAM_ALLOWED_CHAT_ID`, `TELEGRAM_WEBHOOK_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `LLM_API_KEY`)

### Phase 1: MVP — 텔레그램 수집 파이프라인 (1~2일)
- [ ] `/api/telegram/webhook` 엔드포인트 구현 (보안 토큰 & 내 `chat_id` 검증)
- [ ] LLM 프롬프트 및 Structured Output 스키마 구현 (모호한 한국어 발음 해석 테스트 포함)
- [ ] 명확한 입력 → 즉시 저장 / 모호한 입력 → `pending_drafts` + 인라인 버튼(`callback_query`) 처리
- [ ] 중복 단어 체크 로직 구현
- [ ] *(옵션)* Google Sheets API 연동 모듈 추가 (카드 저장 시 비동기 append)

### Phase 2: MVP — PWA 학습 앱 & 자동 업데이트 (2~3일)
- [ ] 홈 대시보드 (`/`) 및 오늘의 복습 큐 조회 API 구현
- [ ] `ts-fsrs` 기반 플래시카드 학습 화면 (`/study`) 및 복습 결과 저장 API 구현
- [ ] `<ruby>` 후리가나 렌더링 및 토글, 기본 Web Speech API TTS 적용
- [ ] `manifest.json`, 앱 아이콘, `Serwist` Service Worker 설정 (iOS/Android 홈 화면 추가 테스트)
- [ ] **자동 업데이트 메커니즘 구현** (신규 배포 감지 → 배너/자동 리로드 검증)

### Phase 3: 실사용 편의성 고도화 (1~2일)
- [ ] 전체 단어장 검색/필터 및 카드 인라인 편집/삭제 (`/cards`)
- [ ] 설정 페이지 (`/settings`: 일일 한도, 학습 모드, 앱 버전 표시)
- [ ] 개인용 접근 보호 (PIN 또는 간단한 로그인)
- [ ] Vercel Cron 기반 텔레그램 데일리 복습 리마인더 (`"오늘 복습할 카드 8장 있어요 👉 [앱 열기]"`)

### Phase 4: 확장 기능 (추후 선택)
- [ ] 텔레그램 **사진(간판/메뉴판/만화)** 및 **음성 메시지** 입력 지원 (멀티모달 LLM)
- [ ] 헷갈리는 단어 묶음 비교 카드 (예: `苦い` vs `苦手` 자동 연결)
- [ ] IndexedDB 기반 완전 오프라인 복습 & 온라인 복귀 시 자동 동기화
- [ ] 학습 통계 대시보드 (일별 복습 히트맵, 기억 유지율)

---

## 8. 보안 및 운영 체크리스트

- **텔레그램 봇 사유화**: Webhook 수신 시 `X-Telegram-Bot-Api-Secret-Token` 헤더 검증 + 허용된 본인 `chat_id` 외 모든 메시지 무시 (LLM API 비용 악용 방지).
- **PWA 인증**: 개인용 프로젝트이므로 1단계에서는 환경변수 기반 PIN(HttpOnly 쿠키 세션)으로 빠르게 잠그고, 추후 필요 시 Supabase Auth로 전환.
- **비용 제어**:
  - Gemini Flash / GPT-4o-mini 사용 시 월 500개 단어 생성 기준 약 \$1 미만.
  - Vercel / Supabase 모두 개인 사용량 기준 무료 티어로 충분히 운영 가능.
- **장애 대응**: Google Sheets 연동 실패가 메인 카드 저장을 막지 않도록 try-catch로 격리(비동기 후처리).

---

## 9. 개발 시작 전 준비물

1. **Telegram**: `@BotFather` → `/newbot`으로 봇 생성 및 토큰 확보, 본인 `chat_id` 확인 (`@userinfobot` 등)
2. **Supabase**: 무료 계정 생성 및 프로젝트 생성
3. **LLM API Key**: Google AI Studio (Gemini) 또는 OpenAI API 키
4. **Vercel**: GitHub 저장소 연결
5. *(옵션)* **Google Sheets**: Google Cloud Console에서 Sheets API 활성화, Service Account 키 발급 및 대상 스프레드시트 공유
