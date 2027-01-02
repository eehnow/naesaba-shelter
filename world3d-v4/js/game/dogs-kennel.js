/* world3d · js/game/dogs-kennel.js — 견사 강아지·이름표·목줄 (dogs.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v35KennelDogInit(item){
    item.type = v35PetTypeFor(item.name, item.kennel.id);
    item.variant = v35VariantFor(item.name, item.type, item.kennel.id);
  }
  // 서 있는 견사 아이가 벽·펜스를 뚫지 않게: 긴 쪽을 보게 두고, 칸 안으로 당기고, 그래도 크면 살짝 줄인다
  //   hx·hz = 몸 반폭·반길이(wu). 흐린 모습·선명한 모습 중 큰 값에 맞춘다
  function v35KennelFit(item, hx, hz){
    var k = item.kennel; if (!k) return;
    item.fx = Math.max(item.fx || 0, hx); item.fz = Math.max(item.fz || 0, hz);
    var a = deg(k.cell.axisU_deg || 0), ca = Math.cos(a), sa = Math.sin(a);
    var open = k.id === 'R-W';   // 창고 ↔ 큰 방 사이 통로: 좌우는 뚫려 있고 앞뒤만 벽
    var U = open ? 1 : wl(k.cell.w) / 2 - 0.05, V = wl(k.cell.d) / 2 - (open ? 0.015 : 0.05);
    var deep = V >= U;
    var s = Math.min(1, (deep ? U : V) / item.fx, (deep ? V : U) / item.fz), x = item.fx * s, z = item.fz * s;
    var th = Math.atan2(Math.sin(item.yaw + a), Math.cos(item.yaw + a));   // 칸 기준 방향 (0 = 깊이 쪽)
    var base = deep ? (Math.abs(th) > Math.PI / 2 ? Math.PI : 0) : (th >= 0 ? Math.PI / 2 : -Math.PI / 2);
    var tilt = th - base, eu, ev;
    for (var i = 0; ; i++){
      if (i === 12) tilt = 0;
      var c = Math.abs(Math.cos(base + tilt)), n = Math.abs(Math.sin(base + tilt));
      eu = c * x + n * z; ev = n * x + c * z;
      if (tilt === 0 || (eu <= U + 1e-6 && ev <= V + 1e-6)) break;
      tilt *= 0.75;
    }
    var dx = item.home.x - k.cx, dz = item.home.z - k.cz;
    var mu = Math.max(0, U - eu), mv = Math.max(0, V - ev);
    var lx = Math.max(-mu, Math.min(mu, ca * dx + sa * dz)), lz = Math.max(-mv, Math.min(mv, -sa * dx + ca * dz));
    item.root.position.x = k.cx + ca * lx - sa * lz; item.root.position.z = k.cz + sa * lx + ca * lz;
    item.root.rotation.y = base + tilt - a;
    [item.sil, item.sharp].forEach(function(o){
      if (!o) return;
      if (!o.userData.fullScale) o.userData.fullScale = o.scale.x;
      o.scale.setScalar(o.userData.fullScale * s);
    });
  }
  // 견사 88마리 실루엣을 백그라운드에서 한 마리씩 지연 생성 (첫 로딩 부담 0)
  function v35BuildSilQueue(){
    ROSTER.silQueue = [];
    ROSTER.dogs.forEach(function(it){ if (!it.npc && !it.hasSil) ROSTER.silQueue.push(it); });
  }
  function v35SilTick(){
    if (!ROSTER.silQueue.length) return;
    // 한 번에 최대 6마리까지 · 아직 타입 로딩 중이면 백그라운드로 미리 받아 둔다
    for (var step = 0; step < 6 && ROSTER.silQueue.length; step++){
      var it = ROSTER.silQueue[0];
      if (it.kennel && it.kennel.guestOut){ ROSTER.silQueue.shift(); continue; }
      var tpl = ROSTER.types[it.type];
      if (!tpl){ v35EnsureType(it.type, function(){}); break; }   // 로딩 중 — 다음 틱에 재시도
      ROSTER.silQueue.shift();
      try {
        var st = v35SilTemplate(tpl), sil = st.clone(true);
        sil.scale.setScalar(it.height);
        sil.userData = { fullScale: it.height };
        sil.visible = true;
        it.root.add(sil); it.sil = sil; it.hasSil = true;
        v35KennelFit(it, st.userData.foot.x * it.height, st.userData.foot.z * it.height);
        ROSTER.silReady++;
      } catch (e) {}
    }
    // 다음에 필요한 타입을 미리 백그라운드 로딩 (첫 로딩 필수 에셋 외에는 천천히)
    if (ROSTER.silQueue.length){
      for (var q = 0; q < ROSTER.silQueue.length; q++){
        var qt = ROSTER.silQueue[q].type;
        if (!ROSTER.types[qt] && !ROSTER.loading[qt]){ v35EnsureType(qt, function(){}); break; }
      }
    }
  }
  // 가까운 아이만 선명한 리깅 3D (최대 8마리) — 스킨드 복제 + Idle 걷기 + 품종/이로치 텍스처
  function v35KennelMakeSharp(it){
    if (it.sharp) return true;
    var tpl = ROSTER.types[it.type]; if (!tpl) return false;
    var src = v35CloneSkinned(tpl.scene);
    src.traverse(function(o){ if (o.isMesh){ o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } });
    var holder = new THREE.Group(); holder.add(src);
    var b0 = v37BoundsOf(holder); var sz0 = b0.getSize(new THREE.Vector3());   // v3.8 (#67): 스킨드 실측 경계
    if (sz0.x > sz0.z * 1.12) src.rotation.y = V35_FACE;
    var b = v37BoundsOf(holder); var sz = b.getSize(new THREE.Vector3());
    src.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    holder.scale.setScalar(it.height / Math.max(0.001, sz.y));
    holder.userData.fullScale = holder.scale.x;
    holder.visible = false;
    it.root.add(holder);
    var mixer = new THREE.AnimationMixer(src); var actions = {};
    (tpl.animations || []).forEach(function(c){ actions[c.name] = mixer.clipAction(c); });
    if (actions['Idle']){ actions['Idle'].play(); it.cur = actions['Idle']; }
    it.sharp = holder; it.mixer = mixer; it.actions = actions; it.static = false; v4HybAttach(it, tpl, it.type);
    it.coatRoot = src;
    v35KennelFit(it, sz.x * holder.userData.fullScale / 2, sz.z * holder.userData.fullScale / 2);
    if (v35ApplyVariant(src, it.type, it.variant)){ if (it.variant.iro) ROSTER.irochi++; }
    else try { v36BrightenAnimal(src, it.type === 'cat_chubby' ? 'cat' : 'dog'); } catch (eBr) {}   // v3.7 (#40): 무늬를 못 입히는 기기는 원래 털 그대로
    ROSTER.sharpReady++;
    return true;
  }
  function v35BuildKennelTags(){
    var tags = document.getElementById('kTags');
    if (tags && !document.getElementById('kTag1')){
      var p = document.createElement('div'); p.id = 'kTag1'; p.className = 'ktag'; p.style.display = 'none'; tags.appendChild(p);
    }
    var card = document.getElementById('kCard');
    if (card && !card.__v35){
      card.__v35 = true;
      card.addEventListener('click', function(e){
        var b = e.target.closest ? e.target.closest('[data-kc]') : null; if (!b) return;
        var a = b.getAttribute('data-kc');
        if (a === 'close'){ ROSTER.pinKey = null; ROSTER.pinUntil = 0; ROSTER.muteUntil = performance.now() + 3000; card.classList.remove('on'); card.setAttribute('aria-hidden', 'true'); return; }
        if (a === 'walk'){ var kid = b.getAttribute('data-k'); ROSTER.pinKey = null; ROSTER.pinUntil = 0; v35EscortStart(kid); return; }
      });
    }
  }
  function v35ActiveKennel(now){ return v37ActiveKennel(now); }   // v3.8 (#68): 문·벽 어느 쪽으로 다가가도 감지
  function v35WalkBarInfo(){
    var walking = S.strolling || (typeof ESCORT !== 'undefined' && ESCORT.phase && ESCORT.phase !== 'idle');
    if (!walking) return null;
    var k = (typeof ESCORT !== 'undefined' && ESCORT.k) ? ESCORT.k : null;
    var g = (typeof ESCORT !== 'undefined' && ESCORT.guest) || S.strollGuest || S.edgeDog || null;
    var nm = (g && g.name) ? g.name : (k && k.names && k.names[0]) ? k.names[0] : '아이';
    var room = k ? String(k.full || k.id) : '';
    var ph = (typeof ESCORT !== 'undefined' && ESCORT.phase) || '';
    var tail = ph === 'go' ? ' 데리러 가는 중' : ph === 'back' ? ' 데려다주는 중' : ph === 'out' ? ' 나오는 중' : ' 산책 중';
    return { text: (room ? room + ' · ' : '') + nm + tail };
  }
  function v35UpdateKennelTags(now){
    var pill = document.getElementById('kTag1'), card = document.getElementById('kCard'), rt = document.getElementById('roomToast');
    if (pill) pill.style.display = 'none';
    if (card){ card.classList.remove('on'); card.setAttribute('aria-hidden', 'true'); }
    if (rt){ rt.classList.remove('on'); rt.setAttribute('aria-hidden', 'true'); }
    var wb = v35WalkBarInfo();
    if (wb){
      if (_wb && _wbTx){ if (_wbTx.textContent !== wb.text) _wbTx.textContent = wb.text; _wb.classList.add('on'); _wb.setAttribute('aria-hidden', 'false'); }
      v37HideBar();
      ROSTER.tagCount = 0; ROSTER.tagKey = null;
      return;
    } else if (_wb && _wb.classList.contains('on')){ _wb.classList.remove('on'); _wb.setAttribute('aria-hidden', 'true'); }
    // v3.8 (#68~#70): 방·아이 알약/토스트/카드 전부 폐지 → 화면 하단 중앙 1줄 통합 바(#roomBar) 하나만
    var k = v37ActiveKennel(now);
    if (k){
      ROSTER.tagCount = 1; ROSTER.tagKey = k.id;
      if (!V37BAR.open) v37ShowBar(k, null);
    } else { ROSTER.tagCount = 0; ROSTER.tagKey = null; }
  }
  function v35PickKennel(k){
    if (!k) return false;
    ROSTER.pinKey = k.id; ROSTER.pinUntil = performance.now() + 9000; ROSTER.muteUntil = 0;
    return true;
  }
  function v35BuildLeash(){
    if (LEASH.mesh) return;
    var TS = LEASH.TS, RS = LEASH.RS, N = (TS + 1) * (RS + 1);
    var pos = new Float32Array(N * 3), idx = [];
    for (var i = 0; i < TS; i++) for (var j = 0; j < RS; j++){
      var a = i * (RS + 1) + j, b = a + 1, c = a + (RS + 1), d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
    var m = new THREE.MeshStandardMaterial({ color: '#d24b34', roughness: 0.62, metalness: 0.04 });
    var mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false; mesh.visible = false; mesh.renderOrder = 5; mesh.name = 'leash';
    S.scene.add(mesh); LEASH.mesh = mesh;
  }
  function v35LeashEnds(){
    // v4.11: 백구 삭제 — 목줄은 '실제로 산책 데려 나온 그 강아지'(ESCORT.guest / S.edgeDog / S.strollGuest) 한 마리에만
    var _eph2 = (typeof ESCORT !== 'undefined' && ESCORT) ? ESCORT.phase : 'idle';
    var _eg2 = (typeof ESCORT !== 'undefined' && ESCORT && _eph2 !== 'idle' && _eph2 !== 'go') ? ESCORT.guest : null;
    var H = S.human, D = _eg2 || S.strollGuest || S.edgeDog || null;
    if (!H || !D || !D.root) return false;
    if (!v4GuestLeashReady(D)) return false;   // v4.16 (49번): 미생성/투명/종료된 강아지 위에는 목줄을 걸지 않는다
    var hand = H.handBone || (H.handBone = (typeof v36HandBone === 'function' ? v36HandBone('R') : null) || (H.model ? H.model.getObjectByName('RightHand') : null));
    if (hand){ H.root.updateMatrixWorld(true); hand.getWorldPosition(_lA); _lA.y -= 0.015; }
    else _lA.set(H.root.position.x + Math.sin(H.root.rotation.y) * 0.2 + Math.cos(H.root.rotation.y) * 0.16, 0.40, H.root.position.z + Math.cos(H.root.rotation.y) * 0.2 - Math.sin(H.root.rotation.y) * 0.16);
    var neck = D.neckBone || (D.model ? (D.neckBone = D.model.getObjectByName('Neck') || D.model.getObjectByName('Neck1') || D.model.getObjectByName('Head')) : null);
    if (neck){
      try { D.root.updateMatrixWorld(true); } catch (eMM) {}
      neck.getWorldPosition(_lB); _lB.y += 0.03;
    } else {
      var bh = (D.height || 0.45);
      _lB.set(D.root.position.x, D.root.position.y + bh * 0.78, D.root.position.z);   // v4.11: 목/가슴 높이 정확히 (머리 윗점 아님)
    }
    V37LEASH.target = (D.name || D.key || 'guest');
    V37LEASH.bpos = [+_lB.x.toFixed(2), +_lB.y.toFixed(2), +_lB.z.toFixed(2)];
    V37LEASH.hpos = [+_lA.x.toFixed(2), +_lA.y.toFixed(2), +_lA.z.toFixed(2)];
    V37LEASH.bone = neck ? (neck.name || 'bone') : 'fallback';
    return true;
  }
  function v4LeashBlocked(a, b){   // 손 ↔ 목 사이를 충돌 선분(견사·운동장 펜스·벽)이 가로막는가
    for (var i = 0; i < COLL.segs.length; i++){
      var s = COLL.segs[i];
      if (s.gate || s.tag === 'gate' || s.tag === 'river') continue;
      if (segCross(a.x, a.z, b.x, b.z, s.ax, s.az, s.bx, s.bz)) return true;
    }
    return false;
  }
  function v35UpdateLeash(dt){
    if (!LEASH.mesh) v35BuildLeash();
    if (!LEASH.mesh) return;
    // v3.8 (#66): 산책 동행견(ESCORT.guest) 우선 — 동행 중 목줄 상시 표시(깜빡임 0%) · 손↔목 거리 최대 0.60 wu 고정
    var _eph = (typeof ESCORT !== 'undefined' && ESCORT) ? ESCORT.phase : 'idle';
    /* 나갈 때(out)·산책(stroll)·데려다줄 때(back·in) 모두 목줄 유지 — 안으로 다 들어가면 종료 시 숨김 */
    var _escP = (_eph === 'out' || _eph === 'back');   // 'in' = 문 앞에서 목줄을 풀고 들여보낸다
    var D = ((_eph === 'stroll' && S.strolling) || _escP) ? (ESCORT.guest || null) : null;
    // v4.16 (49번): 실제 모델이 보이고 불투명할 때만 표시 (고아 목줄 0)
    var show = !!(S.human && D);   // 아이가 앉거나 볼일을 봐도 목줄은 그대로
    if (show && !v4GuestLeashReady(D)) show = false;
    if (show){ if (!v35LeashEnds()) show = false; }
    var MAXD = 0.75;   // 목줄 길이는 언제나 하나: 늘지도 줄지도 않는다
    if (show){ var _far = Math.hypot(_lB.x - _lA.x, _lB.z - _lA.z); if (_far <= MAXD) ESCORT.clip = D; else if (_far > 2.5) ESCORT.clip = null; show = ESCORT.clip === D; }   // 처음 곁에 왔을 때 채운다
    if (!D) ESCORT.clip = null;
    if (show){
      var ddx = _lB.x - _lA.x, ddz = _lB.z - _lA.z, ddh = Math.hypot(ddx, ddz);
      if (MOVE_ON && window.Movement){
        /* 1단계 코어: 직접 쓰기 대신 Movement 에 넘긴다 — commit 이 강아지 이동 뒤에 같은 한계(0.60)로 당김 */
        try { Movement.setLeash({ on: true, ax: _lA.x, az: _lA.z, bx: _lB.x, bz: _lB.z, max: MAXD }); } catch (eLc0) {}
      } else if (ddh > MAXD && D && D.root){
        var pull = ddh - MAXD;   // v3.8: 손 쪽으로 당김 (이전 부호 반대 → 강아지를 멀리 밀어내던 버그 수정)
        D.root.position.x -= ddx / ddh * pull; D.root.position.z -= ddz / ddh * pull;
        _lB.x -= ddx / ddh * pull; _lB.z -= ddz / ddh * pull;
      }
      var _d2 = Math.hypot(_lB.x - _lA.x, _lB.z - _lA.z); V37LEASH.d = _d2; if (_d2 > V37LEASH.max){ V37LEASH.max = _d2; V37LEASH.info = (D && (D.key || D.name)) + ' a=' + _lA.x.toFixed(1) + ',' + _lA.z.toFixed(1) + ' b=' + _lB.x.toFixed(1) + ',' + _lB.z.toFixed(1) + ' d=' + _d2.toFixed(1) + ' root=' + (D && D.root ? (D.root.position.x.toFixed(1) + ',' + D.root.position.z.toFixed(1)) : '?') + ' neck=' + (D && D.neckBone ? D.neckBone.name : 'none') + ' model=' + (D && D.model ? 'y' : 'n'); }
    }
    LEASH.visible = !!show;
    LEASH.mesh.visible = !!show;
    if (!show){ if (MOVE_ON && window.Movement){ try { Movement.setLeash(null); } catch (eLc1) {} } return; }
    LEASH.visibleFrames++;
    var TS = LEASH.TS, RS = LEASH.RS;
    var arr = LEASH.mesh.geometry.attributes.position.array;
    var dist = _lA.distanceTo(_lB);
    var sag = 2 * Math.max(0.01, Math.min(Math.sqrt(Math.max(0, (0.84 - dist) * 3 * dist / 8)), (_lA.y + _lB.y) / 2 - 0.03));   // 길이 0.84 가 남는 만큼 늘어져 보인다
    _lP.copy(_lA).add(_lB).multiplyScalar(0.5); _lP.y -= sag;
    var vi = 0;
    for (var i = 0; i <= TS; i++){
      var t = i / TS, u = 1 - t;
      var px = u * u * _lA.x + 2 * u * t * _lP.x + t * t * _lB.x;
      var py = u * u * _lA.y + 2 * u * t * _lP.y + t * t * _lB.y;
      var pz = u * u * _lA.z + 2 * u * t * _lP.z + t * t * _lB.z;
      var tx = 2 * u * (_lP.x - _lA.x) + 2 * t * (_lB.x - _lP.x);
      var ty = 2 * u * (_lP.y - _lA.y) + 2 * t * (_lB.y - _lP.y);
      var tz = 2 * u * (_lP.z - _lA.z) + 2 * t * (_lB.z - _lP.z);
      _lT.set(tx, ty, tz); if (_lT.lengthSq() < 1e-8) _lT.set(0, -1, 0); _lT.normalize();
      _lN.set(0, 1, 0).cross(_lT); if (_lN.lengthSq() < 1e-6) _lN.set(1, 0, 0); _lN.normalize();
      _lBn.copy(_lT).cross(_lN).normalize();
      var r = 0.0105;
      for (var j = 0; j <= RS; j++){
        var ang = j / RS * Math.PI * 2, ca = Math.cos(ang) * r, sa = Math.sin(ang) * r;
        arr[vi++] = px + _lN.x * ca + _lBn.x * sa;
        arr[vi++] = py + _lN.y * ca + _lBn.y * sa;
        arr[vi++] = pz + _lN.z * ca + _lBn.z * sa;
      }
    }
    LEASH.mesh.geometry.attributes.position.needsUpdate = true;
    LEASH.mesh.geometry.computeVertexNormals();
  }
