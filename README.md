# 사람만 (SaramMan) — 사람만 글을 쓸 수 있는 커뮤니티 MVP

기기 **Passkey 인증**, **복붙·드래그 차단**, **타이핑 리듬 분석(Human Score)**으로
사람이 직접 타이핑한 글만 올라오는 익명 커뮤니티의 브라우저 데모입니다.

빌드 도구 없이 `index.html` + `styles.css` + `app.js` 세 파일로 동작하며, 어떤 정적 호스팅(Vercel·Netlify·GitHub Pages·S3)에도 그대로 올릴 수 있습니다.
모든 데이터는 이 브라우저의 `localStorage`(`saramman:v1`)에만 저장되고, 서버로 전송되는 정보는 없습니다.

## 화면

| 해시 경로 | 내용 |
| --- | --- |
| `#gate` | **휴먼 인증 게이트** — ① WebAuthn/Passkey 실제 호출(미지원·거부 시 안내 후 **데모 인증 모드**로 명확히 구분) → ② 슬라이드 사람 확인(드래그/키보드) → ③ 익명 배지 `휴먼 #XXXX` · 인증 방식 · 인증 시각 발급·저장 |
| `#feed` | **휴먼 피드** — 예시 글 6개(모두 `예시 글` 배지) + 내 글, 카테고리 필터(전체/자유/일상/고민/아이디어), 정렬(최신순/공감순/휴먼점수순), 공감, 댓글, 작성 인증 리포트 펼치기, AI 의심 신고(사유 선택 모달 · 누적 표시) |
| `#write` | **안티-AI 에디터** — `paste` / `drop` / `beforeinput(insertFromPaste)` / `Ctrl·⌘+V` 차단 + 토스트 · 차단 횟수, 실시간 Human Score(리듬 40 · 시간 20 · 수정 15 · 입력 밀도 25), 조건 미달 시 게시 버튼 비활성 + 사유 목록, 게시 전 재확인 토글 |
| `#about` | **인증 구조 안내** — MVP가 구현한 것, 솔직한 한계, 실서비스 전환 3스택(① PASS/토스·카카오 또는 World ID, ② Cloudflare Turnstile, ③ Supabase + 서버측 타이핑 로그 검증), MVP vs 실서비스 비교, 데모 데이터 초기화 |

## Human Score 계산식 (브라우저 계산 · 참고 지표)

| 항목 | 배점 | 규칙 |
| --- | --- | --- |
| 리듬 자연도 | 40 | 키 입력 간격(15ms~1.5s)의 변동계수 `CV = σ/μ`. `CV<0.06` 4점 · `<0.10` 14 · `<0.16` 26 · `<0.22` 34 · `≤1.0` 40 · `>1.0` 28. 간격 8개 미만이면 0 |
| 작성 시간 | 20 | 첫 키 입력 후 2초→20초에 걸쳐 0→20점 |
| 수정 신호 | 15 | 백스페이스 0회 3 · 1회 8 · 2~3회 12 · 4~10회 15 · 11회 이상 12 |
| 입력 밀도 | 25 | (키 입력 ÷ 글자 수) 비율 0.85 이상 25점, 0.6~0.85 구간 10~25, 0.3~0.6 구간 0~10. 키 25회 미만은 비례 감점 |

**게시 조건**: 휴먼 인증 완료 · 제목 2자 이상 · 본문 80자 이상 · 작성 15초 이상 · 키 입력 30회 이상 · **Human Score 60점 이상** · 입력 속도 900자/분 이하.
조건을 충족하지 못하면 게시 버튼이 비활성화되고, 부족한 항목이 사유로 표시됩니다.

## 솔직한 한계

- 모든 검증이 브라우저에서 실행되므로 개발자 도구로 우회할 수 있습니다. **100% AI 차단은 불가능**합니다.
- 사람이 인증한 뒤 대필·복사한 글은 사람 신호로 보입니다.
- 서버·본인확인이 없어 1인 1계정 강제는 불가하며, Passkey는 "기기 소유자" 증명일 뿐 "사람" 증명이 아닙니다.
- 데모 인증 모드는 실제 본인확인(PASS 등)이 아닌 체험용입니다. 인증 정보는 이 기기의 `localStorage`에만 저장됩니다.

실서비스 전환 시에는 ① PASS/토스·카카오 본인확인 또는 World ID, ② Cloudflare Turnstile, ③ Supabase(Auth·Postgres·Edge Function) + 서버측 타이핑 로그 검증을 함께 붙이는 것을 전제로 설계했습니다.

## 로컬 실행

```bash
cd projects/human-only
python3 -m http.server 8000
# http://localhost:8000
```

## QA (Playwright)

```bash
cd /workspace
LD_LIBRARY_PATH=/workspace/.libs/usr/lib/x86_64-linux-gnu python3 projects/human-only/qa_local.py
```

- 로컬 HTTP 서버를 띄워 헤드리스 Chromium으로 데스크톱(1280px)과 모바일(390px)을 검증합니다.
- 결과: `downloads/human-only/qa_report.json`, 스크린샷: `downloads/human-only/*.png`

## 배포 (Vercel)

1. https://vercel.com/new → **Import Git Repository** → 이 저장소 선택
2. Framework Preset: **Other**, Build Command 비움, Output Directory 비움(루트)
3. Deploy — `index.html`이 그대로 서빙됩니다 (`vercel.json`에 정적 헤더·cleanUrls 설정 포함).

## 파일

- `index.html` — 셸(상단 바·본문·토스트·모달 컨테이너)
- `styles.css` — 오프화이트 + 딥 그린 테마, 1280px/390px 반응형
- `app.js` — 라우팅, 인증 게이트(WebAuthn), 안티-AI 에디터, 피드, Human Score
- `vercel.json` — 정적 배포 설정
- `qa_local.py` — Playwright 로컬 QA 스크립트
