/* 사계절 — 새 파일 없이 색표와 잎 켜고 끄기만으로 봄·여름·가을·겨울을 만든다.
   · 계절은 한국 날짜로 정한다(3~5 봄 · 6~8 여름 · 9~11 가을 · 12~2 겨울).
   · 확인용: ?season=spring|summer|autumn|winter, 테스트 페이지는 메뉴의 '계절' 버튼(이 폰에만 기억).
   · 바뀌는 것: 바닥 풀빛(GROUND) · 바깥 들판과 나무(LAND) · 풀·들꽃·잎나무 색(uSea*) · 흩날리는 꽃잎과 낙엽. */
(function(){
  'use strict';
  var NAMES = ['spring', 'summer', 'autumn', 'winter'], KO = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' }, KEY = 'naesaba-test-season';
  var TEST = /\/world3d-test\//.test(location.pathname);
  /* 판 안 바닥 풀빛 */
  var GROUND = {
    summer: { grass: '#73b85c', grassL: '#83c66b', grassD: '#5fa64b', grassP: '#8fce77', x1: '#6cb055', x2: '#93cf7c', b1: '#5a9f46', b2: '#a8dc8c', dots: ['#fffaf0', '#ffe9b8', '#ffd9e2', '#eaf4ff'], nDots: 110, inner: 'rgba(120,194,98,0.22)' },
    spring: { grass: '#86c466', grassL: '#98d278', grassD: '#73b356', grassP: '#a9dc88', x1: '#7dbd5e', x2: '#a6d987', b1: '#69ab50', b2: '#c0e8a2', dots: ['#ffd3e0', '#ffc0d4', '#fff3a8', '#ffffff', '#ffe08a'], nDots: 300, inner: 'rgba(140,206,108,0.22)' },
    autumn: { grass: '#a5b45c', grassL: '#b7c26d', grassD: '#94a24e', grassP: '#c7c97c', x1: '#b0ac58', x2: '#cfc67a', b1: '#8b9447', b2: '#d8d391', dots: ['#e79a3e', '#d9693a', '#f0c14c', '#c9533c'], nDots: 260, inner: 'rgba(170,184,92,0.20)' },
    winter: { grass: '#b9b486', grassL: '#c8c296', grassD: '#a6a272', grassP: '#d3cda6', x1: '#aeaa7b', x2: '#cec8a0', b1: '#969164', b2: '#e2dcbd', dots: ['#ffffff', '#f4f8ff', '#fbf7ea'], nDots: 90, inner: 'rgba(196,188,138,0.18)', snow: 1 }
  };
  /* 바깥 들판 색 — 여름(기본표)과 다른 것만 */
  var LAND = {
    summer: {},
    spring: { bedA: '#bd935f', bedB: '#cba370', bedC: '#c29a66', bedLine: '#8a663f', bedRow: '#a5cf6a', bedDip: '#a27a4a', grass: '#87c367', bank: '#79b659', paddyA: '#a9cfd0', paddyB: '#9cc6c9', paddyC: '#b5d6d2', paddyLine: '#7fb478', brown: '#b9926a', garden: '#97c96c', gardenRow: '#74b257', mulchRow: '#8cc46a',
      leafA: '#9ad06c', leafB: '#f8c0d2', leafC: '#b4dc7c', bush: '#84c05c', bushB: '#f4c74f', vine: '#7dbd58', reedS: '#a8c472', patch: '#93cd72', reed: '#cbbf86', flowA: '#ffd84f', flowB: '#ff9fb8', flowC: '#ffffff', hillA: '#b2d6c0', mist: '#cfe6da' },
    autumn: { bedA: '#d3a955', bedB: '#dfb966', bedC: '#d9b05c', bedLine: '#8f673a', bedRow: '#f0cf6a', bedDip: '#b98a42', grass: '#a7b55f', bank: '#99a653', paddyA: '#e9bd55', paddyB: '#e0b04a', paddyC: '#f0ca68', paddyLine: '#c99238', garden: '#a5b356', gardenRow: '#7f9a47', mulchRow: '#a6a251',
      leafA: '#e0813a', leafB: '#cf5638', leafC: '#f0c23e', bush: '#a99a48', bushB: '#cf7a3a', vine: '#97a04a', reedS: '#c3b169', patch: '#b6bf69', reed: '#efe0b4', flowA: '#ff9ec4', flowB: '#ffffff', flowC: '#d678c8', hillFoot: '#c0bf86', hillA: '#c9c3a2', hillB: '#cfc6cf', mist: '#e0dcc4' },
    winter: { bedA: '#c9b088', bedB: '#d4bd97', bedC: '#cdb58e', bedLine: '#8e7150', bedRow: '#eee7d8', bedDip: '#b0956c', grass: '#bab588', bank: '#a7a474', patch: '#c9c59d', vine: '#7f9462', reedS: '#c0aa74', water: '#b4d3e0', waterEdge: '#d8e8ee', deep: '#a3c6d8', paddyA: '#d6c391', paddyB: '#cab583', paddyC: '#e0d0a3', paddyLine: '#ab925f', brown: '#b39269', garden: '#b4ad70', gardenRow: '#93a05c', mulch: '#a7a79a', mulchRow: '#d9dcd6',
      leafA: '#a88a5c', leafB: '#9a7d52', leafC: '#b5986a', pine: '#5b8a66', bush: '#a8945c', bushB: '#8f9a5a', reed: '#dcc997', trunk: '#8f7358', flowA: '#d8452f', flowB: '#c93a34', flowC: '#e06a3c', hillFoot: '#c9c2a0', hillA: '#cdd2cf', hillB: '#d5dbe6', hillLite: '#eef3f6', mist: '#dfe3de' }
  };
  /* 풀·잎 색 [r,g,b(밝기 1 기준), 초록만 물들이는 세기, 전체를 물들이는 세기] */
  var TINT = { summer: [1, 1, 1, 0, 0], spring: [0.86, 1.42, 0.50, 0.55, 0], autumn: [2.1, 1.06, 0.30, 0.78, 0.10], winter: [1.62, 1.24, 0.66, 0.92, 0.34] };
  var U = { uSeaC: { value: null }, uSeaK: { value: 0 }, uSeaA: { value: 0 } };
  var cur = '', hooks = [], parts = null, swaps = [];

  function byDate(){ var m = new Date(Date.now() + 9 * 3600000).getUTCMonth() + 1; return m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter'; }
  function picked(){
    var q = null; try { q = new URLSearchParams(location.search).get('season'); } catch (e) {}
    if (NAMES.indexOf(q) >= 0) return q;
    if (TEST) try { q = localStorage.getItem(KEY); } catch (e2) {}
    return TEST && NAMES.indexOf(q) >= 0 ? q : '';
  }
  function now(){ if (!cur) use(picked() || byDate()); return cur; }
  function use(n){
    cur = n; var t = TINT[n]; if (window.THREE){ if (!U.uSeaC.value) U.uSeaC.value = new window.THREE.Vector3(); U.uSeaC.value.set(t[0], t[1], t[2]); } U.uSeaK.value = t[3]; U.uSeaA.value = t[4];
    if (window.V4LAND) window.V4LAND.season(LAND[n], n !== 'winter');
    swaps.forEach(swap); if (parts) dress();
  }
  function set(n){   // n = 계절 이름 또는 '' (날짜대로)
    if (TEST) try { if (n) localStorage.setItem(KEY, n); else localStorage.removeItem(KEY); } catch (e) {}
    use(n || byDate()); hooks.forEach(function(f){ try { f(cur); } catch (e) {} }); return cur;
  }
  /* 셰이더: 초록빛 점만 계절색으로 (밝기는 그대로 두어 잎맥·그늘이 살아 있다) */
  function shader(sh){
    now(); sh.uniforms.uSeaC = U.uSeaC; sh.uniforms.uSeaK = U.uSeaK; sh.uniforms.uSeaA = U.uSeaA;
    sh.fragmentShader = 'uniform vec3 uSeaC; uniform float uSeaK; uniform float uSeaA;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{ vec3 q = diffuseColor.rgb; float gr = smoothstep(0.02, 0.22, (q.g - max(q.r, q.b)) / max(q.g, 0.001)); float lu = dot(q, vec3(0.25, 0.65, 0.10)); diffuseColor.rgb = mix(q, uSeaC * lu, max(gr * uSeaK, uSeaA)); }');
  }
  function patch(mat){ if (!mat || mat.__sea || mat.__v36wind) return mat; mat.__sea = true; mat.onBeforeCompile = shader; mat.customProgramCacheKey = function(){ return 'v4sea'; }; mat.needsUpdate = true; return mat; }
  /* 큰 잎나무 모델 — 겨울에는 같은 자리에 빈 가지 나무로 바꿔 세운다 */
  function swap(s){ var w = cur === 'winter'; if (w && !s.bare){ s.bare = window.V4LAND.bare(s.h); s.wrap.add(s.bare); } s.model.visible = !w; if (s.bare) s.bare.visible = w; }
  function leafTree(wrap, model, h){ var s = { wrap: wrap, model: model, h: h, bare: null }; swaps.push(s); now(); swap(s); }

  /* 꽃잎·낙엽 — 점 묶음 1개 */
  var FALL = { spring: [['#ffc3d5', '#ffdbe6', '#ffffff'], 0.34], autumn: [['#e8a13c', '#d86f3a', '#c4513a', '#efc555'], 0.46] };
  function particles(scene, low, pt){   // pt = 카메라 화각 배율 (점 크기를 실제 크기로)
   
    var T = window.THREE, N = low ? 18 : 54, c = document.createElement('canvas'), g; c.width = c.height = 32; g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(16, 3); g.quadraticCurveTo(31, 14, 16, 29); g.quadraticCurveTo(1, 14, 16, 3); g.fill();
    var G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 3), 3)); G.setAttribute('color', new T.BufferAttribute(new Float32Array(N * 3), 3));
    var m = new T.Points(G, new T.PointsMaterial({ size: 0.15 * (pt || 1), map: new T.CanvasTexture(c), vertexColors: true, transparent: true, alphaTest: 0.2, depthWrite: false })); m.frustumCulled = false; m.renderOrder = 6; m.name = 'v4petals'; scene.add(m);
    parts = { m: m, N: N, t: 0, s: [], x: 0, z: 0 }; for (var i = 0; i < N; i++) parts.s.push({ x: Math.random(), y: Math.random(), z: Math.random(), k: Math.random() }); now(); dress();
  }
  function dress(){ var f = FALL[cur]; parts.m.visible = !!f; if (!f) return; var a = parts.m.geometry.attributes.color, c = new window.THREE.Color(); parts.s.forEach(function(s, i){ c.set(f[0][(s.k * f[0].length) | 0]); a.setXYZ(i, c.r, c.g, c.b); }); a.needsUpdate = true; parts.v = f[1]; }
  function tick(dt, cx, cz){
    if (!parts) return; parts.m.visible = !!FALL[cur] && !window.V4LIGHT_ON;   // 가벼운 모드: 꽃잎·낙엽 쉼
    if (!parts.m.visible) return; parts.t += dt; var a = parts.m.geometry.attributes.position, t = parts.t;
    parts.s.forEach(function(s, i){ s.y -= dt * parts.v * (0.6 + s.k * 0.8) / 4.5; s.x += dt * 0.022 * (0.5 + s.k); if (s.y < 0) s.y += 1; var u = ((s.x - cx / 18) % 1 + 1) % 1, v = ((s.z - cz / 14) % 1 + 1) % 1; a.setXYZ(i, cx + (u - 0.5) * 18 + Math.sin(t * 1.3 + s.k * 40) * 0.22, 0.05 + s.y * 4.5, cz + (v - 0.5) * 14 + Math.cos(t * 1.1 + s.k * 31) * 0.18); }); a.needsUpdate = true;
  }
  window.V4SEASON = { now: now, set: set, names: NAMES, ko: KO, auto: function(){ return !picked(); }, byDate: byDate, ground: function(){ return GROUND[now()]; }, land: function(){ return LAND[now()]; }, on: function(f){ hooks.push(f); }, shader: shader, patch: patch, leafTree: leafTree, particles: particles, tick: tick };
})();
