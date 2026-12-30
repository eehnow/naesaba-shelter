/* 오늘의 볼거리 — 날짜만 보고 고른다. 서버·새 파일·코인 0, 전부 코드로 그린 작은 모형.
   · 매일 볼거리 2가지(약한 폰은 1가지) + '오늘의 발견' 1개. 차례를 섞어 돌아가므로 첫째 볼거리는 이틀 연속 같지 않다.
   · 특별한 날: 12/18~1/3 밤 울타리 꼬마전구 · 12/31 밤과 1/1 불꽃 · 설날 무렵 연.
   · 발견한 것은 이 폰에만 적어 둔다(naesaba-today-finds). 게임 저장(v:1)과는 무관.
   · 확인용: 테스트 페이지 메뉴의 '볼거리' 버튼 = 하루씩 넘겨 보기, ?day=2027-01-01 */
(function(){
  'use strict';
  var T = null, C = null, ROOT = null, MAT = null, KEY = 'naesaba-today-finds', SAID = 'naesaba-today-said', t = 0, shift = 0, live = [], find = null, D = null, due = 60;
  function rng(s){ return function(){ s |= 0; s = s + 0x6D2B79F5 | 0; var q = Math.imul(s ^ s >>> 15, 1 | s); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) / 4294967296; }; }
  /* ---- 모형 그릇: 여러 도형을 색과 함께 한 덩어리로 ---- */
  function Kit(){ this.p = []; this.n = []; this.c = []; this.i = []; }
  Kit.prototype.add = function(g, col, x, y, z, sx, sy, sz, rx, ry, rz){   // col = 색 또는 function(x,y,z) (도형 안 좌표)
    var m = new T.Matrix4().compose(new T.Vector3(x || 0, y || 0, z || 0), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(sx || 1, sy || sx || 1, sz || sx || 1)), nm = new T.Matrix3().getNormalMatrix(m);
    var P = g.attributes.position, N = g.attributes.normal, v = new T.Vector3(), o = this.p.length / 3, k = new T.Color(), i;
    for (i = 0; i < P.count; i++){ v.fromBufferAttribute(P, i); k.set(typeof col === 'function' ? col(v.x, v.y, v.z) : col); v.applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(k.r, k.g, k.b); }
    if (g.index) for (i = 0; i < g.index.count; i++) this.i.push(o + g.index.getX(i)); else for (i = 0; i < P.count; i++) this.i.push(o + i);
    g.dispose(); return this;
  };
  Kit.prototype.quad = function(a, b, c, d, col){   // 종이처럼 얇은 면 — 양쪽에서 보이고 늘 밝게(빛을 위에서 받은 것처럼)
    var g = new T.BufferGeometry(), n = []; for (var i = 0; i < 4; i++) n.push(-0.2, 0.86, 0.47); g.setAttribute('position', new T.Float32BufferAttribute([].concat(a, b, c, d), 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setIndex([0, 1, 2, 0, 2, 3, 2, 1, 0, 3, 2, 0]); return this.add(g, col); };
  Kit.prototype.mesh = function(mat, cast){
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i);
    var m = new T.Mesh(g, mat || MAT); m.castShadow = cast !== false && !C.low; return m;
  };
  function ball(w, h){ return new T.SphereGeometry(1, w || 10, h || 8); }
  function cyl(a, b, h, n){ return new T.CylinderGeometry(a, b, h, n || 8); }
  function pick(a, r){ return a[(r() * a.length) | 0]; }

  /* ---- 볼거리 ---- */
  var THINGS = {
    balloon: { say: '하늘에 열기구가 떠다녀요', make: function(r){
      var S = pick([['#e8604c', '#fff1d6', '#f2b441'], ['#4f8fc9', '#ffffff', '#ffd45e'], ['#5fae6b', '#fff6dc', '#f08a5d'], ['#c96ba5', '#fff0f5', '#f6c453']], r), k = new Kit();
      k.add(new T.SphereGeometry(1, 24, 14), function(x, y, z){ var a = Math.floor((Math.atan2(z, x) / Math.PI + 1) * 6 + 0.01) % 3; return Math.abs(y + 0.05) < 0.13 ? S[2] : S[a === 0 ? 0 : a === 1 ? 1 : 0]; }, 0, 1.95, 0, 0.92, 1.0, 0.92);
      k.add(cyl(0.6, 0.2, 0.55, 16), S[0], 0, 1.02, 0); [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function(q){ k.add(cyl(0.012, 0.012, 0.5, 4), '#7a5a3c', q[0] * 0.15, 0.55, q[1] * 0.15); });
      k.add(cyl(0.22, 0.18, 0.28, 10), '#b9824c', 0, 0.2, 0).add(cyl(0.24, 0.24, 0.05, 10), '#8e5f36', 0, 0.34, 0);
      k.add(ball(), '#fffaf0', 0, 0.48, 0.02, 0.13).add(ball(6, 5), '#fffaf0', -0.1, 0.55, 0, 0.045, 0.075, 0.03, 0, 0, 0.5).add(ball(6, 5), '#fffaf0', 0.1, 0.55, 0, 0.045, 0.075, 0.03, 0, 0, -0.5).add(ball(6, 5), '#3a2c26', 0, 0.47, 0.14, 0.025).add(ball(5, 4), '#3a2c26', -0.05, 0.51, 0.125, 0.017).add(ball(5, 4), '#3a2c26', 0.05, 0.51, 0.125, 0.017);
      var m = k.mesh(), f = r() * 6; m.scale.setScalar(0.92);
      return { o: m, tick: function(){ var u = Math.sin(t * 0.016 + f); m.position.set(2.6 + u * 5, 1.75 + Math.sin(t * 0.5) * 0.12, -5.6 + Math.sin(t * 0.021 + f) * 0.7); m.rotation.y = t * 0.06; m.rotation.z = Math.sin(t * 0.6) * 0.025; } };
    } },
    kite: { say: '울타리 끝에 연이 날고 있어요', make: function(r){
      var S = pick([['#e4574c', '#ffffff', '#3f7fbf'], ['#f0a63a', '#fff7df', '#d0503f'], ['#5aa9a0', '#ffffff', '#f2c14e']], r), g = new T.Group(), k = new Kit(), i, n = 14;
      k.quad([0, 0.62, 0], [-0.5, 0.1, 0], [0, 0.1, 0.05], [0, 0.1, 0.05], S[0]).quad([0, 0.62, 0], [0, 0.1, 0.05], [0.5, 0.1, 0], [0.5, 0.1, 0], S[2]).quad([-0.5, 0.1, 0], [0, -0.55, 0], [0, 0.1, 0.05], [0, 0.1, 0.05], S[1]).quad([0.5, 0.1, 0], [0, 0.1, 0.05], [0, -0.55, 0], [0, -0.55, 0], S[1]);
      k.add(new T.CircleGeometry(0.13, 14), S[0], 0, 0.02, 0.07); var body = k.mesh(); g.add(body);
      var tg = new T.BufferGeometry(), pos = new Float32Array((n + 1) * 6), col = [], idx = [], cc = new T.Color(); for (i = 0; i <= n; i++){ cc.set(S[(i >> 1) % 3]); col.push(cc.r, cc.g, cc.b, cc.r, cc.g, cc.b); if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
      tg.setAttribute('position', new T.BufferAttribute(pos, 3)); tg.setAttribute('color', new T.Float32BufferAttribute(col, 3)); tg.setIndex(idx); var tail = new T.Mesh(tg, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })); tail.frustumCulled = false; g.add(tail);
      var lg = new T.BufferGeometry(); lg.setAttribute('position', new T.BufferAttribute(new Float32Array(9 * 3), 3)); var line = new T.Line(lg, new T.LineBasicMaterial({ color: '#fffdf4', transparent: true, opacity: 0.8 })); line.frustumCulled = false; g.add(line);
      var A = new T.Vector3(C.fence[3][0], 0.86, C.fence[3][1]), B = new T.Vector3();
      return { o: g, tick: function(){
        B.set(A.x - 3.3 + Math.sin(t * 0.42) * 0.7, 2.7 + Math.sin(t * 0.7) * 0.28, A.z - 0.6 + Math.sin(t * 0.31) * 0.4); body.position.copy(B); body.rotation.set(-0.45, 0.25, Math.sin(t * 0.9) * 0.22 + 0.15);
        for (var j = 0; j <= n; j++){ var u = j / n, w = 0.05 * (1 - u * 0.6), x = B.x - u * 1.5 + Math.sin(t * 2.4 - j * 0.6) * 0.1 * u, y = B.y - 0.5 - u * 0.75 + Math.sin(t * 2 - j * 0.55) * 0.14 * u; pos[j * 6] = x; pos[j * 6 + 1] = y + w; pos[j * 6 + 2] = B.z; pos[j * 6 + 3] = x; pos[j * 6 + 4] = y - w; pos[j * 6 + 5] = B.z + 0.02; } tg.attributes.position.needsUpdate = true;
        var a = lg.attributes.position; for (j = 0; j < 9; j++){ u = j / 8; a.setXYZ(j, A.x + (B.x - A.x) * u, A.y + (B.y - A.y) * u - Math.sin(u * Math.PI) * 0.22, A.z + (B.z - A.z) * u); } a.needsUpdate = true; } };
    } },
    birds: { say: '새들이 줄지어 날아가요', make: function(r, season){
      var winter = season === 'winter' || season === 'autumn', c1 = winter ? '#8d7a68' : '#ffffff', c2 = winter ? '#5f5046' : '#eef3f6', g = new T.Group(), i, L = [[0, 0], [-0.7, 0.6], [-0.7, -0.6], [-1.4, 1.2], [-1.4, -1.2], [-2.1, 1.8], [-2.1, -1.8]], k = new Kit();
      L.forEach(function(q){ k.add(ball(7, 5), c1, q[0], 0, q[1], 0.2, 0.07, 0.075).add(ball(6, 4), c2, q[0] + 0.24, 0.03, q[1], 0.07, 0.045, 0.045).add(new T.ConeGeometry(0.02, 0.09, 4), '#e39a3c', q[0] + 0.34, 0.03, q[1], 1, 1, 1, 0, 0, -Math.PI / 2); });
      g.add(k.mesh()); var W = new T.BufferGeometry(), pos = new Float32Array(L.length * 18), col = [], cc = new T.Color(); L.forEach(function(){ [c1, c1, c2, c1, c2, c1].forEach(function(h){ cc.set(h); col.push(cc.r, cc.g, cc.b); }); });
      W.setAttribute('position', new T.BufferAttribute(pos, 3)); W.setAttribute('color', new T.Float32BufferAttribute(col, 3)); var wm = new T.Mesh(W, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })); wm.frustumCulled = false; g.add(wm);
      return { o: g, tick: function(){ var u = (t % 46) / 26; g.visible = u < 1; if (u >= 1) return; g.position.set(-19 + u * 40, 2.6 + Math.sin(t) * 0.1, 7 - u * 15); g.rotation.y = 0.36;
        L.forEach(function(q, j){ var f = Math.sin(t * 6 + j * 0.7) * 0.2, b = j * 18; pos.set([q[0] + 0.1, 0.03, q[1], q[0] - 0.1, 0.03, q[1], q[0] - 0.06, f, q[1] + 0.48, q[0] - 0.1, 0.03, q[1], q[0] + 0.1, 0.03, q[1], q[0] - 0.06, f, q[1] - 0.48], b); }); W.attributes.position.needsUpdate = true; } };
    } },
    boat: { say: '개울에 종이배가 떠내려가요', make: function(r){
      var g = new T.Group(), P = ['#ffffff', '#ffd9e0', '#fff0b8', '#cfe6fb'], i, B = []; for (i = 0; i < 3; i++){ var c = P[(i + (r() * 4 | 0)) % 4], d = '#d9dfe4', k = new Kit(), h = 0.2, w = 0.19;
        [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(function(q){ k.quad([0, 0, q[1] * 0.05], [q[0] * 0.26, 0, 0], [q[0] * 0.46, h, 0], [0, h * 0.75, q[1] * w], c); });
        k.quad([-0.2, 0.08, 0.02], [0.2, 0.08, 0.02], [0, 0.46, 0], [0, 0.46, 0], c).quad([-0.2, 0.08, -0.02], [0, 0.46, 0], [0.2, 0.08, -0.02], [0.2, 0.08, -0.02], d); var m = k.mesh(); m.scale.setScalar(1.25); g.add(m); B.push(m); }
      var PT = [[-19, -4.1], [-14.4, -5.3], [-8.7, -6.55], [-2.5, -7.25], [4.5, -7.95], [8.5, -8.25], [14.5, -8], [19, -7.8]];
      return { o: g, tick: function(){ B.forEach(function(m, j){ var x = -18 + ((t * 0.17 + 14 + j * 5.2) % 36), n = 1; while (n < PT.length - 1 && PT[n][0] < x) n++; var a = PT[n - 1], b = PT[n], u = (x - a[0]) / (b[0] - a[0]); m.position.set(x, 0.05 + Math.sin(t * 1.6 + j * 2) * 0.02, a[1] + (b[1] - a[1]) * u + Math.sin(t * 0.3 + j * 2) * 0.22); m.rotation.set(Math.sin(t * 1.3 + j) * 0.09, 0.12 + Math.sin(t * 0.4 + j) * 0.3, Math.sin(t * 1.7 + j) * 0.06); }); } };
    } },
    rainbow: { say: '개울 위에 무지개가 떴어요', make: function(){
      var H = ['#ff6b6b', '#ffa94d', '#ffe066', '#69db7c', '#4dabf7', '#9775fa'], n = 40, p = [], c = [], ix = [], i, j, cc = new T.Color(); for (j = 0; j < 6; j++) for (i = 0; i <= n; i++){ var a = Math.PI * i / n, e = Math.min(1, Math.sin(a) * 1.8); cc.set(H[j]); [0, 1].forEach(function(q){ var R = 4.3 - (j + q) * 0.15; p.push(Math.cos(a) * R, Math.sin(a) * R, 0); c.push(cc.r, cc.g, cc.b, 0.62 * e); }); if (i < n){ var o = (j * (n + 1) + i) * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 4)); g.setIndex(ix); var m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, side: T.DoubleSide, depthWrite: false })); m.renderOrder = 5; m.position.set(2.6, 0, -6.6); m.rotation.y = 0.1;
      return { o: m, tick: function(){ m.visible = C.time() !== 'night'; m.material.opacity = 0.8 + Math.sin(t * 0.5) * 0.2; } };
    } },
    pinwheel: { say: '개울 건너에 바람개비가 돌아요', make: function(r){
      var P = ['#ff7d7d', '#ffd35c', '#6cc6a8', '#6aaef0', '#c58af0'], g = new T.Group(), W = [], s = new Kit(); [[-4.6, -8.9], [-2.6, -9.0], [-0.6, -9.2], [1.4, -9.4], [3.4, -9.6], [5.4, -9.7]].forEach(function(q, i){ s.add(cyl(0.025, 0.03, 1, 5), '#fffaf0', q[0], 0.5, q[1]); var k = new Kit(), j; for (j = 0; j < 4; j++){ var a = j * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a), f = function(x, y, z){ return [x * ca - y * sa, x * sa + y * ca, z]; }; k.quad([0, 0, 0.02], f(0.4, 0, 0), f(0.4, 0.26, 0.1), f(0.4, 0.26, 0.1), P[(i + j) % 5]).quad([0, 0, 0.02], f(0.4, 0.26, 0.1), f(0.12, 0.14, 0.05), f(0.12, 0.14, 0.05), '#ffffff'); } k.add(ball(6, 5), '#fff1b8', 0, 0, 0.05, 0.045);
        var m = k.mesh(); m.position.set(q[0], 1, q[1] + 0.05); m.rotation.order = 'YXZ'; m.rotation.x = -0.3; g.add(m); W.push(m); }); g.add(s.mesh());
      return { o: g, tick: function(dt){ W.forEach(function(m, j){ m.rotation.z -= dt * (2.2 + Math.sin(t * 0.4 + j) * 1.6); }); } };
    } },
    snowdog: { say: '개울 건너에 눈강아지가 생겼어요', make: function(r){
      var k = new Kit(), w = '#fbfdff', w2 = '#e6eff7', dk = '#3b3436', sc = pick(['#e2574c', '#4b8fd0', '#4fa36c', '#f0a43c'], r);
      k.add(ball(16, 12), function(x, y){ return y < -0.4 ? w2 : w; }, 0, 0.36, 0, 0.42, 0.4, 0.4).add(ball(16, 12), w, 0, 0.92, 0.08, 0.33, 0.31, 0.31).add(ball(10, 8), w, 0, 0.84, 0.36, 0.15, 0.12, 0.12).add(ball(8, 6), dk, 0, 0.89, 0.47, 0.05, 0.04, 0.035);
      [-1, 1].forEach(function(s){ k.add(ball(8, 6), w2, s * 0.27, 1.06, 0.04, 0.09, 0.19, 0.07, 0.1, 0, s * 0.55).add(ball(6, 5), dk, s * 0.13, 0.99, 0.355, 0.035).add(ball(8, 6), w, s * 0.17, 0.1, 0.36, 0.12, 0.1, 0.16); });
      k.add(new T.TorusGeometry(0.27, 0.065, 6, 18), sc, 0, 0.69, 0.05, 1, 1, 1, Math.PI / 2).add(new T.BoxGeometry(0.12, 0.3, 0.05), sc, 0.15, 0.53, 0.34, 1, 1, 1, -0.2, 0, 0.12).add(ball(8, 6), w, 0.05, 0.3, -0.42, 0.09, 0.09, 0.16, 0.7, 0, 0).add(cyl(0.85, 0.95, 0.04, 20), '#f3f7fa', 0, 0.02, 0.05);
      var m = k.mesh(); m.position.set(1.6, 0, -9.5); m.rotation.y = 0.1; return { o: m, tick: function(){} };
    } }
  };
  var BY = { spring: ['kite', 'pinwheel', 'boat', 'rainbow', 'balloon', 'birds'], summer: ['rainbow', 'boat', 'birds', 'balloon', 'pinwheel'], autumn: ['balloon', 'birds', 'kite', 'boat', 'rainbow', 'pinwheel'], winter: ['snowdog', 'kite', 'birds', 'balloon', 'boat'] };

  /* ---- 울타리 꼬마전구 · 불꽃 ---- */
  function dot(){ T = T || window.THREE; var c = document.createElement('canvas'), g; c.width = c.height = 32; g = c.getContext('2d'); var q = g.createRadialGradient(16, 16, 0, 16, 16, 16); q.addColorStop(0, '#fff'); q.addColorStop(0.35, 'rgba(255,255,255,.95)'); q.addColorStop(0.5, 'rgba(255,255,255,.35)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 32, 32); return new T.CanvasTexture(c); }
  function points(n, size){   // 점 크기는 화각을 모르므로 C.pt(이 카메라의 배율)를 곱해 실제 크기(wu)로 맞춘다
    size *= C.pt; var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3), 3)); var m = new T.Points(g, new T.PointsMaterial({ size: size, map: dot(), vertexColors: true, transparent: true, depthWrite: false })); m.frustumCulled = false; m.renderOrder = 6; return m; }
  function lights(){
    var F = C.fence, B = [], W = [], P = ['#ff5f57', '#ffd24a', '#59c96b', '#58aef5', '#ff8fc7'], e, s; for (e = 0; e < F.length - 1; e++){ var a = F[e], b = F[e + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 1.15)); for (s = 0; s < n; s++) for (var j = 0; j < 5; j++){ var u = (s + j / 5) / n; B.push([a[0] + (b[0] - a[0]) * u, 0.9 - Math.sin(j / 5 * Math.PI) * 0.16, a[1] + (b[1] - a[1]) * u]); } }
    var m = points(B.length, 0.2), p = m.geometry.attributes.position, c = m.geometry.attributes.color, k = P.map(function(h){ return new T.Color(h); }), last = -1; B.forEach(function(q, i){ p.setXYZ(i, q[0], q[1], q[2]); });
    return { o: m, tick: function(){ var night = C.time() !== 'day', st = Math.floor(t * 1.4); if (st === last) return; last = st; m.material.size = (night ? 0.29 : 0.17) * C.pt; m.material.blending = night ? T.AdditiveBlending : T.NormalBlending; B.forEach(function(q, i){ var h = k[i % 5], f = night ? ((i + st) % 3 ? 1 : 0.45) : 0.92; c.setXYZ(i, h.r * f, h.g * f, h.b * f); }); c.needsUpdate = true; } };
  }
  function fireworks(){
    var N = C.low ? 40 : 90, m = points(N * 2, 0.3), p = m.geometry.attributes.position, c = m.geometry.attributes.color, r = rng(77), S = [0, 1].map(function(j){ return { t: -j * 1.6, v: [], x: 0, y: 0, z: 0 }; }), P = ['#ffd24a', '#ff7d9c', '#7fd0ff', '#9be27f', '#ffffff'], k = new T.Color(); m.material.blending = T.AdditiveBlending;
    function seed(s, j){ s.x = -3 + r() * 12; s.y = 2.2 + r() * 1.4; s.z = -7 + r() * 3; var h = pick(P, r); s.v = []; for (var i = 0; i < N; i++){ var a = r() * 6.283, b = Math.acos(2 * r() - 1), w = 1.1 + r() * 0.35; s.v.push([Math.sin(b) * Math.cos(a) * w, Math.cos(b) * w, Math.sin(b) * Math.sin(a) * w]); } s.c = new T.Color(h); }
    S.forEach(seed); return { o: m, tick: function(dt){ m.visible = C.time() !== 'day'; if (!m.visible) return; S.forEach(function(s, j){ s.t += dt; if (s.t > 3.2){ s.t = 0; seed(s, j); } var u = Math.max(0, s.t), f = u <= 0 ? 0 : Math.max(0, 1 - u / 2.4), d = 1 - Math.exp(-u * 2.2); s.v.forEach(function(v, i){ var o = j * N + i; p.setXYZ(o, s.x + v[0] * d * 1.5, s.y + v[1] * d * 1.5 - u * u * 0.16, s.z + v[2] * d * 1.5); c.setXYZ(o, s.c.r * f, s.c.g * f, s.c.b * f); }); }); p.needsUpdate = true; c.needsUpdate = true; } };
  }

  /* ---- 오늘의 발견 ---- */
  function petals(k, n, c1, c2, w){ for (var i = 0; i < n; i++){ var a = i / n * 6.283; k.add(ball(7, 5), c1, Math.cos(a) * 0.1, 0.06, Math.sin(a) * 0.1, 0.09, 0.03, w || 0.055, 0, -a, 0.25); } k.add(ball(7, 5), c2, 0, 0.085, 0, 0.05, 0.035, 0.05); }
  function leaf(k, c, n){ for (var i = 0; i < n; i++){ var a = (i - (n - 1) / 2) * 0.62; k.add(ball(7, 4), c, Math.sin(a) * 0.1, 0.05, -Math.cos(a) * 0.1, 0.045, 0.015, 0.12, 0, -a, 0); } k.add(cyl(0.012, 0.012, 0.16, 4), '#8a6238', 0, 0.045, 0.1, 1, 1, 1, Math.PI / 2); }
  var FINDS = {
    pebble: ['하얀 조약돌', '', function(k){ k.add(ball(12, 8), '#f6f4ee', 0, 0.07, 0, 0.16, 0.08, 0.12).add(ball(10, 6), '#d9dcd8', 0.17, 0.045, 0.08, 0.07, 0.045, 0.06); }],
    feather: ['새 깃털', '', function(k){ k.add(ball(8, 5), '#ffffff', 0, 0.05, -0.05, 0.06, 0.015, 0.18, 0, 0.6, 0).add(ball(8, 5), '#8fb7dc', -0.06, 0.055, -0.14, 0.045, 0.014, 0.08, 0, 0.6, 0).add(cyl(0.008, 0.008, 0.42, 4), '#d8c7a8', 0.02, 0.06, -0.02, 1, 1, 1, Math.PI / 2, 0, -0.6); }],
    bead: ['유리구슬', '', function(k){ k.add(ball(14, 10), function(x, y, z){ return Math.sin(x * 3 + y * 5) > 0.55 ? '#ffe37a' : '#64b9e8'; }, 0, 0.13, 0, 0.13).add(ball(5, 4), '#ffffff', -0.04, 0.22, 0.06, 0.03); }],
    button: ['예쁜 단추', '', function(k){ k.add(cyl(0.16, 0.16, 0.05, 18), '#f08aa8', 0, 0.05, 0).add(new T.TorusGeometry(0.14, 0.022, 5, 18), '#ffc2d3', 0, 0.08, 0, 1, 1, 1, Math.PI / 2); [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function(q){ k.add(cyl(0.02, 0.02, 0.06, 6), '#9b4a62', q[0] * 0.045, 0.053, q[1] * 0.045); }); }],
    bell: ['작은 방울', '', function(k){ k.add(ball(12, 9), '#f4c542', 0, 0.13, 0, 0.13).add(new T.TorusGeometry(0.13, 0.014, 5, 16), '#c9942a', 0, 0.13, 0, 1, 1, 1, Math.PI / 2).add(new T.TorusGeometry(0.035, 0.014, 5, 10), '#c9942a', 0, 0.28, 0).add(ball(6, 5), '#5c4320', 0, 0.09, 0.12, 0.025); }],
    clover: ['네잎클로버', 'spring summer', function(k){ for (var i = 0; i < 4; i++){ var a = i * 1.5708 + 0.78; k.add(ball(8, 5), '#58b35a', Math.cos(a) * 0.09, 0.08, Math.sin(a) * 0.09, 0.08, 0.018, 0.075); } k.add(cyl(0.012, 0.012, 0.2, 4), '#3f8f45', 0.02, 0.05, 0.12, 1, 1, 1, 1.4); }],
    cherry: ['벚꽃 한 송이', 'spring', function(k){ petals(k, 5, '#ffc4d6', '#f07f9f'); }],
    dandelion: ['민들레', 'spring', function(k){ petals(k, 9, '#ffd43b', '#f5b31e', 0.035); }],
    violet: ['제비꽃', 'spring', function(k){ petals(k, 5, '#9a7be0', '#ffe27a'); }],
    sunflower: ['해바라기 꽃', 'summer', function(k){ petals(k, 11, '#ffc933', '#7a4d24', 0.035); k.add(ball(8, 5), '#7a4d24', 0, 0.085, 0, 0.08, 0.04, 0.08); }],
    shell: ['조개껍데기', 'summer', function(k){ for (var i = 0; i < 7; i++){ var a = (i - 3) * 0.36; k.add(ball(6, 5), i % 2 ? '#ffd9c7' : '#fff2e8', Math.sin(a) * 0.1, 0.05, -Math.cos(a) * 0.1, 0.03, 0.035, 0.11, 0, -a, 0); } }],
    peach: ['복숭아', 'summer', function(k){ k.add(ball(14, 10), function(x, y, z){ return x > 0.3 ? '#ff9f8e' : '#ffc7b0'; }, 0, 0.13, 0, 0.14, 0.13, 0.13).add(ball(6, 4), '#6cb35a', 0.05, 0.27, 0, 0.08, 0.015, 0.035, 0, 0.4, 0.3); }],
    acorn: ['도토리', 'autumn', function(k){ k.add(ball(10, 8), '#c98a4b', 0, 0.09, 0.04, 0.085, 0.085, 0.13).add(ball(10, 6), '#7d5330', 0, 0.095, -0.05, 0.1, 0.1, 0.06).add(cyl(0.014, 0.014, 0.07, 4), '#5f3f24', 0, 0.1, -0.13, 1, 1, 1, Math.PI / 2); }],
    chestnut: ['알밤', 'autumn', function(k){ k.add(ball(12, 8), function(x, y, z){ return z > 0.55 ? '#e6cfa6' : '#8a4b2a'; }, 0, 0.1, 0, 0.14, 0.1, 0.11).add(ball(10, 7), '#7a4024', 0.2, 0.085, 0.07, 0.1, 0.085, 0.09); }],
    maple: ['단풍잎', 'autumn', function(k){ leaf(k, '#e2513a', 5); }],
    ginkgo: ['은행잎', 'autumn', function(k){ leaf(k, '#f5c62f', 3); }],
    pinecone: ['솔방울', 'autumn winter', function(k){ for (var i = 0; i < 5; i++) k.add(new T.ConeGeometry(0.15 - i * 0.024, 0.09, 8), i % 2 ? '#9a6b3f' : '#7f5430', 0, 0.06 + i * 0.055, 0, 1, 1, 1, Math.PI, i * 0.4); }],
    berry: ['빨간 열매', 'winter', function(k){ k.add(ball(8, 6), '#e0412f', -0.06, 0.08, 0, 0.07).add(ball(8, 6), '#c9342a', 0.07, 0.07, 0.03, 0.065).add(ball(8, 6), '#ee5a45', 0.01, 0.075, 0.1, 0.06).add(ball(7, 4), '#4f8a55', 0, 0.05, -0.12, 0.06, 0.015, 0.12); }],
    mitten: ['털장갑 한 짝', 'winter', function(k){ k.add(ball(10, 7), '#e2574c', 0, 0.08, -0.05, 0.11, 0.06, 0.15).add(ball(7, 5), '#e2574c', 0.12, 0.07, 0.01, 0.045, 0.045, 0.08, 0, -0.5, 0).add(cyl(0.09, 0.09, 0.09, 12), '#fff6ea', 0, 0.075, 0.12, 1, 1, 0.8, Math.PI / 2); }],
    snowflake: ['눈꽃 조각', 'winter', function(k){ for (var i = 0; i < 3; i++) k.add(new T.BoxGeometry(0.4, 0.03, 0.035), '#e9f6ff', 0, 0.07, 0, 1, 1, 1, 0, i * 1.047, 0); for (i = 0; i < 6; i++){ var a = i * 1.047; k.add(ball(5, 4), '#a9d8f7', Math.cos(a) * 0.19, 0.075, Math.sin(a) * 0.19, 0.035); } }]
  };
  var SPOTS = [[0.4, -5.7], [5, -6.1], [9.8, -6.2], [12.6, -6], [-12, -3.3], [-10.2, -1.6], [-6.8, 1.3], [-4.7, 2.5], [0.2, 4.6], [3.9, 7.2], [2.7, 9], [6.3, 3.4], [7.5, 1], [9.2, -1.9], [5.1, 0.7], [2.1, -0.4], [6.6, -1.3], [8.6, -3.4]];
  function starTex(){ var c = document.createElement('canvas'), g; c.width = c.height = 64; g = c.getContext('2d'); g.translate(32, 32); g.fillStyle = '#fff'; g.strokeStyle = 'rgba(214,150,40,.85)'; g.lineWidth = 3; g.beginPath(); for (var i = 0; i < 8; i++){ var a = i * Math.PI / 4, q = i % 2 ? 8 : 27; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.stroke(); g.fill(); return new T.CanvasTexture(c); }
  function book(){ try { var b = JSON.parse(localStorage.getItem(KEY)) || {}; return { d: b.d || '', k: b.k || {} }; } catch (e) { return { d: '', k: {} }; } }
  function putFind(){
    var pool = Object.keys(FINDS).filter(function(k){ return !FINDS[k][1] || FINDS[k][1].indexOf(D.season) >= 0; }), id = turn(pool, D.n, 9)[0], r = rng(D.n * 31 + 5), s = null, a, i, o = (r() * SPOTS.length) | 0;
    D.find = id; if (!shift && book().d === D.key) return;                                   // 오늘 것은 벌써 찾았다
    for (i = 0; i < SPOTS.length && !s; i++){ a = SPOTS[(o + i * 5) % SPOTS.length]; if (C.spot(a[0], a[1])) s = a; } if (!s) return;
    var k = new Kit(), g = new T.Group(); FINDS[id][2](k); var m = k.mesh(); m.scale.setScalar(1.35); m.rotation.y = r() * 6; g.add(m); var st = new T.Sprite(new T.SpriteMaterial({ map: starTex(), transparent: true, depthTest: false })); st.renderOrder = 8; g.add(st); g.position.set(s[0], 0.02, s[1]); ROOT.add(g);
    find = { id: id, g: g, m: m, st: st, x: s[0], z: s[1], go: 0, up: 0 };
  }
  function josa(w){ var c = w.charCodeAt(w.length - 1) - 0xAC00; return w + (c >= 0 && c % 28 ? '을' : '를'); }
  function got(){
    var b = book(), id = find.id, first = !b.k[id]; find.up = 0.001; find.go = 0;
    if (!shift){ b.k[id] = (b.k[id] || 0) + 1; b.d = D.key; try { localStorage.setItem(KEY, JSON.stringify(b)); } catch (e) {} } else b.k[id] = 1;
    C.toast(josa(FINDS[id][0]) + ' 찾았어요! ' + (first ? '지금까지 ' + Object.keys(b.k).length + '가지 모았어요' : '벌써 ' + b.k[id] + '개째예요'), 3600);
  }
  function tap(ray){   // 톡 → 걸어가서 줍는다
    if (!find || find.up) return false; var q = ray.ray.distanceSqToPoint(new T.Vector3(find.x, 0.2, find.z)); if (q > 0.25) return false;
    if (near() < 0.9){ got(); return true; } if (!C.walk(find.x, find.z)) return false; find.go = t + 40; return true;
  }
  function near(){ var h = C.me(); return h ? Math.hypot(h.x - find.x, h.z - find.z) : 99; }

  /* ---- 날짜 → 오늘 것 ---- */
  function cyc(list, c, salt){ var a = list.slice(), r = rng(c * 97 + salt * 13 + a.length), i, j, x; for (i = a.length - 1; i > 0; i--){ j = (r() * (i + 1)) | 0; x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  function turn(list, n, salt){ var m = list.length, c = Math.floor(n / m), a = cyc(list, c, salt), k = n % m, x; if (cyc(list, c - 1, salt)[m - 1] === a[0]){ x = a[0]; a[0] = a[1]; a[1] = x; } return [a[k], a[(k + 2) % m]]; }   // [오늘 것, 곁들이] — 첫째는 이틀 연속 같지 않다
  function today(){
    var q = null; try { q = new URLSearchParams(location.search).get('day'); } catch (e) {} var ms = q && /^\d{4}-\d\d-\d\d$/.test(q) ? Date.parse(q + 'T00:00:00Z') : Date.now() + 9 * 3600000, d = new Date(ms + shift * 86400000), n = Math.floor(d.getTime() / 86400000), mo = d.getUTCMonth() + 1, da = d.getUTCDate();
    var season = window.V4SEASON ? window.V4SEASON.now() : 'summer', md = mo * 100 + da, two = turn(BY[season], n, 1), key = d.toISOString().slice(0, 10);
    if (md === 101 || (key >= '2027-02-06' && key <= '2027-02-08')) two = ['kite', two[0] === 'kite' ? two[1] : two[0]];
    return { n: n, key: key, md: md, season: season, things: C.low ? two.slice(0, 1) : two, lights: md >= 1218 || md <= 103, fire: md === 1231 || md === 101 };
  }
  function drop(o){ o.traverse(function(q){ if (q.geometry) q.geometry.dispose(); if (q.material && q.material !== MAT){ if (q.material.map) q.material.map.dispose(); q.material.dispose(); } }); if (o.parent) o.parent.remove(o); }
  function show(){
    live.forEach(function(x){ drop(x.o); }); live = []; if (find) drop(find.g); find = null; D = today();
    D.things.forEach(function(id, i){ try { live.push(THINGS[id].make(rng(D.n * 17 + i), D.season)); } catch (e) {} });
    if (D.lights) live.push(lights()); if (D.fire) live.push(fireworks());
    live.forEach(function(x){ ROOT.add(x.o); x.tick(0); }); D.wait = true; return D;
  }
  function line(){ return D.md === 1231 ? '오늘은 한 해의 마지막 날, 밤에 불꽃이 터져요' : D.md === 101 ? '새해 복 많이 받으세요! 밤에 불꽃도 터져요' : '오늘은 ' + THINGS[D.things[0]].say; }
  function init(ctx){
    T = window.THREE; C = ctx; ROOT = new T.Group(); ROOT.name = 'v4today'; C.scene.add(ROOT);
    MAT = new T.MeshLambertMaterial({ vertexColors: true }); show();
  }
  function tick(dt){
    if (!C) return; t += dt; if ((due -= dt) < 0){ due = 60; if (today().key !== D.key) show(); }   /* 자정이 지나면 새 날 */
    for (var i = 0; i < live.length; i++) live[i].tick(dt);
    if (D.wait && t > 4 && C.ready()){ D.wait = false; putFind(); var said = ''; try { said = localStorage.getItem(SAID); } catch (e) {} if (!shift && said !== D.key){ try { localStorage.setItem(SAID, D.key); } catch (e2) {} C.toast(line(), 4200); } }
    if (!find) return;
    if (find.up){ find.up += dt; var u = find.up / 0.9; find.g.position.y = 0.02 + u * 0.9; find.m.rotation.y += dt * 7; find.g.scale.setScalar(Math.max(0.01, u < 0.6 ? 1 + u * 0.4 : (1 - u) * 3.1)); if (u >= 1){ drop(find.g); find = null; } return; }
    var b = 0.17 + Math.max(0, Math.sin(t * 2.2)) * 0.17; find.st.scale.set(b, b, 1); find.st.position.set(0.14, 0.42 + Math.sin(t * 1.3) * 0.03, 0); find.st.material.rotation = t * 0.5;
    if (find.go){ if (near() < 0.75) got(); else if (t > find.go) find.go = 0; }
  }
  window.V4TODAY = { init: init, dot: dot, tick: tick, tap: tap, info: function(){ return { day: D, find: find && [find.id, find.x, find.z], live: live.length }; }, next: function(){ shift = (shift + 1) % 8; show(); C.toast((shift ? D.key.slice(5).replace('-', '/') + ' 미리 보기: ' : '오늘: ') + line().replace(/^오늘은 /, ''), 3200); return D.key; }, refresh: function(){ if (C) show(); }, label: function(){ return shift && D ? D.key.slice(5).replace('-', '/') : '오늘'; } };
})();
