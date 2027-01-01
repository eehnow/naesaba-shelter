/* 넓은 들판 — 판(29.2×22.4) 바깥을 밭·논·물길·길·마을·나무로 채우고 멀리는 안개로 잇는다.
   · 모양 자료는 아래 표뿐: 좌표 = 월드 x,z. 한 줄을 고치면 그 자리만 바뀐다. 전부 풍경이라 걷기·심기·저장과는 무관.
   · 새 그림·모델 파일 0. 땅 1장 + 바탕 1장 + 산 1장 + 소품 4묶음(동서남북, 안 보이는 쪽은 그리지 않음).
   · 색은 꼭짓점마다 '종류 번호'로 적어 두고 PAL 표에서 읽는다 → 계절은 색표만 바꿔 다시 칠한다(paint). */
(function(){
  'use strict';
  /* ---- 색 종류 ---- */
  var K = {}, PAL = {};
  function def(o){ Object.keys(o).forEach(function(k, i){ K[k] = i; PAL[k] = o[k]; }); }
  def({
    grass: '#74b65c', bank: '#69ad53', path: '#d8ac6c', concrete: '#dcd3c0', road: '#b9b2a4', water: '#9dcbd9', stream: '#9bd8ec', streamE: '#7cc0d6', pathM: '#ffffff', waterEdge: '#7fbbcd', deep: '#7fc0d6',
    sand: '#dcba82', sandL: '#cda56a', tanA: '#c9a46c', tanB: '#d8ba88', tanC: '#cfae7b', tanLine: '#9f7c50', tanRow: '#e0c799',
    paddyA: '#9fc46a', paddyB: '#8db95f', paddyC: '#b3cd7a', paddyLine: '#7ea653', brown: '#b48d62', brownLine: '#a37d55',
    mulch: '#8d9a86', mulchRow: '#5f9a4c', garden: '#7fb55c', gardenRow: '#5f9c47', yard: '#d9cdb4', mist: '#c4dfd6',
    leafA: '#79b553', leafB: '#5f9f45', leafC: '#97c765', pine: '#4f8a55', trunk: '#94704c', reed: '#d3bf86', bush: '#69aa4e', bushB: '#7fbb58', vine: '#63a54a', reedS: '#9fb469', patch: '#7dbf63', flowA: '#ffd84f', flowB: '#ff9fb8', flowC: '#ffffff',
    wall: '#fff7e8', wallD: '#e2d3b8', roofBlue: '#6d9fce', roofSky: '#a6cde0', roofCream: '#efe2c4', roofRed: '#d58d72', roofGray: '#aeb4b4', tunnel: '#e8f1ec', tunnelG: '#6fa883', wood: '#b28a5e', rail: '#efe9dc', trim: '#fffdf6', bedA: '#c39a63', bedB: '#d0a974', bedC: '#c8a06a', bedLine: '#8d673e', bedRow: '#93b45c', bedDip: '#a57d4c', pebble: '#a8804c', glass: '#9fcfe2', jar: '#8a5a3c',
    hillFoot: '#9ccf9a', hillA: '#a9cfc2', hillB: '#c0cde4', hillLite: '#d6ece4'
  });
  /* 시안으로 만든 소품(js/data/map-models.js)의 고정색 */
  var MD = window.V4MODELS || null, MO = {};
  if (MD) Object.keys(MD.pal).forEach(function(n){ MD.pal[n].forEach(function(c, i){ K[n + '_' + i] = Object.keys(K).length; PAL[n + '_' + i] = c; }); });
  function model(n){
    if (MO[n]) return MO[n]; var d = MD.data[n], raw = function(s, A){ var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new A(u.buffer); };
    var q = raw(d.p, Uint16Array), P = new Float32Array(q.length); for (var i = 0; i < q.length; i++) P[i] = d.lo[i % 3] + (d.hi[i % 3] - d.lo[i % 3]) * q[i] / 65535;
    return (MO[n] = { P: P, N: raw(d.v, Int8Array), k: d.k && raw(d.k, Uint8Array), f: d.f && raw(d.f, Uint8Array), t: d.t && raw(d.t, Uint16Array), i: raw(d.i, Uint16Array) });
  }
  /* 모델 하나를 그릇에 담는다: ks = [잎색, 줄기색, 울타리색], s = [가로, 세로, 깊이] 배율 */
  /* 그림을 입힌 소품(집·볏짚·허수아비)은 따로 모아 재질 1개로 그린다 */
  var PIC = [];
  function pic(n, x, z, s, a){ PIC.push([n, x, z, s, a]); }
  function pics(scene){
    if (!PIC.length) return; var T = window.THREE, by = {}; PIC.forEach(function(q){ (by[q[0]] = by[q[0]] || []).push(q); });
    var tx = new T.TextureLoader().load('assets/props_map.webp?v=1'); tx.encoding = T.sRGBEncoding; tx.flipY = false; tx.anisotropy = 4;
    var mt = new T.MeshLambertMaterial({ map: tx }), M = new T.Matrix4(), Q = new T.Quaternion(), Y = new T.Vector3(0, 1, 0);
    Object.keys(by).forEach(function(n){ var m = model(n), g = new T.BufferGeometry(), N = new Float32Array(m.N.length), U = new Float32Array(m.t.length), i; for (i = 0; i < N.length; i++) N[i] = m.N[i] / 127; for (i = 0; i < U.length; i++) U[i] = m.t[i] / 65535;
      g.setAttribute('position', new T.BufferAttribute(m.P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setIndex(new T.BufferAttribute(m.i, 1));
      var im = new T.InstancedMesh(g, mt, by[n].length); by[n].forEach(function(q, j){ M.compose(new T.Vector3(q[1], 0, q[2]), Q.setFromAxisAngle(Y, q[4]), new T.Vector3(q[3][0], q[3][1], q[3][2])); im.setMatrixAt(j, M); }); im.name = 'v4prop_' + n; im.frustumCulled = false; im.matrixAutoUpdate = false; scene.add(im); });
    PIC = [];
  }
  function setIn(B, n, x, y, z, s, a, ks, f0){
    var m = model(n), c = Math.cos(a), d = Math.sin(a), b = B.k.length, pn = n.replace(/[01]$/, '');
    for (var i = 0; i < m.k.length; i++){ var X = m.P[i * 3] * s[0], Z = m.P[i * 3 + 2] * s[2], u = m.N[i * 3] / 127 / s[0], w = m.N[i * 3 + 2] / 127 / s[2], v = m.N[i * 3 + 1] / 127 / s[1], l = Math.hypot(u, v, w) || 1;
      B.v(x + X * c + Z * d, y + m.P[i * 3 + 1] * s[1], z - X * d + Z * c, (u * c + w * d) / l, v / l, (-u * d + w * c) / l, m.k[i] >= 10 ? K[pn + '_' + (m.k[i] - 10)] : ks[m.k[i]], m.f[i] / 128 * (f0 || 1)); }
    for (i = 0; i < m.i.length; i += 3){
      var ia = m.i[i], ib = m.i[i + 1], ic = m.i[i + 2];
      var ax = m.P[ia * 3], ay = m.P[ia * 3 + 1], az = m.P[ia * 3 + 2], bx = m.P[ib * 3], by = m.P[ib * 3 + 1], bz = m.P[ib * 3 + 2], cx2 = m.P[ic * 3], cy2 = m.P[ic * 3 + 1], cz2 = m.P[ic * 3 + 2];
      var ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx2 - ax, vy = cy2 - ay, vz = cz2 - az;
      var fnx = uy * vz - uz * vy, fny = uz * vx - ux * vz, fnz = ux * vy - uy * vx;
      var vnx = m.N[ia * 3] + m.N[ib * 3] + m.N[ic * 3], vny = m.N[ia * 3 + 1] + m.N[ib * 3 + 1] + m.N[ic * 3 + 1], vnz = m.N[ia * 3 + 2] + m.N[ib * 3 + 2] + m.N[ic * 3 + 2];
      if (fnx * vnx + fny * vny + fnz * vnz < 0) B.i.push(b + ia, b + ic, b + ib);   // 뒤집힌 삼각형 보정 (구멍 방지)
      else B.i.push(b + ia, b + ib, b + ic);
    }
  }
  var PAL0 = {}; Object.keys(PAL).forEach(function(k){ PAL0[k] = PAL[k]; });   // 여름 = 기본표
  /* ---- 들판 자료 ---- */
  var HX = 13.95, HZ = 10.75;          // 판과 만나는 선. 원래 그림은 여기까지 그대로, 이 밖은 원래 선들의 각도 그대로 이어 그린다
  var RIM = [[-HX, -HZ], [-HX, HZ], [HX, HZ], [HX, -HZ]];
  var GL = { o: [-13.2225, 0.352], u: [2.1235, 1.317], v: [-1.317, 2.1235] };   // 왼쪽 아래 밭의 칸 방향(판 안 칸과 이어짐)
  var GR = { o: [13.172, -1.213], u: [-1.306, 2.12], v: [-2.113, -1.3015] };    // 오른쪽 밭의 칸 방향
  var GC = { o: [3.55, 9.53], u: [2.1235, 1.317], v: [-1.317, 2.1235] };          // 갈림길에서 시작하는 긴 논 — 왼쪽 밭과 같은 각도·칸 크기로 3줄 × 8칸
  var GB = { o: [10.95, 14.45], u: [2.1235, 1.317], v: [-1.317, 2.1235] };        // 그 오른쪽 갈색 밭
  // [종류, 점들, 결 방향(도), 간격]  종류: plots(칸 나뉜 밭) dry paddy brown rows garden yard sand
  var FIELDS = [
    // ↓ 판에 닿는 밭: 첫 점과 끝 점은 원래 도면의 밭 테두리가 판 끝에서 끊기는 자리(실측), 각도는 원래 칸과 같게
    // ↓ 농사 밭 세 곳(왼쪽 · 오른쪽 · 갈림길) — 원래 판 안까지 한 번에 그려 이음새가 없다. 바깥선은 스카이뷰의 밭 모양, 칸은 원래 도면의 칸
    ['beds', [[-14.7, -2.9], [-14.1, -2.84], [-13.6, -2.58], [-12.65, -1.98], [-9.52, -0.02], [-7.35, 1.07], [2.72, 7.3], [2.66, 7.94], [0.916, 10.75], [-8.19, 25.44], [-22, 17.35], [-34, 10.4], [-41, 6], [-39.6, 4.3], [-30, 1.0], [-20, -1.65], [-16.2, -2.55]], GL, 'L'],
    ['beds', [[12.05, -4.12], [12.6, -4.56], [13.45, -4.65], [20.5, -4.6], [22.0, -2.9], [22.9, 6], [23.15, 15.5], [23.2, 20.37], [7.326, 10.75], [4.42, 9.04], [4.28, 8.5]], GR, 'R'],
    ['beds', [[3.32, 9.8], [4.1, 9.92], [5.5, 10.86], [9.92, 13.62], [-0.61, 30.47], [-6.98, 26.52], [3.02, 10.42]], GC, 'S'],
    ['bplots', [[10.95, 14.45], [23.3, 22.1], [24.6, 27], [25.4, 36], [26.4, 46], [25.2, 47.3], [16, 41.8], [1.0, 30.5]], GB],
    ['paddy', [[-41, 9], [-36, 11.6], [-23.6, 19.8], [-32.6, 36.2], [-37.4, 33.6], [-46, 24]], 122, 1.0],
    ['brown', [[-60, 13], [-45, 7.6], [-42, 9.6], [-47, 24], [-60, 30]], 122, 0.9],
    ['garden', [[-21.8, 21], [-13, 26.3], [-23.8, 44.4], [-33, 37.4]], 32, 1.25],
    // 갈림길 아래 끝 왼편 — 스카이뷰의 초록 논 · 흙 마당 · 그 옆 밭 (사진이 끊긴 곳은 같은 결로 이어 그림)
    ['paddy', [[-30.9, 42.3], [-24.7, 46.3], [-32.6, 58.6], [-42.4, 74.6], [-52, 68], [-44, 56], [-36.4, 48.4], [-32.4, 45.6]], 122, 1.0],
    ['yard', [[-33.4, 40.5], [-31.4, 41.8], [-32.8, 45.2], [-36.8, 48], [-41.6, 53], [-43.4, 51.6]]],
    ['rows', [[-39.8, 36.8], [-34.4, 40], [-44.4, 51.4], [-53, 63], [-62, 57], [-48, 40]], 122, 0.8],
    ['rows', [[-9.6, 30], [-2.6, 34], [-12.2, 50], [-20.6, 46]], 121.7, 0.62],
    ['dry', [[-1.6, 34.4], [6.2, 38.8], [-3.2, 56.4], [-11.6, 51]], 121.7, 0.9],
    ['paddy', [[7.2, 39.2], [13.8, 43.2], [5, 60.6], [-2.2, 57.2]], 121.7, 1.0],
    ['garden', [[15, 44.2], [20, 48.4], [12, 65.6], [5.6, 61.8]], 121, 1.2],
    ['dry', [[21.4, 51.2], [23.8, 51.6], [23.8, 54], [16.6, 66.6], [13, 66.2], [12.8, 64]], 120, 0.9],
    ['paddy', [[-20.2, 47.8], [0.8, 60], [-8.8, 76.6], [-29.4, 66.4], [-28.6, 61.6]], 32, 1.0],
    ['rows', [[3, 62.8], [10.8, 66.6], [5, 76.8], [-5.6, 75]], 121, 0.62],
    ['dry', [[25, 57], [30, 58], [31, 64], [20, 71], [17, 68.6]], 120, 0.9],
    ['sand', [[-40, -6.4], [-30, -9.4], [-20, -12.4], [-5, -14], [5, -14.2], [15, -14.7], [26.6, -14.6], [27.6, -11.2], [22, -9.9], [15.4, -11.9], [-15, -11.9], [-18, -8.4], [-30, -4], [-39, -1.6]], 2, 1.1],
    ['paddy', [[-24.2, -41.6], [-12.4, -38.8], [-12.6, -26.4], [-10.4, -18.6], [-22, -17.6], [-24.2, -21]], 88, 1.1],
    ['paddy', [[-11.4, -38.4], [-2, -36.6], [0.6, -33], [0.7, -29.8], [-4, -28.2], [-11.4, -27.4]], 88, 1.1],
    ['paddy', [[-20.4, -53.4], [-3, -58], [-1.6, -52], [-1.4, -41], [-3, -38], [-11.4, -40.2], [-23.4, -43.6], [-22.8, -50]], 15, 1.1],
    ['brown', [[-28.4, -64], [-24, -66], [-3, -62.4], [-2.6, -59.6], [-18, -54.6], [-28.2, -61.6]], 15, 0.9],
    ['dry', [[-24, -67.6], [-21, -76], [-4, -80], [-5, -66.4], [-7, -65], [-14, -65.2]], 15, 0.9],
    ['dry', [[2, -79], [12, -79.6], [17.6, -76.4], [10, -70.4], [3.6, -66.2], [1.6, -68]], 60, 0.9],
    ['brown', [[25.4, -71], [25.8, -62.4], [13, -54.4], [8.8, -53], [9.2, -58], [14, -67.6]], 150, 0.7],
    ['dry', [[8.8, -51], [13, -53], [26.4, -60.8], [27.8, -57], [28.2, -51.6], [23.4, -49.4], [23, -38.4], [20, -35.6], [13.6, -36], [10, -38.8]], 88, 0.9],
    ['garden', [[11.2, -34.6], [18.6, -34.2], [17.8, -30.2], [14, -29.8]], 20, 1.0],
    ['paddy', [[3.2, -43], [6.8, -43.6], [11.2, -31.6], [10.2, -27.6], [3.4, -21.8], [1.4, -25.4], [3.2, -30], [3, -35]], 70, 1.1],
    ['rows', [[19.8, -34.4], [28.2, -35.4], [28, -30.2], [13.4, -27.4]], 165, 0.62],
    ['rows', [[17.6, -26], [21, -27], [23.8, -18], [17.6, -17.8]], 75, 0.62],
    ['garden', [[-6.4, -18.8], [0.8, -19], [1.2, -16.8], [-6.4, -16.6]], 2, 0.9],
    ['rows', [[-9, -25.2], [0.4, -26.2], [0.6, -24.6], [-7, -23.6]], 175, 0.62],
    ['yard', [[-25.4, -43], [-24.6, -22], [-26.2, -16.8], [-44, -10.4], [-58, -14.4], [-60, -36], [-46, -46], [-36, -46]]],
    ['rows', [[-35, -47.4], [-30.6, -60.4], [-20.4, -54], [-24.8, -46.6]], 60, 0.62],
    ['rows', [[-49, -60.6], [-46, -61.2], [-42.2, -53], [-44, -51.4], [-48.4, -56]], 62, 0.62],
    ['rows', [[-43.2, -51], [-37.2, -55.8], [-34.8, -53], [-39, -47.4]], 120, 0.62],
    ['garden', [[8.6, -21.6], [16.6, -18.4], [16.4, -17.6], [6, -17.6]], 12, 1.0]
  ];
  // [종류, 너비, 점들] — 부드럽게 이은 띠. 아래 줄일수록 위에 그려진다
  var STREAM = { W: [[-HX, -5.36], [-14.6, -5.22], [-20, -3.97], [-30, -1.4], [-40, 1.6], [-49, 4.4], [-60, 8], [-90, 18], [-135, 30]],
    E: [[HX, -8.04], [14.58, -7.99], [17, -7.74], [20, -7.2], [23.2, -6.2], [25.4, -3.5], [26, 0.5], [26, 8], [26.3, 18], [27.5, 30], [28.5, 42], [29.5, 52], [30.5, 62], [33, 90], [38, 135]] };   // 개울 양끝 — 원래 개울의 두 물가 한가운데에서 같은 각도로 이어진다
  var STRIPS = [
    ['bank', 4.4, [[-15, -14.4], [0, -15.2], [15, -15.9], [30, -16.3]]],
    ['bank', 4.0, [[2.4, -70], [1.6, -60], [0, -50], [-0.4, -42], [2, -36], [2, -31], [-4, -27.6], [-10, -26.4], [-10.6, -22]]],
    ['bank', 6, [[14, -73], [22, -77.5], [28, -72], [29.4, -60], [30, -40], [30, -20]]],
    ['streamE', 2.2, STREAM.W, 1.09], ['stream', 1.98, STREAM.W, 0.98],
    ['streamE', 2.08, STREAM.E, 1.05], ['stream', 1.86, STREAM.E, 0.94],
    ['path', 0.46, [[-HX, -3.09], [-14.6, -3.17], [-16.2, -2.93], [-20, -2.05], [-30, 0.6], [-41.4, 4.75]], 0.21],
    ['path', 1.2, [[HX, -5.385], [18, -5.33], [20.7, -5.05], [22.6, -3.3], [23.6, 6], [23.85, 15.5], [24.3, 21.6]], 0.605],
    ['path', 0.95, [[6.27, HZ], [13.4, 15.07], [20.6, 19.43], [24.3, 21.7]], 0.8],
    ['path', 1.34, [[2.02, HZ], [-7.9, 26.75]], 0.79],
    ['path', 1.1, [[-60, 1], [-49, 4.2], [-42, 7], [-32, 12.4], [-22.4, 18.65], [-7.9, 27.0]]],
    ['path', 1.4, [[-8.2, 26.82], [0, 32.0], [15, 42.9], [23, 48.4], [27, 49.8], [34, 49.8]]],
    ['path', 0.9, [[-24.6, 45.8], [-34.6, 38.2], [-40, 36]]],
    ['concrete', 1.3, [[-8.2, 26.9], [-10, 28.4], [-22.6, 46.4], [-31, 61], [-45, 84], [-72, 132]]],
    ['path', 1.0, [[-31, 68], [-9, 79], [10, 88], [40, 104]]],
    ['path', 0.9, [[3.4, -16], [3.4, -20], [8.6, -23.4], [12.4, -26.6]]],
    ['path', 1.2, [[-25.2, -14.6], [-26, -19], [-26.8, -30], [-27, -42], [-34, -44.6], [-46, -47], [-52, -60], [-56, -90]]],
    ['road', 1.7, [[31, -16.6], [15, -16.2], [0, -15.6], [-17, -14.2], [-30, -10.8], [-45, -6.2], [-62, -1.2], [-90, 8], [-135, 20]]],
    ['road', 1.6, [[-4, -84], [8, -82.6], [18, -81.4], [25, -77.4], [29, -70], [30.2, -60], [30.4, -40], [30.4, -18], [31.2, -8], [32.2, 10], [33.6, 25], [35, 45], [36.6, 60], [40, 90], [46, 135]]]
  ];
  // 큰 물줄기(동쪽)
  var BIG = [[33.4, -132], [32.6, -84], [33.4, -72], [34.4, -58], [35, -30], [35.2, -19], [36.4, -12], [42, -5], [42.4, 14], [45, 30], [48, 45], [52, 60], [58, 86], [70, 132], [92, 132], [74, 88], [64, 62], [58, 44], [56, 26], [54, 8], [57, -14], [63, -40], [66, -76], [66, -132]];
  // 나무 줄 [종류, 간격, 흩어짐, 점들]   b 둥근나무 · p 침엽수 · s 덤불 · r 갈대
  var TREES = [
    ['b', 2.1, 0.7, [[-13, -7.8], [-22, -5.6], [-32, -2.6], [-44, 1]]],
    ['s', 1.7, 0.6, [[16, -9.7], [22, -8.9], [27.4, -6]]],
    ['b', 2.3, 0.7, [[27.6, -3], [27.7, 8], [28, 18], [29.4, 30], [30.4, 42]]],
    ['s', 1.9, 0.5, [[24.2, 20], [25.6, 32], [26.8, 45]]],
    ['b', 3.2, 0.6, [[-14, -13.2], [0, -14.2], [12, -14.8], [24, -15.2]]],
    ['b', 2.0, 1.1, [[2.6, -70], [2, -60], [0, -50], [-0.4, -42], [2, -36], [2, -31], [-4, -27.6], [-10, -26.4], [-10.6, -21]]],
    ['b', 2.4, 1.3, [[13, -73], [22, -76.6], [27, -71], [28.2, -60]]],
    ['p', 3.4, 0.4, [[32.4, -70], [32.6, -56], [32.8, -40], [32.8, -22]]],
    ['b', 2.8, 0.9, [[-22, -15.8], [-27, -15.4], [-34, -12.4], [-42, -9.4]]],
    ['b', 3.0, 1.2, [[-45, -44], [-36, -48.6], [-22, -46.4]]],
    ['b', 2.2, 0.8, [[-22.4, 20.4], [-27, 28], [-33.4, 37]]],
    ['s', 2.2, 0.6, [[-22.4, 45.4], [-11, 52], [3, 61.4], [13, 67.4]]],
    ['b', 2.8, 0.7, [[14.4, 44], [9, 54], [5, 62]]],
    ['b', 3.2, 1.2, [[35.6, -8], [37, 6], [38.4, 20], [41, 36], [45, 52]]],
    ['r', 1.5, 1.5, [[39, -2], [40.4, 12], [42.6, 28], [45.6, 42], [49, 56]]],
    ['r', 1.7, 1.2, [[55.4, 12], [57.6, 28], [60, 44], [66, 62]]],
    ['b', 4.4, 2.0, [[60, 20], [66, 44], [74, 70]]],
    ['b', 5, 1.2, [[-64, 40], [-63, 58], [-54, 67], [-44, 77]]],
    ['p', 5, 2.5, [[-62, -64], [-40, -70], [-20, -84], [4, -92]]],
    ['b', 5, 2.5, [[-70, -40], [-68, -10], [-66, 20]]],
    ['b', 5, 2.5, [[-20, 84], [6, 80], [26, 76]]]
  ];
  // 집 [x, z, 가로, 세로, 높이, 도, 지붕]
  var HOUSES = [
    [-34.4, -40.4, 4, 5.6, 1.3, 2, 'roofBlue'], [-39.6, -37.8, 4, 3, 1.1, 2, 'roofCream'], [-35.6, -33.4, 5.4, 3.8, 1.3, 2, 'roofSky'], [-30.4, -32.9, 3.4, 2.6, 1.1, 0, 'roofBlue'],
    [-31, -26.8, 3.6, 6.2, 1.4, 0, 'roofBlue'], [-38.6, -26.6, 3.4, 6, 1.3, 0, 'roofCream'], [-20.6, -45.6, 4.4, 3.2, 1.2, -24, 'roofRed'], [-30.6, -18.4, 2.2, 2.2, 1, 0, 'roofSky'],
    [-41, -16, 3.6, 4.4, 1.2, 28, 'roofGray'], [-46.4, -25.4, 3.2, 6.6, 1.2, 24, 'roofSky'], [-49, -15, 2.6, 4.2, 1.1, 0, 'roofCream'], [-54.4, -29.4, 3.4, 5, 1.3, -16, 'roofBlue'], [-51, -40, 4.4, 3.6, 1.2, -16, 'roofSky'],
    [13.2, -22.4, 3, 2.9, 2.7, -14, 'farm'], [26, -25.2, 2.6, 3, 1.2, -14, 'roofCream'], [-5.7, 30.6, 2.4, 2.3, 2.2, 31.7, 'farm'], [-13.6, 28.6, 2.2, 1.8, 1, 31.7, 'roofRed'], [28, 53, 2.4, 2.3, 2.2, 6, 'farm']
  ];
  // 소품 [모양, x, z, 크기, 도, 이어 붙일 개수]
  var PROPS = [
    ['hedge', -14.1, 32.4, 1.5, 124.7, 6], ['hedge', 9.9, -18.2, 1.4, -14, 5], ['hedge', -2.6, 33.0, 1.3, 32, 4],
    ['straw', 12.4, 17.4, 1.35, 20], ['straw', 14.0, 18.5, 1.15, 95], ['straw', 12.9, 19.4, 1.0, 200], ['straw', 0.4, 40.6, 1.3, 50], ['straw', -0.9, 42.4, 1.1, 130], ['straw', -26, -8.4, 1.4, 10], ['straw', -24.3, -8.0, 1.15, 80], ['straw', 20, -13.3, 1.25, 40],
    ['scarecrow', 9.2, 22.4, 1.75, 12], ['scarecrow', -33.6, 22.5, 1.75, -30], ['scarecrow', 5.2, -33, 1.75, 10], ['scarecrow', -13.4, 42.6, 1.65, 30]
  ];
  // 비닐하우스 [x, z, 너비, 길이, 도, 종류]
  var TUNNELS = [[-4.4, -22.2, 1.5, 5.6, 90, 'tunnel'], [-4.4, -20.4, 1.5, 5.6, 90, 'tunnel'], [-15.4, 31, 1.5, 2.6, 32, 'tunnelG'], [21.2, 61.2, 2.2, 4.8, 30, 'tunnel'], [12.4, 59.6, 1.8, 3.6, 30, 'tunnelG'], [17.4, 47.4, 1.8, 2.8, 120, 'tunnelG'], [-3.6, -73, 1.8, 11, 4, 'tunnel'], [-52, -53, 1.4, 6, -24, 'tunnelG']];

  /* ---- 그릇 ---- */
  function rng(s){ return function(){ s |= 0; s = s + 0x6D2B79F5 | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function Bag(leaf, twig){ this.leaf = leaf || null; this.twig = twig || null; this.p = []; this.n = []; this.k = []; this.f = []; this.i = []; }
  Bag.prototype.v = function(x, y, z, nx, ny, nz, k, f){ this.p.push(x, y, z); this.n.push(nx, ny, nz); this.k.push(k); this.f.push(f == null ? 1 : f); return this.k.length - 1; };
  var ALL = [];   // 다시 칠할 메시들
  function haze(x, z){ var r = Math.max(Math.abs(x), Math.abs(z)), t = Math.min(1, Math.max(0, (r - 62) / 66)); return t * t * (3 - 2 * t) * 0.85; }
  function colors(m){
    var u = m.userData.land, T = window.THREE, tab = [], names = Object.keys(K), a = m.geometry.attributes.color, mist = new T.Color(PAL.mist), h, c, i;
    names.forEach(function(n){ tab.push(n === 'pathM' ? new T.Color(PAL.grass).lerp(new T.Color('#c4a26e'), 0.5) : new T.Color(PAL[n])); });   // pathM = 흙길 가장자리의 번진 색
    for (i = 0; i < u.k.length; i++){ c = tab[u.k[i]]; h = u.h[i]; var f = u.f[i] * (1 - h); a.setXYZ(i, c.r * f + mist.r * h, c.g * f + mist.g * h, c.b * f + mist.b * h); }
    a.needsUpdate = true;
  }
  Bag.prototype.mesh = function(mat, name, noHaze){
    var T = window.THREE, g = new T.BufferGeometry(), n = this.k.length, h = new Float32Array(n), uv, i;
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setIndex(this.i);
    if (mat.map){ uv = new Float32Array(n * 2); for (i = 0; i < n; i++){ uv[i * 2] = this.p[i * 3] / 5; uv[i * 2 + 1] = this.p[i * 3 + 2] / 5; } g.setAttribute('uv', new T.BufferAttribute(uv, 2)); }
    if (!noHaze) for (i = 0; i < n; i++) h[i] = haze(this.p[i * 3], this.p[i * 3 + 2]);
    var m = new T.Mesh(g, mat); m.name = name; m.castShadow = false; m.receiveShadow = false; m.matrixAutoUpdate = false;
    m.userData.land = { k: Uint8Array.from(this.k), f: Float32Array.from(this.f), h: h }; colors(m); ALL.push(m); return m;
  };
  /* 평평한 도형 — 위에서 볼 때 앞면이 되게 삼각형 방향을 맞춘다 */
  Bag.prototype.tri = function(a, b, c){
    var p = this.p, ax = p[a * 3], az = p[a * 3 + 2], s = (p[b * 3] - ax) * (p[c * 3 + 2] - az) - (p[b * 3 + 2] - az) * (p[c * 3] - ax);
    if (Math.abs(s) < 1e-9) return; if (s < 0) this.i.push(a, b, c); else this.i.push(a, c, b);
  };
  Bag.prototype.poly = function(pts, k, f, hole){
    if (pts.length < 3) return; var T = window.THREE, b = this.k.length, self = this, v2 = function(q){ return new T.Vector2(q[0], q[1]); };
    pts.concat(hole || []).forEach(function(q){ self.v(q[0], 0, q[1], 0, 1, 0, k, f); });
    T.ShapeUtils.triangulateShape(pts.map(v2), hole ? [hole.map(v2)] : []).forEach(function(t){ self.tri(b + t[0], b + t[1], b + t[2]); });
  };
  Bag.prototype.seg = function(a, b, w, k, f){ var dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 0.05) return; var nx = -dz / l * w / 2, nz = dx / l * w / 2; this.poly([[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]], k, f); };
  function smooth(pts, step){   // 캣멀롬
    var o = [], n = pts.length; for (var i = 0; i < n - 1; i++){ var a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(n - 1, i + 2)], m = Math.max(1, Math.min(14, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)));
      for (var j = 0; j < m; j++){ var t = j / m, t2 = t * t, t3 = t2 * t; o.push([0, 1].map(function(e){ return 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t2 + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t3); })); } }
    o.push(pts[n - 1]); return o;
  }
  Bag.prototype.strip = function(pts, w, k, f, w0, t0){   // t0 = 판 끝의 색 밝기(차츰 1로)
    t0 = t0 || 1;   // w0 = 판에 닿는 첫 끝의 반너비(판 모서리를 따라 잰 값)
    var L = smooth(pts, 1.6), pa = -1, pb = -1, self = this;
    L.forEach(function(q, i){ var a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, ww = w / 2, nx = -dz / l * ww, nz = dx / l * ww, ax = Math.abs(q[0]), az = Math.abs(q[1]);
      if (!i && w0 && ax < 15 && az < 11.6){ ww = w0; if (ax > HX - 0.1){ nx = 0; nz = ww * (dx > 0 ? 1 : -1); } else { nz = 0; nx = ww * (dz > 0 ? -1 : 1); } }   // 판에 닿는 첫 끝은 판 모서리와 나란히 자른다
      var ff = f * (1 + (t0 - 1) * Math.max(0, 1 - i / 6)), va = self.v(q[0] + nx, 0, q[1] + nz, 0, 1, 0, k, ff), vb = self.v(q[0] - nx, 0, q[1] - nz, 0, 1, 0, k, ff);
      if (pa >= 0){ self.tri(pa, pb, va); self.tri(pb, vb, va); } pa = va; pb = vb; });
  };
  var FREE = false;   // 판 안팎을 한 번에 그리는 밭은 판 끝 예외 없이 다듬는다
  function inRim(q){ return !FREE && Math.abs(q[0]) < HX + 0.05 && Math.abs(q[1]) < HZ + 0.05; }
  function area(p){ var s = 0; for (var i = 0; i < p.length; i++){ var a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
  function inset(p, d){   // 안쪽으로 d (판에 닿는 변은 그대로 두어 판 안 밭과 이어지게)
    var n = p.length, s = area(p) > 0 ? 1 : -1, L = p.map(function(a, i){ var b = p[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, e = inRim(a) && inRim(b) ? 0 : d; return { x: a[0] - dz / l * e * s, z: a[1] + dx / l * e * s, dx: dx / l, dz: dz / l }; });
    return p.map(function(q, i){ var A = L[(i + n - 1) % n], B = L[i], den = A.dx * B.dz - A.dz * B.dx; if (Math.abs(den) < 1e-4) return [B.x, B.z]; var t = ((B.x - A.x) * B.dz - (B.z - A.z) * B.dx) / den; return [A.x + A.dx * t, A.z + A.dz * t]; });
  }
  function rounded(p, r){
    var o = [], n = p.length; p.forEach(function(q, i){ if (inRim(q)){ o.push(q); return; } var a = p[(i + n - 1) % n], b = p[(i + 1) % n], la = Math.hypot(a[0] - q[0], a[1] - q[1]), lb = Math.hypot(b[0] - q[0], b[1] - q[1]), ra = Math.min(r, la * 0.45) / la, rb = Math.min(r, lb * 0.45) / lb, A = [q[0] + (a[0] - q[0]) * ra, q[1] + (a[1] - q[1]) * ra], B = [q[0] + (b[0] - q[0]) * rb, q[1] + (b[1] - q[1]) * rb];
      for (var j = 0; j <= 4; j++){ var t = j / 4, u = 1 - t; o.push([A[0] * u * u + 2 * q[0] * u * t + B[0] * t * t, A[1] * u * u + 2 * q[1] * u * t + B[1] * t * t]); } }); return o;
  }
  function scan(p, deg, gap, off, cb){   // 다각형 안쪽을 지나는 평행선 조각들
    var a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), R = p.map(function(q){ return [q[0] * c + q[1] * s, -q[0] * s + q[1] * c]; }), lo = 1e9, hi = -1e9;
    R.forEach(function(q){ lo = Math.min(lo, q[1]); hi = Math.max(hi, q[1]); });
    for (var y = (Math.floor(lo / gap) + 1) * gap + off, n = 0; y < hi; y += gap, n++){ var X = []; for (var i = 0; i < R.length; i++){ var A = R[i], B = R[(i + 1) % R.length]; if ((A[1] > y) !== (B[1] > y)) X.push(A[0] + (B[0] - A[0]) * (y - A[1]) / (B[1] - A[1])); }
      X.sort(function(m, k){ return m - k; }); for (i = 0; i + 1 < X.length; i += 2) if (X[i + 1] - X[i] > 0.4) cb([X[i] * c - y * s, X[i] * s + y * c], [X[i + 1] * c - y * s, X[i + 1] * s + y * c], n); }
  }
  function clip(sub, cell){   // 볼록한 칸으로 자르기
    var s = area(cell) > 0 ? 1 : -1; for (var i = 0; i < cell.length && sub.length; i++){ var a = cell[i], b = cell[(i + 1) % cell.length], o = []; var side = function(q){ return s * ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])); };
      sub.forEach(function(q, j){ var p = sub[(j + sub.length - 1) % sub.length], dq = side(q), dp = side(p); if ((dq >= 0) !== (dp >= 0)){ var t = dp / (dp - dq); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } if (dq >= 0) o.push(q); }); sub = o; } return sub;
  }
  function pip(x, z, p){ var c = false; for (var i = 0, j = p.length - 1; i < p.length; j = i++){ if (((p[i][1] > z) !== (p[j][1] > z)) && (x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0])) c = !c; } return c; }

  function gardOff(x, z){ return Math.abs(x) > 34 || Math.abs(z) > 38; }   // 이보다 멀면 간단히
  /* ---- 밭 하나 ---- */
  var CELLS = null;
  var EDGE = { dry: 'tanLine', brown: 'brownLine', paddy: 'paddyLine', rows: 'brownLine', garden: 'gardenRow', sand: 'sandL', yard: 'wallD' };
  /* 바깥 테두리에만 손으로 그린 듯한 작은 휨 — 안쪽 격자(#)와 고랑은 곧은 직선 */
  function bend(q, amp){ var x = q[0], z = q[1]; return [x + amp * (0.15 * Math.sin(z * 0.62 + x * 0.23 + 1.3) + 0.06 * Math.sin(z * 1.45 - x * 0.4)), z + amp * (0.15 * Math.sin(x * 0.57 - z * 0.19 + 0.6) + 0.06 * Math.sin(x * 1.35 + z * 0.35))]; }
  function edgeDist(q, p){ var d = 1e9; for (var i = 0; i < p.length; i++){ var a = p[i], b = p[(i + 1) % p.length], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(q[0] - a[0] - dx * t, q[1] - a[1] - dz * t)); } return d; }
  function soft(p, out, step){ var o = []; p.forEach(function(a, i){ var b = p[(i + 1) % p.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (var k = 0; k < n; k++){ var q = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]; o.push(bend(q, 0.3 * Math.max(0, 1 - edgeDist(q, out) / 0.9))); } }); return o; }
  Bag.prototype.line = function(A, C, w, k, f, out){ var n = Math.max(2, Math.round(Math.hypot(C[0] - A[0], C[1] - A[1]) / 0.6)), dx = C[0] - A[0], dz = C[1] - A[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2, pa = -1; for (var i = 0; i <= n; i++){ var q = [A[0] + dx * i / n, A[1] + dz * i / n]; q = bend(q, 0.3 * Math.max(0, 1 - edgeDist(q, out) / 0.9)); var e = i === 0 || i === n ? 0.35 : 1, a = this.v(q[0] + nx * e, 0, q[1] + nz * e, 0, 1, 0, k, f), b = this.v(q[0] - nx * e, 0, q[1] - nz * e, 0, 1, 0, k, f); if (pa >= 0){ this.tri(pa, pa + 1, a); this.tri(pa + 1, b, a); } pa = a; } };
  /* 농사 밭 — 갈색 둑(테두리·칸 경계) 위에 모서리가 둥근 칸, 그 위에 고랑. 세 밭이 같은 색표(bed*)를 쓰고 계절에 따라 함께 바뀐다 */
  function beds(B, d, lite, gard){
    FREE = true; var G = d[2], out = rounded(d[1], 0.62), r = rng(d[3].charCodeAt(0) * 31), rot = Math.atan2(G.u[1], G.u[0]), in0 = inset(out, 0.075), n = 0;
    B.poly(soft(out, out, 0.8), K.bedLine, 1); B.poly(soft(in0, out, 0.8), K.bedA, 0.87);   // 갈색 테두리 + 얇고 연한 격자선 바탕
    for (var a = -26; a <= 26; a++) for (var b = -26; b <= 26; b++){
      var o = [G.o[0] + G.u[0] * a + G.v[0] * b, G.o[1] + G.u[1] * a + G.v[1] * b], e = 0.0075, mk = function(s, t){ return [o[0] + G.u[0] * s + G.v[0] * t, o[1] + G.u[1] * s + G.v[1] * t]; };
      var c = clip(in0, [mk(e, e), mk(1 - e, e), mk(1 - e, 1 - e), mk(e, 1 - e)]), A0 = c.length > 2 ? Math.abs(area(c)) : 0; if (A0 < 0.05) continue;
      var old = null, top = 0, hit = {}, q = (((a * 7 + b * 13) % 3) + 3) % 3, mx = 0, mz = 0; c.forEach(function(v){ mx += v[0] / c.length; mz += v[1] / c.length; });
      for (var n1 = 0; n1 < 64; n1++){ var z = mk(((n1 & 7) + 0.5) / 8, ((n1 >> 3) + 0.5) / 8); if (Math.abs(z[0]) > 14.6 || Math.abs(z[1]) > 10.97) continue; gard.forEach(function(g){ if (pip(z[0], z[1], g.p)){ var h = hit[g.i] = (hit[g.i] || 0) + 1; if (h > top){ top = h; old = g; } } }); }
      if (old) q = old.i % 3; if (old || A0 > 1.5) CELLS.push({ id: 'X' + d[3] + '-' + (a + 30) + (b + 30 < 10 ? '0' : '') + (b + 30), old: old ? old.i : -1, hits: top, p: c, rot: rot * 180 / Math.PI });
      B.poly(soft(rounded(c, 0.07), out, 0.7), K[['bedA', 'bedB', 'bedC'][q]], 0.985 + r() * 0.03);
      var yc = -mx * Math.sin(rot) + mz * Math.cos(rot), an = rot * 180 / Math.PI, md = function(v){ return ((v % 0.62) + 0.62) % 0.62; }, in1 = A0 > 0.8 ? inset(c, 0.17) : null;
      if (in1) scan(in1, an, 0.62, md(yc + 0.31), function(P, Q, m){ B.line(P, Q, lite ? 0.09 : 0.075, K.bedRow, 1, out); if (!lite) B.line([P[0] + 0.0, P[1] + 0.085], [Q[0], Q[1] + 0.085], 0.045, K.bedDip, 1, out); });
      n++;
    }
    FREE = false; return n;
  }
  function field(B, d, i, lite, gard){
    if (d[0] === 'beds'){ beds(B, d, lite, gard); return; }
    var kind = d[0], p = d[1], r = rng(i * 977 + 5), sh = 0.97 + r() * 0.06;
    if (/plots$/.test(kind)){   // 칸 나뉜 밭 — 원래 도면과 같은 칸 크기·각도·고랑 줄. 나중에 심는 칸으로 바꾸기 쉽게 칸 단위로 그린다
      var G = d[2], in0 = rounded(inset(p, 0.036), 0.5), rot = Math.atan2(G.u[1], G.u[0]), PK = kind === 'pplots' ? ['paddyA', 'paddyB', 'paddyC', 'paddyLine'] : kind === 'bplots' ? ['brown', 'brown', 'brown', 'brownLine'] : ['tanA', 'tanB', 'tanC', 'tanLine'];
      B.poly(rounded(inset(p, -0.036), 0.53), K[PK[3]], 1);
      for (var a = -26; a <= 26; a++) for (var b = -26; b <= 26; b++){
        var o = [G.o[0] + G.u[0] * a + G.v[0] * b, G.o[1] + G.u[1] * a + G.v[1] * b], e = 0.0134, mk = function(s, t){ return [o[0] + G.u[0] * s + G.v[0] * t, o[1] + G.u[1] * s + G.v[1] * t]; };
        var c = clip(in0, [mk(e, e), mk(1 - e, e), mk(1 - e, 1 - e), mk(e, 1 - e)]); if (c.length < 3 || Math.abs(area(c)) < 0.004) continue;
        var q = (((a * 7 + b * 13) % 3) + 3) % 3, m0 = mk(0.5, 0.5), old = null, hit = {}, top = 0;
        if (gard && Math.abs(m0[0]) < 17 && Math.abs(m0[1]) < 13) for (var n1 = 0; n1 < 64; n1++){ var z = mk(((n1 & 7) + 0.5) / 8, ((n1 >> 3) + 0.5) / 8); if (Math.abs(z[0]) > 14.45 || Math.abs(z[1]) > 10.93) continue; gard.forEach(function(g){ if (pip(z[0], z[1], g.p)){ var h = hit[g.i] = (hit[g.i] || 0) + 1; if (h > top){ top = h; old = g; } } }); }
        var ks = PK, an = rot, yc = -m0[0] * Math.sin(an) + m0[1] * Math.cos(an); if (old){ q = old.i % 3; an = old.rot; var ox = 0, oz = 0; old.p.forEach(function(v){ ox += v[0] / old.p.length; oz += v[1] / old.p.length; }); yc = -ox * Math.sin(an) + oz * Math.cos(an); ks = ['tanA', 'tanB', 'tanC', 'tanLine']; }   // 판 안에서 시작된 칸은 그 칸의 색과 고랑을 그대로 잇는다
        B.poly(c, K[ks[q]], old || ks === PK && kind === 'plots' ? 1 : 0.97 + r() * 0.06); an *= 180 / Math.PI;
        if (ks[0] === 'tanA'){ var g0 = function(v){ return ((v % 1.2) + 1.2) % 1.2; }; if (!lite || old) scan(c, an, 1.2, g0(yc), function(A, C){ B.seg(A, C, 0.043, K[ks[q]], 0.84); }); scan(c, an, 1.2, g0(yc + 0.6), function(A, C){ B.seg(A, C, 0.034, K.tanRow, 1); }); }
        else if (kind === 'pplots') scan(c, an + 90, 0.36, 0, function(A, C, n){ B.seg(A, C, 0.17, K[ks[q]], n % 2 ? 0.92 : 1.08); });
        else scan(c, an + 90, 0.6, 0, function(A, C){ B.seg(A, C, 0.1, K.brownLine, 1.02); });
      }
      return;
    }
    B.poly(rounded(p, 0.9), K[EDGE[kind]], sh);
    var q2 = rounded(inset(p, kind === 'yard' ? 0.1 : 0.17), 0.8), base = { dry: ['tanB', 'tanC', 'tanA'][i % 3], brown: 'brown', paddy: ['paddyA', 'paddyB', 'paddyC'][i % 3], rows: 'brown', garden: 'garden', sand: 'sand', yard: 'yard' }[kind];
    B.poly(q2, K[base], sh); if (kind === 'yard') return;
    var ln = { dry: ['tanRow', 0.12], brown: ['brownLine', 0.13], paddy: ['paddyLine', 0.1], rows: ['mulchRow', 0.3], garden: ['gardenRow', 0.42], sand: ['sandL', 0.12] }[kind], gap = d[3] * (lite && kind !== 'rows' ? 2 : 1);
    var mx = 0, mz = 0; p.forEach(function(o){ mx += o[0] / p.length; mz += o[1] / p.length; });
    if (kind === 'paddy' && !gardOff(mx, mz)){   // 가까운 논: 줄 맞춰 심은 벼 — 짙고 옅은 띠를 촘촘히
      scan(inset(p, 0.5), d[2], 0.46, 0, function(A, C, n){ B.seg(A, C, 0.2, K[n % 5 === 0 ? 'paddyLine' : base], n % 5 === 0 ? 1.04 : (n % 2 ? 0.93 : 1.07)); }); return;
    }
    scan(inset(p, 0.4), d[2], gap, 0, function(A, C){ B.seg(A, C, ln[1], K[ln[0]], 1); });
  }
  /* ---- 나무·집 ---- */
  var ICOS = {}, FINE = 1;
  function ico(n){
    if (ICOS[n]) return ICOS[n]; var g = new window.THREE.IcosahedronGeometry(1, n), m = {}, idx = [], P = [], a = g.attributes.position;
    for (var i = 0; i < a.count; i++){ var key = [a.getX(i), a.getY(i), a.getZ(i)].map(function(v){ return v.toFixed(3); }).join(); if (m[key] == null){ m[key] = P.length; P.push([a.getX(i), a.getY(i), a.getZ(i)]); } idx.push(m[key]); }
    return (ICOS[n] = { P: P, I: idx });
  }
  function blob(B, x, y, z, r, k, seed, sq, f0, f1){
    var ICO = ico(FINE);   // 살짝 울퉁불퉁한 공 — 아래는 어둡고 위는 밝게
    var b = B.k.length; ICO.P.forEach(function(p, i){ var w = r * (0.94 + 0.12 * Math.abs(Math.sin(seed * 7.1 + i * 2.3))), t = (p[1] + 1) / 2; B.v(x + p[0] * w, y + p[1] * w * sq, z + p[2] * w, p[0], p[1], p[2], k, f0 + (f1 - f0) * t); });
    for (var j = 0; j < ICO.I.length; j++) B.i.push(b + ICO.I[j]);
  }
  function cone(B, x, y0, y1, z, r0, r1, n, k, f){ var b = B.k.length; for (var i = 0; i < n; i++){ var a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); B.v(x + c * r0, y0, z + s * r0, c, 0.35, s, k, f * 0.86); B.v(x + c * r1, y1, z + s * r1, c, 0.35, s, k, f); } for (i = 0; i < n; i++){ var p = b + i * 2, q = b + ((i + 1) % n) * 2; B.i.push(p, p + 1, q, q, p + 1, q + 1); } }
  /* 나무는 줄기(늘 보임) · 잎(겨울엔 끔) · 잔가지(겨울에만 켬)를 다른 그릇에 담는다 */
  function limb(B, x, y, z, a, up, len, w, k, f){   // 비스듬한 가지 하나 → 끝점
    var c = Math.cos(up), dx = Math.cos(a) * c, dy = Math.sin(up), dz = Math.sin(a) * c, ex = x + dx * len, ey = y + dy * len, ez = z + dz * len, px = -Math.sin(a), pz = Math.cos(a), qx = -Math.cos(a) * dy, qy = c, qz = -Math.sin(a) * dy, b = B.k.length;
    for (var i = 0; i < 3; i++){ var g = i * 2.094, u = Math.cos(g), v = Math.sin(g), nx = px * u + qx * v, ny = qy * v, nz = pz * u + qz * v; B.v(x + nx * w, y + ny * w, z + nz * w, nx, ny, nz, k, f * 0.9); B.v(ex + nx * w * 0.35, ey + ny * w * 0.35, ez + nz * w * 0.35, nx, ny, nz, k, f * 1.06); }
    for (i = 0; i < 3; i++){ var p = b + i * 2, q = b + ((i + 1) % 3) * 2; B.i.push(p, q, p + 1, q, q + 1, p + 1); }
    return [ex, ey, ez];
  }
  function branches(B, x, z, s, r){
    var n = 4, a0 = r() * 6.28, top = 0.9 * s;
    for (var i = 0; i < n; i++){ var a = a0 + i * 6.28 / n + (r() - 0.5) * 0.5, e = limb(B, x, top * (0.82 + i * 0.05), z, a, 0.75 + r() * 0.3, (0.62 + r() * 0.2) * s, 0.055 * s, K.trunk, 1);
      for (var j = -1; j <= 1; j++){ var g = limb(B, e[0], e[1], e[2], a + j * 0.75 + (r() - 0.5) * 0.3, 0.7 + r() * 0.5, (0.34 + r() * 0.16) * s, 0.03 * s, K.trunk, 1.08); if (FINE > 1) limb(B, g[0], g[1], g[2], a + j * 1.1, 0.9 + r() * 0.3, 0.2 * s, 0.016 * s, K.trunk, 1.14); } }
    limb(B, x, top * 0.95, z, a0, 1.45, 0.75 * s, 0.05 * s, K.trunk, 1.05);
  }
  function tree(B, t, x, z, s, r, pick){
    var ks = [K.leafA, K.leafB, K.leafC], L = ks[pick == null ? (r() * 3) | 0 : pick], sd = r() * 50, F = B.leaf || B;
    if (t === 's'){ blob(B, x, 0.26 * s, z, 0.46 * s, K.bush, sd, 0.8, 0.7, 1.08); if (r() < 0.6) blob(B, x + 0.36 * s, 0.2 * s, z + 0.12 * s, 0.32 * s, K.bushB, sd + 1, 0.8, 0.72, 1.06); return; }
    if (t === 'v'){ var fw = [K.flowA, K.flowB, K.flowC][(r() * 3) | 0]; for (var h = 0; h < 3; h++) blob(B, x + (h - 1) * 0.2 * s, (0.07 + r() * 0.05) * s, z + (h - 1) * 0.12 * s + (r() - 0.5) * 0.1 * s, (0.13 + r() * 0.05) * s, K.vine, sd + h, 0.85, 0.74, 1.08); var fi = FINE; FINE = 0; for (h = 0; h < 7; h++){ var fa = (h - 3) * 0.1 * s; blob(B, x + fa + (r() - 0.5) * 0.08 * s, (0.17 + r() * 0.09) * s, z + fa * 0.6 + (r() - 0.35) * 0.18 * s, 0.038 * s, fw, sd, 0.9, 0.92, 1.05); } FINE = fi; return; }
    if (t === 'r'){ for (var j = 0; j < 5; j++){ var a = r() * 6.28, d = r() * 0.34 * s, e0 = limb(B, x + Math.cos(a) * d * 0.4, 0, z + Math.sin(a) * d * 0.4, a, 1.2 + r() * 0.3, (0.5 + r() * 0.35) * s, 0.035 * s, K.reedS, 0.95 + r() * 0.1); limb(B, e0[0], e0[1] - 0.04 * s, e0[2], a, 0.95, 0.24 * s, 0.05 * s, K.reed, 1); } return; }
    if (t === 'p'){ cone(B, x, 0, 0.5 * s, z, 0.1 * s, 0.09 * s, 5, K.trunk, 1); [[0.35, 1.25, 0.62], [0.85, 1.75, 0.5], [1.35, 2.3, 0.36]].forEach(function(c, i){ cone(B, x, c[0] * s, c[1] * s, z, c[2] * s, 0.02, 7, K.pine, 0.84 + i * 0.1); }); return; }
    if (MD && B.leaf && B.twig){   // 잎 있는 계절의 나무(세 종류)와 겨울나무를 따로 담아 두고 계절에 맞춰 켠다
      var kind = L === ks[0] ? 'round' : L === ks[1] ? 'cherry' : 'ginkgo', lv = FINE > 1 ? '1' : '0', ra = r() * 6.28, h = 2.4 * s * (kind === 'ginkgo' ? 1.12 : 1);
      setIn(B.leaf, kind + lv, x, 0, z, [h, h, h], ra, [L, K.trunk], 1.02); setIn(B.twig, 'bare' + lv, x, 0, z, [h * 0.95, h * 0.95, h * 1.25], ra, [L, K.trunk], 1); return;
    }
    cone(B, x, 0, 0.95 * s, z, 0.13 * s, 0.08 * s, FINE > 1 ? 8 : 5, K.trunk, 1); branches(B.twig || B, x, z, s, r);
    var rot = r() * 6.28, bl = [[0, 1.42, 0.62, 0], [0.42, 1.12, 0.44, 0], [-0.4, 1.16, 0.42, 0], [0.04, 1.9, 0.4, 0]]; if (FINE > 1) bl.push([0.1, 1.3, 0.42, 0.42], [-0.06, 1.34, 0.4, -0.42], [0.3, 1.66, 0.34, 0.16]);
    bl.forEach(function(c, i){ blob(F, x + (Math.cos(rot) * c[0] - Math.sin(rot) * c[3]) * s, c[1] * s, z + (Math.sin(rot) * c[0] + Math.cos(rot) * c[3]) * s, c[2] * s, L, sd + i, 0.9, 0.7 + i * 0.03, i === 3 ? 1.14 : 1.06); });
  }
  function box(B, M, w, h, d, y, k, f){   // M(x,z)->월드
    var X = w / 2, Z = d / 2, F = [[[-X, Z], [X, Z], [0, 1]], [[X, Z], [X, -Z], [1, 0]], [[X, -Z], [-X, -Z], [0, -1]], [[-X, -Z], [-X, Z], [-1, 0]]];
    F.forEach(function(q){ var a = M(q[0][0], q[0][1]), b = M(q[1][0], q[1][1]), n = M(q[2][0], q[2][1], 1), i = B.k.length; B.v(a[0], y, a[1], n[0], 0, n[1], k, f * 0.9); B.v(b[0], y, b[1], n[0], 0, n[1], k, f * 0.9); B.v(b[0], y + h, b[1], n[0], 0, n[1], k, f); B.v(a[0], y + h, a[1], n[0], 0, n[1], k, f); B.i.push(i, i + 1, i + 2, i, i + 2, i + 3); });
    var j = B.k.length; [[-X, Z], [X, Z], [X, -Z], [-X, -Z]].forEach(function(q){ var a = M(q[0], q[1]); B.v(a[0], y + h, a[1], 0, 1, 0, k, f); }); B.i.push(j, j + 1, j + 2, j, j + 2, j + 3);
  }
  function at(x, z, deg){ var a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return function(u, v, dir){ var X = u * c - v * s, Z = u * s + v * c; return dir ? [X, Z] : [x + X, z + Z]; }; }
  /* 집 — 보호소 건물과 같은 결: 판넬 이음선, 창틀·유리, 문과 디딤돌, 골 지붕과 처마, 굴뚝·장독대. 전부 한 묶음에 들어가 그리는 횟수는 늘지 않는다 */
  function quad4(B, p, n, k, f){ var i = B.k.length, ax = p[1][0] - p[0][0], ay = p[1][1] - p[0][1], az = p[1][2] - p[0][2], bx = p[2][0] - p[0][0], by = p[2][1] - p[0][1], bz = p[2][2] - p[0][2], d = (ay * bz - az * by) * n[0] + (az * bx - ax * bz) * n[1] + (ax * by - ay * bx) * n[2]; p.forEach(function(q){ B.v(q[0], q[1], q[2], n[0], n[1], n[2], k, f); }); if (d > 0) B.i.push(i, i + 1, i + 2, i, i + 2, i + 3); else B.i.push(i, i + 2, i + 1, i, i + 3, i + 2); }
  function house(B, h, lite, no){
    var w = h[2], d = h[3], H = h[4], turn = w < d, M = at(h[0], h[1], h[5] + (turn ? 90 : 0)), r = rng(no * 131 + 9); if (turn){ w = h[3]; d = h[2]; }
    var wq = function(sd, a, b, y0, y1, k, f, o){   // 벽면 위 네모: sd 0 앞 1 뒤 2 오른쪽 3 왼쪽
      var P = function(t, y){ var u = sd === 0 ? t : sd === 1 ? -t : sd === 2 ? w / 2 + o : -w / 2 - o, v = sd === 0 ? d / 2 + o : sd === 1 ? -d / 2 - o : sd === 2 ? -t : t, q = M(u, v); return [q[0], y, q[1]]; }, n = sd < 2 ? M(0, sd ? -1 : 1, 1) : M(sd === 2 ? 1 : -1, 0, 1); quad4(B, [P(a, y0), P(b, y0), P(b, y1), P(a, y1)], [n[0], 0, n[1]], k, f); };
    var win = function(sd, c, y, ww, hh){ wq(sd, c - ww / 2 - 0.06, c + ww / 2 + 0.06, y - 0.06, y + hh + 0.06, K.trim, 1, 0.02); wq(sd, c - ww / 2, c + ww / 2, y, y + hh, K.glass, 1, 0.03); wq(sd, c - 0.02, c + 0.02, y, y + hh, K.trim, 1, 0.038); if (!lite){ wq(sd, c - ww / 2, c + ww / 2, y + hh * 0.52, y + hh * 0.52 + 0.035, K.trim, 1, 0.038); wq(sd, c - ww / 2 - 0.1, c + ww / 2 + 0.1, y - 0.12, y - 0.05, K.wood, 1, 0.045); } };
    box(B, M, w, H, d, 0, K.wall, 1); box(B, M, w + 0.1, 0.13, d + 0.1, 0, K.concrete, 0.86);
    var sd, e, L;
    if (!lite) for (sd = 0; sd < 4; sd++){ L = sd < 2 ? w : d; for (e = -L / 2 + 0.5; e < L / 2 - 0.2; e += 0.5) wq(sd, e - 0.011, e + 0.011, 0.13, H - 0.04, K.wallD, 0.96, 0.008); wq(sd, -L / 2, -L / 2 + 0.06, 0.1, H, K.trim, 0.97, 0.014); wq(sd, L / 2 - 0.06, L / 2, 0.1, H, K.trim, 0.97, 0.014); }
    var dc = (r() < 0.5 ? -1 : 1) * w * 0.22, dw = 0.46, dh = Math.min(0.98, H * 0.8);   // 문
    wq(0, dc - dw / 2 - 0.06, dc + dw / 2 + 0.06, 0.1, dh + 0.07, K.trim, 1, 0.02); wq(0, dc - dw / 2, dc + dw / 2, 0.1, dh, K.wood, 1, 0.03); wq(0, dc - dw / 2 + 0.08, dc + dw / 2 - 0.08, dh * 0.55, dh - 0.1, K.glass, 1, 0.038); wq(0, dc + dw / 2 - 0.1, dc + dw / 2 - 0.06, dh * 0.42, dh * 0.5, K.roofGray, 0.8, 0.045);
    var loc = function(ou, ov){ return function(u, v, q){ return q ? M(u, v, 1) : M(u + ou, v + ov); }; };
    box(B, loc(dc, d / 2 + 0.2), dw + 0.24, 0.08, 0.34, 0, K.concrete, 0.95);
    var wy = H * 0.4, wh = H * 0.36; for (e = -w / 2 + 0.62; e < w / 2 - 0.4; e += 1.15) if (Math.abs(e - dc) > 0.75) win(0, e, wy, 0.56, wh); for (e = -w / 2 + 0.8; e < w / 2 - 0.5; e += 1.6) win(1, e, wy, 0.56, wh); if (d > 2){ win(2, 0, wy, 0.6, wh); win(3, 0, wy, 0.6, wh); }
    /* 지붕 */
    var X = w / 2 + 0.2, Z = d / 2 + 0.24, rk = K[h[6]], ry = H + Math.min(1, d * 0.3), y0 = H - 0.05, sl = Math.hypot(Z, ry - y0);
    [1, -1].forEach(function(s){ var nm = M(0, s * (ry - y0) / sl, 1), n = [nm[0], Z / sl, nm[1]], P = function(u, t, o){ var q = M(u, s * Z * (1 - t)); return [q[0] + n[0] * o, y0 + (ry - y0) * t + n[1] * o, q[1] + n[2] * o]; }, F = s > 0 ? 1.03 : 0.9;
      quad4(B, [P(-X, 0, 0.05), P(X, 0, 0.05), P(X, 1, 0.05), P(-X, 1, 0.05)], n, rk, F); quad4(B, [P(-X, 0, -0.03), P(X, 0, -0.03), P(X, 0, 0.05), P(-X, 0, 0.05)], [M(0, s, 1)[0], 0, M(0, s, 1)[1]], K.trim, 0.96);   // 지붕판 + 처마 끝
      quad4(B, [P(-X, 0, -0.03), P(X, 0, -0.03), P(X, 1, -0.03), P(-X, 1, -0.03)], [0, -1, 0], K.wallD, 0.8);
      [-1, 1].forEach(function(g){ var gn = M(g, 0, 1); quad4(B, [P(g * X, 0, -0.03), P(g * X, 1, -0.03), P(g * X, 1, 0.05), P(g * X, 0, 0.05)], [gn[0], 0, gn[1]], K.trim, 0.98); });
      if (!lite) for (var u = -X + 0.3; u < X - 0.1; u += 0.36){ quad4(B, [P(u - 0.035, 0, 0.07), P(u + 0.035, 0, 0.07), P(u + 0.035, 1, 0.07), P(u - 0.035, 1, 0.07)], n, rk, F * 1.09); quad4(B, [P(u + 0.035, 0, 0.056), P(u + 0.075, 0, 0.056), P(u + 0.075, 1, 0.056), P(u + 0.035, 1, 0.056)], n, rk, F * 0.86); }   // 골
    });
    box(B, M, 2 * X, 0.07, 0.2, ry + 0.01, rk, 1.12);   // 용마루
    [1, -1].forEach(function(g){ var n = M(g, 0, 1), i = B.k.length; [[M(g * w / 2, d / 2), H], [M(g * w / 2, -d / 2), H], [M(g * w / 2, 0), ry - 0.05]].forEach(function(q){ B.v(q[0][0], q[1], q[0][1], n[0], 0, n[1], K.wall, 0.97); }); if (g > 0) B.i.push(i, i + 1, i + 2); else B.i.push(i, i + 2, i + 1); });
    if (lite) return;
    if (no % 3 === 0){ box(B, loc(w * 0.28, -d * 0.18), 0.26, 0.5, 0.26, ry - 0.3, K.roofRed, 0.9); box(B, loc(w * 0.28, -d * 0.18), 0.34, 0.07, 0.34, ry + 0.2, K.concrete, 0.95); }   // 굴뚝
    if (no % 2 === 0) [[0, 0, 0.17], [0.36, 0.06, 0.14], [0.16, 0.3, 0.12]].forEach(function(j, q){ var c = M(-Math.sign(dc) * w * 0.36 + j[0], d / 2 + 0.3 + j[1]); blob(B, c[0], j[2] * 0.95, c[1], j[2], K.jar, 0, 1.05, 0.8, 1.12); cone(B, c[0], j[2] * 1.75, j[2] * 2.05, c[1], j[2] * 0.72, j[2] * 0.6, 8, K.jar, 1.15); });   // 장독대
    else { box(B, loc(-Math.sign(dc) * w * 0.3, d / 2 + 0.24), 0.9, 0.16, 0.26, 0, K.wood, 0.95); for (e = -1; e < 2; e++){ var c2 = M(-Math.sign(dc) * w * 0.3 + e * 0.28, d / 2 + 0.24); blob(B, c2[0], 0.24, c2[1], 0.13, K.bushB, e + 3, 0.85, 0.8, 1.1); blob(B, c2[0], 0.36, c2[1], 0.05, [K.flowA, K.flowB, K.flowC][e + 1], 0, 1, 0.95, 1.1); } }   // 꽃 화분
  }
  function tunnel(B, t){   // 비닐하우스 — 보호소 것처럼 둥근 살대와 문
    var M = at(t[0], t[1], t[4]), R = t[2] / 2, H = t[2] * 0.56, n = 10, L = t[3] / 2, k = K[t[5]], m = Math.max(2, Math.round(t[3] / 0.8)), i, s;
    var arc = function(z0, z1, o, kk, f){ var b = B.k.length; for (i = 0; i <= n; i++){ var a = i / n * Math.PI, N = M(Math.cos(a), 0, 1), p = M(Math.cos(a) * (R + o), z0), q = M(Math.cos(a) * (R + o), z1), y = Math.sin(a) * (H + o); B.v(p[0], y, p[1], N[0], Math.sin(a), N[1], kk, f); B.v(q[0], y, q[1], N[0], Math.sin(a), N[1], kk, f); } for (i = 0; i < n; i++) B.i.push(b + i * 2, b + i * 2 + 2, b + i * 2 + 1, b + i * 2 + 1, b + i * 2 + 2, b + i * 2 + 3); };
    arc(-L, L, 0, k, 1); for (s = 0; s <= m; s++){ var z = -L + 2 * L * s / m; arc(z - 0.03, z + 0.03, 0.025, K.roofGray, 0.92); }
    [-1, 1].forEach(function(g){ var c = B.k.length, N = M(0, g, 1), o = M(0, g * L); B.v(o[0], 0, o[1], N[0], 0, N[1], k, 0.9); for (i = 0; i <= n; i++){ var a = i / n * Math.PI, p = M(Math.cos(a) * R, g * L); B.v(p[0], Math.sin(a) * H, p[1], N[0], 0, N[1], k, 0.9); } for (i = 0; i < n; i++) if (g > 0) B.i.push(c, c + 1 + i, c + 2 + i); else B.i.push(c, c + 2 + i, c + 1 + i);
      var P = function(u, y, e){ var q = M(u, g * (L + e)); return [q[0], y, q[1]]; }, dw = R * 0.42, dh = H * 0.72; quad4(B, [P(-dw - 0.05, 0, 0.02), P(dw + 0.05, 0, 0.02), P(dw + 0.05, dh + 0.05, 0.02), P(-dw - 0.05, dh + 0.05, 0.02)], [N[0], 0, N[1]], K.roofGray, 0.95); quad4(B, [P(-dw, 0.03, 0.035), P(dw, 0.03, 0.035), P(dw, dh, 0.035), P(-dw, dh, 0.035)], [N[0], 0, N[1]], k, 1.04); quad4(B, [P(-0.02, 0.03, 0.045), P(0.02, 0.03, 0.045), P(0.02, dh, 0.045), P(-0.02, dh, 0.045)], [N[0], 0, N[1]], K.roofGray, 0.95); });
  }
  function bridge(B){
    var M = at(45, -16.6, 0); box(B, M, 26, 0.18, 2.1, 0.12, K.concrete, 1); [-1, 1].forEach(function(s){ var q = at(45, -16.6 + s * 0.98, 0); box(B, q, 26, 0.08, 0.1, 0.62, K.rail, 1); for (var x = -12.6; x <= 12.7; x += 1.4) box(B, at(45 + x, -16.6 + s * 0.98, 0), 0.1, 0.34, 0.1, 0.3, K.rail, 0.95); }); }

  /* ---- 만들기 ---- */
  function speck(){   // 풀결·흙결 — 128px 무늬 1장(곱하기). 캔버스가 아니라 숫자 배열이라 폰이 화면을 숨겼다 돌아와도 비지 않는다
    var T = window.THREE, N = 128, a = new Uint8Array(N * N * 4).fill(255), r = rng(77), i, x, y, w, h, q;
    for (i = 0; i < 700; i++){ x = (r() * N) | 0; y = (r() * N) | 0; w = 1 + ((r() * 2) | 0); h = 1 + ((r() * 3) | 0); q = 255 - ((2 + r() * 5) | 0); for (var u = 0; u < w; u++) for (var v = 0; v < h; v++){ var o = (((y + v) % N) * N + (x + u) % N) * 4; a[o] = a[o + 1] = a[o + 2] = q; } }
    var t = new T.DataTexture(a, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  }
  function build(ctx){
    var T = window.THREE, lite = ctx.tier === 'low', t0 = performance.now(), r = rng(2027), B, i, j;
    var mat = new T.MeshStandardMaterial({ vertexColors: true, map: speck(), roughness: 0.97, metalness: 0 });
    /* (1) 바탕 풀밭 — 판 밑까지 깔린 고리. 깊이를 적어 판 옆면을 가린다 */
    B = new Bag(); var hw = ctx.hw, hd = ctx.hd, ring = [-4, 0, 3, 8, 16, 28, 44, 62, 80, 100, 122, 170, 280], N = 72;
    for (i = 0; i < ring.length; i++) for (j = 0; j < N; j++){ var a = j / N * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), q = 1 / Math.pow(Math.pow(Math.abs(ca) / (hw + ring[i]), 8) + Math.pow(Math.abs(sa) / (hd + ring[i]), 8), 1 / 8); B.v(ca * q, -0.05, sa * q, 0, 1, 0, K.grass, 1); }
    for (i = 1; i < ring.length; i++) for (j = 0; j < N; j++){ var a0 = (i - 1) * N + j, a1 = (i - 1) * N + (j + 1) % N, b0 = i * N + j, b1 = i * N + (j + 1) % N; B.tri(a0, a1, b0); B.tri(a1, b1, b0); }
    var ce = B.v(0, -0.05, 0, 0, 1, 0, K.grass, 1); for (j = 0; j < N; j++) B.tri(ce, j, (j + 1) % N);
    var skirt = B.mesh(mat, 'v4skirt'); ctx.scene.add(skirt);
    /* (2) 땅 무늬 1장 — 적힌 차례대로 덧칠(깊이는 적지 않음) */
    B = new Bag();
    // 멀리: 비스듬한 논밭 조각보
    var U = [0.851, 0.525], V = [-0.525, 0.851], far = ['dry', 'paddy', 'paddy', 'brown', 'paddy', 'dry'];
    for (i = -8; i <= 8; i++) for (j = -9; j <= 9; j++){
      var cx = U[0] * i * 19 + V[0] * j * 15 + 6, cz = U[1] * i * 19 + V[1] * j * 15 + 3, big = Math.max(Math.abs(cx), Math.abs(cz)); if (big > (lite ? 112 : 134) || pip(cx, cz, BIG) || (Math.abs(cx + 6) < 48 && Math.abs(cz) < 62)) continue;
      var w = 8.6 + r() * 0.5, d = 6.4 + r() * 0.6, P = [[-w, -d], [w, -d], [w, d], [-w, d]].map(function(p){ return [cx + U[0] * p[0] + V[0] * p[1] + (r() - 0.5) * 1.6, cz + U[1] * p[0] + V[1] * p[1] + (r() - 0.5) * 1.6]; });
      field(B, [far[(r() * 6) | 0], P, 31.7 + (r() < 0.5 ? 0 : 90), 1.8], i * 31 + j + 400, true);
    }
    // 사진 속 자리: 풀 바탕을 먼저 깔고(멀리 조각과 겹침 정리) 그 위에 밭
    B.poly([[-60, -62], [-30, -80], [20, -86], [36, -80], [46, -18], [60, 48], [44, 62], [-20, 82], [-48, 60], [-62, 30]], K.grass, 1, RIM);
    // 판 둘레 풀빛 — 원래 그림의 가장자리 밝기에서 바깥 풀빛으로 서서히
    var AP = [], tone = function(x, z){ return 1; }, put2 = function(x, z, ux, uz){ AP.push([B.v(x, 0, z, 0, 1, 0, K.grass, tone(x, z)), B.v(x + ux * 6, 0, z + uz * 6, 0, 1, 0, K.grass, 1)]); };
    for (i = 0; i <= 14; i++) put2(-HX + 2 * HX * i / 14, -HZ, 0, -1); for (i = 0; i <= 10; i++) put2(HX, -HZ + 2 * HZ * i / 10, 1, 0);
    for (i = 1; i < AP.length; i++){ B.tri(AP[i - 1][0], AP[i - 1][1], AP[i][0]); B.tri(AP[i - 1][1], AP[i][1], AP[i][0]); }
    for (i = 0; i < 70; i++){ var ga = r() * 6.28, gr = 18 + r() * 60, gx = Math.cos(ga) * gr, gz = Math.sin(ga) * gr, gs = 1.5 + r() * 4, gp = []; for (j = 0; j < 9; j++) gp.push([gx + Math.cos(j * 0.698) * gs * (0.8 + r() * 0.4), gz + Math.sin(j * 0.698) * gs * (0.6 + r() * 0.4)]); if (!gp.some(function(p){ return Math.abs(p[0]) < 16 && Math.abs(p[1]) < 13; })) B.poly(gp, i % 2 ? K.bank : K.patch, i % 2 ? 1.06 : 1); }
    STRIPS.forEach(function(s){ if (s[0] === 'bank') B.strip(s[2], s[1], K.bank, 1.04); });
    B.poly(BIG.map(function(p){ return [p[0] + (p[0] < 50 ? -0.8 : 0.8), p[1]]; }), K.bank, 1); B.poly(BIG, K.waterEdge, 1); B.poly(inset(BIG, 0.5), K.water, 1); B.poly(inset(BIG, 3.2), K.deep, 1.06);
    var gard = (ctx.gardens || []).map(function(g, n){ return { i: n, p: g.poly.map(ctx.toWorld), rot: (g.rot || 0) * Math.PI / 180 }; });
    CELLS = []; FIELDS.forEach(function(d, n){ if (d[0] !== 'beds') field(B, d, n, lite, gard); });
    STRIPS.forEach(function(s){ if (s[0] === 'road' || s[0] === 'concrete') B.strip(s[2], s[1] + 0.22, K.wallD, 0.97); if (s[0] === 'path') B.strip(s[2], s[1] + 0.16, K.pathM, 1, s[3] && s[3] + 0.09, s[4]); });
    var RD = (ctx.roads || []).filter(function(q, i, A){ var p = A[(i + 1) % A.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.01; }), edge = function(q){ return Math.abs(q[0]) > 14.55 || Math.abs(q[1]) > 11.15; };
    RD.forEach(function(q, i){ var p = RD[(i + 1) % RD.length]; if (!(edge(q) && edge(p))){ B.seg(q, p, 0.17, K.pathM, 1); B.poly([0, 1, 2, 3, 4, 5].map(function(e){ return [q[0] + Math.cos(e * 1.047) * 0.085, q[1] + Math.sin(e * 1.047) * 0.085]; }), K.pathM, 1); } });
    if (RD.length) B.poly(RD, K.path, 1);   // 원래 판 안의 길도 바깥 길과 한 붓으로
    STRIPS.forEach(function(s){ if (s[0] !== 'bank') B.strip(s[2], s[1], K[s[0]], 1, s[3], s[4]); });
    if (RD.length && !lite) for (i = 0; i < 150; i++){ var bx = -14 + r() * 28, bz = -5.5 + r() * 16.5; if (pip(bx, bz, RD) && edgeDist([bx, bz], RD) > 0.12){ var br = 0.025 + r() * 0.03; B.poly([0, 1, 2, 3, 4, 5].map(function(e){ return [bx + Math.cos(e * 1.047) * br, bz + Math.sin(e * 1.047) * br * 0.8]; }), K.pebble, 0.9 + r() * 0.2); } }
    FIELDS.forEach(function(d, n){ if (d[0] === 'beds') field(B, d, n, lite, gard); }); API.cells = CELLS; CELLS = null;   // 길 위에 얹어 갈색 테두리가 끊기지 않게
    [[-17, -4.6], [-27, -2.1], [18, -7.6], [26, 6], [26.7, 22], [40, -30], [46, 6], [51, 36], [44, -50], [39, -8], [48, 20]].forEach(function(p){ for (var e = 0; e < 4; e++){ var x = p[0] + (r() - 0.5) * (p[0] > 30 ? 9 : 1.2), z = p[1] + (e - 1.5) * (p[0] > 30 ? 2 : 0.32); B.seg([x, z], [x + 0.5 + r() * 0.8, z + 0.02], 0.05, K.rail, 1); } });   // 잔물결
    var gm = mat.clone(); gm.depthWrite = false; gm.polygonOffset = true; gm.polygonOffsetFactor = -1; gm.polygonOffsetUnits = -6;
    var land = B.mesh(gm, 'v4land'); land.position.y = 0.018; land.updateMatrix(); land.renderOrder = 1; land.receiveShadow = !lite; ctx.scene.add(land);
    if (ctx.riverMat){   // 물 — 원래 개울과 같은 물결 재질을 그대로 이어 깐다
      var P = [], UV = [], IX = [], put = function(L, w, w0){ var pv = -1; L.forEach(function(q, i){ var a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), nx = -dz / l * w / 2, nz = dx / l * w / 2, k = P.length / 3; if (!i){ nx = 0; nz = w0 * (dx > 0 ? 1 : -1); } [1, -1].forEach(function(e){ P.push(q[0] + nx * e, 0, q[1] + nz * e); UV.push(q[0] + nx * e, -q[1] - nz * e); }); if (pv >= 0) [[pv, pv + 1, k], [pv + 1, k + 1, k]].forEach(function(t){ var A = [0, 1, 2].map(function(e){ return [P[t[e] * 3], P[t[e] * 3 + 2]]; }), s = area(A); if (s < 0) IX.push(t[0], t[1], t[2]); else IX.push(t[0], t[2], t[1]); }); pv = k; }); };
      put(smooth(STREAM.W.filter(function(q){ return q[0] < -14.5; }).map(function(q, i){ return i ? q : [-14.6, -5.225]; }), 1.6), 2.09, 1.077); put(smooth(STREAM.E.filter(function(q){ return q[0] > 14.5; }), 1.6), 1.97, 0.99);
      var bp = P.length / 3; [[-13.95, -4.3], [-14.28, -4.5], [-14.6, -4.22], [-14.6, -4.148]].forEach(function(q){ P.push(q[0], 0, q[1]); UV.push(q[0], -q[1]); }); IX.push(bp, bp + 1, bp + 2, bp, bp + 2, bp + 3);   // 원래 개울 왼쪽 끝의 뾰족하게 파인 자리 메움
      var wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(P, 3)); wg.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); wg.setAttribute('normal', new T.Float32BufferAttribute(P.map(function(v, i){ return i % 3 === 1 ? 1 : 0; }), 3)); wg.setIndex(IX);
      var wm = new T.Mesh(wg, ctx.riverMat); wm.name = 'v4stream'; wm.position.y = 0.022; ctx.scene.add(wm);
    }
    /* (3) 소품 — 동서남북 4묶음 */
    var Q4 = [0, 1, 2, 3].map(function(){ return new Bag(new Bag(), new Bag()); }), nTree = 0; function sec(x, z){ return Q4[Math.abs(x) / hw > Math.abs(z) / hd ? (x > 0 ? 0 : 1) : (z > 0 ? 2 : 3)]; }
    HOUSES.forEach(function(h, n){ if (MD && h[6] === 'farm') pic('farm', h[0], h[1], [h[2], h[4], h[3]], -h[5] * Math.PI / 180); else house(sec(h[0], h[1]), h, lite, n); }); TUNNELS.forEach(function(t){ tunnel(sec(t[0], t[1]), t); }); bridge(Q4[0]);
    if (MD) PROPS.forEach(function(p){ var a = -p[4] * Math.PI / 180, s = p[3]; if (p[0] === 'hedge'){ for (var e = 0; e < p[5]; e++){ var hx = p[1] + Math.cos(-a) * s * e * 0.985, hz = p[2] + Math.sin(-a) * s * e * 0.985; setIn(sec(hx, hz), 'hedge', hx, 0, hz, [s, s * 0.95, s * 0.8], a, [0, 0, K.bush]); } } else pic(p[0], p[1], p[2], [s, s, s], a); });
    var ROADS = STRIPS.filter(function(s){ return s[0] !== 'bank' && s[0] !== 'waterEdge'; }).map(function(s){ return { w: s[1] / 2 + 0.35, L: smooth(s[2], 2) }; });
    function free(x, z, t){ if (Math.abs(x) < hw + 0.5 && Math.abs(z) < hd + 0.5) return false; if (t !== 'r' && pip(x, z, BIG)) return false; return !ROADS.some(function(R){ for (var e = 1; e < R.L.length; e++){ var a = R.L[e - 1], b = R.L[e], dx = b[0] - a[0], dz = b[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - a[0] - dx * u, z - a[1] - dz * u) < R.w) return true; } return false; }); }
    API.walk = { trees: [], water: STRIPS.filter(function(s){ return s[0] === 'stream'; }).map(function(s){ return { w: s[1], L: smooth(s[2], 1) }; }), rects: HOUSES.map(function(h){ return { x: h[0], z: h[1], w: h[2] + 0.4, d: h[3] + 0.4, a: h[5] * Math.PI / 180 }; }).concat(TUNNELS.map(function(t){ return { x: t[0], z: t[1], w: t[2], d: t[3], a: t[4] * Math.PI / 180 }; })) };   // 걷기 격자(js/outside.js)가 피할 것
    TREES.forEach(function(t){ var step = t[1] * (lite ? 1.9 : 1), L = smooth(t[3], 0.5), run = 0; for (var e = 1; e < L.length; e++){ run += Math.hypot(L[e][0] - L[e - 1][0], L[e][1] - L[e - 1][1]); if (run < step) continue; run = -r() * step * 0.4; var x = L[e][0] + (r() - 0.5) * 2 * t[2], z = L[e][1] + (r() - 0.5) * 2 * t[2]; if (!free(x, z, t[0])) continue; tree(sec(x, z), t[0], x, z, (t[0] === 'b' ? 0.95 : 1) * (0.85 + r() * 0.5), r); nTree++; if (t[0] === 'b' || t[0] === 'p') API.walk.trees.push([x, z]); } }); if (MD) PROPS.forEach(function(p){ for (var e = 0; e < (p[5] || 1); e++) API.walk.trees.push([p[1] + Math.cos(p[4] * Math.PI / 180) * p[3] * e, p[2] + Math.sin(p[4] * Math.PI / 180) * p[3] * e]); });
    if (MD) pics(ctx.scene);
    var pm = new T.MeshLambertMaterial({ vertexColors: true });
    Q4.forEach(function(b, n){ if (b.k.length) ctx.scene.add(b.mesh(pm, 'v4landprops' + n)); if (b.leaf.k.length) ctx.scene.add(leafy(b.leaf.mesh(pm, 'v4landleaf' + n))); if (b.twig.k.length) ctx.scene.add(leafy(b.twig.mesh(pm, 'v4landtwig' + n), true)); });
    /* (4) 먼 산 — 안쪽(보는 사람 쪽) 비탈만 그려서, 카메라 앞쪽 산은 저절로 안 보인다 */
    B = new Bag(); var pk = [], HN = 120; for (i = 0; i < 15; i++) pk.push({ t: (i + 0.25 + r() * 0.5) / 15, h: 7 + r() * 9, w: (0.8 + r() * 0.5) / 15 });
    for (i = 0; i <= HN; i++){ var t = (i % HN) / HN, h = 3.4; pk.forEach(function(p){ var e = Math.abs(t - p.t); e = Math.min(e, 1 - e) / p.w; if (e < 1) h = Math.max(h, 3.4 + (p.h - 3.4) * Math.pow(Math.cos(e * Math.PI / 2), 1.4)); }); var an = t * Math.PI * 2, R0 = 122 + 6 * Math.sin(an * 3 + 1);
      [[0, 0], [5, 0.45], [10, 0.82], [15, 1]].forEach(function(p, m){ B.v(Math.sin(an) * (R0 + p[0]), h * p[1] - 0.06, -Math.cos(an) * (R0 + p[0]), 0, 1, 0, [K.hillFoot, K.hillA, i % 24 < 12 ? K.hillA : K.hillB, K.hillLite][m], 1); if (i && m){ var c1 = i * 4 + m, c0 = c1 - 1, d1 = c1 - 4, d0 = d1 - 1; B.i.push(d0, c0, d1, d1, c0, c1); } }); }
    var hills = B.mesh(new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), 'v4hills', true); ctx.scene.add(hills);
    API.last = { mat: pm, land: land, gard: gard.length }; API.info = { trees: nTree, tris: ALL.reduce(function(s, m){ return s + m.geometry.index.count / 3; }, 0) | 0, verts: ALL.reduce(function(s, m){ return s + m.geometry.attributes.position.count; }, 0), ms: Math.round(performance.now() - t0), tier: ctx.tier };
    return { skirt: skirt, land: land, hills: hills, hillsN: pk.length, fogSpan: lite ? 90 : 135 };
  }
  var LEAF = [], LEAF_ON = true;
  function leafy(m, twig){ m.userData.twig = !!twig; m.visible = LEAF_ON !== !!twig; LEAF.push(m); return m; }
  /* 판 안 나무·덩굴: [{x, z, s, t, k}] → 줄기 1장 + 잎 1장 */
  function trees(list, fine, name){
    var B = new Bag(new Bag(), new Bag()), r = rng(611), g = new window.THREE.Group(); FINE = fine ? 2 : 1; list.forEach(function(q){ tree(B, q.t || 'b', q.x, q.z, q.s, r, q.k); }); FINE = 1;
    g.name = name || 'v4trees'; [B, B.leaf, B.twig].forEach(function(b, i){ if (!b.k.length) return; var m = b.mesh(API.last.mat, g.name + ['', 'leaf', 'twig'][i], true); m.castShadow = true; g.add(i ? leafy(m, i === 2) : m); }); return g;
  }
  function bare(h){ var B = new Bag(), r = rng(Math.round(h * 977)), s = h / 1.95; if (MD){ setIn(B, 'bare1', 0, 0, 0, [h, h, h * 1.3], r() * 6.28, [0, K.trunk]); var bm = B.mesh(API.last.mat, 'v4bare', true); bm.castShadow = true; bm.matrixAutoUpdate = true; return bm; } FINE = 2; cone(B, 0, 0, 0.95 * s, 0, 0.15 * s, 0.08 * s, 8, K.trunk, 1); branches(B, 0, 0, s, r); FINE = 1; var m = B.mesh(API.last.mat, 'v4bare', true); m.castShadow = true; m.matrixAutoUpdate = true; return m; }
  function season(p, leaves){ Object.keys(PAL0).forEach(function(k){ PAL[k] = (p && p[k]) || PAL0[k]; }); LEAF_ON = !!leaves; LEAF.forEach(function(m){ m.visible = LEAF_ON !== m.userData.twig; }); ALL.forEach(colors); }
  var API = window.V4LAND = { trees: trees, bare: bare, season: season, last: null, walk: null, cells: [], build: build, PAL: PAL, info: null };
})();
