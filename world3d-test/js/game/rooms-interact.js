/* world3d · js/game/rooms-interact.js — 문 탭·방 아이 탭·가까운 대상 (rooms.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v52DoorTap(id){
    if (!V52.rooms[id]) return;
    if (V52.active === id){ v52Exit(); return; }
    if (V52.active) return;
    v52GoEnter(id);
  }
  function v52TapRoomDog(d){
    if (!d || !d.name) return;
    if (V52.active !== d.room52) return;
    try { showBubble(d.key, d.name, 1600, 'happy'); } catch (e) {}
    try { v4GoFeedByName(d.name); } catch (e2) {}
  }
  function v52NearBest(hx, hz, bd){
    if (!V52.inited) return null;
    var best = null, d = 1e9;
    if (!V52.active){
      for (var i = 0; i < V52.order.length; i++){
        var rm = V52.rooms[V52.order[i]]; if (!rm || !rm.prompts) continue;
        for (var p = 0; p < rm.prompts.length; p++){
          var dd = Math.hypot(hx - rm.prompts[p].x, hz - rm.prompts[p].z);
          if (dd < 0.55 && dd < bd && dd < d){
            d = dd;
            best = { key: 'r52:' + rm.id, text: rm.name + ' 들어가기 ›', fn: (function(id){ return function(){ v52GoEnter(id); }; })(rm.id) };
          }
        }
      }
    } else {
      var arr = V52.dogs[V52.active] || [];
      for (var j = 0; j < arr.length; j++){
        var dg = arr[j]; if (!dg || !dg.root) continue;
        var dj = Math.hypot(hx - dg.root.position.x, hz - dg.root.position.z);
        if (dj < 0.30 && dj < bd && dj < d){
          d = dj;
          best = { key: 'r52d:' + dg.key, text: (dg.name || '아이') + ' · 피드 보기 ›', fn: (function(nm){ return function(){ v4GoFeedByName(nm); }; })(dg.name) };
        }
      }
    }
    return best ? { d: d, best: best } : null;
  }
