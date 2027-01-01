/* 내사바 v4 · 내 정보의 닉네임 바꾸기 (한 번 바꾸면 30일 잠금)
   · 옛 2D 화면과 같은 규칙: 가입 때 정한 이름은 한 번 바로 바꿀 수 있고, 바꾼 뒤에는 30일 뒤에 다시.
   · 30일 확인은 앱에서 합니다(profiles.nickname_changed_at). 서버 규칙은 바꾸지 않았습니다.
   · 다른 파일을 가져오지 않아 연습 화면에서도 그대로 씁니다. */
const DAY = 86400000;

export function nickLock(p, uid, now) {
  const changed = Date.parse((p && p.nickname_changed_at) || '') || 0;
  const created = Date.parse((p && p.created_at) || '') || 0;
  let ls = 0;
  if (uid) { try { ls = parseInt(localStorage.getItem('naesaba_nick_chg_' + uid) || '0', 10) || 0; } catch (e) { /* 무시 */ } }
  /* 가입할 때 함께 찍힌 시각(1시간 안)은 '바꾼 적 없음' */
  const signupStamp = !changed || (created && Math.abs(changed - created) <= 3600000);
  const base = Math.max(ls, signupStamp ? 0 : changed);
  const until = base ? base + 30 * DAY : 0;
  const t = now || Date.now();
  return { locked: until > t, until: until, days: until > t ? Math.ceil((until - t) / DAY) : 0 };
}

const day = (ms) => { const d = new Date(ms); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; };
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const CSS = '.v4nk p{margin:6px 2px;font-size:.95rem;line-height:1.5;color:#4d5a54}.v4nk .err{color:#b3261e;font-weight:800}' +
  '.v4nk input{box-sizing:border-box;width:100%;height:48px;padding:0 12px;border-radius:14px;border:1.5px solid #d9ded7;font:inherit;font-size:1.05rem}' +
  '.v4nk .row{display:flex;gap:8px;margin-top:8px}.v4nk button{flex:1;width:100%;min-height:48px;border-radius:14px;border:1.5px solid #d9ded7;background:#fff;color:#1d3327;font:inherit;font-weight:800;cursor:pointer}' +
  '.v4nk button.go{background:#0e8577;border-color:#0e8577;color:#fff}.v4nk button:disabled{opacity:.5}';

/* opts.who() → { uid, profile, admin } | null · opts.save(nick) → Promise<'ok'|'taken'|'locked'|'fail'> · opts.reserved(nick) */
export function createNickBox(host, opts) {
  if (!document.getElementById('v4nk-css')) {
    const s = document.createElement('style'); s.id = 'v4nk-css'; s.textContent = CSS; document.head.appendChild(s);
  }
  const box = document.createElement('div'); box.className = 'v4nk'; host.appendChild(box);
  let uid = '', mode = 'idle', next = '', msg = '', busy = false;

  function draw() {
    const who = opts.who();
    if (!who) { box.innerHTML = ''; return; }
    const lock = nickLock(who.profile, who.uid);
    let h = '<p>지금 닉네임 <b>' + esc(who.profile.nickname) + '</b></p>';
    if (lock.locked) {
      h += '<button type="button" disabled>닉네임 바꾸기</button>' +
        '<p>' + (mode === 'done' ? '바꿨어요. ' : '') + '<b>' + day(lock.until) + '</b>부터 다시 바꿀 수 있어요. (' + lock.days + '일 남음)</p>';
    } else if (mode === 'edit') {
      h += '<p>한 번 바꾸면 <b>30일 동안</b> 다시 못 바꿔요.</p>' +
        '<input type="text" maxlength="20" autocomplete="off" placeholder="새 닉네임" aria-label="새 닉네임" value="' + esc(next) + '">' +
        '<div class="row"><button type="button" data-nk="cancel">취소</button><button type="button" class="go" data-nk="ask">다음</button></div>';
    } else if (mode === 'confirm') {
      const off = busy ? ' disabled' : '';
      h += '<p><b>' + esc(next) + '</b> (으)로 바꿀까요?<br>바꾸면 <b>' + day(Date.now() + 30 * DAY) + '</b>까지 다시 못 바꿔요.</p>' +
        '<div class="row"><button type="button" data-nk="back"' + off + '>아니요</button><button type="button" class="go" data-nk="save"' + off + '>' + (busy ? '바꾸는 중' : '네, 바꿀게요') + '</button></div>';
    } else {
      h += '<button type="button" data-nk="edit">닉네임 바꾸기</button><p>한 번 바꾸면 30일 동안 다시 못 바꿔요.</p>';
    }
    if (msg) h += '<p class="err" role="alert">' + esc(msg) + '</p>';
    box.innerHTML = h;
  }

  function ask() {
    const who = opts.who(), inp = box.querySelector('input');
    if (!who || !inp) return;
    let v = inp.value; try { v = v.normalize('NFC'); } catch (e) { /* 무시 */ }
    v = v.trim(); next = v; msg = '';
    if (!v) msg = '새 닉네임을 적어 주세요.';
    else if (v === String(who.profile.nickname || '').trim()) msg = '지금 쓰는 닉네임이에요.';
    else if (!who.admin && opts.reserved(v)) msg = '공식 이름(내사바·관리자·운영자 등)은 쓸 수 없어요.';
    else mode = 'confirm';
    draw();
  }

  async function save() {
    if (busy || mode !== 'confirm') return;
    busy = true; msg = ''; draw();
    let r = 'fail';
    try { r = await opts.save(next); } catch (e) { r = 'fail'; }
    busy = false;
    if (r === 'ok') mode = 'done';
    else if (r === 'locked') mode = 'idle';
    else if (r === 'taken') { mode = 'edit'; msg = '이미 쓰고 있는 사람이 있어요.'; }
    else msg = '바꾸지 못했어요. 잠시 뒤에 다시 해 주세요.';
    draw();
  }

  box.addEventListener('click', function (e) {
    const b = e.target.closest ? e.target.closest('[data-nk]') : null;
    if (!b || busy) return;
    const a = b.getAttribute('data-nk');
    if (a === 'ask') return ask();
    if (a === 'save') return save();
    msg = '';
    if (a === 'edit') { mode = 'edit'; next = ''; }
    else mode = a === 'back' ? 'edit' : 'idle';
    draw();
    const inp = box.querySelector('input'); if (inp) inp.focus();
  });
  box.addEventListener('keydown', function (e) { if (e.key === 'Enter' && mode === 'edit') { e.preventDefault(); ask(); } });

  return {
    /* 입력 중에는 다시 그리지 않습니다 */
    render: function () {
      const who = opts.who(), id = who ? who.uid : '';
      if (id !== uid) { uid = id; mode = 'idle'; msg = ''; next = ''; busy = false; }
      else if (id && (mode === 'edit' || mode === 'confirm')) return;
      draw();
    },
  };
}
