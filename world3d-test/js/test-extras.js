/* 테스트 페이지 전용 — world3d-test/(월드 테스트) 와 world3d-test/run/(3D 스튜디오) 에서만 불러옴. 진짜 게임(world3d-v4)엔 없음.
   ※ 라이브 world3d-v4/index.html 을 다시 복사해 world3d-test/index.html 을 새로 만들 때는 아래 두 줄을 <head> 끝에 다시 넣을 것:
       <link rel="manifest" href="./manifest.webmanifest">
       <script src="js/test-extras.js" data-page="world" defer></script>
   하는 일
   1) 새 버전 확인: 페이지를 열 때 · 다른 앱에 갔다 돌아올 때 서버의 이 페이지 Last-Modified 를 캐시 없이 확인해서
      화면에 떠 있는 것보다 새것이 올라가 있으면 한 번 새로고침(같은 버전으로 두 번 새로고침하지 않음).
      모델·스크립트는 주소의 ?v= 와 서버 캐시 확인(304)으로 바뀐 것만 다시 받음.
   2) "업데이트 12-30 12:40" (한국 시간) 표시 — 월드 테스트는 메뉴(≡) 맨 아래, 3D 스튜디오는 왼쪽 위.
   3) 월드 테스트 메뉴에 "3D 스튜디오" 버튼과 "계절"·"볼거리" 버튼 · 3D 스튜디오 왼쪽 위에 "‹ 월드" 버튼(월드 테스트로). */
(function(){
  'use strict';
  var me = document.currentScript;
  var page = (me && me.getAttribute('data-page')) || 'world';
  var RELOAD_KEY = 'w3dt_reload:' + location.pathname;

  function shown(){ var t = Date.parse(document.lastModified); return isFinite(t) ? t : 0; }
  function kst(t){
    var d = new Date(t + 9 * 3600 * 1000);
    function p(n){ return (n < 10 ? '0' : '') + n; }
    return p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate()) + ' ' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes());
  }
  function stampText(){ var t = shown(); return t ? '업데이트 ' + kst(t) : '';   /* 한국 시간 */ }

  var checking = false;
  function checkNewer(){
    if (checking || !window.fetch) return;
    var cur = shown(); if (!cur) return;
    checking = true;
    fetch(location.pathname, { method: 'HEAD', cache: 'no-store', credentials: 'same-origin' }).then(function(r){
      checking = false;
      var srv = Date.parse(r.headers.get('last-modified') || '');
      if (!isFinite(srv) || srv <= cur + 1000) return;
      var tried = 0; try { tried = +sessionStorage.getItem(RELOAD_KEY) || 0; } catch (e){}
      if (tried === srv) return;                      /* 이 버전으로 이미 한 번 새로고침함 — 반복 금지 */
      try { sessionStorage.setItem(RELOAD_KEY, String(srv)); } catch (e){}
      location.reload();
    }).catch(function(){ checking = false; });
  }
  checkNewer();
  document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'visible') checkNewer(); });
  window.addEventListener('pageshow', function(e){ if (e.persisted) checkNewer(); });

  function css(text){ var s = document.createElement('style'); s.textContent = text; document.head.appendChild(s); }

  function worldUI(){
    var list = document.querySelector('#v4drawer .v4d-list');
    if (!list || document.getElementById('w3dtStudio')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'v4d-item'; b.id = 'w3dtStudio';
    b.setAttribute('role', 'menuitem'); b.textContent = '3D 스튜디오';
    b.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); location.href = 'run/'; });
    list.appendChild(b);
    if (window.V4SEASON){                             /* 계절 바꿔 보기 — 누를 때마다 날짜대로 → 봄 → 여름 → 가을 → 겨울 (이 폰에만 기억) */
      var SE = window.V4SEASON, q = document.createElement('button');
      q.type = 'button'; q.className = 'v4d-item'; q.id = 'w3dtSeason'; q.setAttribute('role', 'menuitem');
      var label = function(){ q.textContent = '계절: ' + (SE.auto() ? '날짜대로 (' + SE.ko[SE.byDate()] + ')' : SE.ko[SE.now()]); };
      q.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); var i = SE.auto() ? -1 : SE.names.indexOf(SE.now()); SE.set(i + 1 < SE.names.length ? SE.names[i + 1] : ''); label(); });
      label(); list.appendChild(q);
    }
    if (window.V4TODAY){                              /* 볼거리 미리 보기 — 누를 때마다 하루씩 뒤로, 일주일 뒤에는 오늘로 */
      var TD = window.V4TODAY, d = document.createElement('button');
      d.type = 'button'; d.className = 'v4d-item'; d.id = 'w3dtToday'; d.setAttribute('role', 'menuitem'); d.textContent = '볼거리: 오늘';
      d.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); TD.next(); d.textContent = '볼거리: ' + TD.label(); });
      list.appendChild(d);
    }
    var s = stampText();
    if (s){
      var p = document.createElement('div');
      p.id = 'w3dtStamp'; p.textContent = s;
      list.appendChild(p);
      css('#w3dtStamp{font-size:11px;font-weight:700;color:rgba(30,38,34,.62);text-align:center;padding:2px 0 0;pointer-events:none;}');
    }
  }

  function studioUI(){
    if (document.getElementById('w3dtBack')) return;
    var a = document.createElement('a');
    a.id = 'w3dtBack'; a.href = '../';
    a.innerHTML = '<b>‹ 월드</b>'; a.setAttribute('aria-label', '월드 테스트로 돌아가기');
    var s = stampText();
    if (s){ var sm = document.createElement('small'); sm.textContent = s.replace('업데이트 ', ''); a.appendChild(sm); }
    document.body.appendChild(a);
    css('#w3dtBack{position:fixed;left:8px;top:calc(env(safe-area-inset-top,0px) + 8px);z-index:5;display:flex;flex-direction:column;'
      + 'gap:1px;padding:5px 8px;border-radius:12px;background:rgba(255,255,255,.82);border:1px solid rgba(0,0,0,.08);'
      + 'box-shadow:0 2px 8px rgba(0,0,0,.08);color:#1b2a23;text-decoration:none;font-size:12px;line-height:1.15;'
      + '-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);}'
      + '#w3dtBack small{font-size:9.5px;font-weight:600;color:#6b7670;}');
  }

  function ui(){ if (page === 'studio') studioUI(); else worldUI(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ui); else ui();
})();
