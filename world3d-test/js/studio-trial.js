/* 월드 테스트 전용 — 3D 스튜디오의 "월드에서 보기"로 고른 것을 이 기기에서만 잠깐 입혀 본다. 진짜 게임(world3d-v4)엔 없음.
   · 고른 것은 이 기기 localStorage('w3d_studio_pick') 에만 있다. 무늬는 게임과 같은 js/pet-coats.js 로 그린다. 세이브(v:1)·서버·코인·산 옷·보호소 아이들 기록·무늬 해시는 건드리지 않는다.
   · 고른 모델·모션만 받는다(사람 걸음이 게임 묶음에 없으면 스튜디오 묶음 1개만 추가로 받음).
   · 게임 쪽 연결은 world3d-test/index.html 의 'v4Trial' 표시가 붙은 몇 줄뿐 — 이 파일이 없으면 아무 일도 안 한다.
   · 화면 위쪽 작은 줄: 지금 입혀 본 것 + [원래대로](지우고 새로고침).
   이 파일은 게임 스크립트보다 먼저 읽혀야 해서 <head> 에서 defer 없이 불러온다(DOM 작업은 문서가 준비된 뒤). */
(function(){
  'use strict';
  var KEY = 'w3d_studio_pick', raw = null;
  try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
  if (!raw || raw.v !== 1) return;

  /* 게임 걸음 묶음(walkrun_pack)에 없는 스튜디오 사람 클립 — [걷기/달리기, 길이(초), 여자 기준 걸음 속도, 이름].
     속도는 발이 땅을 미는 길이로 잰 추정값(게임 묶음 13개로 맞춘 비율) — 발이 조금 미끄러질 수 있다. */
  var EXTRA = {
    Walking_2: ['walk', 0.867, 0.285, 'Male Hurried Walk'],
    Swagger_Walk: ['walk', 2.800, 0.187, 'Swagger Walk'],
    Strut_Walking: ['walk', 1.433, 0.178, 'Strut Walking'],
    Dwarf_Walk: ['walk', 1.167, 0.259, 'Dwarf Walk'],
    Walking_With_Shopping_Bag: ['walk', 1.267, 0.208, 'Walking With Shopping Bag'],
    Moonwalk: ['walk', 1.033, 0.145, 'Moonwalk'],
    Female_Tough_Walk: ['walk', 2.633, 0.228, 'Female Tough Walk'],
    Walking_16: ['walk', 1.400, 0.217, 'Male Brutal Walk'],
    Slow_Jog: ['run', 0.833, 0.433, 'Slow Jog'],
    Medium_Run: ['run', 0.567, 0.873, 'Medium Run'],
    Running_8: ['run', 0.700, 0.695, 'Running Forward Quickly 1'],
    Running_9: ['run', 0.700, 0.741, 'Running Forward Quickly 2'],
    Sprint: ['run', 0.533, 0.987, 'Sprint'],
    Two_Cycle_Sprint: ['run', 1.067, 1.092, 'Two Cycle Sprint'],
    Run_Forward: ['run', 0.600, 0.978, 'Run Forward (Female)'],
    Run_Forward_2: ['run', 0.900, 0.588, 'Run Forward (Happy)'],
    Run_Forward_3: ['run', 0.733, 0.671, 'Run Forward (Sad)'],
    Running_6: ['run', 0.833, 0.527, 'Male Weighted Run'],
    Running_7: ['run', 0.633, 0.938, 'Running Leaning Back/Forth'],
    Goofy_Running: ['run', 0.633, 0.489, 'Goofy Running'],
    Drunk_Run_Forward: ['run', 1.833, 0.665, 'Drunk Run Forward']
  };
  /* 강아지·고양이: 스튜디오에서 고른 동작 → 월드 산책에서 쓰는 이름(걷기 Walk · 빠른 걸음 Trot · 달리기 Gallop) */
  var PET_ALIAS = { ITH_Walk: 'Walk', ITH_Run: 'Gallop', RT_Walk: 'Walk', RT_Trot: 'Trot', RT_Gallop: 'Gallop', Walk: 'Walk', Trot: 'Trot', Gallop: 'Gallop' };

  var T = { label: [], notes: [] };

  if (raw.hero && raw.hero.file){
    T.hero = { g: raw.hero.file.charAt(0) === 'm' ? 'm' : 'f', file: String(raw.hero.file) };
    T.label.push(raw.hero.name || '고른 옷');
  }

  var hc = raw.hclip;
  if (hc && hc.key && hc.key.indexOf('__') !== 0){
    var kind = hc.kind === 'run' ? 'run' : 'walk', x = EXTRA[hc.key];
    T.wr = { walk: '', run: '' }; T.wr[kind] = hc.key;
    if (x){
      T.wr.pack = 'run/run_candidates/candidates.glb'; T.wr.ver = 'c34';
      T.wr.clips = {};
      T.wr.clips[hc.key] = { name: x[3], kind: x[0], g: 'a', dur: x[1], knee: [0, 0, 1], v: { m: x[2] * 1.03, f: x[2] }, slip: { spec: 1, contact: 1 } };   // knee[2]=1: 고정으로만 쓰고 무작위 풀엔 안 들어감
    }
    T.label.push((hc.name || hc.key) + (kind === 'run' ? '(달리기)' : '(걷기)'));
  }

  var p = raw.pet;
  if (p && p.key){
    var ck = p.clip && p.clip.key || '';
    var useIth = !!p.ithOnly || /^ITH_/.test(ck) || !p.file;
    var file = useIth ? p.key + '_ith.glb' : p.file;
    var alias = PET_ALIAS[ck] || '';
    T.pet = {
      type: p.key, kind: p.cat ? 'cat' : 'dog', name: p.name || p.key,
      url: 'run/dogs/' + file + (p.ver ? '?v=' + encodeURIComponent(p.ver) : ''),
      alias: (alias && alias !== ck) ? [alias, ck] : null,
      coat: (p.coat && p.coat.id && p.coat.id !== 'original') ? { id: String(p.coat.id), seed: (+p.coat.seed || 0) >>> 0 } : null   // 게임과 같은 털무늬(js/pet-coats.js)
    };
    var pl = T.pet.name;
    if (T.pet.coat && p.coat.name) pl += '·' + p.coat.name;
    if (ck && alias) pl += ' ' + (p.clip.name || ck);
    T.label.push(pl);
    if (ck && !alias) T.notes.push((p.clip.name || ck) + '은 산책 걸음이 아니라 기본 걸음으로 걸어요');
    T.notes.push('산책하기를 누르면 ' + T.pet.name + '(이)가 나와요');
  }

  /* 게임이 산책 동물 모델을 만든 직후 부르는 함수 — 고른 동작을 걷기/달리기 자리에 건다 (무늬는 게임이 PetCoats 로 입힘) */
  T.dressPet = function(src, actions){
    var P = T.pet; if (P && P.alias && actions[P.alias[1]]) actions[P.alias[0]] = actions[P.alias[1]];
  };
  T.off = function(){ try { localStorage.removeItem(KEY); } catch (e) {} location.reload(); };
  window.__w3dTrial = T;

  function bar(){
    if (document.getElementById('w3dTrialBar') || !T.label.length) return;
    var css = document.createElement('style');
    css.textContent = '#w3dTrialBar{position:fixed;left:8px;top:calc(env(safe-area-inset-top,0px) + 52px);z-index:9000;'
      + 'max-width:calc(100vw - 84px);box-sizing:border-box;display:flex;align-items:center;gap:8px;padding:5px 5px 5px 12px;border-radius:18px;'
      + 'background:rgba(30,40,55,.82);color:#fff;font:600 12.5px/1.3 system-ui,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.25)}'
      + '#w3dTrialBar .t{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}'
      + '#w3dTrialBar button{flex:none;border:0;border-radius:14px;padding:7px 11px;background:#ffb547;color:#2a1a00;font:700 12.5px system-ui,sans-serif}';
    document.head.appendChild(css);
    var b = document.createElement('div'); b.id = 'w3dTrialBar';
    var t = document.createElement('div'); t.className = 't';
    t.textContent = '스튜디오: ' + T.label.join(' · ');
    var btn = document.createElement('button'); btn.type = 'button'; btn.textContent = '원래대로';
    btn.addEventListener('click', T.off);
    b.appendChild(t); b.appendChild(btn); document.body.appendChild(b);
    t.addEventListener('click', function(){ if (window.__w3dTrialToast) window.__w3dTrialToast(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bar); else bar();
})();
