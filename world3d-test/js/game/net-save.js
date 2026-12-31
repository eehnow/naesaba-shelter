/* world3d · js/game/net-save.js — 서버 연결·로그인·저장·보상 (핵심: 저장 형식 v:1 은 바꾸지 않는다)
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
'use strict';
  function levelFromExp(exp){
    exp = Math.max(0, Number(exp) || 0);
    var lv = 1;
    while (lv < EXP_TABLE.length - 1 && EXP_TABLE[lv + 1] <= exp) lv++;
    if (lv > EXP_MAX_LV) lv = EXP_MAX_LV;
    return lv;
  }
  function expForLevel(lv){ return EXP_TABLE[lv] || 0; }
  // v3.4 (#15): 2D(부모 홈페이지)가 토큰을 갱신하면 localStorage 만 바뀐다 → 3D 메모리(NET.session)를 저장 세션과 항상 맞춘다
  function netSyncSession(){
    try {
      var s = netLoadSession();
      if (!s) return;
      var cur = NET.session;
      if (!cur || cur.access_token !== s.access_token || (cur.refresh_token || '') !== (s.refresh_token || '')){
        NET.session = s;
        if (s.user) NET.user = s.user;
      }
    } catch (e) {}
  }
  function sbToken(){ netSyncSession(); return (NET.session && NET.session.access_token) || ''; }
  function mkSbErr(status, data){ var e = new Error('sb ' + status); e.status = status; e.data = data; return e; }
  function sbReq(method, path, query, body, prefer, retried){
    var url = SB_URL + '/rest/v1/' + path + (query ? ('?' + query) : '');
    var headers = { apikey: SB_KEY, Authorization: 'Bearer ' + (sbToken() || SB_KEY) };
    if (prefer) headers['Prefer'] = prefer;
    var opt = { method: method, headers: headers };
    /* v3.5 egress: 8초 timeout — 무한 대기·연결 누적 방지 */
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var tid = ctrl ? setTimeout(function(){ try { ctrl.abort(); } catch (e) {} }, 8000) : null;
    if (ctrl) opt.signal = ctrl.signal;
    if (body !== undefined && body !== null){ headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
    var done = function(){ if (tid){ clearTimeout(tid); tid = null; } };
    return fetch(url, opt).then(function(r){
      return r.text().then(function(txt){
        var data = null;
        if (txt){ try { data = JSON.parse(txt); } catch (e) { data = txt; } }
        if (!r.ok){
          if (r.status === 401 && !retried && NET.session && NET.session.refresh_token){
            done();
            return netRefresh().then(function(s){ if (s) return sbReq(method, path, query, body, prefer, true); throw mkSbErr(r.status, data); });
          }
          throw mkSbErr(r.status, data);
        }
        return data;
      });
    }).then(function(v){ done(); return v; }, function(e){ done(); throw e; });
  }
  function sbRpc(name, args){ return sbReq('POST', 'rpc/' + name, '', args || {}, null); }
  function w3pWait(k){ var s = __w3p[k]; return !!(s && s.next && Date.now() < s.next); }
  function w3pOK(k){ __w3p[k] = null; }
  function w3pErr(k, base){ var s = __w3p[k] || { n: 0, next: 0 }; s.n = Math.min(3, (s.n || 0) + 1); s.next = Date.now() + base * Math.min(4, Math.pow(2, s.n)); __w3p[k] = s; }
  function w3pVisOK(){ var t = Date.now(); if (t - __w3vis < 5000) return false; __w3vis = t; return true; }
  function sbGet(path, query){
    if (path === 'app_config'){
      var ck = String(query || ''), c = __w3cfg[ck];
      if (c && Date.now() - c.t < 30000) return Promise.resolve(c.v);
      return sbReq('GET', path, query, null, null).then(function(v){ __w3cfg[ck] = { t: Date.now(), v: v }; return v; });
    }
    return sbReq('GET', path, query, null, null);
  }
  function sbPost(path, query, body, prefer){ return sbReq('POST', path, query, body, prefer || 'return=minimal'); }
  function sbPatch(path, query, body){ return sbReq('PATCH', path, query, body, 'return=minimal'); }
  function netParseSession(raw){ try { var s = JSON.parse(raw || 'null'); return (s && s.access_token) ? s : null; } catch (e) { return null; } }
  function netLoadSession(){
    var s = null;
    try { s = netParseSession(localStorage.getItem(AUTH_SESS_KEY)); } catch (e) {}
    if (!s){ try { s = netParseSession(localStorage.getItem(AUTH_SESS_BAK_KEY)); if (s) localStorage.setItem(AUTH_SESS_KEY, JSON.stringify(s)); } catch (e) {} }
    return s;
  }
  function netSaveSession(s){
    NET.session = s || null;
    try {
      if (s){ localStorage.setItem(AUTH_SESS_KEY, JSON.stringify(s)); localStorage.setItem(AUTH_SESS_BAK_KEY, JSON.stringify(s)); }
      else { localStorage.removeItem(AUTH_SESS_KEY); localStorage.removeItem(AUTH_SESS_BAK_KEY); }
    } catch (e) {}
  }
  function netSessionExp(s){
    if (!s) return 0;
    if (s.expires_at) return Number(s.expires_at) || 0;
    try { var p = JSON.parse(atob(String(s.access_token).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); return Number(p.exp) || 0; } catch (e) { return 0; }
  }
  function netRefresh(){
    // v3.4 (#15): 2D 와 같은 세션 키를 공유하므로 'Web Lock → 최신 저장 세션 재확인 → 갱신' 순서로 한 번만
    //   · 두 프레임이 같은 회전식 refresh_token 을 동시에 쓰면 두 번째가 400 invalid_grant → 로그아웃되던 문제 해결
    //   · 실패해도 저장 세션을 지우지 않는다 (로그아웃은 netLogout 명시 호출 때만)
    function doRefresh(){
      var cur = netLoadSession();
      if (!cur && NET.session) cur = NET.session;
      if (!cur || !cur.refresh_token) return Promise.resolve(null);
      if ((netSessionExp(cur) - Date.now() / 1000) > 300 && cur.access_token){
        NET.session = cur; if (cur.user) NET.user = cur.user; return Promise.resolve(cur);   // 잠금 안에서 보니 이미 새 세션
      }
      var usedToken = cur.refresh_token;
      return fetch(SB_URL + '/auth/v1/token?grant_type=refresh_token', {
        method: 'POST', headers: { apikey: SB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: usedToken })
      }).then(function(r){
        if (!r.ok){
          var latest = netLoadSession();   // 다른 프레임이 방금 새 세션으로 바꿔 놓았으면 그것을 채택
          if (latest && latest.refresh_token !== usedToken && latest.access_token){
            NET.session = latest; if (latest.user) NET.user = latest.user; return latest;
          }
          return null;
        }
        return r.json().then(function(j){
          var s2 = {}, k;
          for (k in cur) s2[k] = cur[k];
          for (k in j) s2[k] = j[k];
          if (!s2.expires_at && j.expires_in) s2.expires_at = Math.floor(Date.now() / 1000) + (Number(j.expires_in) || 3600);
          if (!s2.user && cur.user) s2.user = cur.user;
          netSaveSession(s2); NET.user = s2.user || NET.user;
          return s2;
        });
      }, function(){ return null; });
    }
    try {
      if (typeof navigator !== 'undefined' && navigator.locks && navigator.locks.request){
        return navigator.locks.request('naesaba_v4_auth_refresh', function(){ return doRefresh(); });
      }
    } catch (e) {}
    return doRefresh();
  }
  function base64url(bytes){
    var b = new Uint8Array(bytes), s = '';
    for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function netLogin(provider){
    if (!(window.crypto && crypto.subtle && crypto.getRandomValues)){ toast('이 브라우저에서는 로그인 창을 열 수 없어요'); return; }
    var rnd = new Uint8Array(48); crypto.getRandomValues(rnd);
    var verifier = base64url(rnd);
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)).then(function(dig){
      var ch = base64url(dig);
      try { localStorage.setItem(PKCE_KEY, verifier); } catch (e) {}
      var redirect = location.origin + location.pathname.replace(/index\.html$/, '');
      location.href = SB_URL + '/auth/v1/authorize?provider=' + encodeURIComponent(provider) + '&code_challenge=' + ch + '&code_challenge_method=s256&redirect_to=' + encodeURIComponent(redirect);
    }, function(){ toast('로그인을 시작하지 못했어요'); });
  }
  function netHandleRedirect(){
    var q, hq;
    try { q = new URLSearchParams(location.search); } catch (e) { q = new URLSearchParams(); }
    try { hq = new URLSearchParams(String(location.hash || '').replace(/^#/, '')); } catch (e) { hq = new URLSearchParams(); }
    var err = q.get('error_description') || q.get('error') || hq.get('error_description') || hq.get('error');
    if (err){ try { history.replaceState(history.state, '', location.pathname); } catch (e) {} return Promise.resolve(false); }
    var at = hq.get('access_token'), rt = hq.get('refresh_token');
    if (at && rt){
      var expIn = Number(hq.get('expires_in')) || 3600;
      var s = { access_token: at, refresh_token: rt, token_type: hq.get('token_type') || 'bearer', expires_in: expIn, expires_at: Math.floor(Date.now() / 1000) + expIn };
      try { var p = JSON.parse(atob(at.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); if (p && p.sub) s.user = { id: p.sub, email: p.email || '' }; } catch (e) {}
      netSaveSession(s); NET.user = s.user || null;
      try { history.replaceState(history.state, '', location.pathname); } catch (e) {}
      return Promise.resolve(true);
    }
    var code = q.get('code');
    if (!code) return Promise.resolve(false);
    var verifier = ''; try { verifier = localStorage.getItem(PKCE_KEY) || ''; } catch (e) {}
    return fetch(SB_URL + '/auth/v1/token?grant_type=pkce', {
      method: 'POST', headers: { apikey: SB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ auth_code: code, code_verifier: verifier })
    }).then(function(r){ return r.json().then(function(j){ if (!r.ok) throw new Error(j.error_description || j.msg || ('token ' + r.status)); return j; }); })
      .then(function(j){
        if (!j.expires_at && j.expires_in) j.expires_at = Math.floor(Date.now() / 1000) + Number(j.expires_in);
        netSaveSession(j); NET.user = j.user || null;
        try { localStorage.removeItem(PKCE_KEY); } catch (e) {}
        try { history.replaceState(history.state, '', location.pathname); } catch (e) {}
        return true;
      }, function(){ try { history.replaceState(history.state, '', location.pathname); } catch (e) {} return false; });
  }
  function sbGetUser(token){
    return fetch(SB_URL + '/auth/v1/user', { headers: { apikey: SB_KEY, Authorization: 'Bearer ' + token } })
      .then(function(r){ if (!r.ok) throw mkSbErr(r.status, null); return r.json(); });
  }
  function netLogout(){
    var s = NET.session;
    if (s && s.access_token){
      try { fetch(SB_URL + '/auth/v1/logout', { method: 'POST', headers: { apikey: SB_KEY, Authorization: 'Bearer ' + s.access_token } }).catch(function(){}); } catch (e) {}
    }
    netSaveSession(null);
    NET.sim = false;
    NET.loggedIn = false; NET.user = null; NET.profile = null; NET.isAdmin = false; NET.owned = [];
    Object.keys(NET.peers).forEach(function(id){ peerRemove(id); });
    NET.msgs = []; NET.seen = {}; NET.chatSinceMs = 0; renderChat();   // v4.25: 다시 로그인하면 최근 30분을 처음부터 받게
    closeSheet('acct');
    netApplyProfile();
    toast('로그아웃했어요 · 게스트로 이어서 즐겨요');
  }
  function isAdminProfile(){
    try {
      var p = NET.profile || {};
      if (p.role === 'admin' || p.is_admin === true) return true;   // 정규 운영자(유기견TV) = profiles.role === 'admin'
      var em = String((NET.user && NET.user.email) || p.email || '').toLowerCase();
      if (em && ADMIN_EMAILS.indexOf(em) >= 0) return true;
      var nick = String(p.nickname || '').trim().toLowerCase();
      if (nick && ADMIN_NICKS.indexOf(nick) >= 0) return true;
      var meta = (NET.user && NET.user.user_metadata) || {};
      var lid = String(meta.login_id || meta.nickname || meta.preferred_username || '').trim().toLowerCase();
      if (lid && ADMIN_LOGIN_IDS.indexOf(lid) >= 0) return true;
      return false;
    } catch (e) { return false; }
  }
  function adminAllowed(){
    if (NET.isAdmin) return true;
    // 오프라인 로컬 개발 조건에서만 ?admin=1 허용 (게스트 + localhost). 실제 일반 로그인 유저에겐 절대 허용하지 않는다.
    var lh = (location.hostname === 'localhost' || location.hostname === '127.0.0.1');
    return Q.get('admin') === '1' && lh && !NET.loggedIn;
  }
  function applyAdminUI(){
    var ok = adminAllowed();
    document.body.classList.toggle('admin', ok);
    var b = document.getElementById('btn-operator');
    // v3.5: admin 도 '운영자' 버튼/바를 숨긴다 — 0.5초 롱프레스 이동은 항상 ON (화면 가림 0%, 일반 유저 완전 비활성)
    if (b){ b.hidden = true; b.style.display = 'none'; b.setAttribute('aria-hidden', 'true'); }
    var bar = document.getElementById('op-bar');
    if (bar) bar.hidden = true;
    // v3.6 (16:48 지시): 모든 유저(로그인 member 포함 · 게스트 포함)가 운동장 소품/오브제를 0.5초 롱프레스로 옮길 수 있다
    //   (전설 식물만 admin 전용 — initOperator 의 pointerdown 에서 막는다)
    OP.on = true;
  }
  function netApplyProfile(){
    NET.isAdmin = isAdminProfile();
    if (NET.loggedIn && NET.profile){
      NET.owned = Array.isArray(NET.profile.owned_items) ? NET.profile.owned_items.slice() : [];
      P2.coin = Number(NET.profile.coins) || 0;
      P2.exp = Number(NET.profile.exp) || 0;
      P2.level = levelFromExp(P2.exp);
    } else if (!NET.loggedIn){
      try { var g = JSON.parse(localStorage.getItem('naesaba-v4-world-p2') || 'null'); if (g){ P2.coin = g.coin | 0; P2.exp = g.exp | 0; } } catch (e) {}
      P2.level = levelFromExp(P2.exp);
    }
    updateHud(); syncWardrobeUI(); shopRender(); renderMe(); renderAcct(); renderChat(); applyAdminUI();
    if (EMBED) parentPost(w3dAuthPayload());   // 2026-12-25: 로그인/프로필 변화 → 홈페이지 헤더·상점 연동
  }
  // world3d_state 테이블 사용 가능 여부 — app_config('world3d_phase3') 표시줄을 먼저 확인한다.
  //   (이 표시줄은 supabase_phase3_migration.sql 이 넣는다. 200 OK 로 항상 열리므로 없는 테이블에 404 요청을 보내 콘솔 오류를 내지 않는다)
  function sbProbe3d(){
    return sbGet('app_config', 'select=value&key=eq.world3d_phase3&limit=1').then(function(rows){ return !!(Array.isArray(rows) && rows[0]); }, function(){ return false; });
  }
  // v4.10 (2026-12-27): v4 로그인 계정 자동 연동 — profiles → public_profiles → v4 캐시 → v4 세션(user_metadata) 순.
  //   · 유튜브 닉네임을 다시 묻는 '프로필 만들기' 화면 폐지 (이중 닉네임 금지)
  //   · 프로필 행이 정말 없을 때만 ignore-duplicates 로 행을 만들어 준다 — 기존 행의 코인·경험치는 절대 덮지 않는다
  function v4CacheProfile(uid){
    try {
      var raw = localStorage.getItem('naesaba_v4_cache_v1:' + String(uid) + ':profile');
      if (!raw) return null;
      var e = JSON.parse(raw); var d = e && e.data;
      return (d && typeof d === 'object' && !Array.isArray(d)) ? d : null;
    } catch (er) { return null; }
  }
  function v4NickFromUser(u, p){
    u = u || {}; p = p || {};
    if (p.nickname) return String(p.nickname);
    var meta = u.user_metadata || {};
    var n = meta.nickname || meta.name || meta.full_name || meta.user_name || meta.preferred_username || meta.login_id || '';
    n = String(n || '').trim();
    if (!n){
      var em = String(u.email || p.email || '');
      if (em){ var loc = em.split('@')[0].replace(/^id_/, ''); if (loc && loc.indexOf('h_') !== 0) n = loc; }
    }
    return n;
  }
  function v4AutoCreateProfile(uid, nick){
    if (!uid || !NET.session || !NET.session.access_token || NET.sim) return;
    if (V4_SELF_PROFILE[uid]) return;
    V4_SELF_PROFILE[uid] = true;
    var nk = String(nick || '봉사자').slice(0, 20);
    var now = new Date().toISOString();
    var row = { id: uid, nickname: nk, email: (NET.user && NET.user.email) || '', provider: 'v4', nickname_changed_at: now, updated_at: now, exp: 0, level: 1, avatar_base: 'girl' };
    sbPost('profiles', 'on_conflict=id', row, 'resolution=ignore-duplicates,return=representation').then(function(res){
      var saved = (Array.isArray(res) && res[0]) ? res[0] : null;
      if (saved && saved.nickname){
        NET.profile = Object.assign({}, NET.profile || {}, saved);
        try { localStorage.setItem('naesaba_v4_cache_v1:' + String(uid) + ':profile', JSON.stringify({ uid: String(uid), ts: Date.now(), data: NET.profile })); } catch (eC) {}
        try { netApplyProfile(); } catch (eA) {}
      } else {
        // 행이 이미 있었다(ignore) → 실제 행을 다시 읽어 코인·경험치·역할을 맞춘다
        sbGet('profiles', 'select=*&id=eq.' + encodeURIComponent(uid) + '&limit=1').then(function(rows){
          if (Array.isArray(rows) && rows[0] && rows[0].nickname){ NET.profile = rows[0]; try { netApplyProfile(); } catch (eB) {} }
        }, function(){});
      }
    }, function(){ V4_SELF_PROFILE[uid] = false; });
  }
  function netLoadProfile(){
    var uid = NET.user && NET.user.id;
    var hadRow = false;
    return sbGet('profiles', 'select=*&id=eq.' + encodeURIComponent(uid) + '&limit=1').then(function(rows){
      return (Array.isArray(rows) && rows[0]) ? rows[0] : null;
    }, function(){ return null; }).then(function(row){
      if (row){ hadRow = true; return row; }
      return sbGet('public_profiles', 'select=id,nickname,level,exp,avatar_base&id=eq.' + encodeURIComponent(uid) + '&limit=1').then(function(rows){
        return (Array.isArray(rows) && rows[0]) ? rows[0] : null;
      }, function(){ return null; }).then(function(pub){
        if (pub && pub.nickname){ hadRow = true; return { id: uid, nickname: pub.nickname, level: pub.level || 1, exp: pub.exp || 0, avatar_base: pub.avatar_base || 'girl' }; }
        var cp = v4CacheProfile(uid);
        if (cp && cp.nickname){ hadRow = true; return cp; }
        return null;
      });
    }).then(function(row){
      if (row && row.nickname){
        NET.profile = row;
        if (NET.user && !NET.user.email && row.email) NET.user.email = row.email;
      } else {
        var derived = v4NickFromUser(NET.user, row) || '봉사자';
        NET.profile = Object.assign({ id: uid, exp: 0, level: 1, coins: 0, owned_items: [], avatar_base: 'girl', role: 'user' }, (row || v4CacheProfile(uid) || {}), { nickname: derived.slice(0, 20) });
        if (NET.user && !NET.user.email && NET.profile.email) NET.user.email = NET.profile.email;
        if (!hadRow) v4AutoCreateProfile(uid, NET.profile.nickname);
      }
      NET.needOnboard = false;
    });
  }
  function netInit(){
    return netHandleRedirect().then(function(){
      var s = netLoadSession();
      if (s && (netSessionExp(s) - Date.now() / 1000) <= 300) return netRefresh().then(function(s2){ return s2 || s; });
      return s;
    }).then(function(s){
      if (s){
        NET.session = s; NET.user = s.user || null;
        if (!NET.user) return sbGetUser(s.access_token).then(function(u){ NET.user = u; }, function(){});
      }
    }).then(function(){
      if (NET.session && NET.user){ NET.loggedIn = true; return netLoadProfile(); }
    }).catch(function(){}).then(function(){
      NET.authReady = true;
      netApplyProfile();
      shopLoad();
      renderChat(); renderAcct();
      if (NET.loggedIn){
        sbProbe3d().then(function(ok){
          NET.table3d = !!ok;
          if (ok) stPull().then(function(){ stApplyAll(); });
          else if (P2.ready) stApplyAll();
        });
        startRealtime(); presSend(); chatPoll();
      }
      if (NET.needOnboard) openAcct();
    });
  }
  /* 1단계 모듈 분리(2026-12-28): 새 엔진(js/core/store.js · js/activity/care-*.js) 위임 게이트.
     localStorage['naesaba-v4-care-engine']==='legacy' 또는 새 스크립트 로드 실패 → 기존 본문 경로(폴백). */
  function w3dCareEngineLegacy(){ try { return localStorage.getItem('naesaba-v4-care-engine') === 'legacy'; } catch (e) { return false; } }
  function w3dStoreExt(){ try { if (w3dCareEngineLegacy()) return null; return (typeof W3DStore !== 'undefined' && W3DStore && typeof W3DStore.fix === 'function') ? W3DStore : null; } catch (e) { return null; } }
  function w3dCareExt(){ try { if (w3dCareEngineLegacy()) return null; if (!w3dStoreExt()) return null; return (typeof W3DCareAdapter !== 'undefined' && W3DCareAdapter && typeof W3DCareAdapter.ready === 'function' && W3DCareAdapter.ready()) ? W3DCareAdapter : null; } catch (e) { return null; } }
  function stMetaGet(){
    if (ST.meta) return ST.meta;
    var m = null; try { m = JSON.parse(localStorage.getItem(ST_META_KEY) || 'null'); } catch (e) { m = null; }
    if (!m || typeof m !== 'object') m = {};
    ST.meta = { baseAt: (typeof m.baseAt === 'string' && m.baseAt) ? m.baseAt : null, dirty: !!m.dirty, dirtyAt: (typeof m.dirtyAt === 'number') ? m.dirtyAt : 0, uid: String(m.uid || '') };
    return ST.meta;
  }
  function stMetaSet(m){
    var o = { baseAt: (m && typeof m.baseAt === 'string' && m.baseAt) ? m.baseAt : null, dirty: !!(m && m.dirty), dirtyAt: (m && typeof m.dirtyAt === 'number') ? m.dirtyAt : 0, uid: String((m && m.uid) || '') };
    ST.meta = o;
    try { localStorage.setItem(ST_META_KEY, JSON.stringify(o)); } catch (e) {}
    return o;
  }
  function stSnapSet(){ try { ST.snap = ST.data ? JSON.stringify(ST.data) : null; } catch (e) { ST.snap = null; } }
  function stHandlePushError(e){
    try {
      if (e && (e.status === 404 || (e.data && e.data.code === 'PGRST205') || (e.status === 400 && /world3d_state|relation|does not exist/i.test(String((e.data && e.data.message) || e.message || ''))))){ NET.table3d = false; }
      /* 그 외 네트워크 오류는 dirty 를 유지해 다음 저장·다음 stPull 때 다시 올린다(추가 폴링 없음) */
    } catch (e1) {}
  }
  function stDefault(){
    var S0 = w3dStoreExt(); if (S0) return S0.defaults();
    return { v: 1, slots: {}, poops: {},
      ward: { human: { hair: false, hat: null, vest: false, scarf: false }, pet: { neck: null, head: null, back: null } },
      att: { days: [] },
      care: { walkUsed: 0, walkLast: 0, napUsed: 0, napLast: 0, walks: 0, shared: [], queue: [], walkedAt: {}, lastEval: 0 },
      legend: 0, legends: [], rares: {}, rareCards: [], gifts: {}, legendSeeds: 0, gardenBag: {}, gardenPlaced: [] };   /* 24번: 재배 꽃 주머니 · 운동장에 놓은 꽃 */
  }
  function stFixData(d){
    var S0 = w3dStoreExt(); if (S0) return S0.fix(d);
    var df = stDefault();
    if (!d || d.v !== 1) return df;
    if (!d.slots) d.slots = df.slots;
    if (!d.poops) d.poops = df.poops;
    if (!d.ward || !d.ward.human || !d.ward.pet) d.ward = df.ward;
    if (!d.att || !Array.isArray(d.att.days)) d.att = df.att;
    if (!d.care) d.care = df.care;
    if (!Array.isArray(d.care.shared)) d.care.shared = [];
    if (!Array.isArray(d.care.queue)) d.care.queue = [];
    if (!d.care.walkedAt || typeof d.care.walkedAt !== 'object') d.care.walkedAt = {};   // v4 QA Q7(12-28): 산책 마친 아이 기록(낮잠 해금·추천용) — v:1 유지
    if (!Array.isArray(d.legends)) d.legends = [];
    if (!d.gardenBag || typeof d.gardenBag !== 'object') d.gardenBag = {};
    if (!Array.isArray(d.gardenPlaced)) d.gardenPlaced = [];
    if (!d.rares || typeof d.rares !== 'object') d.rares = {};
    if (!Array.isArray(d.rareCards)) d.rareCards = [];
    if (!d.gifts || typeof d.gifts !== 'object') d.gifts = {};
    if (typeof d.legendSeeds !== 'number') d.legendSeeds = 0;
    return d;
  }
  function stLoadLocal(){
    var S0 = w3dStoreExt();
    if (S0){ ST.data = S0.load(); stSnapSet(); return ST.data; }
    var d = null; try { d = JSON.parse(localStorage.getItem(ST_KEY) || 'null'); } catch (e) {}
    ST.data = stFixData(d);
    return ST.data;
  }
  function stSave(){
    if (!ST.data) return;
    var S0 = w3dStoreExt();
    if (S0){
      if (typeof S0.touch === 'function'){
        var prev = null; try { prev = ST.snap ? JSON.parse(ST.snap) : null; } catch (ePv) { prev = null; }
        try { S0.touch(ST.data, Date.now(), prev); } catch (eT0) {}
        var mm = stMetaGet(); mm.dirty = true; mm.dirtyAt = Date.now(); stMetaSet(mm);
      }
      S0.save(ST.data);
      stSnapSet();
    } else { try { localStorage.setItem(ST_KEY, JSON.stringify(ST.data)); } catch (e) {} }
    if (NET.loggedIn && NET.table3d){
      if (ST.timer) clearTimeout(ST.timer);
      ST.timer = setTimeout(function(){ stPush(); }, 900);
    }
  }
  function stPush(){
    if (!NET.loggedIn || !NET.table3d || NET.sim || !ST.data || !NET.user) return;
    /* ② 새 엔진: 버전/타임스탬프 비교(CAS PATCH + 충돌 시 병합) — 오래된 탭이 최신 세이브를 덮어쓰지 못한다 */
    var S0 = w3dStoreExt();
    if (S0 && typeof S0.syncPush === 'function'){
      if (ST.pushBusy){ ST.pushAgain = true; return; }
      var meta = stMetaGet();
      if (!meta.dirty) return;
      ST.pushBusy = true;
      var uid = NET.user.id;
      var transport = {
        getRemote: function(){ return sbGet('world3d_state', 'select=data,updated_at&user_id=eq.' + encodeURIComponent(uid) + '&limit=1').then(function(rows){ return (Array.isArray(rows) && rows[0]) ? rows[0] : null; }); },
        insert: function(data, iso){ return sbReq('POST', 'world3d_state', 'on_conflict=user_id', { user_id: uid, data: data, updated_at: iso }, 'resolution=ignore-duplicates,return=representation').then(function(rows){ return (Array.isArray(rows) && rows[0]) ? rows[0] : null; }); },
        casUpdate: function(data, iso, baseAt){ return sbReq('PATCH', 'world3d_state', 'user_id=eq.' + encodeURIComponent(uid) + '&updated_at=eq.' + encodeURIComponent(baseAt), { data: data, updated_at: iso }, 'return=representation').then(function(rows){ return (Array.isArray(rows) && rows[0]) ? rows[0] : null; }); }
      };
      S0.syncPush({ local: ST.data, meta: meta, transport: transport, now: Date.now() }).then(function(res){
        ST.pushBusy = false;
        if (res && res.error){ stHandlePushError(res.error); }
        else if (res){
          if (res.meta) stMetaSet({ baseAt: res.meta.baseAt, dirty: !!res.meta.dirty, dirtyAt: res.meta.dirtyAt, uid: uid });
          if (res.merged && res.data){ try { ST.data = res.data; S0.save(ST.data); stSnapSet(); try { stApplyAll(); } catch (eA) {} } catch (eM) {} }
        }
        if (ST.pushAgain){ ST.pushAgain = false; if (stMetaGet().dirty) setTimeout(function(){ if (NET.loggedIn && NET.table3d) stPush(); }, 1200); }
      }, function(e){ ST.pushBusy = false; stHandlePushError(e); });
      return;
    }
    sbPost('world3d_state', 'on_conflict=user_id', { user_id: NET.user.id, data: ST.data, updated_at: new Date().toISOString() }, 'resolution=merge-duplicates,return=minimal')
      .then(function(){}, function(e){
        if (e && (e.status === 404 || e.status === 400 || (e.data && e.data.code === 'PGRST205'))) NET.table3d = false;
      });
  }
  /* 2026-12-28 최종 합류: 성별 보호 병합 — world3d_state 에서 sex/gender/avatar 를 읽을 때
     · 로컬 v4 토글(ST.data.avatar / V37)이 있으면 그 성별을 우선(어긋나지 않음)
     · 원격에 성별(sex·gender·avatar)이 없으면 로컬 값을 덮어쓰지 않음
     · 로컬에 아직 없고 원격에 있으면 그때만 채택 */
  function stSexToGender(v){
    if (v == null) return null;
    var t = String(v).trim().toLowerCase(); if (!t) return null;
    if (t === 'm' || t === 'male' || t === 'boy' || t === 'man' || t === '남' || t === '남자' || t === '남아') return 'm';
    if (t === 'f' || t === 'female' || t === 'girl' || t === 'woman' || t === '여' || t === '여자' || t === '여아') return 'f';
    return null;
  }
  function stAvatarGender(o){
    if (!o) return null;
    return stSexToGender(o.avatar && o.avatar.gender) || stSexToGender(o.gender) || stSexToGender(o.sex) || null;
  }
  function stMergeAvatar(d, raw){
    var localAv = (ST.data && ST.data.avatar && typeof ST.data.avatar === 'object') ? ST.data.avatar : null;
    var locG = localAv ? (stSexToGender(localAv.gender) || stAvatarGender(ST.data)) : null;
    var locO = (localAv && v37HeroHasText(localAv.outfit)) ? localAv.outfit : null;
    var hasLocal = !!(locG || locO);
    var remG = stAvatarGender(raw) || stAvatarGender(d);
    var remO = (raw && raw.avatar && v37HeroHasText(raw.avatar.outfit)) ? raw.avatar.outfit : null;
    var remAv = (raw && raw.avatar && typeof raw.avatar === 'object') ? raw.avatar : ((d && d.avatar && typeof d.avatar === 'object') ? d.avatar : null);
    var locT = (localAv && typeof localAv._ts === 'number') ? localAv._ts : 0;
    var remT = (remAv && typeof remAv._ts === 'number') ? remAv._ts : 0;
    if (remT > locT && (remG || remO)){   // 더 최근에 바꾼 성별·옷이 있으면 서버 쪽을 따른다 (기기 간 통일)
      d.avatar = { gender: remG || 'f', outfit: remO || (typeof V37 !== 'undefined' && v37HeroHasText(V37.outfit) ? V37.outfit : 'hoodie_skyblue'), _ts: remT };
      return d;
    }
    if (!hasLocal && !remG && !remO) return d;          // 양쪽 다 없음 — 아무것도 덮어쓰지 않음
    if (hasLocal){
      var keepG = locG || (typeof V37 !== 'undefined' ? stSexToGender(V37.gender) : null) || 'f';
      var keepO = locO || (typeof V37 !== 'undefined' && v37HeroHasText(V37.outfit) ? V37.outfit : 'hoodie_skyblue');
      d.avatar = { gender: keepG, outfit: keepO };
    } else {
      d.avatar = { gender: remG || (localAv && stSexToGender(localAv.gender)) || 'f', outfit: remO || (localAv && localAv.outfit) || (typeof V37 !== 'undefined' ? V37.outfit : 'hoodie_skyblue') };
    }
    return d;
  }
  function v37HeroHasText(id){ return !!(id && typeof v37HeroHas === 'function' && (v37HeroHas('f', id) || v37HeroHas('m', id))); }
  function stPull(){
    if (!NET.loggedIn || !NET.user) return Promise.resolve();
    /* ② 새 엔진: 같은 계정의 미전송 로컬 변경이 있으면 서버 세이브와 섹션별 _ts 로 병합(덮어쓰기 0),
       아니면 기존처럼 서버 세이브 채택 · 서버 행이 없으면 로컬을 업로드 */
    var S0 = w3dStoreExt();
    if (S0 && typeof S0.syncPull === 'function'){
      var uid = NET.user.id;
      return sbGet('world3d_state', 'select=data,updated_at&user_id=eq.' + encodeURIComponent(uid) + '&limit=1').then(function(rows){
        var row = (Array.isArray(rows) && rows[0]) ? rows[0] : null;
        var res = S0.syncPull({ local: ST.data, meta: stMetaGet(), row: row, now: Date.now(), uid: uid });
        var d = res.data;
        try { d = stMergeAvatar(d, row && row.data); } catch (eMA) {}
        ST.data = d;
        try { S0.save(ST.data); } catch (eSv) {}
        stSnapSet();
        stMetaSet({ baseAt: res.meta.baseAt, dirty: !!res.meta.dirty, dirtyAt: res.meta.dirtyAt, uid: uid });
        try {
          if (d.avatar && typeof V37 !== 'undefined' && (V37.gender !== d.avatar.gender || V37.outfit !== d.avatar.outfit)){
            if (v37HeroHas(d.avatar.gender, d.avatar.outfit)) v37ApplyHero(d.avatar.gender, d.avatar.outfit, true);
          }
        } catch (eAV) {}
        if (res.applied === 'merged' || res.meta.dirty) stPush();
      }, function(e){
        if (e && (e.status === 404 || e.status === 400 || (e.data && e.data.code === 'PGRST205'))) NET.table3d = false;
      });
    }
    return sbGet('world3d_state', 'select=data,updated_at&user_id=eq.' + encodeURIComponent(NET.user.id) + '&limit=1').then(function(rows){
      if (Array.isArray(rows) && rows[0] && rows[0].data && rows[0].data.v === 1){
        var d = stFixData(rows[0].data);
        try { d = stMergeAvatar(d, rows[0].data); } catch (eMA) {}
        ST.data = d;
        try { localStorage.setItem(ST_KEY, JSON.stringify(d)); } catch (e) {}
        try {
          if (d.avatar && typeof V37 !== 'undefined' && (V37.gender !== d.avatar.gender || V37.outfit !== d.avatar.outfit)){
            if (v37HeroHas(d.avatar.gender, d.avatar.outfit)) v37ApplyHero(d.avatar.gender, d.avatar.outfit, true);
          }
        } catch (eAV) {}
      } else stPush();
    }, function(e){
      if (e && (e.status === 404 || e.status === 400 || (e.data && e.data.code === 'PGRST205'))) NET.table3d = false;
    });
  }
  function dayKey(){ return new Date(Date.now() + 9 * 3600000 - 4 * 3600000).toISOString().slice(0, 10); }
  function stApplyAll(){
    if (!ST.data || !P2.ready) return;
    var picked = false;
    ST.applying = true;
    try {
      P2.slots.forEach(function(sl){
        var v = ST.data.slots[sl.id];
        if (v && typeof v === 'number'){ sl.rec = { p: Date.now() - (Math.max(1, Math.min(7, v)) - 1) * 86400000, w: [], sp: null }; ST.data.slots[sl.id] = sl.rec; }   // v3.7 (#60): 옛 숫자 단계 → 날짜 기록으로 이전
        else if (v && v.p) sl.rec = v;
        else sl.rec = null;
        sl.day = v36DayOf(sl.rec);
        if (sl.rec && sl.day >= 3 && !sl.rec.sp){ sl.rec.sp = v35PickSpecies(sl); picked = true; }
        var vs = v36VisualOf(sl.day);
        if (vs !== sl.stage) setSlotStage(sl, vs);
      });
      var w = ST.data.ward;
      if (w && w.human){
        WARD.human.hair = !!w.human.hair; WARD.human.hat = w.human.hat || null; WARD.human.vest = !!w.human.vest; WARD.human.scarf = !!w.human.scarf;
        WARD.pet.neck = w.pet.neck || null; WARD.pet.head = w.pet.head || null; WARD.pet.back = w.pet.back || null;
        refreshHumanWorn(); refreshPetWorn(); syncWardrobeUI();
      }
      // v3.4 (#25·#26): 똥 상태는 이제 POOP3 원장(naesaba_v3_poop_v1)이 정본 — 예전 인덱스 기반 ST.data.poops 는 쓰지 않는다
    } finally { ST.applying = false; }
    if (picked){ try { var S0 = w3dStoreExt(); if (S0) S0.save(ST.data); } catch (ePk) {} }   // 9차 ④: 방금 정해진 종을 이 기기에만 저장 (새로고침마다 종이 바뀌지 않게 · 서버 쓰기 0)
    updateHud();
  }
  function stSetWard(){
    if (!ST.data || ST.applying) return;
    ST.data.ward = {
      human: { hair: !!WARD.human.hair, hat: WARD.human.hat || null, vest: !!WARD.human.vest, scarf: !!WARD.human.scarf },
      pet: { neck: WARD.pet.neck || null, head: WARD.pet.head || null, back: WARD.pet.back || null }
    };
    stSave();
  }
  function netAfterSetup(){
    NET.pendingApply = false;
    try { stApplyAll(); } catch (eAp) {}   // 9차 ④: P2.ready 직후 한 번 — 게스트·stPull 이 먼저 끝난 경우에도 저장된 밭을 바로 복원
    updateHud(); renderMe(); renderAcct(); shopRender();
  }
  function attMark(){
    if (!ST.data) stLoadLocal();
    var dk = dayKey(), a = ST.data.att;
    if (a.days.indexOf(dk) < 0){ a.days.push(dk); stSave(); }
    NET.attDays = a.days.length;
    updateHud();
    if (NET.sim) return;
    if (NET.loggedIn && NET.user){
      sbPost('attendance', 'on_conflict=user_id,day_key', { user_id: NET.user.id, day_key: dk }, 'resolution=ignore-duplicates,return=minimal')
        .then(function(){}, function(){});
      sbGet('attendance', 'select=day_key&user_id=eq.' + encodeURIComponent(NET.user.id) + '&limit=400').then(function(rows){
        if (!Array.isArray(rows) || !rows.length) return;
        var changed = false;
        rows.forEach(function(r){ var d = String(r.day_key || '').slice(0, 10); if (d && a.days.indexOf(d) < 0){ a.days.push(d); changed = true; } });
        if (changed) stSave();
        NET.attDays = Math.max(a.days.length, rows.length);
        updateHud();
      }, function(){});
    }
  }
  function netPushReward(coin, exp){
    if (!NET.loggedIn || NET.sim || !NET.user) return Promise.resolve();
    return (function(){
      var p = Promise.resolve();
      if (coin > 0){
        p = p.then(function(){
          return sbRpc('naesaba_lottery_grant', { p_kind: 'coins', p_amount: coin }).then(function(r){
            if (r && r.ok && typeof r.coins === 'number'){ P2.coin = r.coins; if (NET.profile) NET.profile.coins = r.coins; updateHud(); }
          }, function(){});
        });
      }
      if (exp > 0){
        p = p.then(function(){
          return sbPatch('profiles', 'id=eq.' + encodeURIComponent(NET.user.id), { exp: P2.exp, level: P2.level, updated_at: new Date().toISOString() }).then(function(){
            if (NET.profile){ NET.profile.exp = P2.exp; NET.profile.level = P2.level; }
          }, function(){});
        });
      }
      return p;
    })();
  }
  function v4Num(n){ return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+$)/g, ','); }
  function v4CoinTx(n){ return v4Num(n) + '코인'; }            // 가격 · 잔액
  function v4WonTx(n){ return '+' + v4CoinTx(n * V4WON); }      // 일하고 받은 값
  function v4CoinShort(n){ return n >= 10000 ? v4Num(Math.floor(n / 10000)) + (n < 1e7 && n % 10000 >= 1000 ? '.' + Math.floor(n % 10000 / 1000) : '') + '만' : v4Num(n); }   // 화면 위 좁은 칸 — 1만부터 '4.3만' (폭 360px 폰에서도 안 잘리게) · 상점과 내 정보에는 끝자리까지
  function netAward(coin, exp, sim){
    coin = coin || 0; exp = exp || 0;
    if (!coin && !exp) return;
    var won = coin * V4WON;   // 서버에는 같은 값(coin)을 보낸다 — 너무 잦은 것을 거르는 일은 서버(naesaba_lottery_grant)가 한다
    if (V4SIM.on){ v4Sim().coin += won; v4SimSave(); if (sim) coin = 0; }   // 테스트 페이지: 화면의 동전은 시험 지갑
    P2.coin += V4SIM.on ? coin * V4WON : won;
    P2.exp += exp;
    var nl = levelFromExp(P2.exp);
    var up = nl > (P2.level || 1);
    if (nl > (P2.level || 1)) P2.level = nl;
    updateHud(); saveGame();
    if (up){ setTimeout(function(){ toast('레벨 업! Lv.' + P2.level); showBubble('human', 'Lv.' + P2.level + '!', 2000, 'happy'); }, 60); }
    if (NET.loggedIn){ _awardQ = _awardQ.then(function(){ return netPushReward(coin, exp); }); }
  }
  function fmtLeft(ms){ var m = Math.ceil(ms / 60000), h = Math.floor(m / 60); m = m % 60; return (h ? h + '시간 ' : '') + m + '분'; }
  function careLeft(kind){
    var c = ST.data.care;
    var last = kind === 'walk' ? c.walkLast : c.napLast;
    var used = kind === 'walk' ? c.walkUsed : c.napUsed;
    var cd = kind === 'walk' ? CARE.walkCd : CARE.napCd;
    if (!used) return 0;                      // 가입 첫날 1회 체험 — 첫 쿨타임만 0
    return Math.max(0, cd - (Date.now() - last));
  }
  function doWalk(){
    if (!ST.data) stLoadLocal();
    var left = careLeft('walk');
    if (left > 0){ toast('산책은 1시간마다 — 다음 산책까지 ' + fmtLeft(left)); return false; }
    var c = ST.data.care;
    c.walkUsed = (c.walkUsed || 0) + 1; c.walkLast = Date.now(); c.walks = (c.walks || 0) + 1;
    stSave();
    if (S.human && !S.strolling) startStroll();
    showBubble('human', '산책 가자!', 1800, 'happy');
    netAward(1, 2);
    toast('함께 산책! ' + v4WonTx(1) + ' · 경험치 +2');
    var n = c.walks;
    if (CARE.milestones.indexOf(n) >= 0 && (c.shared || []).indexOf(n) < 0){ c.shared = (c.shared || []).concat([n]); stSave(); openShareCard(n, true); }
    return true;
  }
  function doNap(){
    if (!ST.data) stLoadLocal();
    var left = careLeft('nap');
    if (left > 0){ toast('낮잠은 3시간마다 — 다음 낮잠까지 ' + fmtLeft(left)); return false; }
    var c = ST.data.care;
    c.napUsed = (c.napUsed || 0) + 1; c.napLast = Date.now(); stSave();
    if (S.dog){ if (playDogTrick(S.dog, 'Sleep')) showBubble(S.dog.key, '쿨쿨~', 2600, 'happy'); }
    netAward(1, 1);
    toast('백구가 낮잠을 자요 · ' + v4WonTx(1) + ' · 경험치 +1');
    return true;
  }
  function openShareCard(n, auto){
    if (EMBED){ parentPost({ t: 'w3d:milestone', n: n }); toast('함께 산책 ' + n + '회 달성!'); return; }   // 2026-12-25: embed 에서는 홈페이지 토스트로
    // v3.6 (#3): 플레이당 첫 1회만 자동 표시 · 오른쪽 아래 초록 '닫기' 버튼으로 빠르게 닫기
    if (auto && SHARE36.autoShown) return;
    if (auto) SHARE36.autoShown = true;
    var el = document.getElementById('shareCard'); if (!el) return;
    var t = document.getElementById('scTitle'), s = document.getElementById('scSub');
    if (t) t.textContent = '함께 산책 ' + n + '회 달성!';
    if (s) s.textContent = '내사랑바둑이 1보호소 — ' + n + '번째 산책 마일스톤';
    el.classList.add('open');
    if (typeof v4OvlAdd === 'function') v4OvlAdd('share');
  }
