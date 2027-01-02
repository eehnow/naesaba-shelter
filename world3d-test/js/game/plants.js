/* world3d · js/game/plants.js — 식물·자연물
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
'use strict';
  function v35PlantLabel(key){ return PLANT_LABEL[key] || key; }
  function v35LoadPlant(key, cb){
    if (PLANTS.tpl[key]){ cb(PLANTS.tpl[key]); return; }
    if (PLANTS.loading[key]){ PLANTS.loading[key].push(cb); return; }
    PLANTS.loading[key] = [cb];
    loadGLB('assets/plants/' + key + '.glb').then(function(g){
      PLANTS.tpl[key] = g;
      (PLANTS.loading[key] || []).forEach(function(f){ try { f(g); } catch (e) {} });
      delete PLANTS.loading[key];
    }, function(){ delete PLANTS.loading[key]; });
  }
  function v35PickSpecies(slot){
    var flowerBed = slot && slot.bed && slot.bed.kind === 'flower';
    var r = Math.random();
    if (flowerBed){
      if (r < 0.08) return ['flower_freesia', 'flower_peony'][(Math.random() * 2) | 0];
      return ['flower_cosmos', 'flower_lavender'][(Math.random() * 2) | 0];
    }
    if (r < 0.07) return PLANT_SETS.rare[(Math.random() * PLANT_SETS.rare.length) | 0];
    if (r < 0.07 + 0.11) return ['tree_magnolia', 'tree_maple'][(Math.random() * 2) | 0];
    var crops = ['crop_cabbage', 'crop_carrot', 'crop_cherry_tomato', 'crop_rice', 'crop_strawberry', 'crop_sweet_potato'];
    return crops[(Math.random() * crops.length) | 0];
  }
  function v36PlantTpl(key, gltf){
    if (V36PLANTGEO[key]) return V36PLANTGEO[key];
    var src = null; gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse(function(o){ if (!src && o.isMesh && o.geometry) src = o; });
    if (!src) return null;
    var g0 = src.geometry, geo = new THREE.BufferGeometry();
    // v3.7: KHR_mesh_quantization(정규화 Int16) 정점은 applyMatrix4 가 정수 배열에 덮어써 깨짐 → Float32 로 풀어서 베이킹
    ['position', 'normal', 'uv'].forEach(function(nm){
      var a = g0.attributes[nm]; if (!a) return;
      var n = a.count, is = a.itemSize, arr = new Float32Array(n * is);
      for (var i = 0; i < n; i++){ arr[i * is] = a.getX(i); if (is > 1) arr[i * is + 1] = a.getY(i); if (is > 2) arr[i * is + 2] = a.getZ(i); }
      geo.setAttribute(nm, new THREE.BufferAttribute(arr, is));
    });
    if (g0.index) geo.setIndex(new THREE.BufferAttribute(g0.index.array.slice(0), 1));
    geo.applyMatrix4(src.matrixWorld);   // 노드 변환(0.5 스케일·중심 이동) 베이킹
    geo.computeBoundingBox();
    var bb = geo.boundingBox; var sx = bb.max.x - bb.min.x, sy = bb.max.y - bb.min.y, sz = bb.max.z - bb.min.z;
    geo.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
    geo.computeBoundingBox();
    var mat = src.material.clone ? src.material.clone() : src.material;
    var t = { geo: geo, mat: mat, sx: Math.max(0.001, sx), sy: Math.max(0.001, sy), sz: Math.max(0.001, sz) };
    V36PLANTGEO[key] = t;
    return t;
  }
  /* 2026-12-30: 심는 자리는 밭의 진짜 모양을 따른다 — 칸 도면 ∩ 둥근 밭 테두리(FIELD_BLOCKS) − 흙길.
     온전한 네모 밭은 예전 바둑판 그대로, 좁거나 비스듬한 밭은 안에 드는 만큼만 심고 세 포기도 안 들면 크기를 줄인다. 어떤 밭에나 무엇이든 심는다. */
  function v4BedShape(bed, poly){   // 밭을 만들 때 한 번: 화단 좌표(u, v)로 옮긴 외곽선 + 심을 한가운데
    var a = deg(bed.rot), ca = Math.cos(a), sa = Math.sin(a), hw = bed.w / 2, hd = bed.d / 2;
    var loc = function(p){ var x = wx(p[0]) - bed.center[0], z = wz(p[1]) - bed.center[1]; return [x * ca + z * sa, -x * sa + z * ca]; };
    var A = 0, me = poly.map(loc);
    me.forEach(function(p, i){ var q = me[(i + 1) % me.length]; A += p[0] * q[1] - q[0] * p[1]; });
    bed.shape = { inside: [me].concat((bed.whole ? [] : FIELD_BLOCKS[bed.garden] || []).map(function(r){ return r.map(loc); })), road: DIRT_ROADS.map(loc), fill: Math.min(1, Math.abs(A) / 2 / 6.25) };
    var c = { u: 0, v: 0 }, r0 = v4BedRoom(bed, 0, 0), top = r0, best = r0;
    for (var i = -8; i <= 8; i++) for (var j = -8; j <= 8; j++){
      var u = hw * i / 9, v = hd * j / 9, r = v4BedRoom(bed, u, v), sc = r - 0.2 * Math.hypot(u, v);
      if (r > 0 && sc > best){ best = sc; top = r; c = { u: u, v: v }; }
    }
    return r0 >= top * 0.85 ? { u: 0, v: 0 } : c;
  }
  function v4BedRoom(bed, u, v){   // 그 자리에서 밭 가장자리까지 남은 거리 (밖이면 -1)
    var S0 = bed.shape, d = 1e9;
    var edge = function(poly){
      for (var i = 0, n = poly.length; i < n; i++){
        var p = poly[i], q = poly[(i + 1) % n], ex = q[0] - p[0], ey = q[1] - p[1];
        var t = Math.max(0, Math.min(1, ((u - p[0]) * ex + (v - p[1]) * ey) / (ex * ex + ey * ey || 1)));
        d = Math.min(d, Math.hypot(p[0] + ex * t - u, p[1] + ey * t - v));
      }
    };
    for (var k = 0; k < S0.inside.length; k++){ if (!pipW(u, v, S0.inside[k])) return -1; edge(S0.inside[k]); }
    if (pipW(u, v, S0.road)) return -1;
    edge(S0.road);
    return d;
  }
  function v4PlantSpots(slot, cell, N, half){   // → { step, at: [[칸 중심에서 u, v]…] } · half(step) = 그 간격일 때 식물 반지름
    var bed = slot.bed, step = cell / N, at = [], h = (N - 1) / 2, max = N * N, i, j;
    if (!bed.shape){ for (i = 0; i < N; i++) for (j = 0; j < N; j++) at.push([(i - h) * step, (j - h) * step]); return { step: step, at: at }; }
    var want = Math.max(Math.min(max, 3), Math.round(max * bed.shape.fill * 0.8)), ph = N % 2 ? 0 : 0.5, best = null;
    for (var tr = 0; tr < 24; tr++, step *= 0.9){
      var need = half(step) * 0.9, n = Math.ceil(Math.max(bed.w, bed.d) / step);
      for (var k = 0; k < (max > 1 ? 4 : 1); k++){   // 바둑판을 반 칸씩 옮겨 가며 가장 많이 들어가는 쪽 (처음 것 = 예전 자리)
        var pu = k & 1 ? 0.5 - ph : ph, pv = k & 2 ? 0.5 - ph : ph, got = [];
        for (i = -n; i <= n; i++) for (j = -n; j <= n; j++){
          var u = (i + pu) * step, v = (j + pv) * step;
          if (Math.abs(slot.u + u) < bed.w / 2 && Math.abs(slot.v + v) < bed.d / 2 && v4BedRoom(bed, slot.u + u, slot.v + v) >= need) got.push([u, v]);
        }
        if (!best || got.length > best.at.length){
          got.sort(function(p, q){ return Math.max(Math.abs(p[0]), Math.abs(p[1])) - Math.max(Math.abs(q[0]), Math.abs(q[1])); });
          best = { step: step, at: got.slice(0, max) };
        }
        if (best.at.length >= max) return best;
      }
      if (best.at.length >= want) break;
    }
    if (!best.at.length) return { step: step, at: [[0, 0]] };
    var base = bed.shape.fill < 0.6 ? best.at.slice(0, want) : best.at, st = best.step / 6, top = -1e9;   // 덜 심은 밭은 무리째 조금씩 옮겨 가장자리에서 가장 멀고 가운데에 가까운 곳으로
    for (i = -3; i <= 3; i++) for (j = -3; j <= 3; j++){
      var mu = 0, mv = 0, room = 1e9, to = base.map(function(p){ var q = [p[0] + i * st, p[1] + j * st]; mu += q[0] / base.length; mv += q[1] / base.length; return q; });
      for (k = 0; k < to.length && room >= 0; k++) room = Math.min(room, v4BedRoom(bed, slot.u + to[k][0], slot.v + to[k][1]));
      var sc = room - 0.3 * Math.hypot(mu, mv);
      if (room >= half(best.step) * 0.9 && sc > top){ top = sc; best.at = to; }
    }
    return best;
  }
  function v35SetSlotPlant(slot, stage){
    if (stage < 3) slot.species = null;
    var key;
    var isTreeSp = slot.species && /^(ult_)?tree_/.test(slot.species);
    if (stage === 1) key = 'stage_1_sprout';
    else if (stage === 2) key = 'stage_2_leaves';
    else if (stage === 3) key = isTreeSp ? 'stage_3_sapling' : 'stage_3_bud';
    else { if (!slot.species){ slot.species = (slot.rec && (slot.rec.sp || slot.rec.lsp)) || v35PickSpecies(slot); if (slot.rec) slot.rec.sp = slot.species; } key = slot.species; }
    var seq = slot.seq, day = slot.day || (stage === 1 ? 1 : stage === 2 ? 2 : stage === 3 ? 3 : 7);
    var place = function(gltf){
      if (slot.stage !== stage || slot.seq !== seq || slot.mesh) return;   // 9차 ④: 이미 그려졌으면 재시도분은 버림 (중복 0)
      try {
        var tp = v36PlantTpl(key, gltf); if (!tp) return;
        var tris0 = tp.tris0 || (tp.tris0 = (tp.geo.index ? tp.geo.index.count : tp.geo.attributes.position.count) / 3); tp.key = key; window.V4PLOD.prep(key, tp);   // 줄 수는 원래 모델 무게로 정해 예전과 같게
        var isTree = /^(ult_)?tree_/.test(key), isUlt = key.indexOf('ult_') === 0;
        var isFlower = /^flower_/.test(key);
        var isBed = slot.bed.kind === 'flower';
        var cell = isBed ? Math.min((slot.bed.w - 0.34) / 6 * 1.32, slot.bed.d * 0.60) : 2.5 * 0.84;   // 화단은 격자 한 칸을 통째로 채우고, 논밭은 온전한 한 칸(2.5 wu) 기준
        cell = Math.max(0.26, cell);
        /* 배치 밀도(피클 요청): 나무·전설 1포기, 꽃 3×3(9포기), 일반 작물·딸기·새싹 2×2(4포기) — 폰 발열·가독성 */
        var N;
        if (isTree || isUlt) N = 1;
        else if (isFlower) N = 3;
        else N = 2;
        // v3.7 (#46/#61): 모델 삼각형 예산 — 슬롯당 최대 ~20만 tris (stage_3_bud 145k·밥 46k 같은 무거운 모델은 N 자동 축소)
        var budget = stage === 3 ? 170000 : 200000;
        var maxN = Math.max(1, Math.floor(Math.sqrt(Math.max(1, Math.floor(budget / Math.max(1, tris0))))));
        if (V36GRID_KEEP[key]) maxN = Math.min(maxN, V36GRID_KEEP[key]);
        if (N > maxN) N = maxN;
        if (isBed && key === 'stage_3_bud') N = 1;   // 작은 화단 칸(한 화단 12칸)은 봉오리 하나씩 — 가볍게
        var maxH = isBed ? (stage >= 4 ? 0.42 : 0.28) : (stage >= 4 ? (isUlt ? 1.35 : 0.98) : 0.40), wide = Math.max(tp.sx, tp.sz);
        var th = isTree && stage >= 4 ? (isUlt ? 2.2 : 1.35) + (v35Hash(slot.id) % 40) / 100 : 0;   // 나무 1.35~1.75 · 전설 2.2~2.6 wu (좁은 밭이면 그만큼 작게)
        var scOf = function(step){ return th ? th / tp.sy * step / cell : Math.min(step * 1.14 / wide, maxH / tp.sy); };
        var fit = v4PlantSpots(slot, cell, N, function(step){ return scOf(step) * wide / 2; });
        var count = fit.at.length;
        var inst = new THREE.InstancedMesh(window.V4PLOD.near(tp), tp.mat, count);
        inst.castShadow = false; inst.receiveShadow = false; inst.frustumCulled = false;
        var scFit = scOf(fit.step);
        if (stage === 4 && day === 6) scFit *= 0.82;   // 6일차: 덜 여문 모습
        var m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
        var baseRot = (v35Hash(slot.id + key) % 360) * Math.PI / 180;
        for (var idx = 0; idx < count; idx++){
          var ox = fit.at[idx][0], oz = fit.at[idx][1], ix = Math.round(ox / fit.step + (N - 1) / 2), iz = Math.round(oz / fit.step + (N - 1) / 2);
          if (count > 1){ ox += ((v35Hash(slot.id + 'x' + ix + iz) % 9) - 4) * 0.006; oz += ((v35Hash(slot.id + 'z' + ix + iz) % 9) - 4) * 0.006; }
          var ry = baseRot + ((v35Hash(slot.id + ':' + ix + ':' + iz) % 50) - 25) * Math.PI / 180;
          q.setFromAxisAngle(up, ry);
          pos.set(ox, 0, oz); scl.setScalar(scFit);
          m4.compose(pos, q, scl);
          inst.setMatrixAt(idx, m4);
        }
        inst.instanceMatrix.needsUpdate = true;
        var inner = new THREE.Group(); inner.add(inst);
        inner.rotation.y = -deg(slot.bed.rot || 0);   // v3.8 (#72): 화단·논밭 로컬 가로·세로 축에 100% 직각 바둑판 정렬
        inner.userData.wind = 1; inner.userData.v36day = day; inner.userData.lod = { key: key, tp: tp, inst: inst };
        slot.anchor.add(inner); slot.mesh = inner;
        inner.scale.setScalar(0.10);
        P2.fx.push({ obj: inner, t: 0, dur: 0.42, from: 0.10, to: 1, kind: 'scale' });
      } catch (ePl) {}
    };
    v35LoadPlant(key, place);
  }
  function v35Harvest(slot){
    // 전설 씨앗 0.05% (천장 없음) → 전설 식물은 운동장에 영구 보존 + 운영자 길게 눌러 이동
    if (Math.random() < LEGEND_SEED_P){
      var key = PLANT_SETS.ult[(Math.random() * PLANT_SETS.ult.length) | 0];
      var spot = v35FreeLegendSpot(slot);
      v35AddLegend(key, spot.x, spot.z, (Math.random() * 360) | 0);
      netAward(1, 0);
      ST.data.legend = (ST.data.legend || 0) + 1; stSave();
      showBubble('human', '전설이다!!', 2600, 'happy');
      toast('전설의 식물 「' + v35PlantLabel(key) + '」! ' + LEGEND_DESC);
      return true;
    }
    if (Math.random() < LEGEND_MUT_P && slot.mesh){
      toast('전설 변이! 황금빛 작물이 피어났어요');
      slot.mesh.traverse(function(o){ if (o.isMesh && o.material && o.material.color){ o.material = o.material.clone(); o.material.color.set('#ffd34d'); o.material.emissive = new THREE.Color('#ffb300'); o.material.emissiveIntensity = 0.35; } });
      return true;
    }
    return false;
  }
  function v35FreeLegendSpot(slot){
    // 밭 앞쪽(운동장 쪽) 빈 자리 — 슬롯에서 남쪽으로 0.55 wu
    var a = deg(slot.bed.rot || 0);
    var Vx = -Math.sin(a), Vz = Math.cos(a);
    var x = slot.x + Vx * 0.55, z = slot.z + Vz * 0.55;
    var si = NAV.ready ? navNearestFree(x, z, 24, true) : -1;
    if (si >= 0){ var c = navCellXZ(si); x = c.x; z = c.z; }
    return { x: x, z: z };
  }
  function v35AddLegend(key, x, z, rotDeg, silent){
    var idx = PLANTS.legends.length;
    var g = new THREE.Group(); g.position.set(x, 0.03, z); g.rotation.y = deg(rotDeg || 0);
    S.scene.add(g);
    var rec = { idx: idx, key: key, x: x, z: z, rotDeg: rotDeg || 0, group: g, mesh: null, hit: null };
    PLANTS.legends.push(rec);
    var place = function(gltf){
      var m = gltf.scene.clone(true);
      m.traverse(function(o){ if (o.isMesh){ o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; if (o.material){ o.material = o.material.clone(); if (o.material.emissive) { o.material.emissive = new THREE.Color('#ffe08a'); o.material.emissiveIntensity = 0.22; } } } });
      var box = new THREE.Box3().setFromObject(m); var sz = box.getSize(new THREE.Vector3());
      var wrap = new THREE.Group(); wrap.add(m);
      m.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
      var target = key.indexOf('tree_') === 0 ? 1.15 : 0.72;
      wrap.scale.setScalar(target / Math.max(sz.x, sz.y, sz.z, 0.001));
      wrap.userData.wind = 1;
      g.add(wrap); rec.mesh = wrap; rec.h = target;
      // 반짝임 링
      var ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.012, 6, 20), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.75, depthWrite: false }));
      ring.rotation.x = Math.PI / 2; ring.position.y = 0.03; g.add(ring); rec.ring = ring;
      // 운영자 길게 눌러 이동 — OP 히트박스(실제 GLB 전체 Box3 +10%) · v3.7 (#49/#58)
      if (P2.hitMat){
        var bh = v36BoxHit('lg_' + idx, g, rec.rotDeg);
        var hit = bh.hit;
        hit.userData.pick = { type: 'legend', ref: rec };
        rec.hit = hit; rec.hitH = bh.h;
        OP.props['lg_' + idx] = { key: 'lg_' + idx, mesh: g, x: rec.x, z: rec.z, rotDeg: rec.rotDeg, hit: hit, hitH: bh.h, hitGroup: bh.group, legend: true, adminOnly: true };
        if (OP_PROPS.indexOf('lg_' + idx) < 0) OP_PROPS.push('lg_' + idx);
        P2.pick.push(hit);
        rebuildPropColliders();
      }
    };
    v35LoadPlant(key, place);
    ST.data.legends = PLANTS.legends.map(function(r){ return { k: r.key, x: +r.x.toFixed(3), z: +r.z.toFixed(3), rot: Math.round(r.rotDeg) }; });
    if (!silent) stSave();
    return rec;
  }
  function v35RestoreLegends(){
    if (!ST.data) return;
    var arr = ST.data.legends || [];
    arr.forEach(function(rec, i){
      if (!rec || !rec.k || PLANTS.legends.length > i && PLANTS.legends[i] && PLANTS.legends[i].key === rec.k) return;
      v35AddLegend(rec.k, rec.x, rec.z, rec.rot, true);
    });
  }
  function v35LegendUpdate(now){
    if (!PLANTS.legends.length) return;
    var t = now / 1000;
    PLANTS.legends.forEach(function(rec, i){
      if (rec.ring){ rec.ring.rotation.z = t * 0.6 + i; rec.ring.scale.setScalar(1 + Math.sin(t * 2 + i) * 0.06); }
    });
  }
  function v35PickLegend(rec){
    if (!rec) return false;
    toast('전설 「' + v35PlantLabel(rec.key) + '」 — ' + LEGEND_DESC);
    showBubble('human', '전설이야', 2200, 'happy');
    return true;
  }
  function v4FlowerBag(){
    try { if (!ST.data) stLoadLocal(); if (!ST.data.gardenBag || typeof ST.data.gardenBag !== 'object') ST.data.gardenBag = {}; return ST.data.gardenBag; } catch (e) { return {}; }
  }
  function v4FlowerPlaced(){
    try { if (!ST.data) stLoadLocal(); if (!Array.isArray(ST.data.gardenPlaced)) ST.data.gardenPlaced = []; return ST.data.gardenPlaced; } catch (e) { return []; }
  }
  function v4FlowerIsFlower(sp){ return typeof sp === 'string' && sp.indexOf('flower_') === 0; }
  function v4FlowerAdd(sp){
    if (!v4FlowerIsFlower(sp)) return false;
    var bag = v4FlowerBag(); bag[sp] = (bag[sp] || 0) + 1;
    try { stSave(); } catch (e) {}
    return true;
  }
  function v4FlowerNextSpot(idx){
    var beds = (typeof P2 !== 'undefined' && P2.beds) ? P2.beds.filter(function(b){ return b.garden === 'F'; }) : [];
    if (!beds.length) return null;
    var nb = beds.length, bi = idx % nb, ring = Math.floor(idx / nb);
    var b = beds[bi], a = ring * 2.399963 + bi * 0.7 + 0.4;
    var rx = Math.max(b.w, b.d) / 2 + 0.24 + (ring % 3) * 0.11, rz = b.d / 2 + 0.32 + (ring % 3) * 0.11;
    var x = b.center[0] + Math.cos(a) * rx, z = b.center[1] + Math.sin(a) * rz;
    if (NAV.ready){ var si = navNearestFree(x, z, 18, false); if (si >= 0){ var c = navCellXZ(si); x = c.x; z = c.z; } }
    return { x: Math.round(x * 1000) / 1000, z: Math.round(z * 1000) / 1000 };
  }
  function v4FlowerMesh(rec, idx){
    var g = new THREE.Group();
    g.position.set(rec.x, 0.03, rec.z); g.rotation.y = deg(rec.rot || 0);
    S.scene.add(g);
    var rt = { group: g, mesh: null, sp: rec.sp };
    V4FLW.rt[idx] = rt;
    v35LoadPlant(rec.sp, function(gltf){
      try {
        if (!g.parent) return;
        var tp = v36PlantTpl(rec.sp, gltf); if (!tp) return;
        var m = new THREE.Mesh(tp.geo, tp.mat.clone ? tp.mat.clone() : tp.mat);   // 지오메트리 공유 · 메시 1개
        m.castShadow = false; m.receiveShadow = false;
        m.scale.setScalar(0.36 / Math.max(tp.sx, tp.sy, tp.sz, 0.001));
        m.userData.wind = 1;
        g.add(m); rt.mesh = m;
      } catch (e) {}
    });
    return g;
  }
  function v4FlowerPlace(sp){
    if (!v4FlowerIsFlower(sp)) return { ok: false, reason: 'sp' };
    var bag = v4FlowerBag(); if (!(bag[sp] > 0)) return { ok: false, reason: 'empty' };
    var placed = v4FlowerPlaced();
    if (placed.length >= V4FLW.MAX) return { ok: false, reason: 'cap', n: placed.length };
    var spot = v4FlowerNextSpot(placed.length);
    if (!spot) return { ok: false, reason: 'nobed' };
    bag[sp] = bag[sp] - 1; if (!bag[sp]) delete bag[sp];
    var rec = { sp: sp, x: spot.x, z: spot.z, rot: Math.round((placed.length * 137.5) % 360) };
    placed.push(rec);
    try { stSave(); } catch (e) {}
    v4FlowerMesh(rec, placed.length - 1);
    return { ok: true, n: placed.length, rec: { sp: rec.sp, x: rec.x, z: rec.z, rot: rec.rot } };
  }
  function v4FlowerClear(){
    for (var i = 0; i < V4FLW.rt.length; i++){
      var rt = V4FLW.rt[i]; if (rt && rt.group && rt.group.parent) rt.group.parent.remove(rt.group);
    }
    V4FLW.rt = [];
    var placed = v4FlowerPlaced(), bag = v4FlowerBag();
    for (var j = 0; j < placed.length; j++){ var sp = placed[j] && placed[j].sp; if (sp) bag[sp] = (bag[sp] || 0) + 1; }
    placed.length = 0;
    try { stSave(); } catch (e) {}
    return true;
  }
  function v4FlowersRestore(){
    var placed = v4FlowerPlaced(); V4FLW.rt = [];
    if (!placed.length) return;
    if (placed.length > V4FLW.MAX) placed.length = V4FLW.MAX;
    for (var i = 0; i < placed.length; i++){
      var r0 = placed[i]; if (!r0 || !r0.sp) continue;
      v4FlowerMesh(r0, i);
    }
  }
  function v4FlowerCounts(){
    var bag = v4FlowerBag(), out = [];
    ['flower_cosmos', 'flower_lavender', 'flower_freesia', 'flower_peony'].forEach(function(sp){
      out.push({ sp: sp, name: v35PlantLabel(sp), n: bag[sp] || 0 });
    });
    return { bag: out, placed: v4FlowerPlaced().length, max: V4FLW.MAX };
  }
  function v4ThinN(size){ return Math.max(9, Math.round(size / (V4Q.tier === 'low' ? 0.03 : 0.018))); }   // 놓이는 크기(wu)에 맞춘 촘촘함 — 폰 화면에서 1~2점 크기의 삼각형은 솎는다
  function v4NatBeltSetup(){
    var by = {};
    V4NATBELT.forEach(function(e){
      if (!v37GroundOK(e.x, e.z, false, true) || (FENCE_POLY && pipW(e.x, e.z, FENCE_POLY))) return;
      (by[e.t] = by[e.t] || []).push(e);
    });
    Object.keys(by).forEach(function(key){
      v35LoadFile('assets/nature3/' + key + '.glb', function(g){
        var tp = v36PlantTpl('belt_' + key, g); if (!tp) return;
        window.V4BATCH.thin(tp.geo, v4ThinN(0.32));
        var L0 = by[key], inst = new THREE.InstancedMesh(tp.geo, tp.mat, L0.length), o = new THREE.Object3D();
        L0.forEach(function(e, i){
          o.position.set(e.x, 0.03, e.z); o.rotation.y = deg(e.r); o.scale.setScalar(e.s / Math.max(tp.sx, tp.sy, tp.sz)); o.updateMatrix();
          inst.setMatrixAt(i, o.matrix);
        });
        inst.instanceMatrix.needsUpdate = true;
        inst.castShadow = false; inst.receiveShadow = false; inst.frustumCulled = false;
        inst.name = 'natbelt_' + key; inst.userData.wind = 1;   // v36WindScan 이 InstancedMesh 도 지원 → 바람에 살랑
        S.scene.add(inst); V4NATB.push({ key: key, mesh: inst }); v4WeedDecoBelt(L0, inst, tp);
      });
    });
  }
  function v35SetupNature(){
    if (NATURE.ready || !S.ready) return;
    NATURE.ready = true;
    var putNature = function(gltf, x, z, scale, rot, y, noShadow, windKind, opKey){
      var m = gltf.scene.clone(true);
      m.traverse(function(o){ if (o.isMesh){ o.castShadow = false; o.receiveShadow = false; o.frustumCulled = true; if (noShadow){ o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.8; o.material.depthWrite = false; } } });
      var box = new THREE.Box3().setFromObject(m); var sz = box.getSize(new THREE.Vector3());
      var wrap = new THREE.Group(); wrap.add(m);
      m.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
      wrap.scale.setScalar(scale / Math.max(sz.x, sz.y, sz.z, 0.001));
      wrap.position.set(x, y || 0.03, z); wrap.rotation.y = deg(rot || 0);
      if (!(gltf.animations || []).length) m.traverse(function(q){ if (q.isMesh && !q.isSkinnedMesh) window.V4BATCH.thin(q.geometry, v4ThinN(scale)); });
      if (windKind) wrap.userData.wind = 1;   // v3.6 (#39): 바람에 살랑이는 풀·들꽃·억새·갈대
      S.scene.add(wrap);
      // v3.7 (#49): 운영자(admin) 0.5초 롱프레스 자연물·나무·풀·꽃 이동 — OP 목록 등록
      if (opKey){ try { v36OpRegister(opKey, wrap, rot || 0, { adminOnly: true }); } catch (eOp) {} }
      return { wrap: wrap, gltf: gltf };
    };
    // v3.7 (#50): 구버전 코드 도형 자연물(코드 shape nature3d — 둥근 진흙 위 풀 묶음·참새·개구리·들쥐·조약돌·바위·그루터기 등) 전면 삭제 → TRELLIS.2 클레이(자연물 12·초록 풀 8·생물 5)만 표시
    // v3.6 (#28): 떠다니는 구름(원형 동그라미) 전면 삭제 — 보호소 위 통과 금지
    // 나비 4 (파랑·흰·노랑) — 코드 모션 유지
    [['butterfly_blue', 2.4, -2.2], ['butterfly_white', 4.8, 0.4], ['butterfly_yellow', 0.6, 1.4], ['butterfly_blue', -1.6, -1.0]].forEach(function(b, i){
      v35LoadFile('assets/nature/' + b[0] + '.glb', function(g){
        var o = putNature(g, b[1], b[2], 0.22, 0, 0.5);
        var mixer = new THREE.AnimationMixer(o.wrap);
        (g.animations || []).forEach(function(c){ mixer.clipAction(c).play(); });
        o.wrap.visible = window.V4SEASON.now() !== 'winter';
        NATURE.butterflies.push({ obj: o.wrap, home: { x: b[1], z: b[2] }, ph: i * 1.7, mixer: mixer, sp: 0.55 + i * 0.08 });
      });
    });
    // 밤 반딧불이 7
    [[-6.0, 0.55, -2.2], [-5.2, 0.62, -1.1], [5.6, 0.55, -2.6], [6.5, 0.64, -3.2], [0.6, 0.58, -3.7], [-3.6, 0.54, 3.4], [2.9, 0.62, 4.2]].forEach(function(p, i){
      v35LoadFile('assets/nature/firefly_orb.glb', function(g){
        var o = putNature(g, p[0], p[2], 0.11, 0, p[1]);
        o.wrap.traverse(function(n){ if (n.isMesh && n.material){ n.material.emissive = new THREE.Color('#ffe76a'); n.material.emissiveIntensity = 2.4; n.material.color = new THREE.Color('#fff3a8'); } });
        o.wrap.visible = false;
        NATURE.fireflies.push({ obj: o.wrap, base: { x: p[0], y: p[1], z: p[2] }, ph: i * 1.3 });
      });
    });
    // v3.7 (#50): 옛 코드 도형 가장자리 풀·들꽃·조약돌·바위·그루터기(assets/nature edge) 전면 삭제 — TRELLIS.2 nature3만 사용
    // v3.6: 새 자연물 12 + 초록풀 8 (assets/nature3) — 가장자리/울타리 밖 배치 (우리·흙길·밭 침범 0)
    // v3.8 (#73/#74/#75): 월드 경계·밭·봉성포천·견사 내부 위 0개 — 큰 나무는 울타리 바깥 초록 풀밭 테두리만, 작은 풀·꽃은 내부 가장자리/바깥 테두리
    var n3 = [
      ['nat_broadleaf_tree', 8.5, 0.3, 1.9, 20], ['nat_broadleaf_tree', 5.3, -9.5, 1.8, 140],
      ['nat_pine_tree', -7.4, -9.4, 1.7, 0], ['nat_pine_tree', 0.8, -9.2, 1.7, 90],
      ['nat_willow_tree', -9.5, -10.1, 1.8, 40],
      ['nat_hydrangea_bush', -8.6, -5.4, 0.85, 30], ['nat_lavender_wild', -5.1, -5.6, 0.5, 0],
      ['nat_reed_bush', -5.8, -8.9, 0.95, 0], ['nat_clover_daisy', 9.6, -2.4, 0.55, 0],
      ['nat_fallen_log', 7.7, -4.8, 0.7, 70], ['nat_moss_rock', -11.0, -9.2, 0.55, 20],
      ['nat_tree_stump', 8.2, -6.7, 0.55, 0], ['nat_river_pebbles', 2.7, -4.3, 0.55, 0],
      ['nat_wild_mushrooms', 11.5, -6.2, 0.35, 0], ['nat_clover_patch', -1.5, -9.1, 0.5, 0],
      ['nat_foxtail_grass', -8.9, -2.7, 0.6, 0], ['nat_green_shrub', 5.3, 1.8, 0.6, 0],
      ['nat_pampas_low', -8.3, -1.4, 0.7, 0], ['nat_short_grass_tuft', 7.3, -2.0, 0.3, 0],
      ['nat_tall_weed', -4.8, 1.0, 0.5, 0]
    ];
    n3.forEach(function(e, ni){
      if (e[0] === 'nat_wild_mushrooms' && typeof v37RandomGroundPoint === 'function'){ var mp = v37RandomGroundPoint(true); if (mp){ e[1] = mp.x; e[2] = mp.z; } }   // 2027-01-02: 버섯 자리 고정 → 불러올 때마다 랜덤
      if (typeof v37GroundOK === 'function' && !v37GroundOK(e[1], e[2], /^nat_(broadleaf|pine|willow)_tree/.test(e[0]), false)) return;   // v3.8 (#73~#75): 경계·밭·물가·내부 나무 전수 필터
      var wk = /^nat_(clover_patch|foxtail_grass|green_shrub|pampas_low|short_grass_tuft|small_weed|tall_weed)/.test(e[0]);
      v35LoadFile('assets/nature3/' + e[0] + '.glb', function(g){
        var o = putNature(g, e[1], e[2], e[3], e[4], 0.03, false, wk, 'nat3_' + ni + '_' + e[0]);
        if (wk) (NATURE.grass || (NATURE.grass = [])).push(o.wrap);
        if (/_(broadleaf|willow)_tree/.test(e[0])) window.V4SEASON.leafTree(o.wrap, o.wrap.children[0], new THREE.Box3().setFromObject(o.wrap).getSize(new THREE.Vector3()).y / o.wrap.scale.y);
        if (/_(broadleaf_tree|willow_tree|hydrangea_bush|lavender_wild|reed_bush|clover_daisy|moss_rock)/.test(e[0])) o.wrap.traverse(function(q){ if (q.isMesh) window.V4SEASON.patch(q.material); });
      });
    });
    // v3.7 (#62): 청둥오리·흰뺨검둥오리 — 땅 위 ❌ → 봉성포천 물 위에 동동 떠서 천천히 유영 + 잔물결
    // v3.8 (#103): 참새·들쥐는 V37CRIT 에서 운동장·풀밭 전역 랜덤 이동(+잡기) · 여기엔 개구리·오리만
    var crit = [['nat_tree_frog', 4.4, 2.3, 0.13, 'frog'], ['nat_mallard_duck', -0.3, -7.5, 0.30, 'swim'], ['nat_spot_billed_duck', 5.5, -7.25, 0.30, 'swim']];
    crit.forEach(function(c, i){
      v35LoadFile('assets/nature3/' + c[0] + '.glb', function(g){
        var o = putNature(g, c[1], c[2], c[3], 0, c[4] === 'swim' ? 0.052 : 0.03);
        var rec = { obj: o.wrap, kind: c[4], home: { x: c[1], z: c[2] }, ph: i * 1.37, r: c[4] === 'swim' ? 0.95 : 0.30, s: o.wrap.scale.x };
        if (c[4] === 'swim'){
          rec.ripples = [];
          for (var ri = 0; ri < 2; ri++){
            var rp = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.16, 24), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.0, depthWrite: false }));
            rp.rotation.x = -Math.PI / 2; rp.position.set(c[1], 0.028 + ri * 0.001, c[2]); rp.renderOrder = 2; rp.visible = false;
            S.scene.add(rp); rec.ripples.push(rp);
          }
        }
        if (rec.kind === 'frog') rec.obj.visible = window.V4SEASON.now() !== 'winter';
        NATURE.critters.push(rec);
      });
    });
    // v3.7: 바깥 가장자리로만 아주 옅게 스치는 부드러운 구름 그림자 (opacity 0.10 · 중앙 시야 방해 0%)
    (function(){
      try {
        var cv = document.createElement('canvas'); cv.width = cv.height = 256;
        var g2 = cv.getContext('2d'); var gr = g2.createRadialGradient(128, 128, 10, 128, 128, 126);
        gr.addColorStop(0, 'rgba(0,0,0,0.95)'); gr.addColorStop(0.45, 'rgba(0,0,0,0.62)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g2.save(); g2.translate(128, 128); g2.scale(1, 0.72); g2.translate(-128, -128); g2.fillStyle = gr; g2.beginPath(); g2.arc(128, 128, 126, 0, Math.PI * 2); g2.fill(); g2.restore();
        var tex = new THREE.CanvasTexture(cv);
        [[0.0, 0.045], [2.1, 0.052], [4.2, 0.040]].forEach(function(d, i){
          var mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.10, depthWrite: false, color: 0x1c2a18 });
          var pl = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 3.6), mat);
          pl.rotation.x = -Math.PI / 2; pl.position.y = 0.047; pl.renderOrder = 1;
          S.scene.add(pl);
          NATURE.sclouds.push({ obj: pl, ph: d[0], sp: d[1], rx: 13.2, rz: 9.7 });
        });
      } catch (eSc) {}
    })();
    try { v4NatBeltSetup(); } catch (eNb) {}   // 9차 ⑥
    setTimeout(v36WindScan, 1500);
  }
  function v36UpdateCritters(t){
    if (!NATURE.critters.length) return;
    NATURE.critters.forEach(function(c){
      var tt = t + c.ph, o = c.obj, s = c.s || 1;
      if (c.kind === 'hop'){
        var k = Math.abs(Math.sin(tt * 2.6)); o.position.y = 0.03 + k * 0.075;
        o.position.x = c.home.x + Math.sin(tt * 0.45) * c.r;
        o.rotation.y = Math.cos(tt * 0.45) > 0 ? 0.6 : 2.5; o.rotation.z = Math.sin(tt * 2.6) * 0.10;
        o.scale.set(s, s * (1 - 0.10 * (1 - k)), s);
      } else if (c.kind === 'frog'){
        var f = Math.sin(tt * 2.0); var hop = f > 0 ? Math.pow(f, 0.6) : 0;
        o.position.y = 0.03 + hop * 0.10; o.position.x = c.home.x + Math.sin(tt * 0.5) * c.r;
        o.rotation.y = Math.cos(tt * 0.5) > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        o.scale.set(s, s * (1 + 0.06 * hop), s);
      } else if (c.kind === 'scurry'){
        o.position.x = c.home.x + Math.sin(tt * 2.2) * c.r * 0.8;
        o.position.z = c.home.z + Math.cos(tt * 1.7) * c.r * 0.5;
        o.rotation.y = Math.atan2(Math.cos(tt * 2.2) * 2.2 * c.r * 0.8, -Math.sin(tt * 1.7) * 1.7 * c.r * 0.5);
        o.position.y = 0.03 + Math.abs(Math.sin(tt * 9)) * 0.012;
      } else if (c.kind === 'swim'){
        // v3.7 (#62): 봉성포천 물 위 유영 — 천천히 흔들 + 잔물결 링 2겹
        var A = c.r, B = c.r * 0.30, w1 = 0.16, w2 = 0.11;
        var px = c.home.x + Math.sin(tt * w1) * A, pz = c.home.z + Math.sin(tt * w2 + 1.1) * B;
        var vx = Math.cos(tt * w1) * A * w1, vz = Math.cos(tt * w2 + 1.1) * B * w2;
        o.position.x = px; o.position.z = pz; o.position.y = 0.052 + Math.sin(tt * 2.1) * 0.010;
        o.rotation.y = Math.atan2(vx, vz);
        o.rotation.z = Math.sin(tt * 1.6) * 0.05; o.rotation.x = Math.sin(tt * 1.3) * 0.03;
        if (c.ripples){
          for (var ri = 0; ri < c.ripples.length; ri++){
            var rp = c.ripples[ri], ph = ((tt * 0.42 + ri * 0.5) % 1);
            rp.visible = true; rp.position.set(px, 0.028 + ri * 0.001, pz);
            rp.scale.setScalar(0.55 + ph * 2.1); rp.material.opacity = 0.42 * (1 - ph) * (1 - ph);
          }
        }
      } else {
        o.position.x = c.home.x + Math.cos(tt * 0.35) * c.r; o.position.z = c.home.z + Math.sin(tt * 0.35) * c.r * 0.6;
        o.rotation.y = Math.atan2(-Math.sin(tt * 0.35) * c.r, Math.cos(tt * 0.35) * c.r * 0.6);
        o.position.y = 0.03 + Math.sin(tt * 1.8) * 0.012; o.rotation.z = Math.sin(tt * 1.6) * 0.05;
      }
    });
  }
  function v35NatureTone(mode){
    var tint = mode === 'night' ? new THREE.Color(0x6677aa) : mode === 'dusk' ? new THREE.Color(0xffc39a) : new THREE.Color(0xffffff);
    NATURE.clouds.forEach(function(c){ c.obj.traverse(function(n){ if (n.isMesh && n.material){ n.material.color.copy(tint); n.material.emissive.copy(tint); } }); });
    var flyOn = (mode === 'night' || mode === 'dusk');
    NATURE.fireflies.forEach(function(f){ f.obj.visible = mode === 'night' && /summer|autumn/.test(window.V4SEASON.now()); });
    (NATURE.sclouds || []).forEach(function(c){ c.obj.material.opacity = mode === 'night' ? 0.06 : 0.10; });
  }
  function v35UpdateNature(dt, now){
    if (!NATURE.ready) return;
    var lt = !!window.V4LIGHT_ON;
    if (lt || NATURE.light){   // 가벼운 모드: 풀포기·나비·구름을 쉰다
      NATURE.light = lt;
      (NATURE.grass || []).forEach(function(o){ o.visible = !lt; });
      [NATURE.butterflies, NATURE.clouds, NATURE.sclouds || []].forEach(function(a){ a.forEach(function(n){
        if (lt){ if (n.obj.visible){ n.obj.visible = false; n.obj.userData.v4lh = true; } }
        else if (n.obj.userData.v4lh){ n.obj.userData.v4lh = false; n.obj.visible = true; }
      }); });
    }
    NATURE.t += dt;
    var t = NATURE.t;
    try { v36UpdateCritters(t); } catch (eCr) {}
    NATURE.clouds.forEach(function(c){ c.obj.position.x += c.sp * dt; if (c.obj.position.x > 14) c.obj.position.x = -14; });
    (NATURE.sclouds || []).forEach(function(c){ var a = t * c.sp + c.ph; c.obj.position.x = Math.cos(a) * c.rx; c.obj.position.z = Math.sin(a) * c.rz; });
    NATURE.butterflies.forEach(function(b){
      var ang = t * b.sp + b.ph;
      b.obj.position.x = b.home.x + Math.cos(ang) * 0.7 + Math.sin(ang * 2.3) * 0.18;
      b.obj.position.z = b.home.z + Math.sin(ang * 1.4) * 0.55;
      b.obj.position.y = 0.42 + Math.sin(ang * 3.1) * 0.12;
      b.obj.rotation.y = -ang * 0.8;
      if (b.mixer) b.mixer.update(dt);
    });
    NATURE.fireflies.forEach(function(f, i){
      if (!f.obj.visible) return;
      f.obj.position.x = f.base.x + Math.sin(t * 0.5 + f.ph) * 0.22;
      f.obj.position.y = f.base.y + Math.sin(t * 0.9 + f.ph * 2) * 0.10;
      f.obj.position.z = f.base.z + Math.cos(t * 0.4 + f.ph) * 0.22;
    });
  }
