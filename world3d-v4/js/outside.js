/* 판 바깥 걷기 — 원래 판(길찾기 NAV)은 그대로 두고, 그 밖은 0.25 칸짜리 성긴 격자로 길을 찾는다.
   · 갈 수 있는 곳: 개울 아래쪽 들판과 길 전부. 못 가는 곳: 물, 집·비닐하우스, 나무 밑동, 개울 위쪽.
   · 판 안쪽 칸은 NAV 가 '닿는다'고 한 곳만 쓰고, 울타리 안은 정문 앞 한 점을 거쳐 원래 길찾기에 맡긴다. */
(function(){
  'use strict';
  var C = null, G = null, CELL = 0.25, X0 = -44, X1 = 25.6, Z0 = -7, Z1 = 53, BX = 14.1, BZ = 10.7, nx = Math.ceil((X1 - X0) / CELL), nz = Math.ceil((Z1 - Z0) / CELL), gate = null;
  function is(x, z){ return Math.abs(x) > BX || Math.abs(z) > BZ; }
  function idx(x, z){ var i = Math.floor((x - X0) / CELL), j = Math.floor((z - Z0) / CELL); return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i; }
  function px(k){ return X0 + (k % nx + 0.5) * CELL; }
  function pz(k){ return Z0 + (Math.floor(k / nx) + 0.5) * CELL; }
  function build(){   // 1 = 갈 수 있음. NAV 가 준비된 뒤 처음 쓸 때 한 번
    if (G || !C || !C.ready()) return !!G;
    var W = window.V4LAND.walk, g = new Uint8Array(nx * nz).fill(1), i, j, k;
    function mark(x0, x1, z0, z1, hit){ var a = Math.max(0, Math.floor((x0 - X0) / CELL)), b = Math.min(nx - 1, Math.floor((x1 - X0) / CELL)), c = Math.max(0, Math.floor((z0 - Z0) / CELL)), d = Math.min(nz - 1, Math.floor((z1 - Z0) / CELL)); for (var q = c; q <= d; q++) for (var p = a; p <= b; p++){ var o = q * nx + p; if (g[o] && hit(px(o), pz(o))) g[o] = 0; } }
    W.water.forEach(function(s){ for (var e = 1; e < s.L.length; e++){ var a = s.L[e - 1], b = s.L[e], r = s.w / 2 + 0.34, dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1; mark(Math.min(a[0], b[0]) - r, Math.max(a[0], b[0]) + r, Math.min(a[1], b[1]) - r, Math.max(a[1], b[1]) + r, function(x, z){ var t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < r; }); } });
    W.rects.forEach(function(h){ var c = Math.cos(h.a), s = Math.sin(h.a), R = Math.hypot(h.w, h.d) / 2 + 0.6; mark(h.x - R, h.x + R, h.z - R, h.z + R, function(x, z){ var dx = x - h.x, dz = z - h.z; return Math.abs(dx * c + dz * s) < h.w / 2 + 0.42 && Math.abs(-dx * s + dz * c) < h.d / 2 + 0.42; }); });
    W.trees.forEach(function(t){ mark(t[0] - 0.4, t[0] + 0.4, t[1] - 0.4, t[1] + 0.4, function(x, z){ return Math.hypot(x - t[0], z - t[1]) < 0.36; }); });
    mark(-BX, BX, -BZ, BZ, function(x, z){ return !is(x, z) && !C.inner(x, z); });
    /* 남쪽 들판에서 이어지는 칸만 남긴다 → 개울 위쪽은 저절로 빠진다 */
    var reach = new Uint8Array(nx * nz), q = [idx(2, 12.5)]; reach[q[0]] = 1;
    while (q.length){ k = q.pop(); i = k % nx; j = (k - i) / nx; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function(d){ var a = i + d[0], b = j + d[1], n = b * nx + a; if (a < 0 || b < 0 || a >= nx || b >= nz || reach[n] || !g[n]) return; reach[n] = 1; q.push(n); }); }
    G = reach; var gp = C.gate(); k = near(gp.x, gp.z, 14); gate = k >= 0 ? { x: px(k), z: pz(k) } : null; return true;
  }
  function free(x, z){ var k = idx(x, z); return k >= 0 && G[k] === 1; }
  function ok(x, z){ return build() && free(x, z); }
  function near(x, z, R){
    var i0 = Math.max(0, Math.min(nx - 1, Math.floor((x - X0) / CELL))), j0 = Math.max(0, Math.min(nz - 1, Math.floor((z - Z0) / CELL))), best = -1, bd = 1e9;
    for (var r = 0; r <= R; r++){ for (var j = j0 - r; j <= j0 + r; j++) for (var i = i0 - r; i <= i0 + r; i++){ if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== r || i < 0 || j < 0 || i >= nx || j >= nz) continue; var k = j * nx + i; if (!G[k]) continue; var d = Math.hypot(px(k) - x, pz(k) - z); if (d < bd){ bd = d; best = k; } } if (best >= 0 && r > 1) return best; }
    return best;
  }
  function snap(x, z){ if (!build()) return null; if (free(x, z)) return { x: x, z: z }; var k = near(x, z, 160); return k < 0 ? null : { x: px(k), z: pz(k), moved: true }; }
  function los(a, b){ var d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.1); for (var i = 1; i < n; i++) if (!free(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n)) return false; return true; }
  var cost = null, from = null, stamp = null, run = 0;
  function path(a, b){   // 성긴 A* + 직선 다듬기
    if (los(a, b)) return [b];
    var s = near(a.x, a.z, 8), t = near(b.x, b.z, 8); if (s < 0 || t < 0) return null;
    if (!cost){ cost = new Float32Array(nx * nz); from = new Int32Array(nx * nz); stamp = new Uint16Array(nx * nz); }
    run++; var H = [], tx = t % nx, tz = Math.floor(t / nx), D = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]], done = false;
    function push(k, f){ var i = H.length; H.push([f, k]); while (i){ var p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; var q = H[p]; H[p] = H[i]; H[i] = q; i = p; } }
    function pop(){ var o = H[0], l = H.pop(); if (H.length){ H[0] = l; var i = 0; for (;;){ var c = i * 2 + 1, m = i; if (c < H.length && H[c][0] < H[m][0]) m = c; if (c + 1 < H.length && H[c + 1][0] < H[m][0]) m = c + 1; if (m === i) break; var q = H[m]; H[m] = H[i]; H[i] = q; i = m; } } return o; }
    function est(k){ var x = Math.abs(k % nx - tx), z = Math.abs(Math.floor(k / nx) - tz); return Math.max(x, z) + 0.414 * Math.min(x, z); }
    cost[s] = 0; from[s] = -1; stamp[s] = run; push(s, est(s));
    while (H.length){ var e = pop(), k = e[1]; if (k === t){ done = true; break; } if (e[0] > cost[k] + est(k) + 1e-3) continue; var i = k % nx, j = (k - i) / nx;
      for (var q = 0; q < 8; q++){ var a1 = i + D[q][0], b1 = j + D[q][1], n = b1 * nx + a1; if (a1 < 0 || b1 < 0 || a1 >= nx || b1 >= nz || !G[n]) continue; if (q > 3 && (!G[j * nx + a1] || !G[b1 * nx + i])) continue; var g = cost[k] + D[q][2]; if (stamp[n] === run && cost[n] <= g) continue; stamp[n] = run; cost[n] = g; from[n] = k; push(n, g + est(n)); } }
    if (!done) return null; var P = [], o = [], c = a; for (k = t; k !== -1; k = from[k]) P.push({ x: px(k), z: pz(k) }); P.reverse(); if (free(b.x, b.z)) P.push(b);
    for (i = 0; i < P.length;){ var f = i; for (j = P.length - 1; j > i; j--) if (los(c, P[j])){ f = j; break; } o.push(P[f]); c = P[f]; i = f + 1; } return o;
  }
  function route(fx, fz, tx, tz, inner){   // 시작이나 끝이 판 밖일 때만 부른다
    if (!build()) return null; var a = { x: fx, z: fz }, b = snap(tx, tz), t = { x: tx, z: tz }, goIn = !is(tx, tz) && C.fenced(tx, tz), out = [];
    if (!is(fx, fz) && !free(fx, fz)){ if (!gate) return null; out = inner(fx, fz, gate.x, gate.z) || []; a = gate; }
    if (goIn){ if (!gate) return null; var p = path(a, gate); return p ? out.concat(p, inner(gate.x, gate.z, t.x, t.z) || []) : null; }
    if (!b) return null; var r = path(a, { x: b.x, z: b.z }); return r ? out.concat(r) : null;
  }
  function hold(ox, oz, x, z){   // 한 걸음: 판 밖에서는 격자가 허락하는 곳까지만 (막히면 미끄러진다)
    if (!is(x, z) || ok(x, z)) return [x, z]; if (G && !is(ox, oz) === false && !free(ox, oz)){ var k = near(ox, oz, 12); if (k >= 0) return [ox + (px(k) - ox) * 0.2, oz + (pz(k) - oz) * 0.2]; }
    if (!is(x, oz) || ok(x, oz)) return [x, oz]; if (!is(ox, z) || ok(ox, z)) return [ox, z]; return is(ox, oz) ? [ox, oz] : [Math.max(-BX, Math.min(BX, ox)), Math.max(-BZ, Math.min(BZ, oz))];
  }
  window.V4OUT = { init: function(c){ C = c; G = null; }, is: is, ok: ok, snap: snap, route: route, hold: hold, reset: function(){ G = null; }, debug: function(){ build(); return { g: G, nx: nx, nz: nz, x0: X0, z0: Z0, cell: CELL, gate: gate }; } };
})();
