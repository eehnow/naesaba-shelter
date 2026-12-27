/* 내사바 v4 · m-v1 · 로그인/가입 오버레이
   - GUEST 화면의 '로그인' 버튼 1개로만 열린다. (강제 닉네임 팝업 없음 — 닉네임은 가입 시 선택 입력)
   - v5 (2026-12-27): 카카오·구글 간편 로그인(OAuth)을 큰 버튼으로 맨 위에 둔다.
       · 카카오로 시작하기(노란색) · 구글로 시작하기(흰색) — provider: 'kakao' / 'google'
       · 아래 조용한 글씨 링크 '아이디로 로그인' · '직접 가입하기' 는 기본 접힘 — 눌렀을 때만 폼이 펼쳐진다.
       · 아이디로 로그인 폼 안에 '비밀번호를 잊으셨나요? 관리자에게 말씀해 주세요.' 한 줄.
       · 제공자가 아직 켜지지 않았으면(설정이 false) 버튼에 '준비 중' 표시를 띄우고,
         누르면 이동하지 않고 '아직 준비 중이에요. 아이디로 로그인해 주세요.' 안내만 보여 준다(죽은 버튼 방지).
   - 비밀번호 찾기는 naesaba.app 도메인을 소유하지 않아 이메일 발송이 불가능하므로 '관리자에게 문의' 한 줄로 고정한다.
   - 버튼 중복 클릭 방지: busy 플래그 + 버튼 disabled. 비밀번호는 저장하지 않는다.
   - 폰 비밀번호 관리자 자동완성이 바로 뜨도록 form autocomplete="on" · name="username" ·
     autocomplete="username" / "current-password" · type="password"(•••••• 마스킹) 를 유지한다.
     마지막으로 성공한 '아이디'만 localStorage(V4_LAST_ID_KEY)에 기억해 두고, 로그인 창을 열 때(세션 만료 포함)
     아이디를 미리 채워 둔다 — 비밀번호는 절대 저장하지 않는다. */
import * as authService from '../auth/authService.js';
import * as overlayManager from './overlayManager.js';

const LAST_ID_KEY = 'naesaba_v4_last_login_id';

function loadLastId() {
  try { return String(localStorage.getItem(LAST_ID_KEY) || '').trim(); } catch (e) { return ''; }
}
function saveLastId(id) {
  const v = String(id || '').trim();
  if (!v) return;
  try { localStorage.setItem(LAST_ID_KEY, v); } catch (e) { /* 무시 */ }
}

const ERROR_TEXT = {
  bad_id: '아이디는 2~20자의 영문/숫자/한글로 입력해 주세요.',
  invalid: '아이디 또는 비밀번호를 다시 확인해 주세요.',
  rate: '잠시 후 다시 시도해 주세요.',
  network: '인터넷 연결을 확인해 주세요.',
  server: '서버가 잠시 느려요. 잠시 후 다시 시도해 주세요.',
  confirm_needed: '가입은 됐지만 이메일 확인이 필요해요. 관리자에게 문의해 주세요.',
  exists: '이미 있는 아이디예요. 로그인해 주세요.',
  weak_password: '비밀번호는 6자 이상으로 정해 주세요.',
  reserved: '공식 이름(내사바·내사랑바둑이·관리자·운영자·대표)이 들어간 아이디·닉네임은 쓸 수 없어요.',
  busy: '처리 중이에요. 잠시만 기다려 주세요.',
  unknown: '처리하지 못했어요. 잠시 후 다시 시도해 주세요.',
};

const OAUTH_NAME = { kakao: '카카오', google: '구글' };
const OAUTH_ERROR_TEXT = {
  offline: '인터넷에 연결돼 있지 않아요.',
  network: '인터넷 연결을 확인해 주세요.',
  unsupported: '이 브라우저에서는 간편 로그인을 쓸 수 없어요. 아이디로 로그인해 주세요.',
  failed: '간편 로그인을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.',
  busy: '처리 중이에요. 잠시만 기다려 주세요.',
  bad_provider: '지원하지 않는 간편 로그인이에요.',
};

