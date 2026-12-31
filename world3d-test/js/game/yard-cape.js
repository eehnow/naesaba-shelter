/* world3d · js/game/yard-cape.js — 망토(케이프) 재질·붙이기·흔들림 (yard.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function vCapeMat(vc){
    /* 67번: 매트 골드 유지 + 은은한 황금빛 emissive 광택(전설 느낌) */
    return new THREE.MeshStandardMaterial({ color: 0xC6911F, metalness: 0.14, roughness: 0.68, emissive: new THREE.Color(0x6a4206), emissiveIntensity: 0.26, side: THREE.DoubleSide, vertexColors: !!vc });
  }
  function vCapeRemove(){
    if (VCAPE.group){
      if (VCAPE.group.parent) VCAPE.group.parent.remove(VCAPE.group);
      VCAPE.group.traverse(function(o){ if (o.isMesh || o.isPoints){ try { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); } catch (e) {} } });
      VCAPE.group = null;
    }
    VCAPE.spark = null;
  }
  function vCapeAdd(){
    if (!VCAPE.on) return false;   // 9차 ①
    vCapeRemove();
    if (!S.human || !S.human.model) return false;
    var model = S.human.model;
    var bone = model.getObjectByName('mixamorigSpine2') || model.getObjectByName('mixamorig:Spine2') || model.getObjectByName('mixamorigSpine1') || model.getObjectByName('mixamorig:Spine1');
    var neck = model.getObjectByName('mixamorigNeck') || model.getObjectByName('mixamorig:Neck');
    var hips = model.getObjectByName('mixamorigHips') || model.getObjectByName('mixamorig:Hips');
    if (!bone || !neck || !hips) return false;
    try { if (S.human.mixer) S.human.mixer.update(0.02); } catch (eM) {}
    S.human.root.updateMatrixWorld(true);
    var sc = (S.human.height || 0.80) / 1.80;
    var pNeck = new THREE.Vector3(); neck.getWorldPosition(pNeck);
    var pHips = new THREE.Vector3(); hips.getWorldPosition(pHips);
    var pSpine = new THREE.Vector3(); bone.getWorldPosition(pSpine);
    var cx = pSpine.x, cz = pSpine.z;            // 아래쪽(등) 중심
    var nx = pNeck.x, nz = pNeck.z;              // 67번: 위쪽(목) 중심 — 목·어깨 살 틈 최소화 밀착
    var yTop = pNeck.y + 0.020 * sc;             // 67번: 넥라인을 머리카락 끝(어깨선)에 딱 맞닿게 올림
    var yBot = pHips.y - 0.125 * sc;
    var Lc = yTop - yBot;
    /* 67번: 망토가 향할 '등 뒤' 방향을 양팔 뼈 실측으로 계산 — f_cape 180° 앞뒤 반전 자동 교정(여·남 공통) */
    var laB = model.getObjectByName('mixamorigLeftArm') || model.getObjectByName('mixamorig:LeftArm');
    var raB = model.getObjectByName('mixamorigRightArm') || model.getObjectByName('mixamorig:RightArm');
    var phi = 0, fwdX = 0, fwdZ = 1;
    if (laB && raB){
      var pLa = new THREE.Vector3(), pRa = new THREE.Vector3();
      laB.getWorldPosition(pLa); raB.getWorldPosition(pRa);
      var lx = pLa.x - pRa.x, lz = pLa.z - pRa.z, ll = Math.hypot(lx, lz) || 1;
      lx /= ll; lz /= ll;
      phi = Math.atan2(lz, lx);                  // θ=0(등 뒤) 회전각 — 등 뒤 방향 = (lz, -lx)
      fwdX = -lz; fwdZ = lx;                     // 정면 = left × up
    }
    /* 반지름 프로파일 [v, m] : 67번 목 밀착 */
    var RPROF = [[0.00, 0.079], [0.020, 0.158], [0.050, 0.230], [0.09, 0.272], [0.14, 0.298], [0.22, 0.316],
                 [0.33, 0.332], [0.45, 0.352], [0.60, 0.374], [0.76, 0.394], [0.89, 0.410], [1.00, 0.426]];
    var TPROF = [[0.00, 0.80], [0.03, 1.06], [0.06, 1.32], [0.10, 1.50], [0.16, 1.66], [0.26, 1.80], [0.42, 1.90],
                 [0.62, 1.97], [0.82, 2.02], [1.00, 2.06]];
    function prof(table, v){
      if (v <= table[0][0]) return table[0][1];
      for (var i = 1; i < table.length; i++){
        if (v <= table[i][0]){
          var t = (v - table[i - 1][0]) / (table[i][0] - table[i - 1][0]);
          t = t * t * (3 - 2 * t);
          return table[i - 1][1] * (1 - t) + table[i][1] * t;
        }
      }
      return table[table.length - 1][1];
    }

    var NU = 96, NV = 52;
    var geo = new THREE.BufferGeometry();
    var pos = new Float32Array((NU + 1) * (NV + 1) * 3);
    var colr = new Float32Array((NU + 1) * (NV + 1) * 3);
    var idx = [];
    var k = 0;
    for (var j = 0; j <= NV; j++){
      var v = j / NV;
      var y = yTop - Lc * v;
      var thMax = prof(TPROF, v);
      var r0 = prof(RPROF, v) * sc;
      for (var i = 0; i <= NU; i++){
        var u = i / NU * 2 - 1;
        var th = u * thMax;
        var pleat = 0.68 * Math.sin(th * 5.2 + 0.30 + 0.45 * v) + 0.32 * Math.sin(th * 8.8 + 1.55 - 0.30 * v);
        var amp = (0.004 + 0.060 * Math.pow(v, 1.12)) * sc;
        var rr = r0 + pleat * amp;
        var mv = Math.min(1, v / 0.22); mv = mv * mv * (3 - 2 * mv);   // 67번: 목 중심 → 등(Spine) 중심으로 부드럽게 이동
        var bxc = nx + (cx - nx) * mv, bzc = nz + (cz - nz) * mv;
        var x = bxc + rr * Math.sin(th + phi);
        var z = bzc - rr * Math.cos(th + phi);
        var yy = y;
        yy -= 0.020 * sc * Math.cos(th * 0.85) * v * v;
        yy += 0.008 * sc * pleat * v * v;
        pos[k * 3] = x; pos[k * 3 + 1] = yy; pos[k * 3 + 2] = z;
        var kd = 0.5 + 0.5 * pleat;
        var shade = (0.30 + 0.70 * kd) * (1 - 0.05 * v);
        colr[k * 3] = shade; colr[k * 3 + 1] = shade; colr[k * 3 + 2] = shade;
        k++;
      }
    }
    for (var jj = 0; jj < NV; jj++){
      for (var ii = 0; ii < NU; ii++){
        var a0 = jj * (NU + 1) + ii, b0 = a0 + 1, c0 = a0 + (NU + 1), d0 = c0 + 1;
        idx.push(a0, c0, b0, b0, c0, d0);
      }
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colr, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();

    var mat = vCapeMat(true);
    var matTrim = vCapeMat(false);
    var grp = new THREE.Group(); grp.name = 'GOLD_CAPE';
    var sheet = new THREE.Mesh(geo, mat); sheet.name = 'capeSheet'; sheet.frustumCulled = false; sheet.castShadow = false; sheet.receiveShadow = false;
    grp.add(sheet);

    var bandGeo = new THREE.TorusGeometry(0.083 * sc, 0.012 * sc, 10, 30);
    var band = new THREE.Mesh(bandGeo, matTrim);
    band.rotation.x = Math.PI / 2;
    band.position.set(nx, yTop - 0.004 * sc, nz);
    band.castShadow = false; band.receiveShadow = false;
    grp.add(band);

    var claspGeo = new THREE.SphereGeometry(0.024 * sc, 18, 14);
    var clasp = new THREE.Mesh(claspGeo, matTrim);
    clasp.position.set(nx + fwdX * 0.086 * sc, yTop - 0.012 * sc, nz + fwdZ * 0.086 * sc);
    clasp.castShadow = false; clasp.receiveShadow = false;
    grp.add(clasp);

    /* 67번: 전설 케이프 반짝이 — 천 위를 천천히 스치는 미세 금가루 10개 (Points 1개 · 초경량 GPU) */
    var NS = (typeof V4Q !== 'undefined' && V4Q.tier === 'low') ? 4 : 10;   /* 2026-12-28 최종: 저사양 포인트 최소화 */
    var spPos = new Float32Array(NS * 3), spCol = new Float32Array(NS * 3), spPh = [];
    for (var si = 0; si < NS; si++){
      var sv = 0.08 + 0.80 * ((si * 0.6180339887) % 1);
      var su = (((si * 0.3819660113) % 1) * 2 - 1) * 0.86;
      var sth = su * prof(TPROF, sv) + phi;
      var sr = prof(RPROF, sv) * sc * 1.045;
      var smv = Math.min(1, sv / 0.22); smv = smv * smv * (3 - 2 * smv);
      var sbx = nx + (cx - nx) * smv, sbz = nz + (cz - nz) * smv;
      var sby = yTop - Lc * sv + 0.006 * sc;
      spPos[si * 3] = sbx + sr * Math.sin(sth); spPos[si * 3 + 1] = sby; spPos[si * 3 + 2] = sbz - sr * Math.cos(sth);
      spCol[si * 3] = 1; spCol[si * 3 + 1] = 0.92; spCol[si * 3 + 2] = 0.62;
      spPh.push({ ph: si * 1.37, sp: 0.55 + 0.35 * ((si * 0.37) % 1) });
    }
    var spGeo = new THREE.BufferGeometry();
    spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
    spGeo.setAttribute('color', new THREE.BufferAttribute(spCol, 3));
    var spMat = new THREE.PointsMaterial({ size: 0.036 * (sc / 0.444), map: vCapeDotTex(), vertexColors: true, transparent: true, opacity: 1.0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    var spark = new THREE.Points(spGeo, spMat);
    spark.name = 'capeSpark'; spark.frustumCulled = false;
    grp.add(spark);
    VCAPE.spark = { pts: spark, n: NS, base: spPos.slice(0), ph: spPh, top: yTop, sc: sc };

    S.scene.add(grp);
    grp.updateMatrixWorld(true);
    bone.updateMatrixWorld(true);
    if (typeof bone.attach === 'function') bone.attach(grp); else { grp.parent.remove(grp); bone.add(grp); }
    VCAPE.group = grp;
    return true;
  }
  function vCapeSync(){   // 현재 입은 의상이 케이프면 Spine2 에 망토 attach, 아니면 제거
    if (!VCAPE.on){ vCapeRemove(); return; }   // 9차 ①
    if (V37.outfit === 'cape') vCapeAdd(); else vCapeRemove();
  }
  function vCapeSet(on){
    VCAPE.on = !!on;
    vCapeSync();
  }
  function vCapeDotTex(){
    if (VCAPE.dotTex) return VCAPE.dotTex;
    var c = document.createElement('canvas'); c.width = 32; c.height = 32;
    var g = c.getContext('2d');
    var gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,252,235,1)'); gr.addColorStop(0.42, 'rgba(255,228,140,0.92)'); gr.addColorStop(1, 'rgba(255,200,70,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; VCAPE.dotTex = tx; return tx;
  }
  function vCapeTick(dt, now){
    if (!VCAPE.on) return;   // 9차 ①
    if (!VCAPE.group || !VCAPE.spark) return;
    var sp = VCAPE.spark, pos = sp.pts.geometry.attributes.position, col = sp.pts.geometry.attributes.color;
    if (!pos || !col) return;
    var t = (now || 0) / 1000, arr = pos.array, carr = col.array, sc = sp.sc || 0.444;
    for (var i = 0; i < sp.n; i++){
      var p = sp.ph[i];
      var drift = ((t * 0.018 * p.sp + p.ph * 0.07) % 1);
      arr[i * 3] = sp.base[i * 3] + Math.sin(t * 0.8 + p.ph) * 0.010 * sc;
      arr[i * 3 + 1] = sp.base[i * 3 + 1] + (drift - 0.35) * 0.07 * sc;
      arr[i * 3 + 2] = sp.base[i * 3 + 2] + Math.cos(t * 0.65 + p.ph * 1.3) * 0.008 * sc;
      var tw = 0.55 + 0.45 * Math.sin(t * 1.9 * p.sp + p.ph * 2.1);
      var fade = Math.sin(Math.PI * drift);
      var b = Math.max(0.30, tw * (0.45 + 0.55 * fade));
      carr[i * 3] = b; carr[i * 3 + 1] = b * 0.90; carr[i * 3 + 2] = b * 0.55;
    }
    pos.needsUpdate = true; col.needsUpdate = true;
  }
