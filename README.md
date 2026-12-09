# 🇯🇵 일상 일본어 (My JP Anki)

텔레그램으로 일상 속 궁금한 일본어 표현을 던지면 AI(Gemini)가 한자·후리가나·뜻·예문 카드로 만들어주고, PWA 앱에서 FSRS 망각 곡선 알고리즘으로 복습하는 개인 일본어 단어장입니다.

## 주요 기능
- **텔레그램 초저마찰 수집**: 한국어 발음(`"니가이? 니갓떼이루?"`), 일본어 원문, 한국어 뜻, 상황 메모(`"니가이 - 맥주 마시다 들음"`) 지원
- **애매한 입력 후보 선택**: 혼동되는 발음/표현은 텔레그램 인라인 버튼으로 원하는 것만 골라 저장
- **Anki 모티브 FSRS 복습**: `ts-fsrs` 간격 반복 스케줄링, `<ruby>` 후리가나 힌트 토글, 일본어 TTS 발음 재생
- **재설치 없는 PWA 자동 업데이트**: 코드 수정 후 `git push` → Vercel 배포 → 앱 실행 시 새 버전 자동 감지 및 적용

---

## 배포 & 초기 설정 순서

### 1. Supabase 테이블 생성
1. [Supabase Dashboard](https://supabase.com/dashboard) → 본인 프로젝트 → **SQL Editor**
2. `supabase/schema.sql` 전체 내용을 복사해 붙여넣고 **Run** 클릭

### 2. GitHub 저장소 생성 및 푸시
```bash
git init
git add .
git commit -m "feat: initial Telegram + PWA JP Anki app"
git branch -M main
git remote add origin https://github.com/<내아이디>/<레포이름>.git
git push -u origin main
```
> `.env.local`은 `.gitignore`에 포함되어 있어 절대 커밋되지 않습니다.

### 3. Vercel 배포 및 환경변수 설정
Vercel에서 방금 만든 GitHub 저장소를 Import하고 **Environment Variables**에 아래 값을 입력합니다.

| 변수명 | 설명 |
| :--- | :--- |
| `TELEGRAM_BOT_TOKEN` | `@BotFather`에서 받은 봇 토큰 |
| `TELEGRAM_WEBHOOK_SECRET` | 임의의 시크릿 문자열 (예: `jp-anki-secret-2026`) |
| `TELEGRAM_ALLOWED_CHAT_ID` | *(4단계에서 `/id`로 확인 후 입력)* 본인 텔레그램 채팅 ID |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 프로젝트 URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase Publishable Key (`sb_publishable_...`) |
| `SUPABASE_SERVICE_ROLE_KEY` | *(권장)* Supabase Secret Key (`sb_secret_...`) |
| `GEMINI_API_KEY` | Google AI Studio API 키 |
| `GEMINI_MODEL` | `gemini-2.5-flash` |
| `NEXT_PUBLIC_APP_URL` | 배포된 Vercel URL (예: `https://my-jp-anki.vercel.app`) |
| `APP_PIN` | *(선택)* 앱 접속 시 잠금 PIN (예: `1234`, 비우면 바로 열림) |

### 4. 텔레그램 Webhook 등록
Vercel 배포가 끝나고 HTTPS 주소를 받으면 로컬 터미널에서 한 번만 실행합니다:
```bash
node scripts/set-webhook.mjs https://배포된-주소.vercel.app
```
그다음 텔레그램 봇에게 `/id`를 보내 본인 `chat_id`를 확인하고, Vercel의 `TELEGRAM_ALLOWED_CHAT_ID`에 입력 후 재배포하면 본인만 봇을 쓸 수 있게 잠깁니다.

### 5. 휴대폰에 PWA 설치
- **iOS (Safari)**: 배포된 URL 접속 → 공유 버튼 → **홈 화면에 추가**
- **Android (Chrome)**: 배포된 URL 접속 → 우측 상단 메뉴 → **앱 설치**

앞으로 기능을 수정해 `git push`만 하면, 휴대폰 앱을 다시 설치하지 않아도 앱을 열 때 자동으로 최신 버전으로 업데이트됩니다.