/* 인라인 SVG 아이콘 (이모지 없음) */
const KAKAO_SVG = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="#371D1E" d="M12 3.2c-5 0-9 3.2-9 7.2 0 2.5 1.6 4.7 4.1 6.1-.2 1-.8 3.4-.9 3.9-.1.5.2.5.5.3.3-.2 3.6-2.4 4.9-3.3.1 0 .3 0 .4 0 5 0 9-3.2 9-7.2S17 3.2 12 3.2Z"/></svg>';
const GOOGLE_SVG = '<svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9Z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7Z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.1 0-9.5-3.2-11.2-7.7l-6.5 5C9.6 39.6 16.3 44 24 44Z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.3-2.3 4.2-4.2 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9Z"/></svg>';

let built = false;
let el = null;
let panel = 'none';   /* 'none' | 'login' | 'signup' — 기본은 접힘 */
let busy = false;
let refs = null;

export function initLoginView() {
  if (built) return;
  built = true;
  const root = document.getElementById('v4-overlay-root');
  el = document.createElement('section');
  el.className = 'v4-overlay v4-login-overlay';
  el.id = 'v4-login-overlay';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'v4-login-title');
  el.innerHTML = [
    '<div class="v4-sheet">',
    '  <button type="button" class="v4-overlay-close" id="v4-login-close" aria-label="닫기">×</button>',
    '  <h2 class="v4-sheet-title" id="v4-login-title">로그인</h2>',
    '  <p class="v4-sheet-notice" id="v4-login-notice" hidden></p>',
    '  <div class="v4-oauth" id="v4-oauth">',
    '    <button type="button" class="v4-oauth-btn v4-oauth-kakao" id="v4-oauth-kakao" data-provider="kakao">',
    '      <span class="v4-oauth-ico" aria-hidden="true">' + KAKAO_SVG + '</span>',
    '      <span class="v4-oauth-label">카카오로 시작하기</span>',
    '      <span class="v4-oauth-badge" id="v4-oauth-badge-kakao" hidden>준비 중</span>',
    '    </button>',
    '    <button type="button" class="v4-oauth-btn v4-oauth-google" id="v4-oauth-google" data-provider="google">',
    '      <span class="v4-oauth-ico" aria-hidden="true">' + GOOGLE_SVG + '</span>',
    '      <span class="v4-oauth-label">구글로 시작하기</span>',
    '      <span class="v4-oauth-badge" id="v4-oauth-badge-google" hidden>준비 중</span>',
    '    </button>',
    '    <p class="v4-form-err" id="v4-oauth-err" role="alert" hidden></p>',
    '  </div>',
    '  <div class="v4-manual" id="v4-manual">',
    '    <p class="v4-manual-links" id="v4-manual-links">',
    '      <button type="button" class="v4-link-quiet" id="v4-to-login" aria-expanded="false" aria-controls="v4-login-form">아이디로 로그인</button>',
    '      <span class="v4-manual-dot" aria-hidden="true">·</span>',
    '      <button type="button" class="v4-link-quiet" id="v4-to-signup" aria-expanded="false" aria-controls="v4-signup-form">직접 가입하기</button>',
    '    </p>',
    '    <form id="v4-login-form" class="v4-form" autocomplete="on" novalidate hidden>',
    '      <label class="v4-field">아이디',
    '        <input id="v4-login-id" name="username" type="text" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="next" maxlength="40" placeholder="아이디 (예: 내사바)">',
    '      </label>',
    '      <label class="v4-field">비밀번호',
    '        <input id="v4-login-pw" name="password" type="password" autocomplete="current-password" enterkeyhint="go" maxlength="72" placeholder="비밀번호 (6자 이상)">',
    '      </label>',
    '      <p class="v4-form-err" id="v4-login-err" role="alert" hidden></p>',
    '      <button type="submit" class="v4-btn v4-btn-primary v4-btn-big" id="v4-login-submit">로그인</button>',
    '      <p class="v4-forgot" id="v4-login-forgot">비밀번호를 잊으셨나요? 관리자에게 말씀해 주세요.</p>',
    '    </form>',
    '    <form id="v4-signup-form" class="v4-form" autocomplete="on" novalidate hidden>',
    '      <label class="v4-field">아이디',
    '        <input id="v4-signup-id" name="username" type="text" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="40" placeholder="아이디 (영문/숫자/한글 2~20자)">',
    '      </label>',
    '      <label class="v4-field">비밀번호',
    '        <input id="v4-signup-pw" name="password" type="password" autocomplete="new-password" maxlength="72" placeholder="비밀번호 (6자 이상)">',
    '      </label>',
    '      <label class="v4-field">닉네임 (선택)',
    '        <input id="v4-signup-nick" name="nickname" type="text" autocomplete="nickname" maxlength="20" placeholder="비워 두면 아이디 그대로 사용">',
    '      </label>',
    '      <p class="v4-form-err" id="v4-signup-err" role="alert" hidden></p>',
    '      <button type="submit" class="v4-btn v4-btn-primary v4-btn-big" id="v4-signup-submit">가입하고 시작하기</button>',
    '      <p class="v4-switch">이미 계정이 있으면 <button type="button" class="v4-link" id="v4-signup-to-login">아이디로 로그인</button></p>',
    '    </form>',
    '  </div>',
    '</div>',
  ].join('\n');
  if (root) root.appendChild(el);

  refs = {
    title: el.querySelector('#v4-login-title'),
    notice: el.querySelector('#v4-login-notice'),
    close: el.querySelector('#v4-login-close'),
    oauthKakao: el.querySelector('#v4-oauth-kakao'),
    oauthGoogle: el.querySelector('#v4-oauth-google'),
    oauthBadgeKakao: el.querySelector('#v4-oauth-badge-kakao'),
    oauthBadgeGoogle: el.querySelector('#v4-oauth-badge-google'),
    oauthErr: el.querySelector('#v4-oauth-err'),
    toLogin: el.querySelector('#v4-to-login'),
    toSignup: el.querySelector('#v4-to-signup'),
    loginForm: el.querySelector('#v4-login-form'),
    loginId: el.querySelector('#v4-login-id'),
    loginPw: el.querySelector('#v4-login-pw'),
    loginErr: el.querySelector('#v4-login-err'),
    loginSubmit: el.querySelector('#v4-login-submit'),
    forgot: el.querySelector('#v4-login-forgot'),
    signupForm: el.querySelector('#v4-signup-form'),
    signupId: el.querySelector('#v4-signup-id'),
    signupPw: el.querySelector('#v4-signup-pw'),
    signupNick: el.querySelector('#v4-signup-nick'),
    signupErr: el.querySelector('#v4-signup-err'),
    signupSubmit: el.querySelector('#v4-signup-submit'),
    signupToLogin: el.querySelector('#v4-signup-to-login'),
  };

  overlayManager.registerOverlay({
    id: 'login',
    el: el,
    dismissible: true,
    onOpen: function () { setBusy(false); prefillLastId(); applyPanel(); },
    onClose: function () { setBusy(false); clearSecrets(); hideErrors(); },
  });

  refs.close.addEventListener('click', function () { overlayManager.closeOverlay('login', 'close_button'); });
  refs.oauthKakao.addEventListener('click', function () { onOAuthClick('kakao'); });
  refs.oauthGoogle.addEventListener('click', function () { onOAuthClick('google'); });
  refs.toSignup.addEventListener('click', function () { setPanel(panel === 'signup' ? 'none' : 'signup', true); });
  refs.toLogin.addEventListener('click', function () { setPanel(panel === 'login' ? 'none' : 'login', true); });
  refs.signupToLogin.addEventListener('click', function () { setPanel('login', true); });
  refs.loginForm.addEventListener('submit', onLoginSubmit);
  refs.signupForm.addEventListener('submit', onSignupSubmit);
}

