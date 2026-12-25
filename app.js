/* 사람만 (SaramMan) — 사람만 글을 쓸 수 있는 커뮤니티 MVP
 * 빌드 도구 없는 순수 정적 SPA. 모든 데이터는 브라우저 localStorage에만 저장됩니다.
 */
(() => {
  'use strict';

  /* ============================================================
   * 상수
   * ============================================================ */
  const STORE_KEY = 'saramman:v1';
  const CATS = [
    { id: 'free', label: '자유', emoji: '💬' },
    { id: 'daily', label: '일상', emoji: '☕' },
    { id: 'worry', label: '고민', emoji: '🌧️' },
    { id: 'idea', label: '아이디어', emoji: '💡' },
  ];
  const CAT_MAP = Object.fromEntries(CATS.map((c) => [c.id, c]));
  const LIMITS = { titleMin: 2, titleMax: 60, bodyMin: 80, bodyMax: 2000, minDwellMs: 15000, minKeys: 30, minScore: 60, maxCpm: 900 };
  const REPORT_REASONS = [
    { id: 'r_mech', label: '기계적으로 정리된 문체예요' },
    { id: 'r_paste', label: '복붙한 흔적이 의심돼요' },
    { id: 'r_list', label: '맥락 없이 나열된 느낌이에요' },
    { id: 'r_rhythm', label: '타이핑 리듬이 부자연스러워요' },
  ];
  const REASON_MAP = Object.fromEntries(REPORT_REASONS.map((r) => [r.id, r]));
  const VIEWS = ['gate', 'feed', 'write', 'about'];

  /* ============================================================
   * 예시 글 (시드) — 모두 "예시 글" 배지로 표기
   * ============================================================ */
  const SEED_POSTS = [
    {
      id: 'seed-1', cat: 'daily', humanId: '7C2E', hoursAgo: 2, baseLikes: 18, method: 'passkey',
      title: '퇴근길에 편의점 알바생한테 커피 얻어먹은 썰',
      body: '야근하고 밤 11시 넘어서 집 가는데 편의점 앞에서 알바생 분이 "오늘 추운데 따뜻한 거 한 잔 하세요" 하시면서 커피를 주시는 거예요. 순간 반사적으로 "괜찮아요"부터 나왔는데 진짜 피곤했던 날이라 결국 받았어요. 천 원짜리 캔커피였는데 이상하게 그날 밤잠이 잘 오더라고요. 다음 날 가서 뭐라도 사 드리려고 갔더니 다른 알바생이더라구요 ㅋㅋㅋ',
      breakdown: { rhythm: 40, time: 20, edit: 12, density: 22 },
      report: { dwellSec: 118, keys: 267, backspaces: 2, pasteBlocked: 0, rhythmCv: 0.38 },
      seedReports: [],
      comments: [
        { humanId: '1C7D', method: 'passkey', text: '저도 그 편의점 종종 가는데 사장님이 혼자 하시는 거 같아요 ㅎㅎ', minutesAfter: 40, score: 88 },
      ],
    },
    {
      id: 'seed-2', cat: 'worry', humanId: 'B31A', hoursAgo: 5, baseLikes: 27, method: 'passkey',
      title: '서른 중반에 이직 고민 진짜 힘드네요',
      body: '지금 회사에서 5년째 일하고 있는데 이대로 있어도 되는 건지 매일 밤 고민이에요. 연봉은 그럭저럭인데 성장이 멈춘 느낌이고, 요즘 시장에서는 제 경력이 어디까지 통할지 감이 안 잡혀요. 이직 준비를 시작하면 퇴근 후에 시간을 내야 하는데 그게 제일 막막합니다. 비슷하게 겪어 보신 분들은 언제 결단 내리셨나요.',
      breakdown: { rhythm: 40, time: 20, edit: 8, density: 21 },
      report: { dwellSec: 142, keys: 312, backspaces: 1, pasteBlocked: 0, rhythmCv: 0.41 },
      seedReports: [],
      comments: [
        { humanId: '86E1', method: 'passkey', text: '이직은 항상 어렵죠. 준비 잘 하시고 좋은 결과 있으시길 바라요!', minutesAfter: 75, score: 91 },
      ],
    },
    {
      id: 'seed-3', cat: 'idea', humanId: '4D9F', hoursAgo: 9, baseLikes: 14, method: 'passkey',
      title: "주말에 서울숲에서 하는 '조용한 독서 모임' 만들어봤어요",
      body: '말 많이 안 해도 되는 독서 모임이 없을까 찾다가 그냥 만들었어요. 토요일 오후 2시에 서울숲 벤치 근처에서 각자 책 들고 와서 한 시간 읽고, 끝나면 10분만 인상 깊었던 문장 하나씩만 나누는 방식이에요. 지난주에 처음 했는데 세 분 오셔서 생각보다 훨씬 편안했어요. 다음 주에도 열어 둘게요.',
      breakdown: { rhythm: 40, time: 19, edit: 12, density: 21 },
      report: { dwellSec: 156, keys: 298, backspaces: 3, pasteBlocked: 0, rhythmCv: 0.33 },
      seedReports: [],
      comments: [],
    },
    {
      id: 'seed-4', cat: 'free', humanId: 'E052', hoursAgo: 26, baseLikes: 9, method: 'demo',
      title: '오늘 점심 김치찌개 맛집 발견 ㅋㅋ',
      body: '회사 근처 골목에 있는 작은 식당인데 점심특선 김치찌개가 팔천 원이에요. 돼지고기가 진짜 큼직하게 들어 있고 국물이 꽤 진해서 밥 두 공기 먹었습니다. 사장님도 친절하시고 반찬도 네 가지나 나와요. 웨이팅은 없는데 12시 넘으면 자리가 거의 찹니다. 근처 직장인 분들 가 보세요.',
      breakdown: { rhythm: 32, time: 17, edit: 12, density: 24 },
      report: { dwellSec: 63, keys: 196, backspaces: 2, pasteBlocked: 0, rhythmCv: 0.21 },
      seedReports: [],
      comments: [],
    },
    {
      id: 'seed-5', cat: 'free', humanId: '90AC', hoursAgo: 30, baseLikes: 3, method: 'demo',
      title: '최근 유행하는 앱들 한 번에 정리해드립니다',
      body: '최근 화제가 되는 앱들을 정리해 드립니다.\n1. 첫 번째 앱은 일정 관리와 할 일 추적을 통합한 서비스입니다.\n2. 두 번째 앱은 짧은 영상 기반의 학습 콘텐츠를 제공합니다.\n3. 세 번째 앱은 AI를 활용한 문서 요약 기능을 제공합니다.\n결론적으로 세 가지 앱 모두 생산성 향상에 도움이 되는 도구입니다. 여러분의 업무 효율 향상을 위해 참고하시기 바랍니다.',
      breakdown: { rhythm: 4, time: 20, edit: 3, density: 25 },
      report: { dwellSec: 74, keys: 214, backspaces: 0, pasteBlocked: 2, rhythmCv: 0.05 },
      seedReports: ['r_mech', 'r_list'],
      comments: [
        { humanId: '3B4A', method: 'demo', text: '이 글 도입부가 너무 교과서 같아요 ㅋㅋ', minutesAfter: 20, score: 86 },
      ],
    },
    {
      id: 'seed-6', cat: 'worry', humanId: '2F6B', hoursAgo: 52, baseLikes: 22, method: 'passkey',
      title: '첫 아이 낳고 석 달, 수면 부족이 이렇게 힘든 줄 몰랐어요',
      body: '아기가 태어난 지 이제 세 달이 됐는데 밤에 두세 시간씩 깨는 게 반복되니까 낮에도 머리가 멍하네요. 아내는 저보다 더 힘든데 티를 안 내려고 해서 그게 더 마음이 아파요. 요즘은 주말에 번갈아 자는 방식으로 버티고 있어요. 다들 수면 부족은 언제쯤 나아지셨나요.',
      breakdown: { rhythm: 40, time: 20, edit: 12, density: 19 },
      report: { dwellSec: 173, keys: 329, backspaces: 4, pasteBlocked: 0, rhythmCv: 0.36 },
      seedReports: [],
      comments: [],
    },
  ];

  /* ============================================================
   * 저장소 (localStorage)
   * ============================================================ */
  function defaultDb() {
    return { version: 1, user: null, myPosts: [], likes: {}, reports: {}, comments: {} };
  }
  function loadDb() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return defaultDb();
      const p = JSON.parse(raw);
      if (!p || typeof p !== 'object') return defaultDb();
      return {
        version: 1,
        user: p.user && p.user.verified && p.user.humanId ? p.user : null,
        myPosts: Array.isArray(p.myPosts) ? p.myPosts : [],
        likes: p.likes && typeof p.likes === 'object' ? p.likes : {},
        reports: p.reports && typeof p.reports === 'object' ? p.reports : {},
        comments: p.comments && typeof p.comments === 'object' ? p.comments : {},
      };
    } catch {
      return defaultDb();
    }
  }
  function saveDb() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(db));
    } catch {
      /* 저장소가 막힌 환경(사파리 프라이빗 등)에서는 세션 동안만 유지 */
    }
  }
  let db = loadDb();

  /* ============================================================
   * UI 상태
   * ============================================================ */
  const NOW0 = Date.now();
  const ui = {
    view: 'gate',
    filter: 'all',
    sort: 'new',
    openReports: new Set(),
    openComments: new Set(),
    commentDrafts: {},
    composer: null,
    gate: null,
    tick: null,
    confirmAction: null,
    modalOpener: null,
  };

  /* ============================================================
   * 유틸
   * ============================================================ */
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function cssEsc(s) {
    return window.CSS && CSS.escape ? CSS.escape(String(s)) : String(s).replace(/["\\]/g, '\\$&');
  }
  function fmtRelative(ts) {
    const diff = Math.max(0, Date.now() - ts);
    const min = Math.floor(diff / 60000);
    if (min < 1) return '방금 전';
    if (min < 60) return `${min}분 전`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr}시간 전`;
    const day = Math.floor(hr / 24);
    if (day < 7) return `${day}일 전`;
    return fmtDate(ts);
  }
  function fmtDate(ts) {
    const d = new Date(ts);
    return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`;
  }
  function fmtDateTime(ts) {
    const d = new Date(ts);
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}. ${p(d.getMonth() + 1)}. ${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }
  function fmtDuration(ms) {
    const s = Math.max(0, Math.round(ms / 1000));
    if (s < 60) return `${s}초`;
    const m = Math.floor(s / 60);
    const r = s % 60;
    if (m >= 60) return `${Math.floor(m / 60)}시간 ${m % 60}분`;
    return r ? `${m}분 ${r}초` : `${m}분`;
  }
  function humanBadge(id) {
    return `휴먼 #${id}`;
  }
  function hueOf(humanId) {
    const n = parseInt(String(humanId).replace(/[^0-9a-fA-F]/g, ''), 16) || 0;
    return n % 360;
  }
  function randHex(bytes) {
    const a = new Uint8Array(bytes);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(a);
    else for (let i = 0; i < bytes; i++) a[i] = Math.floor(Math.random() * 256);
    return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  function makeHumanId() {
    return randHex(2).toUpperCase();
  }
  function makeId(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${randHex(2)}`;
  }

  /* ============================================================
   * Human Score — 타이핑 리듬 분석
   *   리듬 자연도 40 + 작성 시간 20 + 수정 신호 15 + 입력 밀도 25 = 100
   * ============================================================ */
  function newTypingState() {
    return { startedAt: null, lastKeyAt: null, intervals: [], keys: 0, backspaces: 0, pastesBlocked: 0, dropsBlocked: 0 };
  }
  function typingOnKeyDown(ts, key, st) {
    if (!st.startedAt) st.startedAt = ts;
    if (st.lastKeyAt != null) {
      const dt = ts - st.lastKeyAt;
      if (dt >= 15 && dt <= 1500) st.intervals.push(dt);
    }
    st.lastKeyAt = ts;
    st.keys += 1;
    if (key === 'Backspace' || key === 'Delete') st.backspaces += 1;
  }
  function computeScore(st, chars, now) {
    const t = st.startedAt ? Math.max(0, now - st.startedAt) : 0;
    const iv = st.intervals;
    let cv = null;
    let rhythm = 0;
    if (iv.length >= 8) {
      const mean = iv.reduce((a, b) => a + b, 0) / iv.length;
      const variance = iv.reduce((a, b) => a + (b - mean) * (b - mean), 0) / iv.length;
      cv = mean > 0 ? Math.sqrt(variance) / mean : 0;
      if (cv < 0.06) rhythm = 4; // 기계적으로 일정한 간격
      else if (cv < 0.1) rhythm = 14;
      else if (cv < 0.16) rhythm = 26;
      else if (cv < 0.22) rhythm = 34;
      else if (cv <= 1.0) rhythm = 40; // 사람다운 자연스러운 변동
      else rhythm = 28; // 지나치게 불규칙
    } else if (iv.length >= 3) {
      rhythm = 6;
    }
    const timeScore = chars > 0 && st.startedAt ? 20 * clamp((t - 2000) / 18000, 0, 1) : 0;
    let edit = 0;
    if (chars > 0) {
      const b = st.backspaces;
      edit = b === 0 ? 3 : b === 1 ? 8 : b <= 3 ? 12 : b <= 10 ? 15 : 12;
    }
    let density = 0;
    if (chars > 0 && st.keys > 0) {
      const ratio = st.keys / chars;
      let base = 0;
      if (ratio >= 0.85) base = 25;
      else if (ratio >= 0.6) base = 10 + ((ratio - 0.6) / 0.25) * 15;
      else if (ratio >= 0.3) base = ((ratio - 0.3) / 0.3) * 10;
      density = base * Math.min(1, st.keys / 25);
    }
    const cpm = t > 0 && chars > 0 ? chars / (t / 60000) : 0;
    const parts = { rhythm: Math.round(rhythm), time: Math.round(timeScore), edit: Math.round(edit), density: Math.round(density) };
    const total = clamp(parts.rhythm + parts.time + parts.edit + parts.density, 0, 100);
    return { total, parts, cv, t, cpm };
  }

  function publishChecks(d) {
    const now = Date.now();
    const title = d.title.trim();
    const bodyLen = d.body.trim().length;
    const chars = d.title.length + d.body.length;
    const sc = computeScore(d.typing, chars, now);
    const reasons = [];
    if (title.length < LIMITS.titleMin) reasons.push('제목을 2자 이상 입력해 주세요.');
    if (bodyLen < LIMITS.bodyMin) reasons.push(`본문을 ${LIMITS.bodyMin}자 이상 입력해 주세요. (현재 ${bodyLen}자)`);
    if (sc.t < LIMITS.minDwellMs) reasons.push(`15초 이상 직접 타이핑해 주세요. (현재 ${Math.floor(sc.t / 1000)}초)`);
    if (d.typing.keys < LIMITS.minKeys) reasons.push(`키 입력이 부족해요. (${d.typing.keys} / ${LIMITS.minKeys}회)`);
    if (sc.total < LIMITS.minScore) reasons.push(`Human Score가 ${LIMITS.minScore}점 이상이어야 해요. (현재 ${sc.total}점)`);
    if (bodyLen >= 20 && sc.cpm > LIMITS.maxCpm) reasons.push(`입력 속도가 비정상적으로 빨라요. (${Math.round(sc.cpm)}자/분)`);
    return { ok: reasons.length === 0, reasons, sc, bodyLen };
  }

  /* ============================================================
   * 글 / 댓글 데이터
   * ============================================================ */
  function buildSeedPosts() {
    return SEED_POSTS.map((s) => {
      const createdAt = NOW0 - s.hoursAgo * 3600e3;
      const comments = (s.comments || []).map((c, i) => ({
        id: `sc-${s.id}-${i}`,
        humanId: c.humanId,
        method: c.method,
        text: c.text,
        score: c.score,
        at: createdAt + (c.minutesAfter || 30) * 60000,
        seed: true,
      }));
      const score = s.breakdown.rhythm + s.breakdown.time + s.breakdown.edit + s.breakdown.density;
      return {
        id: s.id,
        cat: s.cat,
        title: s.title,
        body: s.body,
        humanId: s.humanId,
        method: s.method,
        verifiedAt: createdAt - 25 * 60000,
        createdAt,
        baseLikes: s.baseLikes,
        seed: true,
        mine: false,
        score,
        breakdown: s.breakdown,
        report: {
          ...s.report,
          chars: s.body.length,
          cpm: Math.round(s.body.length / (s.report.dwellSec / 60)),
        },
        seedReports: s.seedReports || [],
        seedComments: comments,
      };
    });
  }
  function allPosts() {
    const mine = db.myPosts.map((p) => ({ ...p, seed: false, mine: true, baseLikes: 0, seedReports: [], seedComments: [] }));
    return [...mine, ...buildSeedPosts()];
  }
  function findPost(pid) {
    return allPosts().find((p) => p.id === pid) || null;
  }
  function getComments(p) {
    const base = p.seedComments || [];
    const mine = db.comments[p.id] || [];
    return [...base, ...mine].sort((a, b) => a.at - b.at);
  }
  function likesOf(p) {
    return (p.baseLikes || 0) + (db.likes[p.id] ? 1 : 0);
  }
  function reportCountOf(p) {
    return (p.seedReports ? p.seedReports.length : 0) + (db.reports[p.id] ? 1 : 0);
  }
  function visiblePosts() {
    let posts = allPosts();
    if (ui.filter !== 'all') posts = posts.filter((p) => p.cat === ui.filter);
    if (ui.sort === 'new') posts.sort((a, b) => b.createdAt - a.createdAt);
    else if (ui.sort === 'likes') posts.sort((a, b) => likesOf(b) - likesOf(a) || b.createdAt - a.createdAt);
    else posts.sort((a, b) => b.score - a.score || b.createdAt - a.createdAt);
    return posts;
  }

  /* ============================================================
   * 라우팅 / 렌더
   * ============================================================ */
  const TITLES = {
    gate: '휴먼 인증 · 사람만',
    feed: '휴먼 피드 · 사람만',
    write: '글쓰기 · 사람만',
    about: '인증 구조 안내 · 사람만',
  };
  function viewFromHash() {
    const h = (location.hash || '').replace(/^#\/?/, '');
    return VIEWS.includes(h) ? h : null;
  }
  function applyRoute() {
    let v = viewFromHash();
    if (!db.user && (v === 'feed' || v === 'write')) v = 'gate';
    if (db.user && v === 'gate') v = 'feed';
    if (!v) v = db.user ? 'feed' : 'gate';
    ui.view = v;
    if (location.hash !== '#' + v) history.replaceState(null, '', '#' + v);
    render();
  }
  function navigate(view) {
    if (!db.user && (view === 'feed' || view === 'write')) {
      showToast('휴먼 인증을 먼저 완료해 주세요.', 'info');
      view = 'gate';
    }
    if (db.user && view === 'gate') view = 'feed';
    if (location.hash === '#' + view) applyRoute();
    else location.hash = view;
  }
  function render() {
    if (ui.tick) { clearInterval(ui.tick); ui.tick = null; }
    if (ui.view !== 'gate') ui.gate = null;
    if (ui.view !== 'write') ui.composer = null;
    renderHeader();
    const main = $('main');
    if (ui.view === 'gate') renderGate(main);
    else if (ui.view === 'feed') renderFeed(main);
    else if (ui.view === 'write') renderComposer(main);
    else renderAbout(main);
    document.title = TITLES[ui.view] || '사람만';
    try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch { window.scrollTo(0, 0); }
  }

  function logoSvg() {
    return `<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="9" fill="currentColor"/>
      <path d="M8.5 18.4c0-4.4 3.4-8 7.5-8s7.5 3.4 7.5 8c0 2.5-.5 4.8-1.4 7M12.2 18.8c0-2.4 1.8-4.4 3.8-4.4s3.8 2 3.8 4.4c0 2.4-.5 4.6-1.2 6.6M15.3 19.4c0-.7.6-1.3 1.3-1.3s1.3.6 1.3 1.3c0 2.5.5 4.7 1.2 6.5M10.4 22.4c.8 1.6 1.8 3 2.9 4.1" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/>
    </svg>`;
  }

  function renderHeader() {
    const el = $('topbar');
    const active = ui.view;
    const user = db.user;
    const userHtml = user
      ? `<button class="human-chip" type="button" data-action="open-user" aria-label="내 인증 정보 보기 (${esc(humanBadge(user.humanId))}, ${user.method === 'passkey' ? 'Passkey 인증' : '데모 인증'})">
           <span class="human-chip__dot" aria-hidden="true"></span>
           <span class="human-chip__id">${esc(humanBadge(user.humanId))}</span>
           <span class="human-chip__method">${user.method === 'passkey' ? 'Passkey' : '데모'}</span>
         </button>`
      : `<button class="btn btn--primary btn--sm" type="button" data-nav="gate">휴먼 인증</button>`;
    el.innerHTML = `
      <div class="topbar__inner">
        <button class="brand" type="button" data-nav="${user ? 'feed' : 'gate'}" aria-label="사람만 홈으로">
          <span class="brand__mark" aria-hidden="true">${logoSvg()}</span>
          <span class="brand__name">사람만</span>
          <span class="brand__sub">SaramMan</span>
        </button>
        <nav class="nav" aria-label="주 메뉴">
          <button class="nav__btn ${active === 'feed' ? 'is-active' : ''}" type="button" data-nav="feed" ${active === 'feed' ? 'aria-current="page"' : ''}>피드</button>
          <button class="nav__btn ${active === 'write' ? 'is-active' : ''}" type="button" data-nav="write" ${active === 'write' ? 'aria-current="page"' : ''}>글쓰기</button>
          <button class="nav__btn ${active === 'about' ? 'is-active' : ''}" type="button" data-nav="about" ${active === 'about' ? 'aria-current="page"' : ''}>인증 구조 안내</button>
        </nav>
        <div class="topbar__user">${userHtml}</div>
      </div>`;
  }

  /* ============================================================
   * 인증 게이트
   * ============================================================ */
  function renderGate(main) {
    ui.gate = { method: null, slider: 0, sliderDone: false, busy: false, credentialId: null, pkSupported: false, platformAvailable: false };
    main.innerHTML = `
    <section class="gate" aria-labelledby="gateTitle">
      <div class="gate__hero">
        <p class="eyebrow">HUMAN-ONLY COMMUNITY</p>
        <h1 id="gateTitle">사람만 글을 쓸 수 있는<br>커뮤니티</h1>
        <p class="lead">기기 Passkey로 나를 한 번 확인하고, 복붙 없이 직접 타이핑한 글만 올라갑니다. 모든 글에는 <strong>Human Score</strong>와 작성 인증 리포트가 붙어요.</p>
        <ul class="gate__points">
          <li><span class="gate__point-ico" aria-hidden="true">🪪</span><div><strong>1인 1 익명 배지</strong><span><code>휴먼 #A48F</code> 형태의 익명 배지와 인증 시각이 발급됩니다.</span></div></li>
          <li><span class="gate__point-ico" aria-hidden="true">🚫</span><div><strong>복붙·드래그 차단</strong><span>붙여넣기가 막히고, 타이핑 리듬으로 Human Score를 매깁니다.</span></div></li>
          <li><span class="gate__point-ico" aria-hidden="true">🚩</span><div><strong>AI 의심 신고</strong><span>독자가 신고한 글은 누적 건수가 글에 그대로 표시됩니다.</span></div></li>
        </ul>
        <p class="gate__note">이 화면은 브라우저에서 동작하는 <strong>MVP 데모</strong>예요. 실제 통신사 본인인증(PASS 등)이 아니며, 인증 정보는 이 기기에만 저장됩니다. <button class="link-btn" type="button" data-nav="about">인증 구조와 한계 자세히 보기 →</button></p>
      </div>
      <div class="gate__card card">
        <ol class="steps">
          <li class="step" data-step="1">
            <div class="step__head"><span class="step__num" aria-hidden="true">1</span><h2>기기 인증</h2><span class="step__state" id="step1State">대기</span></div>
            <p class="step__desc">지문·Face ID·Windows Hello 같은 <strong>Passkey</strong>로 이 기기의 주인임을 확인합니다.</p>
            <div class="gate__actions">
              <button class="btn btn--primary" type="button" id="btnPasskey">Passkey로 인증</button>
              <button class="btn btn--ghost" type="button" id="btnDemo">데모 인증 모드로 체험</button>
            </div>
            <p class="hint" id="pkSupport" role="status">Passkey 지원 여부를 확인하는 중…</p>
            <p class="hint hint--error" id="passkeyError" role="alert" hidden></p>
            <p class="step__result" id="step1Result" role="status" hidden></p>
          </li>
          <li class="step" data-step="2">
            <div class="step__head"><span class="step__num" aria-hidden="true">2</span><h2>사람 확인</h2><span class="step__state" id="step2State">대기</span></div>
            <p class="step__desc">동그라미 손잡이를 오른쪽 끝까지 끌어서 사람임을 확인해 주세요.</p>
            <div class="slider" id="slider">
              <div class="slider__fill" aria-hidden="true"></div>
              <span class="slider__label" id="sliderLabel" aria-hidden="true">오른쪽으로 끌어서 확인</span>
              <div class="slider__handle" id="sliderHandle" role="slider" tabindex="0" aria-label="사람 확인 슬라이더" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">→</div>
            </div>
            <p class="hint">키보드: 손잡이에서 <kbd>→</kbd> 연타 또는 <kbd>End</kbd></p>
          </li>
          <li class="step" data-step="3">
            <div class="step__head"><span class="step__num" aria-hidden="true">3</span><h2>익명 배지 발급</h2><span class="step__state" id="step3State">잠김</span></div>
            <p class="step__desc">인증을 마치면 익명 배지와 인증 방식, 인증 시각이 이 브라우저에 저장됩니다.</p>
            <button class="btn btn--primary btn--lg btn--block" type="button" id="btnIssue" disabled>인증 완료하고 시작하기</button>
            <p class="hint" id="issueHint">1단계와 2단계를 완료하면 활성화됩니다.</p>
          </li>
        </ol>
      </div>
    </section>`;
    bindGate();
    detectPasskeySupport();
  }

  async function detectPasskeySupport() {
    const g = ui.gate;
    if (!g) return;
    const pk = window.PublicKeyCredential;
    const supported = !!(pk && navigator.credentials && typeof navigator.credentials.create === 'function' && window.isSecureContext);
    g.pkSupported = supported;
    const el = $('pkSupport');
    if (!el) return;
    if (!supported) {
      el.textContent = '이 브라우저 환경에서는 Passkey를 사용할 수 없어요. 아래 "데모 인증 모드로 체험"으로 계속해 주세요.';
      return;
    }
    let platform = false;
    try {
      if (typeof pk.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
        platform = await pk.isUserVerifyingPlatformAuthenticatorAvailable();
      }
    } catch { /* 미지원 */ }
    if (!ui.gate) return;
    ui.gate.platformAvailable = platform;
    el.textContent = platform
      ? '이 기기에서 Passkey(지문·Face ID·Windows Hello)를 사용할 수 있어요.'
      : '이 브라우저는 Passkey API를 지원하지만, 지금 환경에는 등록된 기기 인증기가 없어요. "Passkey로 인증"을 눌러 보거나 "데모 인증 모드"로 체험할 수 있어요.';
  }

  function bindGate() {
    const g = ui.gate;
    const btnPk = $('btnPasskey');
    const btnDemo = $('btnDemo');
    const btnIssue = $('btnIssue');
    const handle = $('sliderHandle');
    const slider = $('slider');
    const label = $('sliderLabel');
    if (!g || !btnPk) return;

    btnPk.addEventListener('click', startPasskey);
    btnDemo.addEventListener('click', chooseDemo);
    btnIssue.addEventListener('click', issueBadge);

    const hw = () => handle.offsetWidth || 42;
    const travel = () => Math.max(1, slider.clientWidth - hw() - 10);

    function paint(animate) {
      const cur = ui.gate;
      if (!cur) return;
      const x = cur.slider * travel();
      handle.style.transition = animate ? 'left .22s cubic-bezier(.22,.8,.3,1)' : 'none';
      handle.style.left = 5 + x + 'px';
      slider.querySelector('.slider__fill').style.width = cur.slider * 100 + '%';
      handle.setAttribute('aria-valuenow', String(Math.round(cur.slider * 100)));
      if (cur.slider > 0.04 && !cur.sliderDone) label.style.opacity = '0';
      if (cur.slider <= 0.04 && !cur.sliderDone) label.style.opacity = '1';
    }
    function setSlider(frac, animate) {
      const cur = ui.gate;
      if (!cur || cur.sliderDone) return;
      cur.slider = clamp(frac, 0, 1);
      paint(animate);
      if (cur.slider >= 0.9) completeSlider();
    }
    function completeSlider() {
      const cur = ui.gate;
      if (!cur || cur.sliderDone) return;
      cur.sliderDone = true;
      cur.slider = 1;
      handle.style.transition = 'left .16s ease-out';
      handle.style.left = 5 + travel() + 'px';
      slider.querySelector('.slider__fill').style.width = '100%';
      slider.classList.add('is-done');
      label.textContent = '사람 확인 완료';
      label.style.opacity = '1';
      handle.textContent = '✓';
      handle.setAttribute('aria-valuenow', '100');
      const st = $('step2State');
      if (st) { st.textContent = '완료'; st.classList.add('is-done'); }
      const stepEl = document.querySelector('.step[data-step="2"]');
      if (stepEl) stepEl.classList.add('is-done');
      updateIssueState();
    }

    let dragging = false;
    let startX = 0;
    let left0 = 0;
    handle.addEventListener('pointerdown', (e) => {
      if (!ui.gate || ui.gate.sliderDone) return;
      dragging = true;
      startX = e.clientX;
      left0 = ui.gate.slider * travel();
      try { handle.setPointerCapture(e.pointerId); } catch { /* noop */ }
      handle.style.transition = 'none';
      handle.classList.add('is-grabbing');
      e.preventDefault();
    });
    handle.addEventListener('pointermove', (e) => {
      if (!dragging || !ui.gate || ui.gate.sliderDone) return;
      const dx = e.clientX - startX;
      setSlider((left0 + dx) / travel(), false);
    });
    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      handle.classList.remove('is-grabbing');
      if (!ui.gate) return;
      if (!ui.gate.sliderDone) {
        if (ui.gate.slider >= 0.9) completeSlider();
        else { ui.gate.slider = 0; paint(true); label.style.opacity = '1'; }
      }
    };
    handle.addEventListener('pointerup', endDrag);
    handle.addEventListener('pointercancel', endDrag);
    handle.addEventListener('keydown', (e) => {
      if (!ui.gate || ui.gate.sliderDone) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); setSlider(ui.gate.slider + 0.12, true); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); setSlider(ui.gate.slider - 0.12, true); }
      else if (e.key === 'End' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSlider(1, true); }
    });
  }

  function markStep1(text) {
    const g = ui.gate;
    if (!g) return;
    const stepEl = document.querySelector('.step[data-step="1"]');
    if (stepEl) stepEl.classList.add('is-done');
    const st = $('step1State');
    if (st) { st.textContent = '완료'; st.classList.add('is-done'); }
    const res = $('step1Result');
    if (res) { res.hidden = false; res.textContent = text; }
    const btnPk = $('btnPasskey');
    const btnDemo = $('btnDemo');
    if (btnPk) {
      btnPk.classList.toggle('is-selected', g.method === 'passkey');
      btnPk.textContent = g.method === 'passkey' ? '✓ Passkey 인증됨' : 'Passkey로 인증';
    }
    if (btnDemo) {
      btnDemo.classList.toggle('is-selected', g.method === 'demo');
      btnDemo.textContent = g.method === 'demo' ? '✓ 데모 인증 선택됨' : '데모 인증 모드로 체험';
    }
    const err = $('passkeyError');
    if (err && g.method) err.hidden = true;
    updateIssueState();
  }

  function chooseDemo() {
    const g = ui.gate;
    if (!g) return;
    g.method = 'demo';
    g.credentialId = null;
    markStep1('데모 인증 모드 — 실제 본인확인이 아닌 체험용입니다.');
    showToast('데모 인증 모드로 진행합니다. 실제 본인확인이 아니에요.', 'info');
  }

  async function startPasskey() {
    const g = ui.gate;
    if (!g || g.busy) return;
    const errBox = $('passkeyError');
    if (errBox) { errBox.hidden = true; errBox.textContent = ''; }
    if (!g.pkSupported) {
      if (errBox) {
        errBox.hidden = false;
        errBox.textContent = '이 브라우저 환경에서는 Passkey를 사용할 수 없어요. "데모 인증 모드로 체험"을 눌러 주세요.';
      }
      return;
    }
    g.busy = true;
    const btn = $('btnPasskey');
    if (btn) { btn.disabled = true; btn.textContent = 'Passkey 확인 중…'; }
    try {
      const challenge = new Uint8Array(32);
      crypto.getRandomValues(challenge);
      const userId = new Uint8Array(16);
      crypto.getRandomValues(userId);
      const cred = await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: { name: '사람만 (SaramMan)', id: location.hostname },
          user: { id: userId, name: 'saramman-' + Date.now().toString(36), displayName: '사람만 방문자' },
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
          timeout: 20000,
          attestation: 'none',
          authenticatorSelection: { userVerification: 'required', residentKey: 'preferred' },
        },
      });
      if (!ui.gate) return;
      ui.gate.busy = false;
      if (!cred) throw new Error('EmptyCredential');
      ui.gate.method = 'passkey';
      ui.gate.credentialId = cred.id;
      markStep1('Passkey 등록 완료 — 이 기기의 인증기로 확인했습니다.');
      showToast('Passkey 인증이 완료됐어요.', 'success');
    } catch (err) {
      if (!ui.gate) return;
      ui.gate.busy = false;
      const name = err && err.name ? err.name : 'Error';
      const box = $('passkeyError');
      if (box && ui.gate.method !== 'passkey') {
        box.hidden = false;
        if (name === 'NotAllowedError') {
          box.textContent = 'Passkey 요청이 취소됐거나 이 환경에 등록된 인증기가 없어요. 다시 시도하거나 "데모 인증 모드로 체험"으로 계속해 주세요.';
        } else if (name === 'SecurityError') {
          box.textContent = '이 주소에서는 Passkey를 사용할 수 없어요. "데모 인증 모드로 체험"으로 계속해 주세요.';
        } else {
          box.textContent = `Passkey를 사용할 수 없어요 (${name}). "데모 인증 모드로 체험"으로 계속해 주세요.`;
        }
      }
    } finally {
      if (ui.gate) ui.gate.busy = false;
      const b = $('btnPasskey');
      if (b) {
        b.disabled = false;
        b.textContent = ui.gate && ui.gate.method === 'passkey' ? '✓ Passkey 인증됨' : 'Passkey로 인증';
      }
    }
  }

  function updateIssueState() {
    const g = ui.gate;
    if (!g) return;
    const ok = !!(g.method && g.sliderDone);
    const btn = $('btnIssue');
    if (btn) btn.disabled = !ok;
    const hint = $('issueHint');
    if (hint) {
      if (ok) hint.textContent = '준비됐어요. 버튼을 누르면 익명 배지가 발급됩니다.';
      else if (!g.method && !g.sliderDone) hint.textContent = '1단계와 2단계를 완료하면 활성화됩니다.';
      else if (!g.method) hint.textContent = '1단계 기기 인증을 완료해 주세요.';
      else hint.textContent = '2단계 사람 확인을 완료해 주세요.';
    }
    if (ok) {
      const stepEl = document.querySelector('.step[data-step="3"]');
      if (stepEl) stepEl.classList.add('is-ready');
      const st = $('step3State');
      if (st) st.textContent = '준비됨';
    }
  }

  function issueBadge() {
    const g = ui.gate;
    if (!g || !g.method || !g.sliderDone) return;
    const id = makeHumanId();
    db.user = { verified: true, humanId: id, method: g.method, verifiedAt: new Date().toISOString(), credentialId: g.credentialId || null };
    saveDb();
    showToast(`환영해요, 휴먼 #${id}님! 익명 배지가 발급됐어요.`, 'success');
    if (location.hash === '#feed') applyRoute();
    else location.hash = 'feed';
  }

  /* ============================================================
   * 피드
   * ============================================================ */
  function renderFeed(main) {
    captureCommentTexts();
    const posts = visiblePosts();
    const all = allPosts();
    const avg = all.length ? Math.round(all.reduce((a, p) => a + p.score, 0) / all.length) : 0;
    main.innerHTML = `
    <section class="feed" aria-labelledby="feedTitle">
      <div class="feed__head">
        <div>
          <p class="eyebrow">HUMAN FEED</p>
          <h1 id="feedTitle">휴먼 피드</h1>
          <p class="lead">복붙 없이 직접 타이핑한 글만 올라와요. 모든 글에 <strong>Human Score</strong>와 작성 인증 리포트가 붙습니다.</p>
        </div>
        <button class="btn btn--primary" type="button" data-nav="write"><span aria-hidden="true">✏️</span> 글쓰기</button>
      </div>
      <div class="feed__toolbar">
        <div class="chips" role="group" aria-label="카테고리 필터">
          <button class="chip ${ui.filter === 'all' ? 'is-active' : ''}" type="button" data-filter="all" aria-pressed="${ui.filter === 'all'}">전체</button>
          ${CATS.map((c) => `<button class="chip ${ui.filter === c.id ? 'is-active' : ''}" type="button" data-filter="${c.id}" aria-pressed="${ui.filter === c.id}"><span aria-hidden="true">${c.emoji}</span> ${c.label}</button>`).join('')}
        </div>
        <div class="segmented" role="group" aria-label="정렬 방식">
          ${[['new', '최신순'], ['likes', '공감순'], ['score', '휴먼점수순']].map(([k, l]) => `<button class="segmented__btn ${ui.sort === k ? 'is-active' : ''}" type="button" data-sort="${k}" aria-pressed="${ui.sort === k}">${l}</button>`).join('')}
        </div>
      </div>
      <p class="feed__stats" id="feedStats">글 ${all.length}개 · 평균 Human Score <strong>${avg}</strong> · 표시 중 ${posts.length}개</p>
      <div class="feed__list" id="feedList">${posts.length ? posts.map(postCardHtml).join('') : emptyListHtml()}</div>
    </section>`;
    restoreCommentDrafts();
  }

  function emptyListHtml() {
    return `<div class="card empty">
      <p class="empty__emoji" aria-hidden="true">🪹</p>
      <h3>아직 이 카테고리에 글이 없어요</h3>
      <p>첫 번째 글을 직접 타이핑해서 올려 보세요.</p>
      <button class="btn btn--primary" type="button" data-nav="write">글 쓰러 가기</button>
    </div>`;
  }

  function refreshFeedList() {
    const list = $('feedList');
    if (!list) return;
    captureCommentTexts();
    const posts = visiblePosts();
    list.innerHTML = posts.length ? posts.map(postCardHtml).join('') : emptyListHtml();
    restoreCommentDrafts();
  }

  function postCardHtml(p) {
    const cat = CAT_MAP[p.cat] || CATS[0];
    const liked = !!db.likes[p.id];
    const likes = likesOf(p);
    const rCount = reportCountOf(p);
    const comments = getComments(p);
    const tier = p.score >= 85 ? 'high' : p.score >= 70 ? 'mid' : 'low';
    const methodLabel = p.method === 'passkey' ? 'Passkey 인증' : '데모 인증';
    const openReport = ui.openReports.has(p.id);
    const openComments = ui.openComments.has(p.id);
    const pid = esc(p.id);
    return `
    <article class="card post" data-post-id="${pid}" aria-labelledby="t-${pid}">
      <header class="post__top">
        <span class="avatar" style="--hue:${hueOf(p.humanId)}" aria-hidden="true">${esc(p.humanId.slice(0, 1))}</span>
        <div class="post__who">
          <div class="post__who-row">
            <span class="human-badge"><span class="human-badge__dot" aria-hidden="true"></span>${esc(humanBadge(p.humanId))}</span>
            ${p.seed ? '<span class="badge badge--seed">예시 글</span>' : ''}
            ${p.mine ? '<span class="badge badge--mine">내 글</span>' : ''}
          </div>
          <p class="post__meta"><span class="cat-tag">${cat.emoji} ${cat.label}</span><time datetime="${new Date(p.createdAt).toISOString()}" title="${esc(fmtDateTime(p.createdAt))}">${esc(fmtRelative(p.createdAt))}</time><span class="meta-method">${esc(methodLabel)}</span></p>
        </div>
        <span class="score-badge score-badge--${tier}" title="타이핑 리듬·작성 시간·수정·입력 밀도로 계산한 Human Score">
          <span class="score-badge__dot" aria-hidden="true"></span>Human <strong>${p.score}</strong>
        </span>
      </header>
      <h2 class="post__title" id="t-${pid}">${esc(p.title)}</h2>
      <p class="post__body">${esc(p.body)}</p>
      ${rCount > 0 ? `<p class="post__warn"><span aria-hidden="true">⚠</span> AI 의심 신고 ${rCount}건${rCount >= 3 ? ' · 검토 대기' : ''}</p>` : ''}
      <footer class="post__actions">
        <button class="act ${liked ? 'is-liked' : ''}" type="button" data-action="like" data-post-id="${pid}" aria-pressed="${liked}" aria-label="공감 ${likes}"><span class="act__heart" aria-hidden="true">♥</span> 공감 <span class="act__count">${likes}</span></button>
        <button class="act" type="button" data-action="toggle-comments" data-post-id="${pid}" aria-expanded="${openComments}"><span aria-hidden="true">💬</span> 댓글 <span class="act__count">${comments.length}</span></button>
        <button class="act" type="button" data-action="toggle-report" data-post-id="${pid}" aria-expanded="${openReport}"><span aria-hidden="true">📋</span> 작성 인증 리포트</button>
        <button class="act act--report" type="button" data-action="report" data-post-id="${pid}"><span aria-hidden="true">🚩</span> AI 의심 신고</button>
      </footer>
      <section class="post__report" ${openReport ? '' : 'hidden'} aria-label="작성 인증 리포트">${reportHtml(p)}</section>
      <section class="post__comments" ${openComments ? '' : 'hidden'} aria-label="댓글">${commentsHtml(p, comments)}</section>
    </article>`;
  }

  function reportHtml(p) {
    const r = p.report || {};
    const b = p.breakdown || {};
    const rows = [
      ['인증 방식', p.method === 'passkey' ? 'Passkey (기기 인증)' : '데모 인증 모드'],
      ['인증 시각', fmtDateTime(p.verifiedAt)],
      ['작성 체류 시간', fmtDuration((r.dwellSec || 0) * 1000)],
      ['키 입력 / 글자', `${r.keys != null ? r.keys : '–'} / ${r.chars != null ? r.chars : p.body.length}`],
      ['수정(백스페이스)', `${r.backspaces != null ? r.backspaces : 0}회`],
      ['복붙 차단', `${(r.pasteBlocked || 0) + (r.dropBlocked || 0)}회`],
      ['리듬 변동계수(CV)', r.rhythmCv != null ? Number(r.rhythmCv).toFixed(2) : '–'],
      ['타이핑 속도', r.cpm != null ? `${Math.round(r.cpm)}자/분` : '–'],
    ];
    const barRows = [
      ['리듬 자연도', b.rhythm || 0, 40],
      ['작성 시간', b.time || 0, 20],
      ['수정 신호', b.edit || 0, 15],
      ['입력 밀도', b.density || 0, 25],
    ];
    const reasons = [...(p.seedReports || [])];
    const mine = db.reports[p.id];
    if (mine && mine.reason) reasons.push(mine.reason);
    let reasonHtml = '';
    if (reasons.length) {
      const counts = {};
      reasons.forEach((rid) => { counts[rid] = (counts[rid] || 0) + 1; });
      reasonHtml = `<div class="report-reasons">
        <p class="report-reasons__title"><span aria-hidden="true">🚩</span> AI 의심 신고 사유 (${reasons.length}건)</p>
        <ul>${Object.entries(counts).map(([rid, c]) => `<li>${esc(REASON_MAP[rid] ? REASON_MAP[rid].label : '기타')}${c > 1 ? ` ×${c}` : ''}</li>`).join('')}</ul>
      </div>`;
    }
    return `
      <div class="report-grid">
        ${rows.map(([k, v]) => `<div class="report-cell"><span>${esc(k)}</span><strong>${esc(String(v))}</strong></div>`).join('')}
      </div>
      <div class="report-bars">
        ${barRows.map(([k, v, max]) => `<div class="report-bar">
            <span class="report-bar__label">${esc(k)}</span>
            <span class="bar" aria-hidden="true"><i style="width:${Math.round((v / max) * 100)}%"></i></span>
            <span class="report-bar__val">${v}/${max}</span>
          </div>`).join('')}
      </div>
      ${reasonHtml}
      <p class="report-foot">${p.seed ? '예시 글의 샘플 리포트입니다.' : '게시 시점에 내 브라우저에서 계산해 저장한 리포트예요.'}</p>`;
  }

  function commentsHtml(p, comments) {
    const list = comments.length
      ? comments.map((c) => `
        <li class="comment">
          <div class="comment__head">
            <span class="human-badge human-badge--sm"><span class="human-badge__dot" aria-hidden="true"></span>${esc(humanBadge(c.humanId))}</span>
            <span class="comment__meta"><time datetime="${new Date(c.at).toISOString()}" title="${esc(fmtDateTime(c.at))}">${esc(fmtRelative(c.at))}</time> · ${c.method === 'passkey' ? 'Passkey' : '데모'}${c.score != null ? ` · Human ${c.score}` : ''}${c.seed ? ' · 예시' : ''}</span>
          </div>
          <p class="comment__text">${esc(c.text)}</p>
        </li>`).join('')
      : '<li class="comments__empty">아직 댓글이 없어요. 첫 댓글을 남겨 보세요.</li>';
    const pid = esc(p.id);
    return `
      <ul class="comments__list">${list}</ul>
      <form class="comment-form" data-post-id="${pid}" novalidate>
        <label class="sr-only" for="ci-${pid}">댓글 입력</label>
        <textarea id="ci-${pid}" class="comment-input" data-post-id="${pid}" rows="2" maxlength="400" placeholder="댓글도 복붙 없이 직접 입력해 주세요"></textarea>
        <div class="comment-form__foot">
          <span class="comment-form__hint" data-hint-for="${pid}">직접 타이핑하면 등록할 수 있어요</span>
          <button class="btn btn--primary btn--sm" type="submit" disabled>댓글 등록</button>
        </div>
      </form>`;
  }

  function captureCommentTexts() {
    document.querySelectorAll('.comment-input').forEach((ta) => {
      const pid = ta.dataset.postId;
      if (!pid) return;
      if (ta.value) getCommentDraft(pid).text = ta.value;
    });
  }
  function restoreCommentDrafts() {
    document.querySelectorAll('.comment-input').forEach((ta) => {
      const pid = ta.dataset.postId;
      const d = ui.commentDrafts[pid];
      if (d && d.text) ta.value = d.text;
      updateCommentForm(ta);
    });
  }

  /* ============================================================
   * 글쓰기 (Anti-AI Composer)
   * ============================================================ */
  function renderComposer(main) {
    ui.composer = { cat: 'free', title: '', body: '', recheck: false, typing: newTypingState() };
    main.innerHTML = `
    <section class="composer" aria-labelledby="writeTitle">
      <div class="composer__head">
        <p class="eyebrow">ANTI-AI COMPOSER</p>
        <h1 id="writeTitle">직접 타이핑해서 쓰는 글</h1>
        <p class="lead">복붙·드래그는 막혀 있어요. 키 입력 리듬, 수정 횟수, 작성 시간을 분석해 <strong>Human Score</strong>를 실시간으로 계산합니다.</p>
      </div>
      <div class="composer__grid">
        <form class="card composer__form" id="composerForm" novalidate autocomplete="off">
          <fieldset class="cat-select">
            <legend class="field__label">카테고리</legend>
            <div class="chips" id="catChips">
              ${CATS.map((c) => `<button class="chip ${c.id === 'free' ? 'is-active' : ''}" type="button" data-cat="${c.id}" aria-pressed="${c.id === 'free'}"><span aria-hidden="true">${c.emoji}</span> ${c.label}</button>`).join('')}
            </div>
          </fieldset>
          <label class="field">
            <span class="field__label">제목</span>
            <input class="input" id="postTitle" name="title" type="text" maxlength="${LIMITS.titleMax}" placeholder="제목을 입력하세요 (2~60자)" autocomplete="off" spellcheck="false">
          </label>
          <label class="field">
            <span class="field__label field__label--row">본문 <span class="field__count" id="charCount">0 / ${LIMITS.bodyMax}</span></span>
            <textarea class="textarea" id="postBody" name="body" rows="10" maxlength="${LIMITS.bodyMax}" placeholder="여기에 직접 타이핑해 주세요. 붙여넣기와 드래그는 차단됩니다." spellcheck="false"></textarea>
          </label>
          <div class="paste-note"><span aria-hidden="true">🚫</span> 복붙·드래그 차단 켜짐 — 붙여넣기를 시도하면 차단 횟수가 리포트에 기록됩니다.</div>
          <label class="switch">
            <input type="checkbox" id="recheckToggle">
            <span class="switch__track" aria-hidden="true"></span>
            <span class="switch__text">게시 전 <strong>내가 직접 쓴 글인지</strong> 한 번 더 확인하기</span>
          </label>
          <div class="publish-gate">
            <div class="publish-gate__status">
              <span class="publish-gate__score">Human Score <strong id="miniScore">0</strong>점</span>
              <span class="publish-gate__hint" id="miniHint">남은 항목 6개</span>
            </div>
            <ul class="gate-reasons" id="gateReasons" aria-live="polite"></ul>
            <button class="btn btn--primary btn--lg btn--block" type="submit" id="btnPublish" disabled>게시하기</button>
          </div>
        </form>
        <aside class="card score-panel" id="scorePanel" data-tier="low" aria-label="Human Score 실시간 분석">
          <div class="ring-wrap">
            <svg class="ring" viewBox="0 0 132 132" width="140" height="140" role="img" aria-label="Human Score 게이지">
              <circle class="ring__track" cx="66" cy="66" r="54" fill="none" stroke-width="11"></circle>
              <circle class="ring__bar" id="ringProgress" cx="66" cy="66" r="54" fill="none" stroke-width="11" stroke-linecap="round" transform="rotate(-90 66 66)"></circle>
            </svg>
            <div class="ring-center"><span class="ring-value" id="ringValue">0</span><span class="ring-max">/ 100</span></div>
          </div>
          <p class="score-panel__title">Human Score</p>
          <p class="score-panel__verdict" id="scoreVerdict">입력을 시작하면 점수가 쌓여요</p>
          <div class="score-bars">
            <div class="score-bar"><span class="score-bar__label">리듬 자연도</span><span class="bar" aria-hidden="true"><i id="barRhythm"></i></span><span class="score-bar__val" id="valRhythm">0/40</span></div>
            <div class="score-bar"><span class="score-bar__label">작성 시간</span><span class="bar" aria-hidden="true"><i id="barTime"></i></span><span class="score-bar__val" id="valTime">0/20</span></div>
            <div class="score-bar"><span class="score-bar__label">수정 신호</span><span class="bar" aria-hidden="true"><i id="barEdit"></i></span><span class="score-bar__val" id="valEdit">0/15</span></div>
            <div class="score-bar"><span class="score-bar__label">입력 밀도</span><span class="bar" aria-hidden="true"><i id="barDensity"></i></span><span class="score-bar__val" id="valDensity">0/25</span></div>
          </div>
          <dl class="stat-grid">
            <div><dt>작성 시간</dt><dd id="statDwell">0초</dd></div>
            <div><dt>키 입력</dt><dd id="statKeys">0회</dd></div>
            <div><dt>수정(백스페이스)</dt><dd id="statBack">0회</dd></div>
            <div><dt>복붙 차단</dt><dd id="statPaste">0회</dd></div>
            <div><dt>리듬 변동(CV)</dt><dd id="statCv">–</dd></div>
            <div><dt>글자 수</dt><dd id="statChars">0자</dd></div>
          </dl>
          <p class="score-note">점수는 이 브라우저에서 계산하는 참고 지표예요. 100% 판별은 아니며, 실서비스에서는 서버가 원본 타이핑 로그로 다시 검증합니다.</p>
        </aside>
      </div>
    </section>`;
    updateComposer();
    ui.tick = setInterval(() => {
      if (ui.composer && ui.view === 'write' && $('composerForm')) updateComposer();
    }, 250);
  }

  function updateComposer() {
    const d = ui.composer;
    if (!d || !$('composerForm')) return;
    const chars = d.title.length + d.body.length;
    const res = publishChecks(d);
    const sc = res.sc;
    const setText = (id, v) => { const el = $(id); if (el) el.textContent = v; };
    setText('ringValue', String(sc.total));
    const ring = $('ringProgress');
    if (ring) {
      const C = 2 * Math.PI * 54;
      ring.style.strokeDasharray = String(C);
      ring.style.strokeDashoffset = String(C * (1 - sc.total / 100));
      ring.style.stroke = sc.total >= 80 ? 'var(--green)' : sc.total >= 60 ? 'var(--amber)' : 'var(--red)';
    }
    const panel = $('scorePanel');
    if (panel) panel.dataset.tier = sc.total >= 80 ? 'high' : sc.total >= 60 ? 'mid' : 'low';
    setText('scoreVerdict', d.typing.keys === 0
      ? '입력을 시작하면 점수가 쌓여요'
      : sc.total >= 80 ? '사람다운 타이핑이에요' : sc.total >= 60 ? '사람 신호가 쌓였어요' : '아직 사람 신호가 부족해요');
    setText('statDwell', fmtDuration(sc.t));
    setText('statKeys', d.typing.keys + '회');
    setText('statBack', d.typing.backspaces + '회');
    setText('statPaste', (d.typing.pastesBlocked + d.typing.dropsBlocked) + '회');
    setText('statCv', sc.cv == null ? '–' : sc.cv.toFixed(2));
    setText('statChars', chars + '자');
    setText('charCount', `${d.body.length} / ${LIMITS.bodyMax}`);
    const bars = [['Rhythm', sc.parts.rhythm, 40], ['Time', sc.parts.time, 20], ['Edit', sc.parts.edit, 15], ['Density', sc.parts.density, 25]];
    bars.forEach(([k, v, m]) => {
      const bar = $('bar' + k);
      if (bar) bar.style.width = Math.round((v / m) * 100) + '%';
      setText('val' + k, `${v}/${m}`);
    });
    setText('miniScore', String(sc.total));
    setText('miniHint', res.ok ? '게시 준비 완료' : `남은 항목 ${res.reasons.length}개`);
    const reasonsEl = $('gateReasons');
    if (reasonsEl) {
      reasonsEl.innerHTML = res.ok
        ? '<li class="gate-ok"><span aria-hidden="true">✓</span> 모든 확인을 통과했어요. 이제 게시할 수 있어요.</li>'
        : res.reasons.map((r) => `<li><span aria-hidden="true">·</span> ${esc(r)}</li>`).join('');
    }
    const btn = $('btnPublish');
    if (btn) {
      btn.disabled = !res.ok;
      btn.textContent = res.ok ? '게시하기' : `게시하기 (${res.reasons.length}개 항목 남음)`;
    }
  }

  function flashComposer(field) {
    const card = $('composerForm');
    if (card) {
      card.classList.remove('is-blocked');
      void card.offsetWidth;
      card.classList.add('is-blocked');
      setTimeout(() => card.classList.remove('is-blocked'), 520);
    }
    const stat = $('statPaste');
    if (stat) {
      stat.classList.remove('is-pop');
      void stat.offsetWidth;
      stat.classList.add('is-pop');
    }
    if (field) {
      field.classList.remove('is-blocked');
      void field.offsetWidth;
      field.classList.add('is-blocked');
      setTimeout(() => field.classList.remove('is-blocked'), 520);
    }
  }

  function isComposerField(t) {
    return t && (t.id === 'postTitle' || t.id === 'postBody');
  }
  function blockComposerInput(kind, field) {
    const d = ui.composer;
    if (!d) return;
    if (kind === 'drop') d.typing.dropsBlocked += 1;
    else d.typing.pastesBlocked += 1;
    showToast('복붙은 사용할 수 없어요. 직접 타이핑해 주세요.', 'warn');
    flashComposer(field);
    updateComposer();
  }

  function onPublishClick() {
    const d = ui.composer;
    if (!d || !db.user) return;
    const check = publishChecks(d);
    if (!check.ok) {
      showToast('아직 게시할 수 없어요: ' + check.reasons[0], 'warn');
      return;
    }
    if (d.recheck) {
      openConfirm({
        title: '게시 전 한 번 더 확인',
        message: `“${esc(d.title.trim())}” 글을 정말 <strong>내가 직접 타이핑</strong>했나요? 확인을 누르면 피드에 게시돼요.`,
        confirmLabel: '네, 직접 썼어요 · 게시하기',
        onConfirm: doPublish,
      });
    } else {
      doPublish();
    }
  }

  function doPublish() {
    const d = ui.composer;
    if (!d || !db.user) return;
    const check = publishChecks(d);
    if (!check.ok) {
      showToast('게시 조건을 다시 확인해 주세요.', 'warn');
      return;
    }
    const now = Date.now();
    const chars = d.title.length + d.body.length;
    const post = {
      id: makeId('p'),
      cat: d.cat,
      title: d.title.trim(),
      body: d.body.trim(),
      createdAt: now,
      humanId: db.user.humanId,
      method: db.user.method,
      verifiedAt: db.user.verifiedAt,
      score: check.sc.total,
      breakdown: check.sc.parts,
      report: {
        dwellSec: Math.round(check.sc.t / 1000),
        keys: d.typing.keys,
        chars,
        backspaces: d.typing.backspaces,
        pasteBlocked: d.typing.pastesBlocked,
        dropBlocked: d.typing.dropsBlocked,
        rhythmCv: check.sc.cv != null ? Math.round(check.sc.cv * 100) / 100 : null,
        cpm: check.sc.cpm ? Math.round(check.sc.cpm) : null,
      },
    };
    db.myPosts.unshift(post);
    saveDb();
    ui.composer = null;
    showToast('게시 완료! 피드에 올라갔어요.', 'success');
    if (location.hash === '#feed') applyRoute();
    else location.hash = 'feed';
  }

  /* ============================================================
   * 댓글
   * ============================================================ */
  function getCommentDraft(pid) {
    if (!ui.commentDrafts[pid]) ui.commentDrafts[pid] = { text: '', typing: newTypingState() };
    return ui.commentDrafts[pid];
  }
  function blockCommentInput(ta, kind) {
    const pid = ta.dataset.postId;
    const d = getCommentDraft(pid);
    if (kind === 'drop') d.typing.dropsBlocked += 1;
    else d.typing.pastesBlocked += 1;
    showToast('복붙은 사용할 수 없어요. 댓글도 직접 타이핑해 주세요.', 'warn');
    ta.classList.remove('is-blocked');
    void ta.offsetWidth;
    ta.classList.add('is-blocked');
    setTimeout(() => ta.classList.remove('is-blocked'), 520);
    updateCommentForm(ta);
  }
  function updateCommentForm(ta) {
    const form = ta.closest('.comment-form');
    if (!form) return;
    const pid = ta.dataset.postId;
    const d = getCommentDraft(pid);
    d.text = ta.value;
    const text = ta.value.trim();
    const sc = computeScore(d.typing, ta.value.length, Date.now());
    const ok = text.length >= 2 && d.typing.keys >= 2;
    const btn = form.querySelector('button[type="submit"]');
    if (btn) btn.disabled = !ok;
    const hint = form.querySelector('.comment-form__hint');
    if (hint) {
      const parts = [];
      if (text.length === 0) parts.push('직접 타이핑하면 등록할 수 있어요');
      else if (text.length < 2) parts.push('2자 이상 입력해 주세요');
      else if (d.typing.keys < 2) parts.push('키 입력 기록이 없어요 — 직접 타이핑해 주세요');
      else parts.push(`직접 입력 확인 · Human ${sc.total}`);
      if (d.typing.pastesBlocked + d.typing.dropsBlocked > 0) parts.push(`복붙 차단 ${d.typing.pastesBlocked + d.typing.dropsBlocked}회`);
      hint.textContent = parts.join(' · ');
      hint.classList.toggle('is-warn', d.typing.pastesBlocked + d.typing.dropsBlocked > 0);
    }
  }
  function onSubmitComment(form) {
    const pid = form.dataset.postId;
    const ta = form.querySelector('.comment-input');
    if (!pid || !ta) return;
    const d = getCommentDraft(pid);
    const text = ta.value.trim();
    if (!db.user) {
      showToast('휴먼 인증을 먼저 완료해 주세요.', 'info');
      return;
    }
    if (text.length < 2 || d.typing.keys < 2) {
      showToast('댓글도 직접 타이핑해 주세요.', 'warn');
      return;
    }
    const sc = computeScore(d.typing, ta.value.length, Date.now());
    const comment = {
      id: makeId('c'),
      humanId: db.user.humanId,
      method: db.user.method,
      text,
      score: sc.total,
      at: Date.now(),
      report: {
        keys: d.typing.keys,
        backspaces: d.typing.backspaces,
        pasteBlocked: d.typing.pastesBlocked + d.typing.dropsBlocked,
        dwellSec: Math.round(sc.t / 1000),
        rhythmCv: sc.cv != null ? Math.round(sc.cv * 100) / 100 : null,
      },
    };
    (db.comments[pid] = db.comments[pid] || []).push(comment);
    saveDb();
    delete ui.commentDrafts[pid];
    ta.value = '';
    ui.openComments.add(pid);
    showToast('댓글이 등록됐어요.', 'success');
    refreshFeedList();
  }

  /* ============================================================
   * 인증 구조 안내
   * ============================================================ */
  function renderAbout(main) {
    const u = db.user;
    main.innerHTML = `
    <section class="about" aria-labelledby="aboutTitle">
      <header class="about__hero">
        <p class="eyebrow">TRANSPARENCY · 인증 구조 안내</p>
        <h1 id="aboutTitle">사람을 확인하는 방법,<br>그리고 아직 못 하는 것</h1>
        <p class="lead">사람만은 "사람만 글을 쓸 수 있는 커뮤니티"를 목표로 합니다. 지금 화면은 브라우저에서만 동작하는 <strong>MVP 데모</strong>이고, 무엇을 실제로 검증하고 무엇이 한계인지 솔직하게 적어 둡니다.</p>
        <div class="callout callout--warn">
          <p class="callout__title"><span aria-hidden="true">⚠️</span> 먼저 솔직하게</p>
          <p>이 MVP의 어떤 검증도 서버가 아닌 <strong>내 브라우저에서만</strong> 이뤄져요. <strong>100% AI 차단은 기술적으로 불가능</strong>하며, 사람이 인증을 통과한 뒤 다른 글을 복사해 붙이거나 개발자 도구로 우회할 수 있습니다. 실제 운영에서는 아래 3가지 스택을 서버에서 함께 묶어야 해요.</p>
        </div>
      </header>

      <section class="about__section" aria-labelledby="about-s1">
        <h2 id="about-s1">지금 MVP에 구현된 것</h2>
        <div class="feature-grid">
          <article class="card feature-card">
            <span class="feature-card__ico" aria-hidden="true">🔑</span>
            <h3>기기 Passkey 인증</h3>
            <p>WebAuthn API로 지문·Face ID·Windows Hello 같은 기기 인증기를 호출합니다. 지원하지 않는 환경에서는 실제 본인확인으로 오해하지 않도록 <strong>"데모 인증 모드"</strong>로 명확히 구분해요.</p>
          </article>
          <article class="card feature-card">
            <span class="feature-card__ico" aria-hidden="true">🚫</span>
            <h3>복붙·드래그 차단</h3>
            <p>제목·본문·댓글 입력창에서 <code>paste</code>, <code>drop</code>, <code>beforeinput(insertFromPaste)</code> 이벤트를 모두 막고, 차단 횟수를 리포트에 기록합니다.</p>
          </article>
          <article class="card feature-card">
            <span class="feature-card__ico" aria-hidden="true">📈</span>
            <h3>타이핑 리듬 분석 (Human Score)</h3>
            <p>키 입력 간격의 변동계수(CV), 백스페이스 수정, 작성 시간, 키 입력 대비 글자 수를 합쳐 0~100점을 실시간으로 계산해요. 기계적으로 일정한 간격은 낮게, 사람다운 변동은 높게 평가합니다.</p>
          </article>
          <article class="card feature-card">
            <span class="feature-card__ico" aria-hidden="true">📋</span>
            <h3>투명한 리포트와 신고</h3>
            <p>모든 글에 작성 인증 리포트를 붙여 누구나 펼쳐 볼 수 있고, 독자가 <strong>AI 의심 신고</strong>를 누르면 사유와 함께 누적 건수가 글에 표시돼요.</p>
          </article>
        </div>
      </section>

      <section class="about__section" aria-labelledby="about-s2">
        <h2 id="about-s2">솔직한 한계</h2>
        <ul class="limit-list">
          <li><strong>클라이언트 검증은 우회할 수 있어요</strong> — Human Score와 차단 로직이 모두 브라우저에서 실행되므로 개발자 도구를 열면 확인을 건너뛸 수 있습니다.</li>
          <li><strong>대필·복사는 잡지 못해요</strong> — 사람이 인증한 뒤 다른 사람이 쓴 글을 손으로 옮기거나, AI가 쓴 글을 보면서 타이핑하면 사람 신호로 보입니다.</li>
          <li><strong>1인 1계정 강제는 불가</strong> — 서버와 본인확인이 없어서 시크릿 창이나 다른 기기에서 새 익명 배지를 또 받을 수 있어요.</li>
          <li><strong>Passkey ≠ 사람 증명</strong> — Passkey는 "이 기기의 소유자"임을 증명할 뿐, 그 사람이 실제 사람인지 또는 한 명인지까지 보장하지 않습니다.</li>
          <li><strong>데이터는 이 브라우저에만</strong> — localStorage에 저장하므로 기기를 바꾸거나 캐시를 지우면 사라집니다. 서버로 전송되는 정보는 없습니다.</li>
        </ul>
      </section>

      <section class="about__section" aria-labelledby="about-s3">
        <h2 id="about-s3">실서비스로 갈 때 붙일 3가지 스택</h2>
        <p class="section-lead">"사람만 글을 쓴다"를 실제로 강제하려면 세 겹이 필요해요: <strong>누가(본인확인)</strong> · <strong>사람인지(봇 차단)</strong> · <strong>어떻게 썼는지(서버 검증)</strong>.</p>
        <div class="stack-grid">
          <article class="card stack-card">
            <span class="stack-num" aria-hidden="true">①</span>
            <h3>본인확인 — PASS / 토스·카카오 또는 World ID</h3>
            <p>통신사 명의 기반 본인확인(PASS, 토스·카카오 인증)으로 <strong>1인 1계정</strong>을 강제해요. 익명성을 더 중시하면 홍채·얼굴 기반 <strong>World ID</strong>로 "중복 없는 사람 1명"만 증명하고 개인정보는 남기지 않는 방식을 고를 수 있습니다.</p>
            <p class="stack-meta">역할 · 실명·명의 확인, 1인 1계정 유니크 키 발급</p>
          </article>
          <article class="card stack-card">
            <span class="stack-num" aria-hidden="true">②</span>
            <h3>봇 차단 — Cloudflare Turnstile</h3>
            <p>스크립트·자동화 브라우저의 대량 요청을 CAPTCHA 없이 걸러냅니다. 페이지에서 발급받은 토큰을 서버가 한 번만 검증하는 구조로, Passkey·타이핑 로그와 함께 1차 관문 역할을 해요.</p>
            <p class="stack-meta">역할 · 자동화 트래픽 차단, 서버측 토큰 검증</p>
          </article>
          <article class="card stack-card">
            <span class="stack-num" aria-hidden="true">③</span>
            <h3>서버 검증·저장 — Supabase</h3>
            <p>Auth·Postgres·Edge Function으로 <strong>타이핑 이벤트 로그(키 간격·수정·체류 시간)</strong>를 글과 함께 저장하고 Human Score를 서버에서 다시 계산합니다. <code>human_id UNIQUE</code> 제약으로 1인 1계정을 강제하고, 신고 누적 임계치를 넘은 글은 자동으로 '검토 대기' 큐로 보내요.</p>
            <p class="stack-meta">역할 · 원본 로그 재검증, 1인 1계정 제약, 신고 자동 처리</p>
          </article>
        </div>
      </section>

      <section class="about__section" aria-labelledby="about-s4">
        <h2 id="about-s4">실서비스에서의 흐름</h2>
        <ol class="flow">
          <li><span class="flow__num">1</span><div><strong>기기 인증</strong><span>Passkey / 본인확인으로 계정과 기기를 연결</span></div></li>
          <li><span class="flow__num">2</span><div><strong>봇 차단</strong><span>Cloudflare Turnstile 토큰을 서버가 검증</span></div></li>
          <li><span class="flow__num">3</span><div><strong>타이핑 검증</strong><span>작성 중 수집한 키 이벤트 로그를 서버로 보내 Human Score 재계산</span></div></li>
          <li><span class="flow__num">4</span><div><strong>게시·신고</strong><span>DB 저장 후 게시, 신고 누적 시 자동 검토 큐로 이동</span></div></li>
        </ol>
      </section>

      <section class="about__section" aria-labelledby="about-s5">
        <h2 id="about-s5">MVP vs 실서비스</h2>
        <div class="compare" role="table" aria-label="MVP와 실서비스 비교">
          <div class="compare__row compare__row--head" role="row">
            <span role="columnheader">구분</span><span role="columnheader">지금 MVP (브라우저 데모)</span><span role="columnheader">실서비스 스택</span>
          </div>
          ${[
            ['인증 주체', '내 브라우저(localStorage)', '서버 (Supabase Edge Function)'],
            ['1인 1계정', '불가 — 기기·브라우저 단위', '본인확인 + human_id UNIQUE'],
            ['타이핑 검증', '클라이언트에서 계산', '서버가 원본 로그로 재검증'],
            ['자동화 차단', '없음', 'Cloudflare Turnstile'],
            ['신고 처리', '브라우저에 누적 표시', '임계치 초과 시 자동 검토 큐'],
            ['데이터 보관', '이 기기에만', '암호화된 DB + 관리자 정책'],
          ].map(([a, b, c]) => `<div class="compare__row" role="row">
            <span class="compare__label" role="rowheader">${esc(a)}</span>
            <span class="compare__cell" role="cell"><em class="tag tag--mvp">MVP</em>${esc(b)}</span>
            <span class="compare__cell" role="cell"><em class="tag tag--live">실서비스</em>${esc(c)}</span>
          </div>`).join('')}
        </div>
      </section>

      <section class="about__section about__data" aria-labelledby="about-s6">
        <h2 id="about-s6">내 데모 데이터</h2>
        <p>인증 상태·작성 글·댓글·공감·신고는 모두 이 브라우저의 <code>localStorage</code>에만 저장돼요.</p>
        ${u ? `<p class="about__me"><span class="human-badge"><span class="human-badge__dot" aria-hidden="true"></span>${esc(humanBadge(u.humanId))}</span> <span class="about__me-meta">${u.method === 'passkey' ? 'Passkey 기기 인증' : '데모 인증 모드'} · ${esc(fmtDateTime(new Date(u.verifiedAt).getTime()))} 인증</span></p>` : '<p class="about__me"><span class="about__me-meta">아직 인증하지 않았어요.</span></p>'}
        <div class="about__actions">
          <button class="btn btn--ghost" type="button" data-action="reset-user">인증 정보만 초기화</button>
          <button class="btn btn--danger-ghost" type="button" data-action="reset-all">모든 데모 데이터 초기화</button>
        </div>
      </section>
    </section>`;
  }

  /* ============================================================
   * 토스트 · 모달
   * ============================================================ */
  function showToast(msg, type = 'info') {
    const root = $('toastRoot');
    if (!root) return;
    const t = document.createElement('div');
    t.className = `toast toast--${type}`;
    t.setAttribute('role', type === 'warn' ? 'alert' : 'status');
    t.innerHTML = `<span class="toast__dot" aria-hidden="true"></span><span class="toast__msg">${esc(msg)}</span>`;
    root.appendChild(t);
    while (root.children.length > 3) root.removeChild(root.firstElementChild);
    requestAnimationFrame(() => t.classList.add('is-in'));
    setTimeout(() => {
      t.classList.remove('is-in');
      t.classList.add('is-out');
      setTimeout(() => t.remove(), 260);
    }, 3400);
  }

  function getFocusable(root) {
    return Array.from(root.querySelectorAll('button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'))
      .filter((el) => el.offsetParent !== null || el === document.activeElement);
  }

  function openModal({ title, body, opener }) {
    ui.modalOpener = opener || document.activeElement;
    const root = $('modalRoot');
    root.innerHTML = `
      <div class="modal-backdrop" data-modal-backdrop></div>
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle" tabindex="-1">
        <div class="modal__head">
          <h2 class="modal__title" id="modalTitle">${esc(title)}</h2>
          <button class="modal__close" type="button" data-modal-close aria-label="닫기">✕</button>
        </div>
        <div class="modal__body">${body}</div>
      </div>`;
    root.hidden = false;
    document.body.classList.add('has-modal');
    const modal = root.querySelector('.modal');
    const f = getFocusable(root);
    (f[0] || modal).focus();
  }

  function closeModal() {
    const root = $('modalRoot');
    if (!root || root.hidden) return;
    root.hidden = true;
    root.innerHTML = '';
    document.body.classList.remove('has-modal');
    ui.confirmAction = null;
    const op = ui.modalOpener;
    ui.modalOpener = null;
    if (op && typeof op.focus === 'function' && document.contains(op)) {
      try { op.focus(); } catch { /* noop */ }
    }
  }

  function openConfirm({ title, message, confirmLabel = '확인', danger = false, onConfirm }) {
    ui.confirmAction = onConfirm;
    openModal({
      title,
      body: `<p class="modal__desc">${message}</p>
        <div class="modal__actions">
          <button type="button" class="btn btn--ghost" data-modal-close>취소</button>
          <button type="button" class="btn ${danger ? 'btn--danger' : 'btn--primary'}" data-modal-confirm>${esc(confirmLabel)}</button>
        </div>`,
      opener: document.activeElement,
    });
  }

  function openReportModal(pid) {
    const p = findPost(pid);
    if (!p) return;
    if (!db.user) { navigate('gate'); return; }
    const existing = db.reports[pid];
    const body = `
      <p class="modal__desc">이 글의 어떤 점이 AI(또는 복붙) 같다고 느꼈나요? 사유를 골라 주세요.</p>
      <div class="report-preview">
        <strong>${esc(p.title)}</strong>
        <span>${esc(humanBadge(p.humanId))} · Human ${p.score}${reportCountOf(p) ? ` · 기존 신고 ${reportCountOf(p)}건` : ''}</span>
      </div>
      <form id="reportForm" class="report-form" data-post-id="${esc(pid)}">
        <fieldset class="radio-list">
          <legend class="sr-only">신고 사유</legend>
          ${REPORT_REASONS.map((r) => `<label class="radio-row"><input type="radio" name="reason" value="${r.id}" ${existing && existing.reason === r.id ? 'checked' : ''} required><span>${esc(r.label)}</span></label>`).join('')}
        </fieldset>
        ${existing ? '<p class="hint">이미 신고한 글이에요. 사유를 바꿔 다시 보내면 마지막 사유로 갱신돼요.</p>' : ''}
        <div class="modal__actions">
          <button type="button" class="btn btn--ghost" data-modal-close>취소</button>
          <button type="submit" class="btn btn--primary">${existing ? '신고 사유 변경' : '신고 접수'}</button>
        </div>
      </form>`;
    openModal({ title: '🚩 AI 의심 신고', body, opener: document.activeElement });
  }

  function openUserModal() {
    const u = db.user;
    if (!u) return;
    const body = `
      <div class="user-card">
        <span class="avatar avatar--lg" style="--hue:${hueOf(u.humanId)}" aria-hidden="true">${esc(u.humanId.slice(0, 1))}</span>
        <div>
          <p class="user-card__name">${esc(humanBadge(u.humanId))}</p>
          <p class="user-card__meta">${u.method === 'passkey' ? 'Passkey 기기 인증' : '데모 인증 모드 (실제 본인확인 아님)'}</p>
          <p class="user-card__meta">인증 시각 · ${esc(fmtDateTime(new Date(u.verifiedAt).getTime()))}</p>
        </div>
      </div>
      <p class="modal__desc">이 배지와 글은 지금 사용하는 브라우저(localStorage)에만 저장돼요. 서버로 전송되지 않습니다.</p>
      <div class="modal__actions">
        <button type="button" class="btn btn--ghost" data-modal-close>닫기</button>
        <button type="button" class="btn btn--danger-ghost" data-action="reset-user">인증 정보 초기화</button>
      </div>`;
    openModal({ title: '내 인증 정보', body, opener: document.activeElement });
  }

  function confirmResetUser() {
    openConfirm({
      title: '인증 정보 초기화',
      message: '익명 배지를 초기화하면 다시 인증해야 글을 쓸 수 있어요. 작성한 글·댓글·공감은 그대로 남습니다.',
      confirmLabel: '인증 정보 초기화',
      danger: true,
      onConfirm: () => {
        db.user = null;
        saveDb();
        showToast('인증 정보를 초기화했어요.', 'info');
        navigate('gate');
      },
    });
  }
  function confirmResetAll() {
    openConfirm({
      title: '모든 데모 데이터 초기화',
      message: '이 브라우저에 저장된 인증 정보·내가 쓴 글·댓글·공감·신고가 모두 삭제됩니다. 되돌릴 수 없어요.',
      confirmLabel: '모두 삭제',
      danger: true,
      onConfirm: () => {
        try { localStorage.removeItem(STORE_KEY); } catch { /* noop */ }
        db = defaultDb();
        ui.commentDrafts = {};
        ui.openComments.clear();
        ui.openReports.clear();
        showToast('모든 데모 데이터를 삭제했어요.', 'info');
        if (location.hash === '#gate') applyRoute();
        else location.hash = 'gate';
      },
    });
  }

  /* ============================================================
   * 전역 이벤트 (위임)
   * ============================================================ */
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;

    const confirmBtn = t.closest('[data-modal-confirm]');
    if (confirmBtn) {
      const fn = ui.confirmAction;
      closeModal();
      if (fn) fn();
      return;
    }
    const closeEl = t.closest('[data-modal-close], [data-modal-backdrop]');
    if (closeEl) { closeModal(); return; }

    const nav = t.closest('[data-nav]');
    if (nav) { navigate(nav.dataset.nav); return; }

    const filter = t.closest('[data-filter]');
    if (filter) {
      ui.filter = filter.dataset.filter;
      const main = $('main');
      if (main && ui.view === 'feed') renderFeed(main);
      return;
    }
    const sort = t.closest('[data-sort]');
    if (sort) {
      ui.sort = sort.dataset.sort;
      const main = $('main');
      if (main && ui.view === 'feed') renderFeed(main);
      return;
    }
    const catBtn = t.closest('[data-cat]');
    if (catBtn && ui.composer) {
      ui.composer.cat = catBtn.dataset.cat;
      document.querySelectorAll('#catChips .chip').forEach((b) => {
        const on = b.dataset.cat === ui.composer.cat;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      return;
    }

    const el = t.closest('[data-action]');
    if (!el) return;
    const action = el.dataset.action;
    if (action === 'like') {
      const pid = el.dataset.postId;
      if (!pid) return;
      if (db.likes[pid]) delete db.likes[pid];
      else db.likes[pid] = true;
      saveDb();
      const post = findPost(pid);
      const on = !!db.likes[pid];
      el.classList.toggle('is-liked', on);
      el.setAttribute('aria-pressed', String(on));
      const cnt = el.querySelector('.act__count');
      if (cnt && post) cnt.textContent = String(likesOf(post));
      el.setAttribute('aria-label', `공감 ${post ? likesOf(post) : ''}`);
      el.classList.remove('is-pop');
      void el.offsetWidth;
      el.classList.add('is-pop');
      if (ui.sort === 'likes') refreshFeedList();
    } else if (action === 'toggle-report' || action === 'toggle-comments') {
      const pid = el.dataset.postId;
      const card = el.closest('.post');
      const sec = card ? card.querySelector(action === 'toggle-report' ? '.post__report' : '.post__comments') : null;
      if (!sec) return;
      const willOpen = sec.hidden;
      sec.hidden = !willOpen;
      el.setAttribute('aria-expanded', String(willOpen));
      const set = action === 'toggle-report' ? ui.openReports : ui.openComments;
      if (willOpen) set.add(pid);
      else set.delete(pid);
      if (willOpen && action === 'toggle-comments') {
        const ta = sec.querySelector('.comment-input');
        if (ta) updateCommentForm(ta);
      }
    } else if (action === 'report') {
      openReportModal(el.dataset.postId);
    } else if (action === 'open-user') {
      openUserModal();
    } else if (action === 'reset-user') {
      confirmResetUser();
    } else if (action === 'reset-all') {
      confirmResetAll();
    }
  });

  document.addEventListener('keydown', (e) => {
    const root = $('modalRoot');
    if (root && !root.hidden) {
      if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
      if (e.key === 'Tab') {
        const f = getFocusable(root);
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
      return;
    }
    const t = e.target;
    if (!(t instanceof Element)) return;
    const isComposer = isComposerField(t);
    const isComment = t.classList && t.classList.contains('comment-input');
    if (!isComposer && !isComment) return;

    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'v') {
      e.preventDefault();
      if (isComposer) blockComposerInput('paste', t);
      else blockCommentInput(t, 'paste');
      return;
    }
    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
      const meaningful = e.key.length === 1 || e.key === 'Backspace' || e.key === 'Delete' || e.key === 'Enter' || e.key === 'Process';
      if (meaningful) {
        const ts = Date.now();
        if (isComposer && ui.composer) {
          typingOnKeyDown(ts, e.key, ui.composer.typing);
        } else if (isComment) {
          typingOnKeyDown(ts, e.key, getCommentDraft(t.dataset.postId).typing);
        }
      }
    }
  });

  document.addEventListener('paste', (e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;
    if (isComposerField(t)) { e.preventDefault(); blockComposerInput('paste', t); }
    else if (t.classList.contains('comment-input')) { e.preventDefault(); blockCommentInput(t, 'paste'); }
  });

  document.addEventListener('drop', (e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;
    if (isComposerField(t)) { e.preventDefault(); blockComposerInput('drop', t); }
    else if (t.classList.contains('comment-input')) { e.preventDefault(); blockCommentInput(t, 'drop'); }
  });

  document.addEventListener('beforeinput', (e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;
    const it = e.inputType || '';
    if (it === 'insertFromPaste' || it === 'insertFromPasteAsQuotation' || it === 'insertFromDrop') {
      const kind = it === 'insertFromDrop' ? 'drop' : 'paste';
      if (isComposerField(t)) { e.preventDefault(); blockComposerInput(kind, t); }
      else if (t.classList.contains('comment-input')) { e.preventDefault(); blockCommentInput(t, kind); }
    }
  });

  document.addEventListener('input', (e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;
    if (t.id === 'postTitle' && ui.composer) {
      ui.composer.title = t.value;
      updateComposer();
    } else if (t.id === 'postBody' && ui.composer) {
      ui.composer.body = t.value;
      updateComposer();
    } else if (t.classList.contains('comment-input')) {
      updateCommentForm(t);
    }
  });

  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t instanceof Element && t.id === 'recheckToggle' && ui.composer) {
      ui.composer.recheck = t.checked;
    }
  });

  document.addEventListener('submit', (e) => {
    const form = e.target;
    if (!(form instanceof Element)) return;
    if (form.id === 'composerForm') {
      e.preventDefault();
      onPublishClick();
    } else if (form.id === 'reportForm') {
      e.preventDefault();
      const checked = form.querySelector('input[name="reason"]:checked');
      if (!checked) { showToast('신고 사유를 골라 주세요.', 'info'); return; }
      const pid = form.dataset.postId;
      const post = findPost(pid);
      if (!post) return;
      db.reports[pid] = { reason: checked.value, at: new Date().toISOString() };
      saveDb();
      closeModal();
      showToast('신고가 접수됐어요. 누적 신고는 글에 표시돼요.', 'success');
      refreshFeedList();
    } else if (form.classList.contains('comment-form')) {
      e.preventDefault();
      onSubmitComment(form);
    }
  });

  window.addEventListener('hashchange', () => applyRoute());

  /* ============================================================
   * 시작
   * ============================================================ */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyRoute);
  else applyRoute();
})();
