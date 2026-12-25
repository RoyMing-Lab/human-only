#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""사람만(SaramMan) 로컬 Playwright QA — projects/human-only

검증 항목
- 1280px 데스크톱 / 390px 모바일: 콘솔 에러 0건, 가로 오버플로 0px
- 인증 게이트: Passkey 호출·실패 안내(데모 인증으로 명확히 전환) → 슬라이드 확인 → 익명 배지 발급·저장
- 글쓰기: paste/drop/beforeinput/Ctrl+V 복붙 차단(토스트·카운트), Human Score 상승, 조건 미달 시 게시 차단 사유
- 게시(재확인 토글 → 모달 확인) → 피드 상단 노출, 인증 리포트 펼치기, 댓글(복붙 차단 포함), 공감, AI 의심 신고
- 카테고리 필터 / 정렬(최신순·공감순·휴먼점수순)
- 새로고침 후 localStorage 유지(인증·내 글·공감·신고·댓글)
- 인증 구조 안내 뷰(한계·3스택) 노출

실행:
  cd /workspace
  LD_LIBRARY_PATH=/workspace/.libs/usr/lib/x86_64-linux-gnu python3 projects/human-only/qa_local.py
"""
import json
import os
import random
import re
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
WS = os.path.abspath(os.path.join(ROOT, '..', '..'))
SHOT = os.path.join(WS, 'downloads', 'human-only')
os.makedirs(SHOT, exist_ok=True)

PORT = 8813
BASE = f'http://127.0.0.1:{PORT}/index.html'

results = []
overflows = {}


def check(name, cond, detail=''):
    ok = bool(cond)
    results.append({'name': name, 'ok': ok, 'detail': str(detail)[:500]})
    mark = '✅' if ok else '❌'
    print(f'  {mark} {name}' + (f' — {detail}' if (detail and not ok) else ''))
    return ok


def overflow_x(page):
    return page.evaluate(
        "() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth"
    )


def record_overflow(page, key):
    v = overflow_x(page)
    overflows[key] = v
    return v


class CdpTyper:
    """실제 키보드 이벤트(CDP Input.dispatchKeyEvent)로 한글을 타이핑한다.
    Playwright의 keyboard.type은 비ASCII 문자에 keydown을 발생시키지 않으므로 CDP를 사용."""

    def __init__(self, page, cdp, seed=20261225):
        self.page = page
        self.cdp = cdp
        self.rnd = random.Random(seed)

    def _key(self, ch):
        self.cdp.send('Input.dispatchKeyEvent', {
            'type': 'keyDown', 'key': ch, 'text': ch, 'unmodifiedText': ch,
        })
        self.cdp.send('Input.dispatchKeyEvent', {'type': 'keyUp', 'key': ch})

    def type_text(self, text, lo=0.055, hi=0.235, pause_chance=0.06):
        for ch in text:
            self._key(ch)
            delay = self.rnd.uniform(lo, hi)
            if self.rnd.random() < pause_chance:
                delay += self.rnd.uniform(0.25, 0.5)
            time.sleep(delay)

    def backspace(self, n=1):
        for _ in range(n):
            self.page.keyboard.press('Backspace')
            time.sleep(self.rnd.uniform(0.06, 0.16))


def attach_errors(page, bucket, tag):
    page.on('console', lambda m: bucket.append({'tag': tag, 'type': 'console.' + m.type, 'text': m.text}) if m.type == 'error' else None)
    page.on('pageerror', lambda e: bucket.append({'tag': tag, 'type': 'pageerror', 'text': str(e)}))


def main():
    errors = []
    requests_seen = []
    screenshots = []

    srv = subprocess.Popen(
        [sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1'],
        cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    time.sleep(1.0)

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()

            # ============================================================
            # 1) 데스크톱 1280px
            # ============================================================
            print('\n[1] 데스크톱 1280px — 인증 게이트')
            ctx = browser.new_context(viewport={'width': 1280, 'height': 1180}, device_scale_factor=2, locale='ko-KR')
            page = ctx.new_page()
            attach_errors(page, errors, 'desktop')
            page.on('request', lambda r: requests_seen.append(r.url))
            cdp = ctx.new_cdp_session(page)
            typer = CdpTyper(page, cdp)

            page.goto(BASE, wait_until='load')
            page.wait_for_selector('.gate')
            page.wait_for_function("() => !document.getElementById('pkSupport').textContent.includes('확인하는 중')", timeout=5000)

            check('게이트: 첫 방문 시 휴먼 인증 게이트 표시', page.locator('.gate').count() == 1)
            check('게이트: 해시 라우트 #gate', page.evaluate('location.hash') == '#gate', page.evaluate('location.hash'))
            check('게이트: 데스크톱 가로 오버플로 0px', record_overflow(page, 'gate_desktop') <= 0, overflows['gate_desktop'])
            pk_text = page.inner_text('#pkSupport')
            check('게이트: Passkey 지원 여부 안내 문구 노출', len(pk_text) > 10, pk_text)
            check('게이트: 인증 완료 버튼 초기 비활성', page.is_disabled('#btnIssue'))

            page.screenshot(path=os.path.join(SHOT, 'gate_desktop.png'))
            screenshots.append('gate_desktop.png')

            # Passkey 실제 호출 → 이 환경에서는 거부(SecurityError) → 데모 안내
            page.click('#btnPasskey')
            page.wait_for_function(
                "() => { const e = document.getElementById('passkeyError'); const r = document.getElementById('step1Result'); return (e && !e.hidden) || (r && !r.hidden); }",
                timeout=10000,
            )
            if page.is_visible('#passkeyError'):
                err_txt = page.inner_text('#passkeyError')
                check('Passkey: 미지원 환경에서 거부 사유 + 데모 인증 안내 표시(실제 PASS인 척 안 함)', '데모 인증' in err_txt, err_txt)
                check('Passkey: 실패 후에도 1단계는 대기 상태 유지', page.inner_text('#step1State') == '대기', page.inner_text('#step1State'))
            else:
                check('Passkey: 실제 Passkey 등록 성공', 'Passkey' in page.inner_text('#step1Result'))

            # 데모 인증 모드 선택
            page.click('#btnDemo')
            check('데모 인증: 1단계 완료 표시', page.inner_text('#step1State') == '완료', page.inner_text('#step1State'))
            check('데모 인증: 결과 문구에 "실제 본인확인이 아닌 체험용" 명시', '실제 본인확인이 아닌' in page.inner_text('#step1Result'))
            check('게이트: 슬라이드 전에는 인증 완료 버튼 비활성', page.is_disabled('#btnIssue'))

            # 슬라이드 드래그 (사람 확인)
            hb = page.locator('#sliderHandle').bounding_box()
            sb = page.locator('#slider').bounding_box()
            x0 = hb['x'] + hb['width'] / 2
            y0 = hb['y'] + hb['height'] / 2
            travel = sb['width'] - hb['width'] - 10
            page.mouse.move(x0, y0)
            page.mouse.down()
            for i in range(1, 15):
                page.mouse.move(x0 + travel * (i / 14) * 0.99, y0 + (i % 2), steps=1)
                page.wait_for_timeout(16)
            page.mouse.up()
            page.wait_for_timeout(300)
            check('사람 확인: 슬라이드 드래그 완료', page.inner_text('#step2State') == '완료', page.inner_text('#step2State'))
            check('게이트: 1·2단계 완료 후 인증 완료 버튼 활성', not page.is_disabled('#btnIssue'))

            page.click('#btnIssue')
            page.wait_for_selector('#feedTitle')
            db = page.evaluate("JSON.parse(localStorage.getItem('saramman:v1'))")
            user = db.get('user') or {}
            hid = user.get('humanId', '')
            check('배지 발급: 휴먼 #XXXX 형태 익명 배지', bool(re.fullmatch(r'[0-9A-F]{4}', hid)), hid)
            check('배지 발급: 인증 방식 demo · 인증 시각 저장', user.get('method') == 'demo' and bool(user.get('verifiedAt')), user)
            chip = page.inner_text('.human-chip')
            check('헤더: 익명 배지·인증 방식 칩 표시', f'휴먼 #{hid}' in chip and '데모' in chip, chip)
            check('라우팅: 인증 완료 후 #feed 이동', page.evaluate('location.hash') == '#feed')

            # ============================================================
            # 2) 피드 — 시드·필터·정렬
            # ============================================================
            print('\n[2] 피드 — 시드 글 · 카테고리 필터 · 정렬')
            record_overflow(page, 'feed_desktop')
            check('피드: 데스크톱 가로 오버플로 0px', overflows['feed_desktop'] <= 0, overflows['feed_desktop'])
            check('피드: 시드 글 6개 노출', page.locator('.post').count() == 6, page.locator('.post').count())
            check('피드: 시드 글 모두 "예시 글" 배지', page.locator('.post .badge--seed').count() == 6, page.locator('.post .badge--seed').count())
            check('피드: 각 글에 Human Score 배지', page.locator('.post .score-badge').count() == 6)
            check('피드: AI 의심 신고 누적 글이 표시됨', '2건' in page.locator('.post[data-post-id="seed-5"] .post__warn').inner_text())

            page.click('[data-filter="worry"]')
            worry_cats = page.locator('.post .cat-tag').all_inner_texts()
            check('필터: 고민 카테고리 → 2개, 모두 고민', page.locator('.post').count() == 2 and all('고민' in t for t in worry_cats), worry_cats)
            page.click('[data-filter="all"]')
            check('필터: 전체 → 6개 복귀', page.locator('.post').count() == 6)

            page.click('[data-sort="likes"]')
            check('정렬: 공감순 첫 글 = seed-2 (27표)', page.locator('.post').first.get_attribute('data-post-id') == 'seed-2',
                  page.locator('.post').first.get_attribute('data-post-id'))
            page.click('[data-sort="score"]')
            check('정렬: 휴먼점수순 첫 글 = seed-1 (94점)', page.locator('.post').first.get_attribute('data-post-id') == 'seed-1',
                  page.locator('.post').first.get_attribute('data-post-id'))
            page.click('[data-sort="new"]')
            check('정렬: 최신순 첫 글 = seed-1 (2시간 전)', page.locator('.post').first.get_attribute('data-post-id') == 'seed-1')

            # ============================================================
            # 3) 글쓰기 — 비정상 패턴 차단 · 복붙 차단
            # ============================================================
            print('\n[3] 글쓰기 — 복붙 차단 · 비정상 패턴 게시 차단')
            page.click('.nav__btn[data-nav="write"]')
            page.wait_for_selector('#composerForm')
            record_overflow(page, 'composer_desktop')
            check('에디터: 데스크톱 가로 오버플로 0px', overflows['composer_desktop'] <= 0, overflows['composer_desktop'])
            check('에디터: 초기 게시 버튼 비활성', page.is_disabled('#btnPublish'))
            reasons0 = page.inner_text('#gateReasons')
            check('에디터: 미달 사유 목록 표시(제목·본문·시간·키·점수)', all(k in reasons0 for k in ['제목', '본문', '15초', '키 입력', 'Human Score']), reasons0)

            # (a) 스크립트로 값만 채운 경우(키 입력 기록 없음) → 게시 차단
            page.fill('#postTitle', '스크립트로 채운 제목')
            page.fill('#postBody', '이 본문은 키 입력 없이 값만 채워진 비정상 입력입니다. ' * 5)
            page.wait_for_timeout(350)
            score_fill = int(page.inner_text('#ringValue'))
            reasons_fill = page.inner_text('#gateReasons')
            check('비정상 입력: 키 입력 0회 → Human Score 60 미만', score_fill < 60, score_fill)
            check('비정상 입력: 게시 차단 + 사유 안내(키 입력·Human Score)', page.is_disabled('#btnPublish') and ('키 입력' in reasons_fill and 'Human Score' in reasons_fill), reasons_fill)

            # (b) 새로고침으로 깨끗한 에디터에서 복붙 차단 테스트
            page.reload(wait_until='load')
            page.wait_for_selector('#composerForm')
            check('에디터: 새로고침 후 입력 상태 초기화', page.input_value('#postBody') == '' and page.inner_text('#statKeys') == '0회')

            flags = page.evaluate("""() => {
              const body = document.getElementById('postBody');
              const out = {};
              const pe = new ClipboardEvent('paste', { bubbles: true, cancelable: true });
              body.dispatchEvent(pe); out.paste = pe.defaultPrevented;
              const de = new DragEvent('drop', { bubbles: true, cancelable: true });
              body.dispatchEvent(de); out.drop = de.defaultPrevented;
              const ie = new InputEvent('beforeinput', { bubbles: true, cancelable: true, inputType: 'insertFromPaste' });
              body.dispatchEvent(ie); out.beforeinput = ie.defaultPrevented;
              return out;
            }""")
            check('복붙 차단: paste 이벤트 preventDefault', flags.get('paste') is True, flags)
            check('복붙 차단: drop 이벤트 preventDefault', flags.get('drop') is True, flags)
            check('복붙 차단: beforeinput(insertFromPaste) preventDefault', flags.get('beforeinput') is True, flags)
            stat_paste = page.inner_text('#statPaste')
            check('복붙 차단: 차단 횟수 3회 카운트', stat_paste == '3회', stat_paste)
            toast_texts = page.locator('.toast').all_inner_texts()
            check('복붙 차단: 안내 토스트 표시', any('복붙은 사용할 수 없어요' in t for t in toast_texts), toast_texts)

            # 실제 키보드 Ctrl+V도 차단
            page.click('#postBody')
            page.keyboard.press('Control+v')
            page.wait_for_timeout(150)
            check('복붙 차단: Ctrl+V 키 차단 + 카운트 4회', page.inner_text('#statPaste') == '4회' and page.input_value('#postBody') == '',
                  (page.inner_text('#statPaste'), page.input_value('#postBody')))

            # ============================================================
            # 4) 실제 타이핑 → Human Score 상승 → 게시
            # ============================================================
            print('\n[4] 글쓰기 — 실제 타이핑으로 Human Score 상승 · 게시')
            title = '가양동 카페에서 보낸 오후'
            body = ('오늘 오후에 가양동 골목 카페에 갔는데 창가 자리가 비어 있길래 바로 앉았어요. '
                    '주인장님이 직접 내려주신 드립 커피가 꽤 향긋했고, 옆자리 아저씨가 읽던 신문 소리가 유난히 편안하게 들리더라고요. '
                    '비 오는 날에는 이런 자리가 최고인 것 같아요. 다음 주에 아내랑 다시 와야겠습니다.')

            page.click('.chip[data-cat="daily"]')
            page.click('#postTitle')
            typer.type_text(title, lo=0.06, hi=0.2, pause_chance=0.0)
            page.click('#postBody')
            split = body.index(' 주인장님')
            typer.type_text(body[:split], lo=0.055, hi=0.24, pause_chance=0.12)
            time.sleep(0.35)
            typer.type_text('ㅁ', lo=0.1, hi=0.1, pause_chance=0.0)   # 오타
            typer.backspace(2)                                        # 오타 + 직전 글자 삭제
            typer.type_text(body[split - 1:], lo=0.055, hi=0.24, pause_chance=0.1)

            check('타이핑: 본문 값이 의도한 텍스트와 일치', page.input_value('#postBody') == body, page.input_value('#postBody')[:60])
            check('타이핑: 키 입력 30회 이상', '회' in page.inner_text('#statKeys') and int(page.inner_text('#statKeys').replace('회', '')) >= 30, page.inner_text('#statKeys'))
            check('타이핑: 백스페이스 2회 카운트', page.inner_text('#statBack') == '2회', page.inner_text('#statBack'))
            cv_txt = page.inner_text('#statCv')
            check('타이핑: 리듬 변동계수(CV) 계산됨', cv_txt not in ('–', ''), cv_txt)
            page.wait_for_timeout(400)
            score_live = int(page.inner_text('#ringValue'))
            check('Human Score: 60점 이상으로 상승', score_live >= 60, score_live)
            check('에디터: 모든 조건 충족 시 게시 버튼 활성 + 통과 안내', (not page.is_disabled('#btnPublish')) and '모든 확인을 통과' in page.inner_text('#gateReasons'),
                  (page.is_disabled('#btnPublish'), page.inner_text('#gateReasons')))
            breakdown = [page.inner_text(x) for x in ('#valRhythm', '#valTime', '#valEdit', '#valDensity')]
            check('Human Score: 4개 항목 배점 합 = 점수', sum(int(b.split('/')[0]) for b in breakdown) == score_live, (breakdown, score_live))

            # 복붙 시도 1회 더 → 토스트가 보이는 상태로 스크린샷
            page.evaluate("""() => {
              const body = document.getElementById('postBody');
              body.focus();
              body.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true }));
            }""")
            page.wait_for_timeout(300)
            check('복붙 차단: 차단 횟수 5회로 증가', page.inner_text('#statPaste') == '5회', page.inner_text('#statPaste'))
            page.screenshot(path=os.path.join(SHOT, 'composer_desktop.png'))
            screenshots.append('composer_desktop.png')

            # 재확인 토글 → 모달 확인 → 게시
            page.click('label.switch')
            check('게시 전 재확인 토글 켜짐', page.is_checked('#recheckToggle'))
            page.click('#btnPublish')
            page.wait_for_selector('#modalRoot:not([hidden]) .modal')
            check('게시: 재확인 모달 표시', '게시 전 한 번 더 확인' in page.inner_text('#modalTitle'), page.inner_text('#modalTitle'))
            page.click('[data-modal-confirm]')
            page.wait_for_selector('#feedTitle')
            page.wait_for_timeout(350)

            db = page.evaluate("JSON.parse(localStorage.getItem('saramman:v1'))")
            myposts = db.get('myPosts', [])
            check('게시: localStorage에 내 글 1개 저장', len(myposts) == 1, len(myposts))
            mypost = myposts[0]
            pid = mypost['id']
            rep = mypost.get('report', {})
            check('게시: 글 카테고리·제목·본문 저장', mypost.get('cat') == 'daily' and mypost.get('title') == title and mypost.get('body') == body, mypost.get('cat'))
            check('게시: 리포트에 복붙·드래그 차단 5회(복붙 4+드래그 1)·수정 2회·인증 방식 기록',
                  rep.get('pasteBlocked', 0) + rep.get('dropBlocked', 0) == 5 and rep.get('pasteBlocked') == 4 and rep.get('dropBlocked') == 1
                  and rep.get('backspaces') == 2 and mypost.get('method') == 'demo', rep)
            check('게시: 게시 시점 Human Score 60 이상 저장', mypost.get('score', 0) >= 60, mypost.get('score'))

            first = page.locator('.post').first
            check('피드: 새 글이 최신순 맨 위에 노출', first.get_attribute('data-post-id') == pid, first.get_attribute('data-post-id'))
            check('피드: 새 글에 "내 글" 배지 + 예시 글 배지 없음', first.locator('.badge--mine').count() == 1 and first.locator('.badge--seed').count() == 0)
            check('피드: 새 글 제목·Human Score 배지 표시', title in first.inner_text() and 'Human' in first.locator('.score-badge').inner_text(), first.locator('.score-badge').inner_text())
            check('피드: 새 글 작성자 배지 = 휴먼 #%s' % hid, f'휴먼 #{hid}' in first.locator('.human-badge').inner_text())

            page.wait_for_function("() => document.querySelectorAll('.toast').length === 0", timeout=6000)
            page.wait_for_timeout(150)
            page.screenshot(path=os.path.join(SHOT, 'feed_desktop.png'))
            screenshots.append('feed_desktop.png')

            # ============================================================
            # 5) 인증 리포트 · 공감 · AI 의심 신고 · 댓글
            # ============================================================
            print('\n[5] 인증 리포트 · 공감 · AI 의심 신고 · 댓글')
            card = page.locator(f'.post[data-post-id="{pid}"]')
            card.locator('[data-action="toggle-report"]').click()
            rep_sec = card.locator('.post__report')
            rep_txt = rep_sec.inner_text()
            check('리포트: 펼치면 셀 8개 표시', rep_sec.locator('.report-cell').count() == 8, rep_sec.locator('.report-cell').count())
            check('리포트: 체류 시간·수정·복붙 차단·인증 방식 포함',
                  all(k in rep_txt for k in ['작성 체류 시간', '수정(백스페이스)', '복붙 차단', '5회', '데모 인증 모드']), rep_txt[:120])
            page.wait_for_timeout(320)
            page.screenshot(path=os.path.join(SHOT, 'report_desktop.png'))
            screenshots.append('report_desktop.png')

            like_btn = card.locator('[data-action="like"]')
            like_btn.click()
            check('공감: 클릭 시 카운트 1 · aria-pressed=true', like_btn.get_attribute('aria-pressed') == 'true' and like_btn.locator('.act__count').inner_text() == '1',
                  (like_btn.get_attribute('aria-pressed'), like_btn.locator('.act__count').inner_text()))
            like_btn.click()
            check('공감: 재클릭 시 취소(0)', like_btn.get_attribute('aria-pressed') == 'false' and like_btn.locator('.act__count').inner_text() == '0')
            like_btn.click()

            seed1_like = page.locator('.post[data-post-id="seed-1"] [data-action="like"]')
            seed1_like.click()
            check('공감: 시드 글 18 → 19', seed1_like.locator('.act__count').inner_text() == '19', seed1_like.locator('.act__count').inner_text())

            # AI 의심 신고 (seed-5: 기존 2건 → 3건)
            s5 = page.locator('.post[data-post-id="seed-5"]')
            s5.locator('[data-action="report"]').click()
            page.wait_for_selector('#reportForm')
            check('신고 모달: 사유 4개 라디오 + 대상 글 표시', page.locator('#reportForm .radio-row').count() == 4 and '최근 유행하는 앱들' in page.inner_text('.report-preview'))
            page.click('#reportForm .radio-row:has-text("복붙한 흔적이 의심돼요")')
            page.locator('#reportForm button[type="submit"]').click()
            page.wait_for_selector('#modalRoot', state='hidden')
            warn_txt = page.locator('.post[data-post-id="seed-5"] .post__warn').inner_text()
            check('신고: 누적 3건 + "검토 대기" 표시', '3건' in warn_txt and '검토 대기' in warn_txt, warn_txt)
            db = page.evaluate("JSON.parse(localStorage.getItem('saramman:v1'))")
            check('신고: localStorage에 사유 저장', (db.get('reports') or {}).get('seed-5', {}).get('reason') == 'r_paste', db.get('reports'))

            # 댓글 (복붙 차단 포함)
            card = page.locator(f'.post[data-post-id="{pid}"]')
            card.locator('[data-action="toggle-comments"]').click()
            cform = card.locator('.comment-form')
            cin = card.locator('.comment-input')
            cin.click()
            paste_prevented = page.evaluate("""() => {
              const ta = document.querySelector('.comment-input');
              const e = new ClipboardEvent('paste', { bubbles: true, cancelable: true });
              ta.dispatchEvent(e);
              return e.defaultPrevented;
            }""")
            check('댓글: 복붙 차단(preventDefault) + 차단 안내', paste_prevented is True and '복붙 차단 1회' in cform.inner_text(), cform.inner_text())
            cin.click()
            comment_text = '와, 직접 타이핑한 티가 나네요. 반가워요!'
            typer.type_text(comment_text, lo=0.07, hi=0.24, pause_chance=0.05)
            check('댓글: 직접 타이핑 후 등록 버튼 활성', not cform.locator('button[type="submit"]').is_disabled(), cform.inner_text())
            cform.locator('button[type="submit"]').click()
            page.wait_for_timeout(350)
            card = page.locator(f'.post[data-post-id="{pid}"]')
            c_txt = card.locator('.comments__list').inner_text()
            check('댓글: 목록에 표시 + 휴먼 배지·Human 점수', comment_text in c_txt and f'휴먼 #{hid}' in c_txt and 'Human' in c_txt, c_txt)
            check('댓글: 등록 후 입력창 비워짐', card.locator('.comment-input').input_value() == '', card.locator('.comment-input').input_value())
            db = page.evaluate("JSON.parse(localStorage.getItem('saramman:v1'))")
            check('댓글: localStorage에 저장', len((db.get('comments') or {}).get(pid, [])) == 1)

            # ============================================================
            # 6) 새로고침 후 영속성
            # ============================================================
            print('\n[6] 새로고침 후 localStorage 유지')
            page.reload(wait_until='load')
            page.wait_for_selector('#feedTitle')
            page.wait_for_timeout(300)
            chip2 = page.inner_text('.human-chip')
            check('유지: 인증 배지·방식 유지', f'휴먼 #{hid}' in chip2 and '데모' in chip2, chip2)
            first2 = page.locator('.post').first
            check('유지: 내 글이 피드 맨 위에 유지', first2.get_attribute('data-post-id') == pid and first2.locator('.badge--mine').count() == 1)
            like2 = first2.locator('[data-action="like"]')
            check('유지: 내 글 공감 상태 유지', like2.get_attribute('aria-pressed') == 'true' and like2.locator('.act__count').inner_text() == '1')
            seed1_like2 = page.locator('.post[data-post-id="seed-1"] [data-action="like"]')
            check('유지: 시드 글 공감(19) 유지', seed1_like2.locator('.act__count').inner_text() == '19')
            check('유지: AI 의심 신고 3건 유지', '3건' in page.locator('.post[data-post-id="seed-5"] .post__warn').inner_text())
            first2.locator('[data-action="toggle-comments"]').click()
            check('유지: 내 글 댓글 유지', comment_text in first2.locator('.comments__list').inner_text())
            check('유지: 글 개수 7개(시드 6 + 내 글 1)', page.locator('.post').count() == 7, page.locator('.post').count())

            # ============================================================
            # 7) 인증 구조 안내 + 내 인증 정보 모달
            # ============================================================
            print('\n[7] 인증 구조 안내 · 모달')
            page.click('.nav__btn[data-nav="about"]')
            page.wait_for_selector('#aboutTitle')
            record_overflow(page, 'about_desktop')
            check('안내: 데스크톱 가로 오버플로 0px', overflows['about_desktop'] <= 0, overflows['about_desktop'])
            about_txt = page.inner_text('.about')
            for kw, label in [('100% AI 차단은 기술적으로 불가능', '한계 명시'), ('PASS', '① PASS/토스·카카오'), ('World ID', '① World ID'),
                              ('Cloudflare Turnstile', '② Turnstile'), ('Supabase', '③ Supabase'), ('서버', '서버측 검증'), ('localStorage', 'localStorage 한계')]:
                check(f'안내: {label} 포함', kw in about_txt, kw)
            check('안내: 실서비스 스택 카드 3개', page.locator('.stack-card').count() == 3)
            page.screenshot(path=os.path.join(SHOT, 'about_desktop.png'), full_page=False)
            screenshots.append('about_desktop.png')

            page.click('.human-chip')
            page.wait_for_selector('#modalRoot:not([hidden]) .modal')
            check('모달: 내 인증 정보 표시', f'휴먼 #{hid}' in page.inner_text('.modal') and '데모 인증 모드' in page.inner_text('.modal'))
            page.keyboard.press('Escape')
            page.wait_for_selector('#modalRoot', state='hidden')
            check('모달: Esc 닫기 + 포커스 복귀', page.evaluate("document.activeElement && document.activeElement.classList.contains('human-chip')"))

            check('데스크톱: 콘솔 에러 0건', len([e for e in errors if e['tag'] == 'desktop']) == 0, [e for e in errors if e['tag'] == 'desktop'][:3])
            check('네트워크: 외부 도메인 요청 없음(전부 로컬)', all(u.startswith(f'http://127.0.0.1:{PORT}') for u in requests_seen),
                  [u for u in requests_seen if not u.startswith(f'http://127.0.0.1:{PORT}')][:3])

            ctx.close()

            # ============================================================
            # 8) 모바일 390px
            # ============================================================
            print('\n[8] 모바일 390px')
            mctx = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='ko-KR')
            mpage = mctx.new_page()
            attach_errors(mpage, errors, 'mobile')
            mpage.goto(BASE, wait_until='load')
            mpage.wait_for_selector('.gate')
            mpage.wait_for_function("() => !document.getElementById('pkSupport').textContent.includes('확인하는 중')", timeout=5000)
            check('모바일: 게이트 가로 오버플로 0px', record_overflow(mpage, 'gate_mobile') <= 0, overflows['gate_mobile'])
            mpage.screenshot(path=os.path.join(SHOT, 'gate_mobile.png'))
            screenshots.append('gate_mobile.png')

            mpage.click('#btnDemo')
            mpage.focus('#sliderHandle')
            mpage.keyboard.press('End')
            mpage.wait_for_timeout(250)
            check('모바일: 키보드(End)로 사람 확인 완료', mpage.inner_text('#step2State') == '완료')
            mpage.click('#btnIssue')
            mpage.wait_for_selector('#feedTitle')
            mpage.wait_for_function("() => document.querySelectorAll('.toast').length === 0", timeout=7000)
            mpage.wait_for_timeout(250)
            check('모바일: 피드 가로 오버플로 0px', record_overflow(mpage, 'feed_mobile') <= 0, overflows['feed_mobile'])
            check('모바일: 시드 글 6개 표시', mpage.locator('.post').count() == 6)
            mpage.screenshot(path=os.path.join(SHOT, 'feed_mobile.png'))
            screenshots.append('feed_mobile.png')

            mpage.click('.nav__btn[data-nav="write"]')
            mpage.wait_for_selector('#composerForm')
            check('모바일: 에디터 가로 오버플로 0px', record_overflow(mpage, 'composer_mobile') <= 0, overflows['composer_mobile'])
            mpage.click('.nav__btn[data-nav="about"]')
            mpage.wait_for_selector('#aboutTitle')
            check('모바일: 안내 뷰 가로 오버플로 0px', record_overflow(mpage, 'about_mobile') <= 0, overflows['about_mobile'])

            # 모바일 피드에서 게시글 카드 펼침(리포트/댓글)에서도 오버플로 확인
            mpage.click('.nav__btn[data-nav="feed"]')
            mpage.wait_for_selector('#feedTitle')
            mpage.locator('.post').first.locator('[data-action="toggle-report"]').click()
            mpage.locator('.post').first.locator('[data-action="toggle-comments"]').click()
            mpage.wait_for_timeout(200)
            check('모바일: 리포트·댓글 펼친 상태 오버플로 0px', record_overflow(mpage, 'feed_mobile_expanded') <= 0, overflows['feed_mobile_expanded'])
            check('모바일: 콘솔 에러 0건', len([e for e in errors if e['tag'] == 'mobile']) == 0, [e for e in errors if e['tag'] == 'mobile'][:3])
            mctx.close()
            browser.close()
    finally:
        srv.terminate()
        try:
            srv.wait(timeout=3)
        except Exception:
            srv.kill()

    # ============================================================
    # 결과 요약
    # ============================================================
    passed = sum(1 for r in results if r['ok'])
    failed = len(results) - passed
    summary = {
        'generatedAt': time.strftime('%Y-%m-%d %H:%M:%S'),
        'baseUrl': BASE,
        'total': len(results),
        'passed': passed,
        'failed': failed,
        'consoleErrors': errors,
        'overflows': overflows,
        'screenshots': sorted(set(screenshots)),
        'results': results,
    }
    report_path = os.path.join(SHOT, 'qa_report.json')
    with open(report_path, 'w', encoding='utf-8') as f:
        json.dump(summary, f, ensure_ascii=False, indent=2)

    print('\n============================================================')
    print(f'  QA 결과: {passed}/{len(results)} 통과, {failed} 실패 | 콘솔 에러 {len(errors)}건')
    print(f'  오버플로: {overflows}')
    print(f'  리포트: {report_path}')
    for r in results:
        if not r['ok']:
            print('  ❌ FAIL:', r['name'], '—', r['detail'])
    if errors:
        print('  console errors:', json.dumps(errors, ensure_ascii=False)[:800])
    sys.exit(0 if failed == 0 and not errors else 1)


if __name__ == '__main__':
    main()