function showErr(node, text) {
  if (!node) return;
  node.textContent = text;
  node.hidden = false;
}
function hideErrors() {
  if (!refs) return;
  refs.loginErr.hidden = true; refs.loginErr.textContent = '';
  refs.signupErr.hidden = true; refs.signupErr.textContent = '';
  refs.oauthErr.hidden = true; refs.oauthErr.textContent = '';
}
function clearSecrets() {
  if (!refs) return;
  refs.loginPw.value = '';
  refs.signupPw.value = '';
}

function setBusy(b) {
  busy = !!b;
  if (!refs) return;
  refs.loginSubmit.disabled = busy;
  refs.signupSubmit.disabled = busy;
  refs.oauthKakao.disabled = busy;
  refs.oauthGoogle.disabled = busy;
  el.classList.toggle('is-busy', busy);
  el.setAttribute('aria-busy', busy ? 'true' : 'false');
}

/* 마지막 로그인 아이디를 미리 채운다 — 비밀번호 칸은 언제나 비어 있고 •••••• 로 가려진다 */
function prefillLastId() {
  if (!refs || !refs.loginId) return false;
  const last = loadLastId();
  if (!last) return false;
  if (!refs.loginId.value) refs.loginId.value = last;
  return true;
}

/* 접힌 패널 상태를 화면에 반영한다 — 기본은 'none'(접힘) */
function applyPanel() {
  if (!refs) return;
  const isLogin = panel === 'login';
  const isSignup = panel === 'signup';
  refs.loginForm.hidden = !isLogin;
  refs.signupForm.hidden = !isSignup;
  refs.toLogin.setAttribute('aria-expanded', isLogin ? 'true' : 'false');
  refs.toSignup.setAttribute('aria-expanded', isSignup ? 'true' : 'false');
  refs.toLogin.classList.toggle('is-active', isLogin);
  refs.toSignup.classList.toggle('is-active', isSignup);
}

