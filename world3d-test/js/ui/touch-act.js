/* world3d · js/ui/touch.js → js/ui/touch-act.js — 똥·견사·밭 탭 (touch.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v4PetGuestHit(){
    var g = ESCORT.guest, m = V4PET.hit; if (!P2.hitMat) return;
    if (!m){ m = V4PET.hit = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), P2.hitMat); m.userData.pick = { type: 'dog', ref: null }; P2.pick.push(m); }
    if (m.userData.pick.ref === (g && g.ready ? g : null)) return;
    if (m.parent) m.parent.remove(m);
    m.userData.pick.ref = null;
    if (g && g.ready){ m.scale.setScalar(Math.max(0.17, g.height * 0.45)); m.position.set(0, g.height * 0.55, 0); g.root.add(m); m.userData.pick.ref = g; }
  }
  function v4PoopGo(){
    var po = v4NearestOf((P2.poops || []).filter(function(p){ return p.alive; }));
    if (!po){ v4Toast('치울 똥이 없어요', null, 2000, 'vcnone'); return false; }
    v4TapPoop(po); return true;
  }
  function v4TapPoop(po){
    if (!po || !po.alive || !S.human) return;
    if (v4FeedIsOpen()) return;
    v4EscortCancelEarly('poop');   // 14차 ①
    var ken = v4KenAt(po.x, po.z, 0);
    if (ken){   // 6차 패치: 견사 안 똥 = 그 견사 안으로 들어가서 치운다
      if (S.strolling || v4EscortActive()) v4Toast('견사 안 똥은 산책이 끝나면 들어가서 치워요', null, 2200, 'poopskip', true);   // 산책·동행 중에는 건너뛰기 (다른 아이를 데리고 남의 견사에 들어가지 않는다)
      else v4PkGo(po, ken);
      return;
    }
    if (S.strolling){ try { v4StrollDetourGo('poop', po, po.x, po.z); v4Toast('같이 똥을 치우러 가요', null, 1800, 'poopgo', true); } catch (eD) {} return; }   // v4.20: 산책 중에도 같이 가서 치우고 이어 산책
    var pdd = Math.hypot(S.human.root.position.x - po.x, S.human.root.position.z - po.z);
    if (pdd > 0.15 && pdd < 0.40 && v4PoopCleanOk(po)) v36StartPoopClean(po);
    else { S.pendingPoop = po; v4Toast('똥을 치우러 가요 ›', null, 2500, 'poopgo', true); try { v4WorkGo(po); v4PoopRouteCheck(po); } catch (eW) {} }   // v4.11: 탭 즉시 하단 토스트(지연 0)
  }
  function v4TapKennel(kk){   // 견사 탭 — 3D 와 2D 지도가 같이 쓴다
    var lb = v52KenLabel(kk);
    var nms = (kk.names || []).filter(Boolean);
    if (V4MAP.open) v4MapPick(kk.id);
    else if (V52.kennel && V52.kennel.id === kk.id){ var nn = v52KenNearName(kk) || nms[0]; if (nn) v4GoFeedByName(nn); return; }   // 이미 들여다보는 중 → 톡 한 아이 피드
    /* 5차 패치: 그 견사 문 1개만 열고 앞 펜스를 옅게 · 카메라 줌 인 (산책·에스코트 중에는 기존 안내만) */
    if (v52KennelEnter(kk) && V4MAP.open){
      v4ToastNow(lb + (nms.length ? ' · ' + nms.slice(0, 3).join(', ') + (nms.length > 3 ? ' 외' : '') : '') + ' · 들여다보기 ›', v4Close2D, 4000, 'k:' + kk.id);
      return;
    }
    v4ToastNow(lb + (nms.length ? ' · ' + nms.slice(0, 3).join(', ') + (nms.length > 3 ? ' 외' : '') : '') + ' ›', (function(nm){ return function(){ v4GoFeedByName(nm); }; })(nms[0]), 4000, 'k:' + kk.id);
  }
  function v4PlotInfo(slot){
    var rec = v36RecOf(slot), day = v36DayOf(rec);
    if (!rec || !v4PlotPlanted(slot) || !isFinite(day) || day <= 0){ var n = 0; try { n = v4Seeds(); } catch (eSd) {} return { act: 'plant', label: '빈 밭 · 씨앗 ' + n + '알 · 심기 ›' }; }
    var sp = slot.species || rec.sp, nm = sp ? v35PlantLabel(sp) : '새싹';
    if (day >= 7) return { act: 'harvest', label: nm + ' 7/7일 · 수확하기 ›' };
    var watered = !!(rec.w && rec.w.indexOf(dayKey()) >= 0), grow = nm + ' ' + day + '/7일 · ' + (7 - day) + '일 남음';
    return { act: 'water', label: grow + (watered ? ' · 물 줬어요' : ' · 물주기 ›') };
  }
  function v4PlotNearDist(slot, x, z){   // 가까이 안내 거리 — 여러 칸 화단은 칸 중심, 한 칸짜리 바깥 논밭은 밭 가장자리 기준
    var bed = slot.bed;
    if (!bed || !bed.slots || bed.slots.length !== 1 || !bed.w || !bed.d) return Math.hypot(x - slot.x, z - slot.z);
    var a = (bed.rot || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
    var dx = x - bed.center[0], dz = z - bed.center[1];
    var u = dx * ca + dz * sa, v = -dx * sa + dz * ca;
    return Math.hypot(Math.max(0, Math.abs(u) - bed.w / 2), Math.max(0, Math.abs(v) - bed.d / 2));
  }
  function v4PlotCancelWalk(){   // 새 밭을 고르면 이전 밭으로 가던 길·도착 예약을 버린다 (엉뚱한 밭에 심기 방지)
    if (!S.pendingPlot && !S.pendingPlotLook) return;
    S.pendingPlot = null; S.pendingPlotLook = null;
    if (S.tapActive || S.tapTarget){
      S.tapTarget = null; S.tapActive = false; S.tapRoute = null; S.tapGoal = null; S.mode = 'Idle';
      try { applyMode(); } catch (ePM) {}
    }
  }
  function v4PlotToast(slot){   // 톡 한 바로 그 칸의 안내 — 누르면 그 칸에 심기·물주기
    v4PlotCancelWalk();
    var inf = v4PlotInfo(slot);
    V4.lastNear = 'plot:' + slot.id;
    v4ToastNow(inf.label, function(){ v4PlotTap(slot, v4PlotInfo(slot).act); }, 4000, 'plot:' + slot.id);
  }
  function v4PlotGo(slot){   // 밭을 톡 → 그 칸 앞까지 걸어가서 안내를 띄운다
    if (v4FeedIsOpen() || !S.human) return;
    var sp = null; try { sp = v4NearestPlotStand(slot); } catch (e0) {}
    var H = S.human.root.position;
    S.pendingPlot = null; S.pendingPlotLook = null;   // 새 밭 톡 = 이전 대기(안내·실행) 버리기
    if (!sp || Math.hypot(H.x - sp.x, H.z - sp.z) < 0.3){ v4PlotToast(slot); return; }
    if (S.strolling){ try { v4StrollDetourGo('walk', null, sp.x, sp.z); } catch (e1) {} v4PlotToast(slot); return; }
    v4EscortCancelEarly('plot');
    if (v4WorkBusy() || (!v4EscortActive() && v4HardBusy())){ v4PlotToast(slot); return; }
    v4GardenRunStop();
    if (!startTapWalk(sp.x, sp.z, true)){ v4PlotToast(slot); return; }   // startTapWalk 이 새 목적지가 아니면 남은 대기 상태를 비운다
    S.pendingPlotLook = { slot: slot, x: sp.x, z: sp.z };
    try { var inf0 = v4PlotInfo(slot); V4.lastNear = 'plot:' + slot.id; v4ToastNow(inf0.label, function(){ v4PlotTap(slot, v4PlotInfo(slot).act); }, 4000, 'plot:' + slot.id); } catch (eT0) {}   // 걸어가는 동안에도 안내 표시
  }
  function v4PlotAct(slot, act){
    if (v4FeedIsOpen()) return;
    if (act === 'plant' && slot && v4Seeds() <= 0){ v4PlotCancelWalk(); try { v4ToastNow('씨앗이 없어요 — 산책하고 똥을 치우면 씨앗이 나와요', null, 3000, 'noseed'); } catch (eNs) {} return; }   // 씨앗 0개 = 이동/안내 금지
    if (v4WorkBusy() && slot && Movement.work.state().active === act + ':' + slot.id) return;   // 3차 모션: 같은 칸 연타 = 하던 작업 계속
    if (S.strolling){   // v4.20: 산책 중에도 강아지·목줄 맨 채 같이 가서 꽃 심기·물주기·수확 → 다시 산책
      var sp0 = null; try { sp0 = v4NearestPlotStand(slot); } catch (eP0) {}
      if (sp0){ try { v4StrollDetourGo('plot', { slot: slot, act: act }, sp0.x, sp0.z); v4ToastNow('같이 가서 할게요', null, 4000, 'plotgo', true); } catch (eP1) {} }
      return;
    }
    v4EscortCancelEarly('plot');   // 14차 ①
    v4PlotCancelWalk();   // 밭 도착 예약을 새 밭 것으로 바꾼다
    if (!v4EscortActive() && (v4ActionBusy() || v4HardBusy())) return;   // 다른 동작 중에는 농사 진입 금지 (에스코트 중에는 허용)
    if (v4EscortActive() && S.tapActive) return;
    S.pendingPlotLook = null;
    S.pendingPlot = null;
    var pAct = { slot: slot, act: act, until: performance.now() + 90000 };
    if (walkToPlot(slot)) S.pendingPlot = pAct;   // 실제로 걸어가기 시작했을 때만 도착 실행을 예약한다
  }
