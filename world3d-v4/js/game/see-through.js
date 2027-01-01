/* world3d-test · js/game/see-through.js — 내 캐릭터를 가리는 나무·창살·작은 물건 비쳐 보이기
   · function 선언만 둡니다. v4CameraFrame 이 매 프레임 v4SeeThroughTick 을 부릅니다.
   · 방법: 캐릭터 둘레의 화면 타원 안에서, 캐릭터보다 앞에 있고 바닥보다 높은 점만 촘촘한 그물처럼 덜 그립니다.
   · 강아지·사람·움직이는 캐릭터의 재질은 건드리지 않습니다 (견사 안 아이들은 그대로 또렷하게). */
'use strict';
  function v4SeeState(){
    return v4SeeState.s || (v4SeeState.s = {
      u: { uCutOn: { value: 0 }, uCutC: { value: new THREE.Vector2() }, uCutR: { value: new THREE.Vector2(1, 1) }, uCutD: { value: 0 },
           uCutRes: { value: new THREE.Vector2(1, 1) }, uCutP: { value: new THREE.Vector4(1, 1, 0, 0) } },
      nextScan: 0, c: new THREE.Vector3(), v: new THREE.Vector3(), size: new THREE.Vector2()
    });
  }
  function v4SeeKeepRoots(){   // 비치게 만들면 안 되는 것: 나, 동행견, 견사·운동장·방 아이들, 산책 중인 아이
    var out = [], add = function(a){ if (!a) return; var r = a.root || a; if (r && r.isObject3D) out.push(r); };
    add(S.human); add(S.dog);
    try { ROSTER.dogs.forEach(add); ROSTER.npcs.forEach(add); add(ROSTER.guest); } catch (e1) {}
    try { add(ESCORT.guest); } catch (e2) {}
    try { (V52.dogs || []).forEach(add); } catch (e3) {}
    try { Object.keys(NET.peers).forEach(function(id){ add(NET.peers[id].root); add(NET.peers[id].pet); }); } catch (e4) {}
    return out;
  }
  function v4SeeShader(sh){
    var u = v4SeeState().u;
    if (sh.fragmentShader.indexOf('v4SeeCut') >= 0){ for (var k0 in u) sh.uniforms[k0] = u[k0]; return; }   // 두 번 넣지 않는다
    for (var k in u) sh.uniforms[k] = u[k];
    sh.fragmentShader = [
      'uniform float uCutOn; uniform vec2 uCutC; uniform vec2 uCutR; uniform float uCutD; uniform vec2 uCutRes; uniform vec4 uCutP;',
      'float v4Bayer2(vec2 a){ a = floor(a); return fract(a.x * 0.5 + a.y * a.y * 0.75); }',
      'void v4SeeCut(){',
      '  if (uCutOn < 0.5) return;',
      '  float q = length((gl_FragCoord.xy - uCutC) / uCutR);',
      '  float d = 1.0 / gl_FragCoord.w;',
      '  if (q >= 1.0 || d >= uCutD) return;',
      '  vec2 n = gl_FragCoord.xy / uCutRes * 2.0 - 1.0;',
      '  vec3 p = vec3((n.x + uCutP.z) * d * uCutP.x, (n.y + uCutP.w) * d * uCutP.y, -d);',
      '  if (cameraPosition.y + dot(viewMatrix[1].xyz, p) < 0.14) return;',   // 바닥·길·낮은 턱은 그대로
      '  float left = mix(0.25, 1.0, smoothstep(0.6, 1.0, q));',
      '  if (v4Bayer2(gl_FragCoord.xy * 0.5) * 0.25 + v4Bayer2(gl_FragCoord.xy) >= left) discard;',
      '}'
    ].join('\n') + '\n' + sh.fragmentShader.replace('void main() {', 'void main() {\n  v4SeeCut();');
  }
  function v4SeePatch(m){
    if (!m || (m.__see && m.onBeforeCompile === m.__see)) return;
    if (!(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshBasicMaterial || m.isMeshPhongMaterial || m.isMeshToonMaterial)) return;
    var prev = m.onBeforeCompile, own = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') ? m.customProgramCacheKey : null;
    if (own && own.__see) own = own.__see.base;
    var key = function(){ return (own ? own.call(this) : String(prev)) + '|see'; };
    key.__see = { base: own };
    m.__see = function(sh, r){ prev.call(this, sh, r); v4SeeShader(sh); };
    m.onBeforeCompile = m.__see; m.customProgramCacheKey = key; m.needsUpdate = true;
  }
  function v4SeeScan(){
    var roots = v4SeeKeepRoots(), mine = [], other = new Set();
    var each = function(o, f){ var m = o.material; if (!m) return; if (Array.isArray(m)) m.forEach(f); else f(m); };
    (function walk(o, keep){
      keep = keep || o.isSkinnedMesh || roots.indexOf(o) >= 0;
      if (o.isMesh){ if (keep) mine.push(o); else each(o, function(m){ other.add(m); }); }
      for (var i = 0; i < o.children.length; i++) walk(o.children[i], keep);
    })(S.scene, false);
    // 캐릭터가 물건과 같은 재질을 나눠 쓰면, 캐릭터 쪽만 원래 재질 복사본으로 바꾼다
    var own = function(m){ return (other.has(m) || m.__see) ? m.clone() : m; };
    mine.forEach(function(o){ if (o.material) o.material = Array.isArray(o.material) ? o.material.map(own) : own(o.material); });
    other.forEach(v4SeePatch);
  }
  function v4SeeThroughTick(dt){
    if (!S.scene || !S.renderer || !S.camera) return;
    var st = v4SeeState(), u = st.u;
    if (!v4CamRigOn()){ u.uCutOn.value = 0; return; }   // 방·견사 시점은 원래대로
    st.nextScan -= Math.max(0, Math.min(0.1, dt || 0.033));
    if (st.nextScan <= 0){ st.nextScan = 1.5; v4SeeScan(); }   // 나중에 생긴 물건도 잡는다
    var cam = S.camera, H = S.human.root.position;
    cam.updateMatrixWorld(true); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    var d = -st.v.set(H.x, 0.45, H.z).applyMatrix4(cam.matrixWorldInverse).z;
    if (!(d > 0.5)){ u.uCutOn.value = 0; return; }
    S.renderer.getDrawingBufferSize(st.size);
    var P = cam.projectionMatrix.elements, w = st.size.x, h = st.size.y;
    st.c.set(H.x, 0.45, H.z).project(cam);
    u.uCutRes.value.set(w, h);
    u.uCutP.value.set(1 / P[0], 1 / P[5], P[8], P[9]);
    u.uCutC.value.set((st.c.x * 0.5 + 0.5) * w, (st.c.y * 0.5 + 0.5) * h);
    var ppu = h * P[5] / (2 * d);   // 캐릭터 거리에서 1 wu 가 몇 픽셀인지
    u.uCutR.value.set(0.5 * ppu, 0.65 * ppu);
    u.uCutD.value = d - 0.3;   // 캐릭터에 바짝 붙은 것은 그대로
    u.uCutOn.value = 1;
  }