function setPanel(next, focus) {
  panel = (next === 'login' || next === 'signup') ? next : 'none';
  hideErrors();
  if (!refs) return;
  applyPanel();
  if (focus && panel !== 'none') {
    const target = panel === 'signup' ? refs.signupId : (refs.loginId.value ? refs.loginPw : refs.loginId);
    try { target.focus({ preventScroll: true }); } catch (e) {}
  }
}

export function setMode(next) {
  setPanel(next === 'signup' ? 'signup' : 'login', true);
}

/* 제공자 설정 확인 결과를 버튼에 반영: 켜져 있지 않으면 '준비 중' 배지를 띄운다 */
function applyProviderBadge(provider, enabled) {
  if (!refs) return;
  const isKakao = provider === 'kakao';
  const btn = isKakao ? refs.oauthKakao : refs.oauthGoogle;
  const badge = isKakao ? refs.oauthBadgeKakao : refs.oauthBadgeGoogle;
  if (!btn || !badge) return;
  const soon = enabled === false;
  btn.classList.toggle('is-soon', soon);
  btn.dataset.available = soon ? 'false' : (enabled === true ? 'true' : 'unknown');
  badge.hidden = !soon;
}

async function refreshOAuthBadges() {
  let st = null;
  try { st = await authService.checkOAuthProviders({ force: true }); } catch (e) { st = null; }
  if (!built || !refs) return;
  applyProviderBadge('kakao', st && st.ok ? st.kakao : null);
  applyProviderBadge('google', st && st.ok ? st.google : null);
}

async function onOAuthClick(provider) {
  if (busy || !refs) return;
  hideErrors();
  setBusy(true);
  let leaving = false;
  try {
    const res = await authService.startOAuth(provider);
    if (res && res.ok) { leaving = true; return; }
    const code = (res && res.code) || 'failed';
    let msg;
    if (code === 'not_enabled') msg = (OAUTH_NAME[provider] || '간편') + ' 로그인은 아직 준비 중이에요. 아이디로 로그인해 주세요.';
    else msg = OAUTH_ERROR_TEXT[code] || OAUTH_ERROR_TEXT.failed;
    showErr(refs.oauthErr, msg);
    if (code === 'not_enabled') applyProviderBadge(provider, false);
    else if (code === 'network' || code === 'offline') refreshOAuthBadges();
  } catch (err) {
    showErr(refs.oauthErr, OAUTH_ERROR_TEXT.network);
  } finally {
    if (!leaving) setBusy(false);
  }
}

