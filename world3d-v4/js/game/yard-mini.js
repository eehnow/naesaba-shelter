/* world3d · js/game/yard-mini.js — 미니 바 초기화·표시 (yard.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v37MiniDogName(){ var d = V36BAR.dogs[V36BAR.di] || ['', '백구']; return d[1]; }
  function v37MiniPetName(){
    if (V37PETO.i < 0) return '기본';
    var ti = Math.floor(V37PETO.i / 3), oi = V37PETO.i % 3;
    return (V37_PET_T[V37PETO.types[ti]] || V37PETO.types[ti]) + '·' + (V37_PET_O[V37PETO.outfits[oi]] || V37PETO.outfits[oi]);
  }
  function v37MiniPlace(){
    var el = document.getElementById('v36mini'); if (!el) return;
    var b = 6, vh = window.innerHeight || document.documentElement.clientHeight || 0;
    try {
      if (EMBED && window.parent && window.parent !== window){
        var pd = parent.document, fr = pd.getElementById('w3dFrame');
        if (fr){
          var frr = fr.getBoundingClientRect();
          for (var i = 0; i < V37_MINI_OVER.length; i++){
            var o = pd.getElementById(V37_MINI_OVER[i]); if (!o) continue;
            var cs = parent.getComputedStyle(o); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.01) continue;
            var r = o.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue;
            if (r.right < frr.left || r.left > frr.right) continue;   /* #105: 사이드바(가로 전체화면)처럼 iframe 밖 요소는 제외 */
            var top = r.top - frr.top;
            if (top > vh * 0.35) b = Math.max(b, Math.ceil(vh - top + 4));
          }
        }
      } else {
        var c = document.getElementById('controls');
        if (c){ var cs2 = getComputedStyle(c); if (cs2.display !== 'none' && cs2.visibility !== 'hidden'){ var cr = c.getBoundingClientRect(); if (cr.width > 4 && cr.height > 4 && cr.top > vh * 0.6) b = Math.max(b, Math.ceil(vh - cr.top + 4)); } }
      }
    } catch (e) {}
    document.documentElement.style.setProperty('--v37mb', b + 'px');
    document.documentElement.style.setProperty('--v37mh', (el.offsetHeight || 0) + 'px');
  }
  function v37SyncMiniUI(){
    var el = document.getElementById('v36mini'); if (!el) return;
    var q = function(s){ return el.querySelector(s); };
    var gf = q('[data-mb="gen-f"]'), gm = q('[data-mb="gen-m"]');
    if (gf) gf.classList.toggle('on', V37.gender !== 'm');
    if (gm) gm.classList.toggle('on', V37.gender === 'm');
    var on = q('#mbOutfit'); if (on) on.textContent = v37HeroName(V37.outfit, V37.gender);
    var dn = q('#mbDog'); if (dn) dn.textContent = v37MiniDogName();
    var pn = q('#mbPet'); if (pn) pn.textContent = v37MiniPetName();
    var pi = q('[data-mb="pose-idle"]'), pw = q('[data-mb="pose-walk"]'), pr = q('[data-mb="pose-run"]');
    if (pi && pw){ var pose = window.__v36barPose || 'Idle'; pi.classList.toggle('on', pose !== 'Walk' && pose !== 'Run'); pw.classList.toggle('on', pose === 'Walk'); if (pr) pr.classList.toggle('on', pose === 'Run'); }
    var fc = q('#freeCamBarBtn'); if (fc) fc.classList.toggle('on', !!FREE.on);
    var tm = el.querySelectorAll('[data-time]');
    for (var i = 0; i < tm.length; i++) tm[i].classList.toggle('on', !WX.realtime && WX.override === tm[i].getAttribute('data-time'));
    v37MiniPlace();
  }
  function v37TestBarSetOpen(on){
    on = !!on; V36TEST.open = on;
    var wrap = document.getElementById('v36mini'); if (wrap) wrap.classList.toggle('on', on);
    var tg = document.getElementById('v36TestToggle'); if (tg){ tg.classList.toggle('on', on); tg.setAttribute('aria-expanded', on ? 'true' : 'false'); }
    try { v37MiniPlace(); } catch (eP) {}
    if (on){ try { v37SyncMiniUI(); } catch (eS) {} }
    return on;
  }
  function v37MiniBarInit(){
    if (!document.getElementById('v36miniCss')){ var st = document.createElement('style'); st.id = 'v36miniCss'; st.textContent = V37_MINI_CSS; document.head.appendChild(st); }
    if (document.getElementById('v36mini')){ v37SyncMiniUI(); return; }
    if (!document.getElementById('v36TestToggle')){
      var tg = document.createElement('button'); tg.id = 'v36TestToggle'; tg.type = 'button'; tg.setAttribute('aria-expanded', 'false'); tg.setAttribute('aria-controls', 'v36mini'); tg.setAttribute('aria-label', '테스트 도구 열기/닫기');
      tg.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M18 7h2M4 17h3M12 17h8"/><circle cx="16" cy="7" r="2.2"/><circle cx="9.5" cy="17" r="2.2"/></svg><span>테스트</span>';
      tg.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); v37TestBarSetOpen(!V36TEST.open); });
      document.body.appendChild(tg);
    }
    var wrap = document.createElement('div'); wrap.id = 'v36mini'; wrap.setAttribute('role', 'group'); wrap.setAttribute('aria-label', 'test-v36 테스트 도구');
    var mk = function(txt, attr, val){ var b = document.createElement('button'); b.type = 'button'; b.textContent = txt; if (attr) b.setAttribute(attr, val); return b; };
    var grp = function(label){ var g = document.createElement('span'); g.className = 'mb-grp'; if (label){ var s = document.createElement('span'); s.className = 'mb-lb'; s.textContent = label; g.appendChild(s); } wrap.appendChild(g); return g; };
    var g1 = grp('캐릭'); g1.appendChild(mk('여', 'data-mb', 'gen-f')); g1.appendChild(mk('남', 'data-mb', 'gen-m'));
    var g2 = grp('옷'); g2.appendChild(mk('◀', 'data-mb', 'out-prev')); var nm = document.createElement('span'); nm.className = 'mb-name'; nm.id = 'mbOutfit'; g2.appendChild(nm); g2.appendChild(mk('▶', 'data-mb', 'out-next'));
    var g3 = grp('동물'); g3.appendChild(mk('◀', 'data-mb', 'dog-prev')); var dn = document.createElement('span'); dn.className = 'mb-name'; dn.id = 'mbDog'; g3.appendChild(dn); g3.appendChild(mk('▶', 'data-mb', 'dog-next'));
    var g4 = grp('동물옷'); g4.appendChild(mk('◀', 'data-mb', 'pet-prev')); var pn = document.createElement('span'); pn.className = 'mb-name'; pn.id = 'mbPet'; g4.appendChild(pn); g4.appendChild(mk('▶', 'data-mb', 'pet-next'));
    var g5 = grp(''); g5.appendChild(mk('대기', 'data-mb', 'pose-idle')); g5.appendChild(mk('걷기', 'data-mb', 'pose-walk')); g5.appendChild(mk('뛰기', 'data-mb', 'pose-run'));
    var g6 = grp('시간'); g6.appendChild(mk('낮', 'data-time', 'day')); g6.appendChild(mk('노을', 'data-time', 'dusk')); g6.appendChild(mk('밤', 'data-time', 'night'));
    var g7 = grp(''); var fb = mk('자유캠 ON', 'data-mb', 'freecam'); fb.id = 'freeCamBarBtn'; g7.appendChild(fb);
    wrap.addEventListener('click', function(e){
      e.stopPropagation();
      var t = e.target; if (!t || !t.closest) return; var b = t.closest('button'); if (!b) return;
      var mb = b.getAttribute('data-mb'), dt = b.getAttribute('data-time');
      if (dt){ v37SetTimeMode(dt); return; }
      if (mb === 'gen-f'){ v37ApplyHero('f', null); v37SyncMiniUI(); return; }
      if (mb === 'gen-m'){ v37ApplyHero('m', null); v37SyncMiniUI(); return; }
      if (mb === 'out-prev'){ v37BarOutfit(-1); v37SyncMiniUI(); return; }
      if (mb === 'out-next'){ v37BarOutfit(1); v37SyncMiniUI(); return; }
      if (mb === 'dog-prev'){ v36BarDog(-1); return; }
      if (mb === 'dog-next'){ v36BarDog(1); return; }
      if (mb === 'pet-prev'){ v37PetCycle(-1); return; }
      if (mb === 'pet-next'){ v37PetCycle(1); return; }
      if (mb === 'pose-idle'){ v36BarPose('Idle'); v37SyncMiniUI(); return; }
      if (mb === 'pose-walk'){ v36BarPose('Walk'); v37SyncMiniUI(); return; }
      if (mb === 'pose-run'){ v36BarPose('Run'); v37SyncMiniUI(); return; }
      if (mb === 'freecam'){ toggleFreeCam(); v37SyncMiniUI(); return; }
    });
    document.body.appendChild(wrap);
    wrap.classList.toggle('on', !!V36TEST.open);   /* #105: 기본 = 접힘(숨김) */
    var place = function(){ try { v37MiniPlace(); } catch (eP) {} };
    window.addEventListener('resize', place);
    window.addEventListener('orientationchange', function(){ setTimeout(place, 60); setTimeout(place, 400); });
    setTimeout(place, 0); setTimeout(place, 300); setTimeout(place, 1200);
    try {
      if (EMBED && window.parent && window.parent !== window && window.parent.ResizeObserver){
        var ro = new window.parent.ResizeObserver(place);
        for (var k = 0; k < V37_MINI_OVER.length; k++){ var oo = parent.document.getElementById(V37_MINI_OVER[k]); if (oo) ro.observe(oo); }
      }
    } catch (eR) {}
    v37SyncMiniUI();
  }
