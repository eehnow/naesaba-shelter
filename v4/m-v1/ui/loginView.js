/* 내사바 v4 · m-v1 · 로그인/가입 오버레이
   - GUEST 화면의 '로그인' 버튼 1개로만 열린다. (강제 닉네임 팝업 없음 — 닉네임은 가입 시 선택 입력)
   - 비밀번호 찾기는 naesaba.app 도메인을 소유하지 않아 이메일 발송이 불가능하므로 '관리자에게 문의' 한 줄로 고정한다.
   - 버튼 중복 클릭 방지: busy 플래그 + 버튼 disabled. 비밀번호는 저장하지 않는다. */
import * as authService from '../auth/authService.js';
import * as overlayManager from './overlayManager.js';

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

let built = false;
let el = null;
let mode = 'login';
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
    '  <form id="v4-login-form" class="v4-form" novalidate>',
    '    <label class="v4-field">아이디',
    '      <input id="v4-login-id" name="login_id" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="40" placeholder="아이디 (예: youngnam)">',
    '    </label>',
    '    <label class="v4-field">비밀번호',
    '      <input id="v4-login-pw" name="password" type="password" autocomplete="current-password" maxlength="72" placeholder="비밀번호 (6자 이상)">',
    '    </label>',
    '    <p class="v4-form-err" id="v4-login-err" role="alert" hidden></p>',
    '    <button type="submit" class="v4-btn v4-btn-primary v4-btn-big" id="v4-login-submit">로그인</button>',
    '  </form>',
    '  <p class="v4-forgot" id="v4-login-forgot">비밀번호를 잊으셨으면 관리자에게 문의해 주세요.</p>',
    '  <p class="v4-switch" id="v4-login-switch">처음 오셨나요? <button type="button" class="v4-link" id="v4-to-signup">가입하기</button></p>',
    '  <form id="v4-signup-form" class="v4-form" novalidate hidden>',
    '    <label class="v4-field">아이디',
    '      <input id="v4-signup-id" name="login_id" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="40" placeholder="아이디 (영문/숫자/한글 2~20자)">',
    '    </label>',
    '    <label class="v4-field">비밀번호',
    '      <input id="v4-signup-pw" name="password" type="password" autocomplete="new-password" maxlength="72" placeholder="비밀번호 (6자 이상)">',
    '    </label>',
    '    <label class="v4-field">닉네임 (선택)',
    '      <input id="v4-signup-nick" name="nickname" type="text" autocomplete="nickname" maxlength="20" placeholder="비워 두면 아이디 그대로 사용">',
    '    </label>',
    '    <p class="v4-form-err" id="v4-signup-err" role="alert" hidden></p>',
    '    <button type="submit" class="v4-btn v4-btn-primary v4-btn-big" id="v4-signup-submit">가입하고 시작하기</button>',
    '  </form>',
    '  <p class="v4-switch" id="v4-signup-switch" hidden>이미 계정이 있나요? <button type="button" class="v4-link" id="v4-to-login">로그인</button></p>',
    '</div>',
  ].join('\n');
  if (root) root.appendChild(el);

  refs = {
    title: el.querySelector('#v4-login-title'),
    notice: el.querySelector('#v4-login-notice'),
    close: el.querySelector('#v4-login-close'),
    loginForm: el.querySelector('#v4-login-form'),
    loginId: el.querySelector('#v4-login-id'),
    loginPw: el.querySelector('#v4-login-pw'),
    loginErr: el.querySelector('#v4-login-err'),
    loginSubmit: el.querySelector('#v4-login-submit'),
    forgot: el.querySelector('#v4-login-forgot'),
    loginSwitch: el.querySelector('#v4-login-switch'),
    toSignup: el.querySelector('#v4-to-signup'),
    signupForm: el.querySelector('#v4-signup-form'),
    signupId: el.querySelector('#v4-signup-id'),
    signupPw: el.querySelector('#v4-signup-pw'),
    signupNick: el.querySelector('#v4-signup-nick'),
    signupErr: el.querySelector('#v4-signup-err'),
    signupSubmit: el.querySelector('#v4-signup-submit'),
    signupSwitch: el.querySelector('#v4-signup-switch'),
    toLogin: el.querySelector('#v4-to-login'),
  };

  overlayManager.registerOverlay({
    id: 'login',
    el: el,
    dismissible: true,
    onOpen: function () { setBusy(false); applyMode(); },
    onClose: function () { setBusy(false); clearSecrets(); hideErrors(); },
  });

  refs.close.addEventListener('click', function () { overlayManager.closeOverlay('login', 'close_button'); });
  refs.toSignup.addEventListener('click', function () { setMode('signup'); });
  refs.toLogin.addEventListener('click', function () { setMode('login'); });
  refs.loginForm.addEventListener('submit', onLoginSubmit);
  refs.signupForm.addEventListener('submit', onSignupSubmit);
}

function showErr(node, text) {
  node.textContent = text;
  node.hidden = false;
}
function hideErrors() {
  if (!refs) return;
  refs.loginErr.hidden = true; refs.loginErr.textContent = '';
  refs.signupErr.hidden = true; refs.signupErr.textContent = '';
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
  el.classList.toggle('is-busy', busy);
  el.setAttribute('aria-busy', busy ? 'true' : 'false');
}

function applyMode() {
  const isLogin = mode === 'login';
  refs.title.textContent = isLogin ? '로그인' : '가입하기';
  refs.loginForm.hidden = !isLogin;
  refs.forgot.hidden = !isLogin;
  refs.loginSwitch.hidden = !isLogin;
  refs.signupForm.hidden = isLogin;
  refs.signupSwitch.hidden = isLogin;
}

export function setMode(next) {
  mode = next === 'signup' ? 'signup' : 'login';
  hideErrors();
  if (refs) {
    applyMode();
    const target = mode === 'signup' ? refs.signupId : refs.loginId;
    try { target.focus({ preventScroll: true }); } catch (e) {}
  }
}

export function open(modeArg, opts) {
  if (!built) return;
  mode = modeArg === 'signup' ? 'signup' : 'login';
  hideErrors();
  const noticeText = (opts && opts.notice) ? String(opts.notice) : '';
  refs.notice.textContent = noticeText;
  refs.notice.hidden = !noticeText;
  const didOpen = overlayManager.openOverlay('login');
  if (didOpen) {
    applyMode();
    try { (mode === 'signup' ? refs.signupId : refs.loginId).focus({ preventScroll: true }); } catch (e) {}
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