export function open(modeArg, opts) {
  if (!built) return;
  panel = modeArg === 'signup' ? 'signup' : 'none';
  hideErrors();
  let noticeText = (opts && opts.notice) ? String(opts.notice) : '';
  if (!noticeText && typeof authService.consumeOAuthNotice === 'function') {
    noticeText = authService.consumeOAuthNotice() || '';
  }
  refs.notice.textContent = noticeText;
  refs.notice.hidden = !noticeText;
  const prefilled = prefillLastId();
  const didOpen = overlayManager.openOverlay('login');
  if (didOpen) {
    applyPanel();
    if (panel === 'signup') {
      try { refs.signupId.focus({ preventScroll: true }); } catch (e) {}
    } else if (panel === 'login') {
      const target = (prefilled && refs.loginId.value) ? refs.loginPw : refs.loginId;
      try { target.focus({ preventScroll: true }); } catch (e) {}
    }
    refreshOAuthBadges();
  }
}

export function close() { overlayManager.closeOverlay('login', 'closed'); }
export function isOpen() { return overlayManager.getStack().indexOf('login') >= 0; }

async function onLoginSubmit(e) {
  e.preventDefault();
  if (busy || !refs) return;
  hideErrors();
  const id = refs.loginId.value.trim();
  const pw = refs.loginPw.value;
  if (!id) { showErr(refs.loginErr, '아이디를 입력해 주세요.'); try { refs.loginId.focus(); } catch (err) {} return; }
  if (!pw) { showErr(refs.loginErr, '비밀번호를 입력해 주세요.'); try { refs.loginPw.focus(); } catch (err) {} return; }
  setBusy(true);
  try {
    const res = await authService.signIn(id, pw);
    if (res && res.ok) {
      saveLastId(id);
      clearSecrets();
      overlayManager.closeOverlay('login', 'success');
      return;
    }
    showErr(refs.loginErr, ERROR_TEXT[(res && res.code) || 'unknown'] || ERROR_TEXT.unknown);
  } catch (err) {
    showErr(refs.loginErr, ERROR_TEXT.network);
  } finally {
    setBusy(false);
  }
}

async function onSignupSubmit(e) {
  e.preventDefault();
  if (busy || !refs) return;
  hideErrors();
  const id = refs.signupId.value.trim();
  const pw = refs.signupPw.value;
  const nick = refs.signupNick.value.trim();
  if (!authService.loginIdValid(id)) { showErr(refs.signupErr, ERROR_TEXT.bad_id); try { refs.signupId.focus(); } catch (err) {} return; }
  if (authService.isReservedName && authService.isReservedName(id)) { showErr(refs.signupErr, ERROR_TEXT.reserved); try { refs.signupId.focus(); } catch (err) {} return; }
  if (nick && authService.isReservedName && authService.isReservedName(nick)) { showErr(refs.signupErr, ERROR_TEXT.reserved); try { refs.signupNick.focus(); } catch (err) {} return; }
  if (pw.length < 6) { showErr(refs.signupErr, ERROR_TEXT.weak_password); try { refs.signupPw.focus(); } catch (err) {} return; }
  setBusy(true);
  try {
    const res = await authService.signUp(id, pw, nick);
    if (res && res.ok) {
      saveLastId(id);
      clearSecrets();
      overlayManager.closeOverlay('login', 'success');
      return;
    }
    showErr(refs.signupErr, ERROR_TEXT[(res && res.code) || 'unknown'] || ERROR_TEXT.unknown);
  } catch (err) {
    showErr(refs.signupErr, ERROR_TEXT.network);
  } finally {
    setBusy(false);
  }
}
