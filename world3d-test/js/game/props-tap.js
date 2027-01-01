/* world3d · js/game/props-tap.js — 소품 효과·회전·탭 (props.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v4PropFlash(pr){
    if (!pr || !pr.mesh || !S.scene || typeof THREE === 'undefined') return;
    try {
      if (!V4FL.ring){
        V4FL.ring = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.27, 28), new THREE.MeshBasicMaterial({ color: '#fffbe8', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
        V4FL.ring.rotation.x = -Math.PI / 2; V4FL.ring.renderOrder = 12; V4FL.ring.visible = false; S.scene.add(V4FL.ring);
      }
      if (V4FL.raf){ try { cancelAnimationFrame(V4FL.raf); } catch (eC) {} V4FL.raf = 0; }
      var mesh = pr.mesh;
      if (V4FL.prop === mesh){ /* 연속 회전: 원래 스케일 유지 */ }
      else { if (V4FL.prop){ try { V4FL.prop.scale.setScalar(V4FL.s0); } catch (eR0) {} } V4FL.prop = mesh; V4FL.s0 = mesh.scale.x; }
      var s0 = V4FL.s0;
      var ring = V4FL.ring, t0 = performance.now();
      ring.visible = true; ring.position.set(pr.x, 0.07, pr.z); ring.scale.setScalar(0.6); ring.material.opacity = 0.9;
      var step = function(){
        var k = Math.min(1, (performance.now() - t0) / 340), e = 1 - Math.pow(1 - k, 3);
        ring.scale.setScalar(0.6 + e * 1.15);
        ring.material.opacity = 0.9 * Math.pow(1 - k, 1.6);
        var pk = Math.sin(Math.min(1, k * 1.7) * Math.PI);
        if (V4FL.prop === mesh) mesh.scale.setScalar(s0 * (1 + 0.07 * pk));   // 살짝 톡 튀는 손맛
        if (k < 1) V4FL.raf = requestAnimationFrame(step);
        else { ring.visible = false; V4FL.raf = 0; if (V4FL.prop === mesh){ mesh.scale.setScalar(s0); V4FL.prop = null; } }
      };
      V4FL.raf = requestAnimationFrame(step);
    } catch (e) {}
  }
  /* v4.19 (64번): 편집 상태 더블탭 = 45° 회전 */
  function v4PropRot45(pr){
    if (pr && typeof pr === 'string') pr = OP.props[pr];
    if (!pr || !pr.mesh || pr.stored) return null;
    if (pr.adminOnly && typeof adminAllowed === 'function' && !adminAllowed()) return null;
    pr.rotDeg = v4Norm((Number(pr.rotDeg) || 0) + 45);
    pr.mesh.rotation.y = deg(pr.rotDeg);
    try { v36SyncHit(pr); } catch (e0) {}
    if (OP.drag) OP.drag.srot = pr.rotDeg;
    pr.t = Date.now();
    v4PropSave(pr.key);
    v4PropFlash(pr);
    if (V4PROP.sel === pr) v4PropBarShow(pr, OP.drag ? 0 : 6000);
    v4Toast(v37PropName(pr.key) + ' · ' + v4RelDisp(pr.rotDeg) + '° (45° 회전)', null, 1500, 'rot45:' + pr.key);
    return pr.rotDeg;
  }
  function v4PropRot(key, dir){
    var pr = (key && typeof key === 'object') ? key : OP.props[key];
    if (!pr || !pr.mesh || pr.stored) return null;
    if (pr.adminOnly && typeof adminAllowed === 'function' && !adminAllowed()) return null;   // 자연물·전설 식물은 운영자만 (이동과 같은 규칙)
    pr.rotDeg = v4GridStep(pr.rotDeg || 0, dir || 1);
    pr.mesh.rotation.y = deg(pr.rotDeg);
    try { v36SyncHit(pr); } catch (e0) {}
    if (OP.drag) OP.drag.srot = pr.rotDeg;
    pr.t = Date.now();
    v4PropSave(pr.key);
    v4PropFlash(pr);
    if (V4PROP.sel === pr) v4PropBarShow(pr, OP.drag ? 0 : 6000);
    v4Toast(v37PropName(pr.key) + ' · ' + v4RelDisp(pr.rotDeg) + '° (견사 가로 기준)', null, 1500, 'rot:' + pr.key);
    return pr.rotDeg;
  }
  function v4PropTap(k){
    if (!k) return false;
    var nowP = performance.now(), wd = OP.props[k] && OP.props[k].weed;
    if (wd && !adminAllowed()){ v4WeedAsk(wd); try { if (v4WeedUp(wd)) v4WeedGo(wd); } catch (eWd) {} return true; }
    if (V4PROP.lastKey === k && V4PROP.lastT && (nowP - V4PROP.lastT) <= 360){
      V4PROP.lastKey = ''; V4PROP.lastT = 0;
      var prT = OP.props[k];
      if (prT && prT.adminOnly && typeof adminAllowed === 'function' && !adminAllowed()){
        v4Toast('운영자만 옮기거나 돌릴 수 있어요', null, 1600, 'admonly');   // 자연물·전설 식물 (이동과 같은 규칙)
        return true;
      }
      /* v4.19 (64번): 0.5초 길게 누른 편집 상태에서는 더블탭 = 45° 회전 · 그 밖에는 견사 가로 기준 90° 칵칵 */
      var editNow = (V4PROP.sel === prT) || (V36ROT.pr === prT) || (OP.drag && OP.drag.key === k);
      if (editNow) v4PropRot45(prT); else v4PropRot(k);
      return true;
    }
    V4PROP.lastKey = k; V4PROP.lastT = nowP;
    if (wd){ v4WeedAsk(wd); try { if (v4WeedUp(wd)) v4WeedGo(wd); } catch (eWd2) {} return true; }
    // v4.20 (76번): 상호작용 후원품(벤치·방석·캣타워·밥/물그릇 등) 1탭 → 다가가서 실제 상호작용
    try { if (typeof v4PropInteractive === 'function' && v4PropInteractive(k)){ v4PropWalkTo(k); return true; } } catch (ePa) {}
    return false;   // v4.11: 일반 짧은 탭 = 토스트 0(무시) · 바닥 이동 우선! 후원 토스트는 0.5초 롱프레스(이동·편집 시작)에만
  }
