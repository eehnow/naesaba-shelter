/* world3d · js/game/yard-npc.js — NPC 모습·지면 판정·견사·장애물 (yard.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v37FixNpcDefs(){
    if (typeof OUTDOOR_NPCS === 'undefined' || !OUTDOOR_NPCS.length) return;
    OUTDOOR_NPCS.forEach(function(n){
      if (n.key === 'lucky'){ n.model = 'baekgu'; n.type = 'rigged'; n.kind = 'dog'; }
      else if (n.key === 'semo'){ n.model = 'golden_retriever'; n.type = 'pets16'; n.kind = 'dog'; }
      else if (n.key === 'leo'){ n.model = 'assets/pets_fix/cat_cheese_rigged_v4_stretchfix.glb'; n.type = 'rigged'; n.kind = 'cat'; }
      else if (n.key === 'jhope'){ n.model = 'assets/pets_fix/cat_cheese_rigged_v4_stretchfix.glb'; n.type = 'rigged'; n.kind = 'cat'; n.variantTex = 'cat_mackerel'; }
      else if (n.key === 'neo'){ n.model = 'cat_chubby'; n.type = 'pets16'; n.kind = 'cat'; n.variantTex = 'cat_caramel'; }
      else if (n.key === 'mungkeu'){ n.model = 'pyrenees_chow'; n.type = 'pets16'; n.kind = 'dog'; n.tint = 'charcoal'; }
    });
    var hasM = false; OUTDOOR_NPCS.forEach(function(n){ if (n.key === 'mungkeu') hasM = true; });
    if (!hasM) OUTDOOR_NPCS.push({ key: 'mungkeu', name: '뭉크', kind: 'dog', type: 'pets16', model: 'pyrenees_chow', mx: 335, my: 320, scale: 1.0, tint: 'charcoal', roam: 0.5 });
  }
  function v37ApplyNpcLook(n, root){
    // #84: 제이홉 = 고등어 태비 (cat_cheese UV 아틀라스에 cat_mackerel 텍스처) · 뭉크 = 딥 차콜
    if (!root) return;
    // 공유 재질(견사 아이와 같은 SkinnedMesh 재질)을 건드리지 않도록 NPC 전용으로 복제
    root.traverse(function(o){ if (o.isMesh && o.material && !o.material.__v37c){ o.material = o.material.clone(); o.material.__v37c = 1; } });
    if (n.key === 'jhope'){
      var uvMat = 'cat_cheese_v4_material';
      var tex = null; try { tex = ROSTER.texCache['__mackerel'] || null; } catch (e0) {}
      var apply = function(t){
        if (!t) return;
        root.traverse(function(o){ if (o.isMesh && o.material && o.material.name === uvMat){ o.material = o.material.clone(); o.material.map = t; o.material.color.setRGB(1, 1, 1); if (o.material.emissive) o.material.emissiveIntensity = 0; o.material.needsUpdate = true; } });
      };
      if (tex) apply(tex);
      else {
        var tl = new THREE.TextureLoader();
        tl.load(V37_NPC_TEX.jhope + '?v=' + ASSET_V, function(t){ t.flipY = false; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; t.needsUpdate = true; try { ROSTER.texCache['__mackerel'] = t; } catch (e1) {} apply(t); }, undefined, function(){});
      }
      return;
    }
    if (n.key === 'mungkeu'){
      // 딥 차콜(검정) 털 — 원본 텍스처 위에 그레이스케일·어둡게
      root.traverse(function(o){
        if (o.isMesh && o.material && o.material.map){
          if (o.material.map && !o.material.__v37ch){ o.material = o.material.clone(); o.material.map = v36BrightMap(o.material.map, 'grayscale(1) brightness(0.42) contrast(1.12)'); o.material.__v37ch = 1; }
          o.material.color.setRGB(0.92, 0.92, 0.96);
          if (o.material.emissive) o.material.emissiveIntensity = 0;
          o.material.needsUpdate = true;
        }
      });
    }
  }
  function v37InRiver(x, z){ if (!V37RIV && L && L.river && L.river.polygon) V37RIV = L.river.polygon.map(function(p){ return [wx(p[0]), wz(p[1])]; }); return !!(V37RIV && pipW(x, z, V37RIV)); }
  function v37InCell(x, z, pad){
    if (!L) return null; pad = pad || 0.1;
    var i, c, a, ca, sa, dx, dz;
    var cells = L.cells || [];
    for (i = 0; i < cells.length; i++){ c = cells[i]; if (!c.center || !c.w || !c.d || c.axisU_deg == null) continue; a = deg(c.axisU_deg); ca = Math.cos(a); sa = Math.sin(a); dx = x - wx(c.center[0]); dz = z - wz(c.center[1]); if (Math.abs(dx * ca + dz * sa) <= wl(c.w) / 2 + pad && Math.abs(-dx * sa + dz * ca) <= wl(c.d) / 2 + pad) return c.id || true; }
    var ex = L.extras || [];
    for (i = 0; i < ex.length; i++){ c = ex[i]; if (!c.center || !c.w || !c.d || c.axisU_deg == null) continue; a = deg(c.axisU_deg); ca = Math.cos(a); sa = Math.sin(a); dx = x - wx(c.center[0]); dz = z - wz(c.center[1]); if (Math.abs(dx * ca + dz * sa) <= wl(c.w) / 2 + pad && Math.abs(-dx * sa + dz * ca) <= wl(c.d) / 2 + pad) return c.id || true; }
    return null;
  }
  function v37InBed(x, z, pad){
    if (!P2.beds || !P2.beds.length) return false; pad = pad || 0.08;
    for (var i = 0; i < P2.beds.length; i++){
      var b = P2.beds[i], a = deg(b.rot || 0), ca = Math.cos(a), sa = Math.sin(a), dx = x - b.center[0], dz = z - b.center[1];
      if (Math.abs(dx * ca + dz * sa) <= b.w / 2 + pad && Math.abs(-dx * sa + dz * ca) <= b.d / 2 + pad) return true;
    }
    return false;
  }
  function v37InOffice(x, z){   // 2027-01-02: 사무실·쪼꼬미방 실내(건물 외곽선 안쪽) — 잡초·자연물 자리에서 뺀다
    var poly = v37InOffice._poly;
    if (!poly){
      var vo = L && L.outlines && L.outlines.vhOffice;
      if (!vo || vo.length < 3) return false;
      poly = v37InOffice._poly = vo.map(function(p){ return [wx(p[0]), wz(p[1])]; });
    }
    return pipW(x, z, poly);
  }
  function v37GroundOK(x, z, tree, needReach){
    if (!CO) return false;
    if (Math.abs(x) > CO.W / 2 - 0.5 || Math.abs(z) > CO.D / 2 - 0.5) return false;
    if (v37InRiver(x, z)) return false;
    if (v37InBed(x, z, tree ? 0.2 : 0.05)) return false;
    if (v37InCell(x, z, 0.1)) return false;
    if (v37InOffice(x, z)) return false;
    if (FENCE_POLY && pipW(x, z, FENCE_POLY) && tree) return false;
    if (needReach && NAV.ready && !navReachable(x, z)) return false;
    return true;
  }
  function v37BuildObst(){
    V37OBST = [];
    if (typeof OP !== 'undefined' && OP && OP.props){
      Object.keys(OP.props).forEach(function(k){
        var pr = OP.props[k]; if (!pr || !pr.mesh || pr.legend) return;
        var r = 0.16;
        if (pr.hit && pr.hit.geometry && pr.hit.geometry.parameters){ var p = pr.hit.geometry.parameters; r = Math.max(0.12, Math.min(0.5, Math.max(p.width || 0.2, p.depth || 0.2) * 0.42)); }
        V37OBST.push({ x: pr.mesh.position.x, z: pr.mesh.position.z, r: r });
      });
    }
    (COLL.circs || []).forEach(function(c){ V37OBST.push({ x: c.x, z: c.z, r: c.r }); });
  }
  function v37KennelDist(k, x, z){
    var c = k.cell; if (!c) return Math.hypot(x - k.doorX, z - k.doorZ);
    var a = deg(c.axisU_deg || 0), ca = Math.cos(a), sa = Math.sin(a); var dx = x - k.cx, dz = z - k.cz;
    var u = dx * ca + dz * sa, v = -dx * sa + dz * ca;
    var du = Math.max(0, Math.abs(u) - wl(c.w) / 2), dv = Math.max(0, Math.abs(v) - wl(c.d) / 2);
    return Math.hypot(du, dv);
  }
  function v37ActiveKennel(now){
    if (now < ROSTER.muteUntil) return null;
    if (ROSTER.pinKey && now < ROSTER.pinUntil) return ROSTER.kennels[ROSTER.pinKey] || null;
    var H = S.human && S.human.root.position; if (!H) return null;
    var best = null, bd = 0.46;
    Object.keys(ROSTER.kennels).forEach(function(id){
      var k = ROSTER.kennels[id]; if (k.guestOut || !k.items || !k.items.length) return;
      var d = v37KennelDist(k, H.x, H.z);
      if (d < bd){ bd = d; best = k; }
    });
    return best;
  }
