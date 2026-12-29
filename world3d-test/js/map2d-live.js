/* world3d-v4 · js/map2d-live.js — 약탈자의 지도 (2D 배치도 라이브 플레이 · 4차)
   ── 원칙 ──────────────────────────────────────────────────────────────
   · 읽기 전용 연동 : 사람·동행견 좌표는 movement.js 의 __mvProbe.actors() 를 그대로 읽는다. 이 파일은 transform 을 절대 쓰지 않는다.
   · 조작은 전부 3D 와 같은 함수(startTapWalk · v4TapDog · v4TapPoop · v4PlotAct · v4GiftTap · 견사/방 탭)로만 보낸다.
   · 2D 가 닫혀 있으면 rAF 0 · 타이머 0 · DOM 쓰기 0. 열려 있을 때만 rAF 1개(토스트·발자국 만료도 이 안에서 처리).
   · 탭 판정은 한 곳(pointerup) : 움직인 거리 < 6px · 손가락 1개. 드래그·핀치는 기존 v4MapBind 가 그대로 받는다.
     v4MapBind 가 포인터를 view 로 캡처해 마커의 click 이 오지 않으므로, 손 뗀 자리에서 가장 가까운 마커(±22px = 44px)를 고른다.
   · 지도 좌표 : SVG viewBox 는 584 × 442.5, layout 은 584 × 448 — 배율은 같고 아래 5.5 만 잘려 있다(보정 = 나누는 높이만 442.5).
   · 빌드 없는 ES5 IIFE · window.Map2dLive · 롤백은 index.html 의 ?map2d=0 (window.MAP2D_ON = false → 아무것도 붙이지 않음).
*/
(function (root) {
  'use strict';

  var VERSION = 'm2l1.2';
  var MW = 584, MH = 442.5;
  var CFG = {
    tapPx: 6, hit: 22,                       // 탭 판정 이동 거리 · 터치 반지름(44px)
    openPx: 1.4, openMax: 2.3,               // 처음 열 때 배율: 지도 1칸 = 1.4px (이름 전체 표시 2.4배 아래)
    lerp: 22, snap: 0.35,                    // 보간 속도(1/s) · 한 프레임에 이보다 멀면 순간이동으로 보고 스냅(wu)
    scanMs: 300, stepLen: 0.26, feetLife: 1.3
  };

  var C = null, on = false, bound = false, running = false, raf = 0, ticks = 0, opens = 0;
  var el = {}, actors = {}, markers = {}, feet = [], footI = 0;
  var last = 0, lastScan = 0, wasGift = false, follow = true;
  var world = { w: 0, h: 0, k: 1 };
  var toastS = { until: 0, at: 0, fn: null, guard: true };
  var dest = { on: false, at: 0, x: 0, z: 0 };
  var ges = { ids: {}, n: 0, multi: false, x: 0, y: 0, far: 0 };
  var lastTap = null;

  function now() { return root.performance.now(); }
  function div(cls, html) { var d = document.createElement('div'); d.className = cls; if (html) d.innerHTML = html; return d; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ── 좌표 ── */
  function toMap(x, z) { var co = C.co(); return { mx: x * co.ws + co.cx, my: z * co.ws + co.cy }; }
  function toWorld(mx, my) { var co = C.co(); return { x: (mx - co.cx) / co.ws, z: (my - co.cy) / co.ws }; }
  function toPx(x, z) { var m = toMap(x, z); return { x: m.mx / MW * world.w, y: m.my / MH * world.h }; }

  /* ── 스타일 (이 파일이 켜졌을 때만 1회) ── */
  var CSS = [
    '#v42d-live{position:absolute;inset:0;pointer-events:none;--k:1;font-family:inherit}',
    '#v42d-live .m2a{position:absolute;left:0;top:0;width:0;height:0;will-change:transform}',
    '#v42d-live .m2b{position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform}',
    '#v42d-live .m2sh{position:absolute;left:calc(-11px*var(--k));top:calc(-3px*var(--k));width:calc(22px*var(--k));height:calc(7px*var(--k));border-radius:50%;background:rgba(30,45,34,.26)}',
    '#v42d-live .m2h canvas,#v42d-live .m2h svg{position:absolute;display:block;height:calc(50px*var(--k));width:calc(50px*var(--k));left:calc(-25px*var(--k));top:calc(-48px*var(--k));filter:drop-shadow(0 1px 1.5px rgba(20,30,24,.4))}',
    '#v42d-live .m2d svg{position:absolute;display:block;width:calc(34px*var(--k));height:calc(27px*var(--k));left:calc(-17px*var(--k));top:calc(-25px*var(--k));filter:drop-shadow(0 1px 1.2px rgba(20,30,24,.38));overflow:visible}',
    '#v42d-live .m2t{position:absolute;left:0;top:calc(3px*var(--k));transform:translateX(-50%);padding:0 4px 1px;border-radius:6px;background:rgba(255,253,246,.92);color:#20362b;font-size:9.5px;font-weight:800;line-height:1.25;white-space:nowrap;letter-spacing:-.02em}',
    '#v42d-live .m2c{position:absolute;left:0;transform:translate(-50%,-100%);padding:1px 6px 2px;border-radius:999px;background:#1e6e5a;color:#fff;font-size:9.5px;font-weight:800;line-height:1.3;white-space:nowrap;letter-spacing:-.02em}',
    '#v42d-live .m2c:empty{display:none}',
    '#v42d-live .m2h .m2c{top:calc(-49px*var(--k))}#v42d-live .m2d .m2c{top:calc(-26px*var(--k));background:#b4672a}',
    '#v42d-live .m2f{position:absolute;left:0;top:0;width:4px;height:3px;margin:-1.5px 0 0 -2px;border-radius:50%;background:#7a5b3a;opacity:0}',
    '#v42d-live .m2goal{position:absolute;left:0;top:0;width:18px;height:10px;margin:-5px 0 0 -9px;border-radius:50%;border:2px solid #1e6e5a;background:rgba(30,110,90,.2);box-sizing:border-box;opacity:0}',
    '#v42d-live .m2m{position:absolute;width:44px;height:44px;margin:-22px 0 0 -22px;padding:0;border:0;background:transparent;pointer-events:auto;cursor:pointer;display:flex;align-items:center;justify-content:center;touch-action:none;-webkit-tap-highlight-color:transparent}',
    '#v42d-live .m2m svg{display:block;width:calc(18px*var(--k));height:calc(18px*var(--k));pointer-events:none;filter:drop-shadow(0 1px 1px rgba(20,30,24,.35))}',
    '#v42d-live .m2m.gift svg{width:calc(24px*var(--k));height:calc(24px*var(--k))}',
    '#v42d-live .m2m.plot svg{width:calc(13px*var(--k));height:calc(13px*var(--k))}',
    '#v42d-live .m2m.kT{margin-top:-6px;align-items:flex-start;padding-top:3px}#v42d-live .m2m.kB{margin-top:-38px;align-items:flex-end;padding-bottom:3px}',
    '#v42d-live .m2m.kennel svg{width:calc(8px*var(--k));height:calc(8px*var(--k))}#v42d-live .m2m.room svg{width:calc(13px*var(--k));height:calc(13px*var(--k))}',
    '#v42d-live .m2m:focus-visible{outline:2px solid #1e6e5a;border-radius:12px}',
    '#m2toast{position:absolute;left:50%;bottom:calc(58px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:3;min-height:44px;max-width:calc(100% - 36px);padding:6px 18px;border:0;border-radius:999px;background:rgba(30,44,36,.88);color:#fff;font:inherit;font-size:13.5px;font-weight:700;letter-spacing:-.01em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;pointer-events:none}',
    '#m2toast.tap{pointer-events:auto;cursor:pointer}#m2toast[hidden]{display:none}'
  ].join('\n');

  /* ── 스티커 그림 ── */
  /* 종별 색: [몸, 무늬, 주둥이/배, 귀 모양(f 처짐 · p 쫑긋), 고양이?] */
  var LOOK = {
    lucky: ['#fbf6ea', '#e9dcc2', '#ffffff', 'p'], semo: ['#f5e6c8', '#e2c793', '#fff8ea', 'f'], mungkeu: ['#4b4c52', '#34353a', '#7b7c84', 'f'],
    leo: ['#f3a95b', '#d47c2f', '#fff3e0', 'p', 1], jhope: ['#a9a39a', '#6c675f', '#f3efe8', 'p', 1], neo: ['#eab06d', '#cb8440', '#fff1dc', 'p', 1],
    baekgu: ['#fbf6ea', '#e9dcc2', '#ffffff', 'p'], hwanggu: ['#e0a458', '#bf7f35', '#fbe9cc', 'p'], heukgu: ['#46433f', '#2f2d2a', '#a57a4b', 'p'],
    golden_retriever: ['#e9c07a', '#c8964a', '#fbe9c8', 'f'], husky_malamute: ['#8b95a1', '#5a636e', '#ffffff', 'p'], pyrenees_chow: ['#f4eee2', '#d9cdb8', '#ffffff', 'f'],
    maltese: ['#fffdf8', '#e6ddcf', '#ffffff', 'f'], bichon: ['#fffdf8', '#e6ddcf', '#ffffff', 'f'], poodle: ['#c58e62', '#a06c44', '#e3bb97', 'f'],
    pome_spitz: ['#efb066', '#cf8a3f', '#fdeccf', 'p'], papillon: ['#fbf4e8', '#96603a', '#ffffff', 'p'], welsh_corgi: ['#e6a157', '#c47d35', '#ffffff', 'p'], dachshund: ['#8a5636', '#643b22', '#c98f5f', 'f'],
    mix_small: ['#efd3a4', '#c9a067', '#fff6e4', 'f'], mix_small_prick: ['#dca765', '#b47f41', '#fbeace', 'p'], mix_med_floppy: ['#c99a68', '#9c6f41', '#f3dfc4', 'f'],
    mix_med_semiprick: ['#e8c48c', '#bd9156', '#fff3dc', 'p'], mix_med_prick: ['#d79f5c', '#a87339', '#fae6c6', 'p'], mix_large_floppy: ['#b98a5c', '#8b613a', '#ecd5b6', 'f'],
    cat_chubby: ['#eab06d', '#cb8440', '#fff1dc', 'p', 1], cat_cheese: ['#f3a95b', '#d47c2f', '#fff3e0', 'p', 1]
  };
  function lookOf(d) { return LOOK[d.key] || LOOK[d.type] || LOOK[d.kind === 'cat' ? 'cat_chubby' : 'mix_small']; }
  function petSvg(L) {   // 오른쪽을 보는 옆모습 · .lg 두 묶음이 걸음에 맞춰 흔들린다
    var b = L[0], s = L[1], w = L[2], cat = L[4], ink = '#3a2c22';
    var st = ' stroke="#fff" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"';
    var tail = cat ? 'M13 27C5 25 4 14 9 9' : 'M13 26C6 24 5 17 8 13';
    var ear = L[3] === 'f' ? 'M39 13C35 13 33 19 35 24C39 24 41 19 41 15Z' : 'M37 14L38 4L45 11Z';
    var ear2 = L[3] === 'f' ? '' : '<path d="M46 11L51 4L52 14Z" fill="' + b + '"/>';
    var legs = '<g class="lg"><path d="M19 34V45M38 34V45" stroke="' + s + '" stroke-width="5.5" stroke-linecap="round"/></g><g class="lg"><path d="M23 34V46M42 34V46" stroke="' + b + '" stroke-width="5.5" stroke-linecap="round"/></g>';
    var halo = '<g' + st + ' fill="#fff"><path d="' + tail + '" fill="none" style="stroke-width:10"/><ellipse cx="29" cy="29" rx="17" ry="10"/><circle cx="46" cy="18" r="11"/><path d="' + ear + '"/>' + (ear2 ? '<path d="M46 11L51 4L52 14Z"/>' : '') + '<path d="M19 34V45M42 34V45" style="stroke-width:10"/></g>';
    var marks = cat ? '<path d="M24 20v6M30 19.5v6M36 20v5" stroke="' + s + '" stroke-width="2.4" stroke-linecap="round"/>' : '<ellipse cx="25" cy="25" rx="7" ry="4.6" fill="' + s + '" opacity=".75"/>';
    return '<svg viewBox="0 0 62 50" aria-hidden="true">' + halo + legs + '<path d="' + tail + '" fill="none" stroke="' + b + '" stroke-width="5" stroke-linecap="round"/>' +
      '<ellipse cx="29" cy="29" rx="17" ry="10" fill="' + b + '"/>' + marks + ear2 + '<circle cx="46" cy="18" r="11" fill="' + b + '"/><ellipse cx="52" cy="22" rx="6" ry="4.6" fill="' + w + '"/>' +
      '<path d="' + ear + '" fill="' + s + '"/><circle cx="48" cy="16" r="1.9" fill="' + ink + '"/><ellipse cx="56" cy="20" rx="2" ry="1.6" fill="' + ink + '"/><path d="M52 25q2 1.6 4-.4" fill="none" stroke="' + ink + '" stroke-width="1.1" stroke-linecap="round"/><circle cx="44" cy="22" r="1.9" fill="#f39a8a" opacity=".6"/></svg>';
  }
  var ICON = {
    poop: '<svg viewBox="0 0 24 24"><path d="M12 2c3 2 1 4 3.500 5s2 3.500 1 4.500c3 .5 3.500 3.500 2 5 2 1.500 1 5-2 5h-9c-3 0-4-3.500-2-5-1.500-1.500-1-4.500 2-5-1-3 1-4 2.500-5S12 4.500 12 2z" fill="#8a5a34" stroke="#fff" stroke-width="1.800"/><circle cx="9.500" cy="15" r="1.200" fill="#fff"/><circle cx="14.500" cy="15" r="1.200" fill="#fff"/></svg>',
    gift: '<svg viewBox="0 0 24 24"><path d="M3 8h18v4h-1v9H4v-9H3z" fill="#e8604c" stroke="#fff" stroke-width="1.600" stroke-linejoin="round"/><path d="M10.500 8h3v13h-3z" fill="#ffd66b"/><path d="M12 8C8 8 6 3 9 3s3 5 3 5 0-5 3-5 1 5-3 5z" fill="none" stroke="#ffd66b" stroke-width="2"/></svg>',
    harvest: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#ffb52e" stroke="#fff" stroke-width="2"/><path d="M7 11h10l-1.500 7h-7zM9 11c0-5 6-5 6 0" fill="none" stroke="#6b3f0a" stroke-width="2" stroke-linejoin="round"/></svg>',
    water: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#3d9be0" stroke="#fff" stroke-width="2"/><path d="M12 5c3 4 4.500 6 4.500 8.500a4.500 4.500 0 0 1-9 0C7.500 11 9 9 12 5z" fill="#fff"/></svg>',
    grow: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#58a744" stroke="#fff" stroke-width="2"/><path d="M12 19v-7M12 12C7 12 6 9 6 7c4 0 6 2 6 5zM12 11c0-3 2-4.500 6-4.500 0 3-2 4.500-6 4.500z" fill="#fff" stroke="#fff" stroke-width="1.200"/></svg>',
    kennel: '<svg viewBox="0 0 24 24"><path d="M12 2L23 12h-3v10H4V12H1z" fill="#c9793a" stroke="#fff" stroke-width="2.500" stroke-linejoin="round"/></svg>',
    room: '<svg viewBox="0 0 24 24"><rect x="5" y="2" width="14" height="20" rx="2" fill="#7a5bb5" stroke="#fff" stroke-width="2"/><circle cx="15" cy="12" r="1.500" fill="#fff"/></svg>'
  };

  /* 의상 이미지는 흰 배경 512px → 가장자리에서 이어진 흰색만 지우고 흰 테두리를 남겨 스티커로 오린다 (옷마다 1회) */
  var cut = {}, cutKeys = [];
  function cutout(img) {
    var N = 192, cv = document.createElement('canvas'); cv.width = cv.height = N;
    var g = cv.getContext('2d'); g.drawImage(img, 0, 0, N, N);
    var im = g.getImageData(0, 0, N, N), d = im.data, bg = new Uint8Array(N * N), st = [], i, x, y;
    function push(p) { var q = p * 4; if (!bg[p] && Math.min(d[q], d[q + 1], d[q + 2]) > 246) { bg[p] = 1; st.push(p); } }
    for (i = 0; i < N; i++) { push(i); push((N - 1) * N + i); push(i * N); push(i * N + N - 1); }
    while (st.length) { var p = st.pop(); x = p % N; if (x > 0) push(p - 1); if (x < N - 1) push(p + 1); if (p >= N) push(p - N); if (p < N * (N - 1)) push(p + N); }
    var R = 4;
    for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
      i = y * N + x; if (!bg[i]) continue;
      var near = 99;
      for (var dy = -R; dy <= R; dy++) for (var dx = -R; dx <= R; dx++) {
        var xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= N || yy >= N || bg[yy * N + xx]) continue;
        near = Math.min(near, Math.sqrt(dx * dx + dy * dy));
      }
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255; d[i * 4 + 3] = Math.round(clamp(R + 0.5 - near, 0, 1) * 255);
    }
    g.putImageData(im, 0, 0);
    return cv;
  }
  function wearHuman(a) {
    var key = C.V37.gender + '_' + C.V37.outfit;
    if (a.wear === key) return;
    a.wear = key;
    function put(cv) { if (a.wear !== key) return; a.pic.innerHTML = ''; a.pic.appendChild(cv); }
    if (cut[key]) { put(cut[key]); return; }
    var img = new Image();
    img.onload = function () { try { cut[key] = cutout(img); cutKeys.push(key); if (cutKeys.length > 6) delete cut[cutKeys.shift()]; put(cut[key]); } catch (e) { img.onerror(); } };
    img.onerror = function () { var s = div('', '<svg viewBox="0 0 24 24"><circle cx="12" cy="7" r="5" fill="#f2c9a5" stroke="#fff"/><path d="M5 23c0-8 14-8 14 0z" fill="#7fb6e6" stroke="#fff"/></svg>'); put(s.firstChild); };
    img.src = 'assets/thumbs_pose/' + key + '.webp?v=p24';
  }

  /* ── 스티커 1개 ── */
  function makeActor(id, cls, name, html) {
    var a = { id: id, box: div('m2a ' + cls), x: 0, z: 0, tx: 0, tz: 0, yaw: 0, flip: 1, ph: 0, amp: 0, spd: 0, fresh: true, chip: '' };
    a.box.setAttribute('data-actor', id);
    a.box.appendChild(div('m2sh'));
    a.body = div('m2b'); a.pic = div('m2p'); if (html) a.pic.innerHTML = html;
    a.body.appendChild(a.pic); a.box.appendChild(a.body);
    a.legs = a.pic.querySelectorAll('.lg');
    if (name) { var t = div('m2t'); t.textContent = name; a.box.appendChild(t); }
    a.chipEl = div('m2c'); a.box.appendChild(a.chipEl);
    el.stick.appendChild(a.box);
    actors[id] = a;
    return a;
  }
  function dropActor(id) { var a = actors[id]; if (!a) return; if (a.box.parentNode) a.box.parentNode.removeChild(a.box); delete actors[id]; }

  var WORK_TX = { poop: '똥 치우는 중', water: '물 주는 중', harvest: '수확하는 중' };
  var DETOUR_TX = { poop: '똥 치우러', plot: '텃밭으로', weed: '잡초 뽑으러', mouse: '들쥐 쫓으러' };
  var ACT_TX = { sniff: '킁킁', rest: '쉬는 중', greet: '눈맞춤', squat: '응가 중' };
  function humanChip(st) {
    var M = root.Movement, w = null;
    try { w = M && M.work ? M.work.state().active : null; } catch (e) {}
    if (w) return WORK_TX[String(w).split(':')[0]] || '일하는 중';
    var D = C.V4DETOUR;
    if (st === 'hold') return '잠깐 멈춤';
    if (D && D.active && DETOUR_TX[D.kind]) return D.phase === 'work' ? '일하는 중' : DETOUR_TX[D.kind];
    if (C.S.strolling) return st === 'tap' ? '같이 이동' : '산책 중';
    if (C.ESCORT.phase === 'go') return '데리러 가요';
    if (C.ESCORT.phase === 'back' || C.ESCORT.phase === 'in') return '데려다주는 중';
    if (C.ESCORT.phase === 'out') return '마중';
    return (st === 'tap' || st === 'slide' || C.S.tapActive) ? '이동 중' : '';
  }
  function dogChip(st) {
    var n = null; try { n = root.Movement.actName(); } catch (e) {}
    return st === 'act' ? (ACT_TX[n] || '잠깐 멈춤') : '';
  }

  /* 목표값 읽기 → 보간 → 그리기 */
  function aim(a, x, z, yaw, dt) {
    a.tx = x; a.tz = z; a.yaw = yaw;
    var jump = Math.sqrt((x - a.px) * (x - a.px) + (z - a.pz) * (z - a.pz));
    if (a.fresh || jump > CFG.snap || dt > 0.5) { a.x = x; a.z = z; a.fresh = false; a.spd = 0; jump = 0; }
    a.px = x; a.pz = z;
    var k = 1 - Math.exp(-CFG.lerp * dt), ox = a.x, oz = a.z;
    a.x += (x - a.x) * k; a.z += (z - a.z) * k;
    if (Math.abs(x - a.x) + Math.abs(z - a.z) < 0.0015) { a.x = x; a.z = z; }
    var moved = Math.sqrt((a.x - ox) * (a.x - ox) + (a.z - oz) * (a.z - oz));
    a.spd += (moved / dt - a.spd) * Math.min(1, dt * 10);
    a.walk = (a.walk || 0) + moved;
    return moved;
  }
  function draw(a, dt, human) {
    var p = toPx(a.x, a.z), moving = a.spd > 0.07, run = a.spd > (human ? 1.0 : 0.85);
    var want = moving ? (human ? (run ? 3 : 2.4) : (run ? 5 : 2.2)) : 0;
    a.amp += (want - a.amp) * Math.min(1, dt * 9); if (a.amp < 0.02) a.amp = 0;
    if (a.amp) a.ph += dt * (run ? 15 : 9.5); else a.ph = 0;
    var s = Math.sin(a.yaw);
    if (s > 0.18) a.flip = 1; else if (s < -0.18) a.flip = -1;   // 경계에서 깜빡임 0
    var sw = Math.sin(a.ph) * (a.amp / 2.4), up = -Math.abs(Math.sin(a.ph)) * a.amp;
    a.sx = p.x; a.sy = p.y; a.up = up;
    set(a, 'tr', a.box, 'translate3d(' + p.x.toFixed(2) + 'px,' + p.y.toFixed(2) + 'px,0)');
    set(a, 'tb', a.body, 'translate3d(0,' + up.toFixed(2) + 'px,0) rotate(' + (sw * (human ? 3 : 1.5)).toFixed(2) + 'deg) scaleX(' + a.flip + ')');
    var z = String(100 + Math.round(p.y / world.h * 800)); if (a.z0 !== z) { a.z0 = z; a.box.style.zIndex = z; }
    if (a.legs.length) {
      var lg = (Math.sin(a.ph) * Math.min(1, a.amp / 2) * (run ? 24 : 14)).toFixed(1);
      if (a.lg !== lg) { a.lg = lg; a.legs[0].setAttribute('transform', 'rotate(' + lg + ' 30 32)'); a.legs[1].setAttribute('transform', 'rotate(' + (-lg) + ' 32 32)'); }
    }
  }
  function set(a, key, node, v) { if (a[key] !== v) { a[key] = v; node.style.transform = v; } }
  function chip(a, tx) { if (a.chip !== tx) { a.chip = tx; a.chipEl.textContent = tx; } }

  function step(a, dt) {   // 발자국
    if (a.walk < CFG.stepLen || a.spd < 0.07) return;
    a.walk = 0; a.side = -(a.side || 1);
    var f = feet[footI++ % feet.length], c = Math.cos(a.yaw), s = Math.sin(a.yaw);
    f.life = CFG.feetLife; f.x = a.x + c * 0.05 * a.side; f.z = a.z - s * 0.05 * a.side;
  }
  function drawFeet(dt) {
    for (var i = 0; i < feet.length; i++) {
      var f = feet[i]; if (f.life <= 0) continue;
      f.life -= dt;
      var p = toPx(f.x, f.z);
      f.el.style.transform = 'translate3d(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px,0)';
      f.el.style.opacity = f.life > 0 ? (f.life / CFG.feetLife * 0.6).toFixed(2) : '0';
    }
  }

  function readActors() {
    var r = null; try { r = root.__mvProbe && root.MOVEMENT_ON !== false ? root.__mvProbe.actors() : null; } catch (e) {}
    function of(s, ch) {   // ?move=0 이거나 아직 묶이지 않은 액터는 3D root 를 그대로 읽는다
      if (s) return s;
      if (!ch || !ch.root) return null;
      return { x: ch.root.position.x, z: ch.root.position.z, yaw: ch.root.rotation.y, state: 'idle' };
    }
    return { human: of(r && r.human, C.S.human), dog: C.ESCORT.guest ? of(r && r.dog, C.ESCORT.guest) : null };
  }

  /* ── 마커 (300ms 마다 있는 것만 맞춤 · 바뀐 것만 DOM) ── */
  function scan() {
    var want = {}, i, id;
    function add(key, kind, x, z, label, act, extra) { want[key] = { kind: kind, x: x, z: z, label: label, act: act, extra: extra || null }; }
    (C.P2.poops || []).forEach(function (po) { if (po && po.alive) add('poop:' + po.id, 'poop', po.x, po.z, (po.owner ? po.owner + ' ' : '') + '똥 치우기', function () { C.tapPoop(po); }); });
    (C.P2.slots || []).forEach(function (sl) {
      if (!C.plotPlanted(sl)) return;
      var inf = C.plotInfo(sl), rec = C.recOf(sl), k = inf.act === 'harvest' ? 'harvest' : (rec && rec.w && rec.w.indexOf(C.dayKey()) >= 0) ? 'grow' : 'water';
      add('plot:' + sl.id, 'plot', sl.x, sl.z, k === 'harvest' ? '텃밭 수확하기' : k === 'water' ? '텃밭 물주기' : '텃밭 · 오늘 물 줌', function () { C.plotAct(sl, C.plotInfo(sl).act); }, k);
    });
    if (C.V4GIFT.shown) add('gift', 'gift', C.V4GIFT.x, C.V4GIFT.z, '선물 상자 열기', function () { C.giftTap(); });
    var ks = C.ROSTER.kennels || {};
    for (id in ks) (function (k) {
      if (!k || !k.cell) return;
      var nm = (k.names || []).filter(Boolean).join(', ');
      add('kennel:' + k.id, 'kennel', k.cx, k.cz, k.id + ' ' + (k.cell.label || '') + (nm ? ' · ' + nm : ''), function () { C.tapKennel(k); }, k);
    })(ks[id]);
    var rs = (C.V52 && C.V52.rooms) || {};
    for (id in rs) (function (rm) {
      if (!rm || !rm.c) return;
      var d = rm.doorOut || { x: rm.c[0], z: rm.c[1] };
      add('room:' + rm.id, 'room', d.x, d.z, rm.name + ' 문', function () { C.tapRoom(rm.id); });
    })(rs[id]);
    for (id in markers) if (!want[id]) { el.marks.removeChild(markers[id].el); delete markers[id]; }
    for (id in want) {
      var w = want[id], m = markers[id];
      if (!m) {
        m = markers[id] = { id: id, kind: w.kind, el: document.createElement('button') };
        m.el.type = 'button'; m.el.setAttribute('data-mk', id); m.el.tabIndex = w.kind === 'kennel' ? -1 : 0;
        m.el.addEventListener('click', markClick);
        m.el.style.zIndex = { kennel: 1, room: 2, plot: 3, gift: 950, poop: 951 }[w.kind];   // 똥은 주인 옆에 생긴다 — 스티커(100~900)에 가려지지 않게
        el.marks.appendChild(m.el);
        if (w.kind === 'kennel') cellBox(m, w.extra.cell);
      }
      m.act = w.act;
      var cls = 'm2m ' + w.kind + (m.row ? ' k' + m.row : ''), icon = w.kind === 'plot' ? w.extra : w.kind;
      if (m.icon !== icon) { m.icon = icon; m.el.className = cls; m.el.innerHTML = ICON[icon]; m.el.setAttribute('data-state', icon); }
      if (m.label !== w.label) { m.label = w.label; m.el.setAttribute('aria-label', w.label); m.el.title = w.label; }
      if (m.x !== w.x || m.z !== w.z) {
        m.x = w.x; m.z = w.z; var p = toMap(w.x, w.z);
        m.el.style.left = (p.mx / MW * 100).toFixed(3) + '%';
        m.el.style.top = ((m.row === 'T' ? m.box.t : m.row === 'B' ? m.box.b : p.my) / MH * 100).toFixed(3) + '%';
      }
    }
    var ns = C.ROSTER.npcs || [], live = { human: 1, guest: 1 };
    for (i = 0; i < ns.length; i++) {
      var n = ns[i]; if (!n || !n.root || !n.model || n.root.visible === false) continue;
      id = 'npc:' + n.key; live[id] = 1;
      if (!actors[id]) makeActor(id, 'm2d', n.name, petSvg(lookOf(n)));
      actors[id].ref = n;
    }
    for (id in actors) if (!live[id]) dropActor(id);
  }
  /* 견사 칸은 좁다 — 44px 터치 칸을 운동장 쪽으로는 6px 만 내밀고 건물 안쪽으로 키운다(윗줄 T · 아랫줄 B) */
  function cellBox(m, c) {
    var xs = c.pts.map(function (p) { return p[0]; }), ys = c.pts.map(function (p) { return p[1]; });
    m.box = { l: Math.min.apply(0, xs), r: Math.max.apply(0, xs), t: Math.min.apply(0, ys), b: Math.max.apply(0, ys) };
    m.row = /-T/.test(c.id) ? 'T' : 'B';
  }
  function markClick(e) { e.stopPropagation(); if (running && e.detail === 0) fire(markers[e.currentTarget.getAttribute('data-mk')]); }   // 키보드·보조기기 (손가락 탭은 pointerup 에서 처리)

  /* ── 탭 판정 ── */
  function pick(px, py) {   // 지도 안 px → 가장 가까운 대상
    var best = null, bs = 1e9, id, H = CFG.hit;
    function tryAt(x, y, bias, t) { var dx = Math.abs(px - x), dy = Math.abs(py - y); if (dx > H || dy > H) return; var s = Math.sqrt(dx * dx + dy * dy) - bias; if (s < bs) { bs = s; best = t; } }
    for (id in markers) { var m = markers[id]; if (m.kind === 'kennel') continue; var p = toPx(m.x, m.z); tryAt(p.x, p.y, m.kind === 'poop' || m.kind === 'gift' ? 4 : 0, m); }
    for (id in actors) { var a = actors[id]; if (id !== 'human') tryAt(a.sx, a.sy - 12 * world.k, 2, a); }
    var ux = world.w / MW, uy = world.h / MH;
    if (best && best.kind === 'poop') {   // 견사 칸(약 14px)은 똥 터치 칸(44px)보다 좁다 — 옆 견사를 정확히 톡 했으면 똥이 아니라 그 견사
      var pp = toPx(best.x, best.z);
      for (id in markers) { var n = markers[id]; if (n.kind === 'kennel' && inBox(n.box, px, py) && !inBox(n.box, pp.x, pp.y)) { best = null; bs = 1e9; break; } }
    }
    if (best) return best;
    function inBox(q, x, y) { return x >= q.l * ux && x <= q.r * ux && y >= q.t * uy && y <= q.b * uy; }
    for (id in markers) {
      var k = markers[id]; if (k.kind !== 'kennel') continue;
      var l = k.box.l * ux, r = k.box.r * ux, t = k.box.t * uy, b = k.box.b * uy, cx = (l + r) / 2;
      var hx = Math.max(H, (r - l) / 2), zt = k.row === 'T' ? t - 6 : Math.min(t, b - 38), zb = k.row === 'T' ? Math.max(b, t + 38) : b + 6;
      if (Math.abs(px - cx) > hx || py < zt || py > zb) continue;
      var ex = Math.max(l - px, 0, px - r), ey = Math.max(t - py, 0, py - b), s2 = ex * ex + ey * ey;
      if (s2 < bs) { bs = s2; best = k; }
    }
    return best;
  }
  function fire(t) {
    if (!t) return;
    try { C.beforeTap(); } catch (e0) {}
    if (t.box && t.body) { var d = t.id === 'guest' ? C.ESCORT.guest : t.ref; lastTap = { kind: 'dog', id: t.id }; if (d) C.tapDog(d); }
    else { lastTap = { kind: t.kind, id: t.id }; t.act(); }
    follow = true; lastScan = 0;
  }
  function tapAt(cx, cy) {
    var r = C.dom('v42d-world').getBoundingClientRect();
    if (cx < r.left || cy < r.top || cx > r.right || cy > r.bottom) return;   // 지도 밖 여백
    var px = cx - r.left, py = cy - r.top, hit = pick(px, py), mx = px / r.width * MW, my = py / r.height * MH;
    var room = hit && (hit.kind === 'kennel' || hit.kind === 'room') ? hit.id.split(':')[1] : '';
    if (!hit || room) C.pickRoom(room, mx, my);   // 톡 한 방만 아이들 이름을 편다 (빈 땅이면 접음)
    if (hit) { fire(hit); return; }
    var w = toWorld(mx, my), g = null;
    try { C.beforeTap(); } catch (e0) {}
    g = C.walk(w.x, w.z);
    lastTap = { kind: 'ground', x: w.x, z: w.z, ok: !!g };
    if (g) { dest.on = true; dest.at = now(); dest.x = g.x; dest.z = g.z; follow = true; }
  }
  function bind() {
    var v = C.dom('v42d-view'); if (bound || !v) return; bound = true;
    v.addEventListener('pointerdown', function (e) {
      if (!running || (e.pointerType === 'mouse' && e.button !== 0)) return;
      if (!ges.n) { ges.multi = false; ges.far = 0; ges.x = e.clientX; ges.y = e.clientY; }
      if (!ges.ids[e.pointerId]) { ges.ids[e.pointerId] = 1; ges.n++; }
      if (ges.n > 1) ges.multi = true;
    });
    v.addEventListener('pointermove', function (e) { if (ges.ids[e.pointerId]) ges.far = Math.max(ges.far, Math.hypot(e.clientX - ges.x, e.clientY - ges.y)); });
    function end(e) {
      if (!ges.ids[e.pointerId]) return;
      delete ges.ids[e.pointerId]; ges.n--;
      if (ges.n || !running) return;
      ges.far = Math.max(ges.far, Math.hypot(e.clientX - ges.x, e.clientY - ges.y));
      if (ges.multi || ges.far >= CFG.tapPx) { follow = false; return; }   // 직접 끌어 보는 동안에는 따라가지 않는다
      if (e.type === 'pointerup') tapAt(e.clientX, e.clientY);
    }
    v.addEventListener('pointerup', end); v.addEventListener('pointercancel', end);
    v.addEventListener('wheel', function () { if (running) follow = false; }, { passive: true });
    /* 손가락 탭 뒤에 오는 click 은 이미 처리했다 — 이름표 click(피드 바로 열기)과 이중 실행 방지 */
    v.addEventListener('click', function (e) { if (running && e.detail > 0) e.stopPropagation(); }, true);
    el.toast.addEventListener('click', function (e) {
      e.stopPropagation();
      if (toastS.guard && now() - toastS.at < 250) return;
      var f = toastS.fn; hideToast(); if (f) { try { f(); } catch (er) {} }
    });
  }

  /* ── 토스트 : 2D 창이 3D 토스트를 덮으므로 같은 문구·같은 동작을 지도 위에 보여 준다 ── */
  function toast(text, fn, ms, noGuard) {
    if (!running) return false;
    text = String(text == null ? '' : text);
    if (el.toast.hidden || el.toast.textContent !== text) toastS.at = now();
    toastS.fn = fn || null; toastS.guard = !noGuard; toastS.until = now() + (ms == null ? 2500 : ms);
    el.toast.textContent = text; el.toast.className = fn ? 'tap' : ''; el.toast.hidden = false;
    return true;
  }
  function hideToast() { toastS.until = 0; toastS.fn = null; if (el.toast) el.toast.hidden = true; }

  /* ── 화면 ── */
  function measure() {
    var M = C.V4MAP, w = M.w0 * M.scale;
    if (!(w > 0) || w === world.w) return;
    world.w = w; world.h = w / MW * MH;
    var k = clamp(Math.sqrt(w / MW / CFG.openPx), 0.72, 1.5);
    if (Math.abs(k - world.k) > 0.004) { world.k = k; el.live.style.setProperty('--k', k.toFixed(3)); }
  }
  function pan(dx, dy) {   // 사람이 가장자리로 가면 지도를 따라 옮긴다 (기존 V4MAP.tx/ty · v4MapApply 그대로)
    var M = C.V4MAP, mx = Math.max(0, (world.w - M.vw) / 2), my = Math.max(0, (world.h - M.vh) / 2);
    var tx = clamp(M.tx + dx, -mx, mx), ty = clamp(M.ty + dy, -my, my);
    if (Math.abs(tx - M.tx) + Math.abs(ty - M.ty) < 0.15) return;
    M.tx = tx; M.ty = ty; C.mapApply();
  }
  function chase(a, dt, all) {
    var M = C.V4MAP, x = (M.vw - world.w) / 2 + M.tx + a.sx, y = (M.vh - world.h) / 2 + M.ty + a.sy;
    var ex = all ? 0 : M.vw * 0.2, ey = all ? 0 : M.vh * 0.22, cx = x - M.vw / 2, cy = y - M.vh / 2;
    var ox = Math.abs(cx) > ex ? cx - (cx > 0 ? ex : -ex) : 0, oy = Math.abs(cy) > ey ? cy - (cy > 0 ? ey : -ey) : 0;
    if (ox || oy) { var k = all ? 1 : Math.min(1, dt * 4); pan(-ox * k, -oy * k); }
  }

  function update(dt, t) {
    measure();
    if (!world.w) return;
    if (t - lastScan >= CFG.scanMs || C.V4GIFT.shown !== wasGift) { lastScan = t; wasGift = C.V4GIFT.shown; scan(); C.mapNear(); }
    var r = readActors(), id, a;
    if (r.human) {
      a = actors.human || makeActor('human', 'm2h', '');
      wearHuman(a); aim(a, r.human.x, r.human.z, r.human.yaw, dt); draw(a, dt, true); step(a, dt);
      a.state = r.human.state; chip(a, humanChip(r.human.state));
      if (follow && !ges.n) chase(a, dt, false);
    }
    var gu = C.ESCORT.guest;
    if (actors.guest && actors.guest.ref !== gu) dropActor('guest');
    if (r.dog) {
      a = actors.guest || makeActor('guest', 'm2d', gu.name, petSvg(lookOf(gu)));
      a.ref = gu; aim(a, r.dog.x, r.dog.z, r.dog.yaw, dt); draw(a, dt, false); step(a, dt);
      a.state = r.dog.state; chip(a, dogChip(r.dog.state));
    }
    for (id in actors) { a = actors[id]; if (id.indexOf('npc:') || !a.ref) continue; var o = a.ref.root; aim(a, o.position.x, o.position.z, o.rotation.y, dt); draw(a, dt, false); }
    drawFeet(dt);
    if (dest.on) {
      if (!C.S.tapActive && t - dest.at > 500) { dest.on = false; el.goal.style.opacity = '0'; }
      else { var p = toPx(dest.x, dest.z), q = 1 + 0.15 * Math.sin((t - dest.at) / 160); el.goal.style.transform = 'translate3d(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px,0) scale(' + q.toFixed(3) + ')'; el.goal.style.opacity = '.9'; }
    }
    if (toastS.until && t > toastS.until) hideToast();
  }
  function tick() {
    raf = 0; if (!running) return;
    raf = root.requestAnimationFrame(tick);
    ticks++;
    var t = now(), dt = Math.max(0.001, (t - last) / 1000); last = t;
    try { update(dt, t); } catch (e) { if (!tick.err) { tick.err = String(e && e.stack || e); if (root.console) root.console.warn('[map2d-live]', tick.err); } }
  }

  /* ── 열기 · 닫기 (index.html 의 v4Open2D / v4Close2D 가 부른다) ── */
  function build() {
    if (el.live) return;
    var s = document.createElement('style'); s.id = 'm2l-css'; s.textContent = CSS; document.head.appendChild(s);
    el.live = div(''); el.live.id = 'v42d-live'; el.live.style.zIndex = '2';
    el.marks = div(''); el.stick = div('');
    el.goal = div('m2goal'); el.live.appendChild(el.goal);
    for (var i = 0; i < 14; i++) { var f = div('m2f'); el.live.appendChild(f); feet.push({ el: f, life: 0, x: 0, z: 0 }); }
    el.live.appendChild(el.marks); el.live.appendChild(el.stick);
    C.dom('v42d-world').appendChild(el.live);
    el.toast = document.createElement('button'); el.toast.type = 'button'; el.toast.id = 'm2toast'; el.toast.hidden = true; el.toast.setAttribute('aria-live', 'polite');
    C.dom('v42d').appendChild(el.toast);
    var c = C.dom('v42d-close'); if (c) { c.textContent = '3D'; c.setAttribute('aria-label', '3D 로 돌아가기'); }
    var n = C.dom('v42d-note'); if (n) n.textContent = '땅을 톡 하면 걸어가요 · 아이 · 똥 · 텃밭 · 견사도 톡';
  }
  function open() {
    if (!on || !C.S.human || !C.co()) return false;
    build(); bind();
    if (running) return true;
    running = true; opens++; follow = true; last = now(); lastScan = 0; world.w = 0;
    ges.ids = {}; ges.n = 0; dest.on = false; el.goal.style.opacity = '0';
    for (var id in actors) actors[id].fresh = true;
    for (var i = 0; i < feet.length; i++) { feet[i].life = 0; feet[i].el.style.opacity = '0'; }
    var M = C.V4MAP;
    if (M.w0 > 0) { M.scale = clamp(CFG.openPx * MW / M.w0, 1, CFG.openMax); C.mapApply(); }
    try { update(0.016, last); if (actors.human) chase(actors.human, 0, true); } catch (e) { tick.err = String(e && e.stack || e); }
    raf = root.requestAnimationFrame(tick);
    return true;
  }
  function close() {
    if (!running) return;
    running = false;
    if (raf) root.cancelAnimationFrame(raf);
    raf = 0; ges.ids = {}; ges.n = 0; hideToast();
  }

  function init(ctx) {
    on = root.MAP2D_ON !== false && !!ctx;
    C = on ? ctx : null;
    return on;
  }
  function info(a) { return a ? { x: +a.x.toFixed(3), z: +a.z.toFixed(3), tx: +a.tx.toFixed(3), tz: +a.tz.toFixed(3), err: +Math.hypot(a.x - a.tx, a.z - a.tz).toFixed(4), px: +a.sx.toFixed(1), py: +a.sy.toFixed(1), flip: a.flip, spd: +a.spd.toFixed(3), state: a.state || '', chip: a.chip } : null; }
  function probe() {
    var n = { poop: 0, plot: 0, gift: 0, kennel: 0, room: 0 }, pets = {}, id;
    for (id in markers) n[markers[id].kind]++;
    for (id in actors) if (id.indexOf('npc:') === 0) pets[id.slice(4)] = info(actors[id]);
    return { version: VERSION, on: on, open: running, raf: !!raf, ticks: ticks, opens: opens, follow: follow, human: info(actors.human), dog: info(actors.guest), npcs: pets, markers: n, lastTap: lastTap, toast: el.toast && !el.toast.hidden ? el.toast.textContent : '', err: tick.err || null };
  }

  root.Map2dLive = { version: VERSION, CFG: CFG, init: init, open: open, close: close, toast: toast, probe: probe, isOn: function () { return on; }, isOpen: function () { return running; }, toMap: function (x, z) { return C ? toMap(x, z) : null; }, toWorld: function (mx, my) { return C ? toWorld(mx, my) : null; } };
})(window);
