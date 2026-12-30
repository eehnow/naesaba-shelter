/* 강아지·고양이 털무늬 (2026-12-30)
   · 무늬 그림 파일이 없다. 몸 위치(기본 자세)로 무늬를 계산해 512 그림 1장으로 한 번만 굽는다. 매 프레임 비용 0
   · 모든 몸이 같은 규칙을 쓴다. 눈·코·입은 원본 그림을 그대로 남긴다 (assets/pet_coats/<몸>.webp = 남길 곳)
   · 굽은 그림은 최대 POOL 장만 두고 돌려 쓴다 (멀어진 아이 것을 재사용)
   쓰는 법
     PetCoats.names(type)                → [{ id, label }]  그 몸에 고를 수 있는 무늬
     PetCoats.pick(type, seed)           → { id, seed }     씨앗 숫자 → 늘 같은 무늬
     PetCoats.wear(renderer, root, type, coat, done)        root(복제본)에 입히기 · 다시 부르면 갈아입기
     PetCoats.keep(renderer, root)       화면에 나와 있는 동안 (true = 보여도 됨 · 그림이 재사용됐으면 다시 굽는다) */
(function(){
  'use strict';
  var T = window.THREE, SIZE = 512, POOL = 12, DIR = 'assets/pet_coats/';
  var BODY = /*BODY*/{
    baekgu: {eye:[0.003,0.188,0.384],lat:[1,0,0],ed:0.168,nose:[0.003,0.148,0.499],top:0.348,back:0.037,belly:-0.271,hw:0.174,foot:-0.419,hipZ:-0.305,neckZ:0.215,tail:[-0.002,0.021,-0.422],rest:[1.00085,0,0,-0.00488,0,1.00085,0,-0.02596,0,0,1.00085,-0.30463],ears:[[-0.159,0.331,0.244,11.98,-0.48,1.69,0,10.04,1.6,0,0,14.39],[0.165,0.328,0.237,13.22,0.69,3.02,0,10.94,0.16,0,0,15.48]],prick:1},
    bichon: {eye:[0.083,0.203,0.406],lat:[0.959,-0.033,-0.28],ed:0.153,nose:[0.106,0.15,0.487],top:0.418,back:0.072,belly:-0.28,hw:0.191,foot:-0.418,hipZ:-0.325,neckZ:0.32,tail:[-0.012,0.069,-0.413],rest:[1.00405,0,0,-0.0323,0,1.00405,0,0.003,0,0,1.00405,-0.32532],ears:[[-0.204,0.214,0.287,15.67,0.42,4.24,0,7.4,-0.02,0,0,8.92],[0.214,0.204,0.227,17.59,1.41,0.24,0,7.5,-0.3,0,0,6.18]],prick:0},
    cat_cheese: {eye:[0.004,0.129,0.444],lat:[1,0,0.023],ed:0.154,nose:[0.003,0.079,0.486],top:0.303,back:0.092,belly:-0.235,hw:0.15,foot:-0.35,hipZ:-0.255,neckZ:0.303,tail:[0.019,0.067,-0.351],rest:[0.99995,0,0,0.01411,0,0.99995,0,0.00665,0,0,0.99995,-0.25453],ears:[[-0.143,0.287,0.326,12.98,3.24,-1.32,0,15.05,-1.15,0,0,15.24],[0.143,0.283,0.311,13.01,-2.16,1.58,0,16.93,-2.99,0,0,14.67]],prick:1},
    cat_chubby: {eye:[-0.001,0.15,0.436],lat:[1,0,-0.008],ed:0.191,nose:[0,0.118,0.498],top:0.335,back:0.148,belly:-0.311,hw:0.222,foot:-0.391,hipZ:-0.256,neckZ:0.32,tail:[0.027,0.123,-0.337],rest:[1.00183,0,0,-0.0009,0,1.00183,0,0.03312,0,0,1.00183,-0.25638],ears:[[-0.177,0.305,0.312,10.67,-0.24,0.2,0,9.82,0.19,0,0,12.57],[0.177,0.303,0.312,10.55,0.88,-0.22,0,9.33,-0.37,0,0,12.93]],prick:1},
    dachshund: {eye:[0.048,0.237,0.38],lat:[0.949,0,-0.316],ed:0.156,nose:[0.085,0.152,0.491],top:0.34,back:0.026,belly:-0.25,hw:0.139,foot:-0.342,hipZ:-0.259,neckZ:0.299,tail:[0.014,-0.004,-0.338],rest:[0.99912,0,0,-0.00061,0,0.99912,0,-0.04039,0,0,0.99912,-0.25855],ears:[[-0.138,0.221,0.261,15.13,-1.26,6.51,0,9.09,2.04,0,0,13.76],[0.167,0.178,0.221,31.67,4.34,3.78,0,7.69,2.19,0,0,10.94]],prick:0},
    golden_retriever: {eye:[0.054,0.321,0.344],lat:[0.949,-0.014,-0.314],ed:0.146,nose:[0.104,0.256,0.494],top:0.442,back:0.074,belly:-0.318,hw:0.189,foot:-0.444,hipZ:-0.203,neckZ:0.325,tail:[0.027,0.003,-0.283],rest:[0.99997,0,0,-0.00015,0,0.99997,0,-0.02007,0,0,0.99997,-0.20301],ears:[[-0.153,0.244,0.203,17.68,-3.12,8.69,0,6.11,-3.79,0,0,8.51],[0.19,0.253,0.169,22.61,1.52,0.51,0,7.17,0.24,0,0,8.89]],prick:0},
    husky_malamute: {eye:[0.002,0.2,0.366],lat:[0.994,0,-0.111],ed:0.171,nose:[0.017,0.143,0.5],top:0.358,back:0.077,belly:-0.312,hw:0.204,foot:-0.435,hipZ:-0.286,neckZ:0.296,tail:[0.012,0.019,-0.367],rest:[1.00868,0,0,0.00068,0,1.00868,0,-0.0427,0,0,1.00868,-0.28626],ears:[[-0.147,0.33,0.245,11.4,-0.11,2.46,0,9.15,-2.2,0,0,8.96],[0.115,0.322,0.219,15.11,7.48,2.24,0,11.68,-0.33,0,0,10.37]],prick:1},
    maltese: {eye:[0.071,0.222,0.395],lat:[0.905,-0.024,-0.424],ed:0.167,nose:[0.116,0.16,0.49],top:0.381,back:0.044,belly:-0.255,hw:0.197,foot:-0.402,hipZ:-0.259,neckZ:0.282,tail:[0.016,0.022,-0.34],rest:[1.01226,0,0,0.00015,0,1.01226,0,-0.03765,0,0,1.01226,-0.25882],ears:[[-0.205,0.178,0.341,14.6,-2.26,0.87,0,6.62,1.77,0,0,8.48],[0.207,0.158,0.266,22,0.7,1.54,0,6.48,-0.22,0,0,6.05]],prick:0},
    mix_large_floppy: {eye:[0.082,0.321,0.364],lat:[0.914,-0.007,-0.405],ed:0.15,nose:[0.137,0.262,0.49],top:0.457,back:0.114,belly:-0.355,hw:0.233,foot:-0.461,hipZ:-0.254,neckZ:0.311,tail:[0.038,-0.034,-0.334],rest:[1.00058,0,0,0.00034,0,1.00058,0,0.00425,0,0,1.00058,-0.25443],ears:[[-0.125,0.313,0.201,30.27,-11.33,13.55,0,6.56,-2.55,0,0,8.58],[0.197,0.299,0.168,23.5,5.49,1.05,0,6.36,-0.67,0,0,7.84]],prick:0},
    mix_med_floppy: {eye:[0.082,0.316,0.361],lat:[0.929,0.014,-0.369],ed:0.145,nose:[0.134,0.267,0.491],top:0.432,back:0.086,belly:-0.236,hw:0.2,foot:-0.435,hipZ:-0.303,neckZ:0.303,tail:[0.055,0.016,-0.384],rest:[1.00107,0,0,0.00031,0,1.00107,0,0.00483,0,0,1.00107,-0.30343],ears:[[-0.115,0.32,0.216,25.17,-7.69,4.85,0,8.35,0.3,0,0,13.94],[0.19,0.323,0.173,31.6,10.01,2.09,0,7.52,0.88,0,0,12.02]],prick:0},
    mix_med_prick: {eye:[0.076,0.251,0.376],lat:[0.907,0.015,-0.422],ed:0.133,nose:[0.13,0.2,0.493],top:0.352,back:0.063,belly:-0.239,hw:0.19,foot:-0.43,hipZ:-0.235,neckZ:0.329,tail:[0.025,0.01,-0.315],rest:[1.00064,0,0,-0.00049,0,1.00064,0,-0.01361,0,0,1.00064,-0.23536],ears:[[-0.115,0.338,0.33,17.94,0.38,9.55,0,11.19,-6.04,0,0,12.82],[0.14,0.328,0.243,17.16,1.85,2.85,0,12.34,1.79,0,0,7.94]],prick:1},
    mix_med_semiprick: {eye:[0.006,0.237,0.391],lat:[1,0,0.019],ed:0.172,nose:[0.004,0.171,0.495],top:0.37,back:0.066,belly:-0.244,hw:0.164,foot:-0.399,hipZ:-0.287,neckZ:0.311,tail:[0.004,0.061,-0.367],rest:[1.00046,0,0,0.00046,0,1.00046,0,-0.01542,0,0,1.00046,-0.28706],ears:[[-0.145,0.329,0.286,12.19,-7.71,2.57,0,14.28,1.41,0,0,15.97],[0.149,0.326,0.255,13.77,6.6,-0.75,0,13.55,-0.46,0,0,11.84]],prick:0.6},
    mix_small: {eye:[0.028,0.239,0.384],lat:[1,0,-0.018],ed:0.216,nose:[0.03,0.192,0.497],top:0.421,back:0.086,belly:-0.293,hw:0.209,foot:-0.422,hipZ:-0.309,neckZ:0.297,tail:[-0.002,0.013,-0.389],rest:[1.00052,0,0,-6e-05,0,1.00052,0,-0.01591,0,0,1.00052,-0.30912],ears:[[-0.219,0.305,0.244,13.78,-7.3,-0.22,0,8.79,3.82,0,0,10.06],[0.236,0.303,0.219,14.72,6.53,-0.72,0,8.72,1.96,0,0,10.47]],prick:0},
    mix_small_prick: {eye:[0.014,0.192,0.399],lat:[1,-0.03,0.005],ed:0.199,nose:[0.013,0.137,0.498],top:0.372,back:0.046,belly:-0.301,hw:0.194,foot:-0.444,hipZ:-0.288,neckZ:0.306,tail:[0.004,-0.007,-0.368],rest:[1.00242,0,0,0.00076,0,1.00242,0,-0.04131,0,0,1.00242,-0.28774],ears:[[-0.193,0.306,0.26,10.44,-0.62,2.21,0,8.57,-0.12,0,0,16],[0.193,0.298,0.241,11.54,2.36,1.23,0,9.15,-0.59,0,0,13.51]],prick:1},
    papillon: {eye:[0.028,0.173,0.406],lat:[0.996,0,-0.092],ed:0.18,nose:[0.037,0.127,0.498],top:0.339,back:0.032,belly:-0.279,hw:0.259,foot:-0.398,hipZ:-0.168,neckZ:0.345,tail:[0.035,0.008,-0.248],rest:[1.00254,0,0,0.00046,0,1.00254,0,-0.04097,0,0,1.00254,-0.16825],ears:[[-0.207,0.248,0.271,8.07,-0.26,-0.47,0,5.77,1.43,0,0,11.88],[0.212,0.233,0.26,9.07,1.61,1.89,0,6.13,1.83,0,0,10.47]],prick:1},
    pome_spitz: {eye:[0.019,0.211,0.401],lat:[0.968,0,-0.25],ed:0.198,nose:[0.044,0.163,0.498],top:0.426,back:0.116,belly:-0.316,hw:0.23,foot:-0.449,hipZ:-0.297,neckZ:0.301,tail:[0.019,0.051,-0.377],rest:[1.00131,0,0,0.00113,0,1.00131,0,0.00481,0,0,1.00131,-0.29732],ears:[[-0.162,0.371,0.269,10.78,-2.95,2.04,0,11.81,-1.5,0,0,9.53],[0.174,0.376,0.243,10.78,2.43,0.2,0,12.38,0.19,0,0,12.01]],prick:1},
    poodle: {eye:[0.05,0.198,0.396],lat:[0.931,-0.006,-0.365],ed:0.156,nose:[0.087,0.155,0.491],top:0.412,back:0.051,belly:-0.267,hw:0.179,foot:-0.417,hipZ:-0.276,neckZ:0.326,tail:[0.006,0.045,-0.356],rest:[1.0042,0,0,-9e-05,0,1.0042,0,-0.03054,0,0,1.0042,-0.27566],ears:[[-0.199,0.211,0.28,11.89,-0.77,3.65,0,7.06,0.59,0,0,7.1],[0.234,0.189,0.22,17.21,1.09,1.33,0,8.05,-0.08,0,0,7.08]],prick:0},
    pyrenees_chow: {eye:[0.068,0.291,0.379],lat:[0.892,0.015,-0.452],ed:0.135,nose:[0.123,0.232,0.488],top:0.417,back:0.127,belly:-0.274,hw:0.196,foot:-0.419,hipZ:-0.264,neckZ:0.323,tail:[0.035,0.067,-0.344],rest:[0.99973,0,0,6e-05,0,0.99973,0,0.02263,0,0,0.99973,-0.26448],ears:[[-0.146,0.298,0.246,37.62,-10.17,14.54,0,10.16,-3.46,0,0,8.61],[0.192,0.304,0.211,37.81,15.79,2.98,0,11.25,0.11,0,0,11.54]],prick:0},
    welsh_corgi: {eye:[0.011,0.168,0.403],lat:[0.998,-0.062,-0.012],ed:0.16,nose:[0.012,0.102,0.484],top:0.313,back:0.041,belly:-0.311,hw:0.203,foot:-0.411,hipZ:-0.355,neckZ:0.263,tail:[0.003,-0.065,-0.436],rest:[1.00364,0,0,0.00116,0,1.00364,0,-0.04921,0,0,1.00364,-0.35532],ears:[[-0.145,0.298,0.271,11,0.71,2.16,0,8.51,-3.91,0,0,13.99],[0.161,0.291,0.255,10.81,-1.64,0.38,0,8.98,-0.49,0,0,14.63]],prick:1}
  }/*END*/;

  /* ---------- 색 (게임의 따뜻한 톤) ---------- */
  var C = {
    white: '#f7f1e6', milk: '#f1e4cd', cream: '#eacfa4', lemon: '#e9c083', gold: '#d6aa6c', honey: '#c9935a', orange: '#d98c4e', red: '#b06a3c', rust: '#9a4d25',
    fawn: '#cf9f6d', tan: '#c28c5c', tanDeep: '#a96c3c', brown: '#7d4a2a', choco: '#5b3724', liver: '#6d4433', black: '#2b2726', soot: '#3a3533', charcoal: '#4a4644',
    grey: '#8b8782', silver: '#b9b4ab', blue: '#767b84', smoke: '#5f5d5e', wolf: '#8d7f6d', taupe: '#a08c78', seal: '#4b3630', ivory: '#efe2cc', sand: '#d8bb8f', pink: '#e8a99a'
  };

  /* ---------- 무늬를 그리는 곳 ---------- */
  var VS = [
    'attribute vec4 skinIndex; attribute vec4 skinWeight;',
    'uniform mat4 uFit; uniform vec3 uOff; varying vec3 vP; varying vec3 vN; varying vec4 vW; varying float vT; varying vec2 vU;',
    'vec4 part(float j){ float neck = step(3.5, j) * step(j, 5.5), head = step(5.5, j) * step(j, 7.5);',
    '  float leg = step(8.5, j) * step(j, 13.5) + step(14.5, j) * step(j, 19.5) + step(19.5, j) * step(j, 29.5), tail = step(29.5, j);',
    '  return vec4(head, neck, leg, tail); }',
    'void main(){',
    '  vP = (uFit * vec4(position, 1.0)).xyz; vN = normalize(mat3(uFit) * normal); vU = uv;',
    '  vW = part(skinIndex.x) * skinWeight.x + part(skinIndex.y) * skinWeight.y + part(skinIndex.z) * skinWeight.z + part(skinIndex.w) * skinWeight.w;',
    '  vec4 t = clamp((skinIndex - 30.0) / 4.0, 0.0, 1.0) * step(29.5, skinIndex); vT = dot(t, skinWeight) / max(vW.w, 0.01);',
    '  gl_Position = vec4(uv * 2.0 - 1.0 + uOff.xy, uOff.z, 1.0); }'
  ].join('\n');
  var FS = [
    'precision highp float;',
    'varying vec3 vP; varying vec3 vN; varying vec4 vW; varying float vT; varying vec2 vU;',
    'uniform sampler2D uMap, uKeep;',
    'uniform vec3 uEye, uLat, uUp, uFw, uNose; uniform float uEd, uTop, uBack, uBelly, uHw, uFoot, uHip, uNeck;',
    'uniform vec3 uEarC[2]; uniform mat3 uEarM[2]; uniform float uPrick;',
    'uniform vec3 cA, cB, cC, cW, cD;',
    'uniform vec4 uBlob[18]; uniform float uBlobC[18];',
    'uniform float uSeed, uSoft, uWarp, uFur;',
    'uniform float uSaddle, uSaddleY, uUnder, uSable, uTan, uPoint, uMask, uCap;',
    'uniform vec4 uStripe; /* 고등어 · 소용돌이 · 호피 · 이마/다리/꼬리 줄 */',
    'uniform float uStripeN, uTickN, uTick, uMerle, uTort, uRoan, uIro, uOrig;',
    'uniform vec2 uEar; uniform float uEar2, uHusky, uTailTip, uBlaze, uMuzzle, uBib, uCollar, uRise; uniform vec4 uSock; uniform float uTailB, uCurl;',
    'float h1(vec3 q){ q = fract(q * 0.1031); q += dot(q, q.zyx + 31.32); return fract((q.x + q.y) * q.z); }',
    'float vn(vec3 q){ vec3 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(mix(h1(i), h1(i + vec3(1,0,0)), f.x), mix(h1(i + vec3(0,1,0)), h1(i + vec3(1,1,0)), f.x), f.y),',
    '             mix(mix(h1(i + vec3(0,0,1)), h1(i + vec3(1,0,1)), f.x), mix(h1(i + vec3(0,1,1)), h1(i + vec3(1,1,1)), f.x), f.y), f.z) * 2.0 - 1.0; }',
    'float ss(float a, float b, float x){ return smoothstep(a, b, x); }',
    'vec3 toS(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }',
    'vec3 toL(vec3 c){ return mix(c / 12.92, pow((max(c, vec3(0.0)) + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }',
    'void main(){',
    '  vec3 orig = toS(texture2D(uMap, vU).rgb); orig = clamp((orig * 1.06 - 0.5) * 1.03 + 0.5, 0.0, 1.0); orig = mix(vec3(dot(orig, vec3(0.299, 0.587, 0.114))), orig, 1.06);',
    '  vec2 kv = vec2(vU.x, vU.y * 0.5); float keep = texture2D(uKeep, vec2(kv.x, min(kv.y, 0.499))).r; keep = ss(0.12, 0.7, keep);',
    '  if (uOrig > 0.5){ gl_FragColor = vec4(toL(clamp(orig, 0.0, 1.0)), 1.0); return; }',
    '  vec3 p = vP, n = normalize(vN), S = vec3(uSeed * 7.13, uSeed * 3.71, uSeed * 5.37);',
    '  float eraw = texture2D(uKeep, vec2(vU.x, max(vU.y * 0.5, 0.001) + 0.5)).r; float head = max(ss(0.35, 0.75, vW.x), max(ss(0.3, 0.7, eraw), ss(0.0, 0.05, p.y - uEye.y + 0.02) * step(0.05, p.z))), leg = ss(0.3, 0.8, vW.z), tail = ss(0.35, 0.75, vW.w), body = (1.0 - head) * (1.0 - tail);',
    '  float by = (p.y - uBelly) / (uBack - uBelly), ly = (p.y - uFoot) / (uBelly - uFoot);',
    '  vec3 h = vec3(dot(p - uEye, uLat), dot(p - uEye, uUp), dot(p - uEye, uFw)) / uEd; float ax = abs(h.x);',
    '  vec3 nl = vec3(dot(uNose - uEye, uLat), dot(uNose - uEye, uUp), dot(uNose - uEye, uFw)) / uEd;',
    /* 털결: 몸은 앞뒤로, 다리는 위아래로 길게 */
    '  vec3 fq = mix(vec3(62.0, 62.0, 15.0), vec3(62.0, 15.0, 62.0), max(leg, tail * 0.6)); fq = mix(fq, vec3(58.0, 30.0, 30.0), head);',
    '  float lo = vn(p * 7.0 + S), mid = vn(p * 17.0 - S), fur = vn(p * fq + S) * 0.65 + vn(p * fq * 2.1 - S) * 0.35;',
    '  fur = mix(fur, vn(p * 46.0 + S), uCurl);',
    '  float J = lo * 0.62 * uWarp + mid * 0.38 * uWarp + fur * uFur;',
    '  float ear = eraw; ear = ss(0.38, 0.62, ear + J * 0.3 * ss(0.03, 0.3, ear) * ss(0.97, 0.7, ear)); vec2 ears = vec2(ear * step(h.x, 0.0), ear * step(0.0, h.x));',
    '  vec3 c = cA;',
    /* 배·안쪽은 조금 밝게 */
    '  float under = ss(-0.15, -0.75, n.y + J * 0.25) * (1.0 - head) + ss(0.42, 0.12, by + J * 0.25) * body * 0.6;',
    '  c = mix(c, mix(cA, cW, 0.62), clamp(under, 0.0, 1.0) * uUnder);',
    '  c = mix(c, mix(cA, cW, 0.7), uUnder * head * ss(0.18, -0.5, h.y + J * 0.2) * ss(1.2, 0.4, ax) * ss(-0.1, 0.5, h.z));',
    /* 등판 */
    '  float sad = ss(uSaddleY - uSoft, uSaddleY + uSoft, by + J * 0.35 - leg * 0.35 - ss(uNeck - 0.02, uNeck + 0.16, p.z) * 0.1) * (1.0 - head) * (1.0 - tail);',
    '  sad = max(sad, tail * ss(0.0, 0.3, n.y + 0.5 + J * 0.3)); c = mix(c, cB, sad * uSaddle);',
    /* 흑갈 무늬: 눈썹 점 · 주둥이 옆 · 가슴 · 발 */
    '  float brow = ss(0.3, 0.17, length(vec2((ax - 0.42) * 1.15, h.y - 0.5)) + J * 0.05) * ss(-0.35, 0.1, h.z);',
    '  float cheek = ss(-0.02, -0.26, h.y - ax * 0.05 + J * 0.14) * ss(-0.95, -0.55, h.z) * ss(1.45, 1.05, ax + J * 0.1);',
    '  float chest = ss(0.16, 0.1, length(vec2(abs(p.x) - 0.05, (p.y - mix(uBelly, uBack, 0.42)) * 0.9)) + J * 0.03) * ss(0.35, 0.7, n.z) * body;',
    '  float feet = leg * ss(0.95, 0.55, ly + J * 0.22 + (n.z > 0.0 ? 0.0 : 0.16));',
    '  float vent = ss(0.1, 0.06, length(vec3(p.x * 0.9, p.y - uBack + 0.13, p.z - uHip + 0.14))) * ss(-0.2, -0.7, n.z);',
    '  c = mix(c, cC, uTan * clamp(max(max(brow, cheek * head), max(chest, max(feet, vent))), 0.0, 1.0));',
    /* 얼굴·귀·발·꼬리 끝이 진한 무늬 */
    '  float face = ss(1.05, 0.35, length(vec3(h.x, (h.y + 0.08) * 0.95, (h.z - 0.2) * 0.6)) + J * 0.12);',
    '  float pts = max(max(head * face, ear), max(leg * ss(1.0, 0.25, ly + J * 0.2), tail * ss(-0.1, 0.45, vT + J * 0.15)));',
    '  c = mix(c, cB, uPoint * pts);',
    '  c = mix(c, cB, uMask * head * ss(0.05, -0.12, length((h - vec3(nl.x * 0.6, nl.y * 0.75, nl.z * 0.75)) / vec3(0.62, 0.5, 0.9)) - 0.95 + J * 0.2));',
    /* 이마 모자 (허스키) */
    '  float cap = ss(-0.1, 0.1, h.y - 0.34 + ss(0.0, 0.32, 0.32 - ax) * -0.12 + ax * 0.12 + ss(0.75, 1.15, ax) * 0.55 + J * 0.12) * (1.0 - brow * 0.95);',
    '  cap = max(cap, ss(-0.25, -0.6, h.z - 0.1 + J * 0.2) * ss(-0.75, -0.45, h.y + J * 0.2)); c = mix(c, cB, uCap * head * clamp(cap, 0.0, 1.0));',
    /* 덩어리 얼룩: 물결치는 경계 + 털결 */
    '  vec3 wp = p + vec3(vn(p * 9.0 + S.yzx), vn(p * 9.0 + S.zxy + 9.0), lo) * 0.046 * uWarp;',
    '  float mb = 9.0, mc = 9.0; for (int i = 0; i < 18; i++){ if (uBlob[i].w > 0.0){ float d = (length(wp - uBlob[i].xyz) - uBlob[i].w); if (uBlobC[i] < 0.5) mb = min(mb, d); else mc = min(mc, d); } }',
    '  float bj = fur * uFur * 0.05 + mid * 0.008 * uWarp, bs = 0.006 + uSoft * 0.05;',
    '  c = mix(c, cC, ss(bs, -bs, mc + bj)); c = mix(c, cB, ss(bs, -bs, mb + bj));',
    '  c = mix(c, mix(cB, cC, uEar2), ears.x * uEar.x); c = mix(c, cB, ears.y * uEar.y); c = mix(c, cB, uTailB * tail * ss(0.0, 0.2, vT + J * 0.1));',
    /* 카오스(삼색 섞임) */
    '  float tv = vn(p * 10.0 + S.zxy) * 0.6 + vn(p * 24.0 + S) * 0.4 + fur * 0.28; c = mix(c, cC, uTort * ss(-0.02, 0.12, tv - 0.02));',
    /* 줄무늬 */
    '  float side = ss(0.05, 0.3, by + J * 0.2), w1 = vn(p * vec3(6.0, 5.0, 9.0) + S) * 0.55 + mid * 0.18;',
    '  float zz = (p.z - uHip) / (uNeck - uHip);',
    '  float st = sin((zz * uStripeN + (by - 0.6) * (by - 0.6) * 0.9 + w1 * 0.55) * 6.2832);',
    '  float thick = 0.22 + 0.34 * vn(p * vec3(8.0, 11.0, 8.0) - S) + (by - 0.6) * 0.35;',
    '  float mk = ss(0.42, 0.78, st + thick * 0.45 - 0.16 + ss(0.1, 0.55, vn(p * vec3(13.0, 17.0, 13.0) + S.zxy)) * -0.75 + fur * 0.3) * (0.86 + lo * 0.2) * side * (1.0 - leg * 0.55) * (1.0 - ss(0.95, 1.12, zz) * 0.35);',
    '  mk = max(mk, ss(0.055, 0.03, abs(p.x) + fur * 0.012 - 0.004) * ss(0.25, 0.7, n.y));',          /* 등줄 */
    '  vec2 sw = vec2((zz - 0.42) * 1.25, by - 0.42); float an = atan(sw.y, sw.x), r = length(sw * vec2(1.0, 0.86)) + w1 * 0.1 + 0.05 * sin(an + uSeed);',
    '  float cl = ss(0.1, 0.5, sin(r * 17.5 + an * (uSeed > 4.5 ? 1.0 : -1.0) - 0.6) + fur * 0.3 + vn(p * 13.0 - S) * 0.45 - 0.1) * ss(0.78, 0.6, r) * 0.92; cl = max(cl, ss(0.075, 0.045, abs(abs(p.x) - 0.0) + fur * 0.012) * ss(0.25, 0.7, n.y)); cl = max(cl, ss(0.2, 0.6, st) * ss(0.6, 0.75, r) * side * 0.9);',
    '  float br = ss(-0.1, 0.75, sin((zz * uStripeN * 3.0 + by * 1.1 + w1 * 1.7) * 6.2832) * 0.75 + vn(p * vec3(12.0, 9.0, 34.0) + S) * 1.1 + fur * 0.7 - 0.12) * (0.62 + lo * 0.25);',
    '  float tb = max(mk * uStripe.x, cl * uStripe.y) * body; tb = max(tb, br * uStripe.z * (1.0 - tail * 0.2) * (1.0 - head * 0.45));',
    '  float hb = ss(0.18, 0.62, cos(h.x * 15.5 + w1 * 0.8) + fur * 0.25) * ss(0.42, 0.56, h.y) * ss(0.62, 0.42, ax) * ss(-1.4, -1.0, h.z);',
    '  hb = max(hb, ss(0.3, 0.72, sin((h.y + 0.32 + ax * 0.22) * 15.0) + fur * 0.25) * ss(0.78, 0.95, ax) * ss(0.12, -0.02, h.y) * ss(-0.72, -0.55, h.y));',
    '  hb = max(hb, ss(0.3, 0.7, st + thick * 0.4) * ss(-0.75, -1.1, h.z) * ss(0.2, 0.7, by));',
    '  float lb = ss(0.25, 0.7, sin(p.y * 74.0 + w1 * 2.2) + fur * 0.3) * ss(0.0, 0.4, ly) * leg, tl = ss(0.1, 0.6, sin(vT * 21.0 + w1 * 0.6 + 0.6)) * tail; tl = max(tl, tail * ss(0.8, 0.95, vT));',
    '  tb = max(tb, uStripe.w * max(hb * head * (1.0 - ear), max(lb * 0.85, tl))); c = mix(c, cD, clamp(tb, 0.0, 1.0));',
    /* 멀·점박이·서리 */
    '  float ml = vn(p * 11.0 + S.yzx) * 0.6 + vn(p * 27.0 - S) * 0.4 + fur * 0.2; c = mix(c, cD, uMerle * ss(0.16, 0.3, ml));',
    '  c = mix(c, cD, uSable * (0.25 + 0.75 * ss(0.3, 0.95, by + lo * 0.1)) * (0.42 + 0.58 * ss(-0.5, 0.75, fur + lo * 0.3)) * (1.0 - leg * 0.7) * (1.0 - head * 0.55));',
    /* 흰 무늬 (맨 나중에 덮는다) */
    '  float wm = 0.0;',
    '  float bw = uBlaze * (0.62 + 0.38 * ss(0.95, 0.1, h.y)); wm = max(wm, step(0.001, uBlaze) * head * ss(0.05, -0.05, abs(h.x - nl.x * ss(0.6, 0.0, h.y) * 0.8) - bw + J * 0.07) * ss(-0.55, -0.2, h.z) * ss(1.75, 1.2, h.y + J * 0.2));',
    '  float mz = length((h - vec3(nl.x * 0.7, nl.y * 0.9 - 0.12, nl.z * 0.7)) / vec3(0.66, 0.56, 0.98)); wm = max(wm, step(0.001, uMuzzle) * head * ss(0.07, -0.07, mz - uMuzzle + J * 0.12));',
    '  wm = max(wm, step(0.001, uMuzzle) * head * ss(0.1, -0.1, h.y + 0.72 + (1.0 - uMuzzle) * 0.6 + J * 0.15));',
    '  if (uHusky > 0.0){ float dk = ss(-0.09, 0.09, h.y - 0.3 - 0.55 * ss(0.3, 0.0, ax) * ss(0.12, 0.0, ax) + ss(0.62, 1.15, ax) * 0.75 + J * 0.1); dk *= 1.0 - ss(0.34, 0.2, length(vec2((ax - 0.42) * 0.95, h.y - 0.52)) + J * 0.05); dk *= 1.0 - 0.9 * ss(0.1, 0.04, ax + J * 0.03) * ss(1.15, 0.8, h.y); wm = max(wm, head * (1.0 - dk) * ss(-0.75, -0.45, h.z + J * 0.15) * (1.0 - ear)); }',
    '  float bib = ss(0.06, -0.06, length(vec2(p.x / (uHw * 1.05), (by - 0.75) / 1.15)) - uBib + J * 0.14) * ss(-0.05, 0.4, n.z + J * 0.1) * ss(uNeck - 0.2, uNeck - 0.06, p.z); wm = max(wm, step(0.001, uBib) * bib * (1.0 - head));',
    '  float cz = p.z + (p.y - uBack) * 0.55 - (uNeck - 0.075); wm = max(wm, step(0.001, uCollar) * ss(0.02, -0.02, abs(cz) - uCollar + J * 0.045) * (1.0 - head) * (1.0 - leg));',
    '  wm = max(wm, step(-0.9, uRise) * ss(0.07, -0.07, by - uRise + J * 0.15) * (1.0 - head) * (1.0 - tail));',
    '  float sk = p.z > 0.0 ? (p.x > 0.0 ? uSock.x : uSock.y) : (p.x > 0.0 ? uSock.z : uSock.w); wm = max(wm, step(0.001, sk) * leg * ss(0.09, -0.09, ly - sk + J * 0.2));',
    '  wm = max(wm, tail * step(0.001, uTailTip) * ss(-0.07, 0.07, vT - 1.0 + uTailTip + J * 0.1));',
    '  c = mix(c, cW, clamp(wm, 0.0, 1.0));',
    '  float wht = ss(0.10, 0.03, distance(c, cW));',
    '  if (uTick > 0.0){ vec3 g = p * uTickN + S, ce = floor(g); float hh = h1(ce); vec3 of = vec3(h1(ce + 3.1), h1(ce + 5.7), h1(ce + 9.2)) * 0.5 + 0.25; float d = length(fract(g) - of) + fur * 0.05; c = mix(c, cB, step(1.0 - uTick, hh) * ss(0.02, -0.04, d - 0.12 - 0.17 * h1(ce + 1.7)) * wht); }',
    '  c = mix(c, cB, uRoan * wht * ss(0.0, 0.5, vn(p * 60.0) + fur * 0.8 + lo * 0.4) * (1.0 - head * 0.6));',
    /* 이로치 */
    '  if (uIro > 0.5){ vec3 k = 0.5 + 0.5 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + p.z * 1.1 + p.y * 0.7 + lo * 0.16)); c = mix(vec3(0.97, 0.95, 0.95), k, 0.34); }',
    /* 털의 잔결과 은은한 얼룩, 안쪽 귀 */
    '  float L = dot(c, vec3(0.299, 0.587, 0.114)); c *= 1.0 + lo * 0.035 + mid * 0.02 + fur * mix(0.075, 0.03, L); c += (1.0 - L) * 0.02 * fur;',
    '  c *= 1.0 - 0.10 * ss(-0.2, -0.95, n.y) * (1.0 - head); c = mix(c, c * vec3(1.03, 1.0, 0.955), ss(0.2, 1.0, by) * 0.6);',
    '  float inn = 0.0; for (int i = 0; i < 2; i++){ vec3 q = uEarM[i] * (p - uEarC[i]); inn = max(inn, ss(0.86, 0.5, length(q) + J * 0.05)); }',
    '  inn *= uPrick * ss(0.25, 0.6, dot(n, uFw)) * ss(0.35, 0.6, h.y); vec3 ip = mix(vec3(0.93, 0.70, 0.62), c, 0.28); ip = mix(ip, ip * 0.62, ss(0.45, 0.15, L)); c = mix(c, ip, inn * 0.85);',
    '  c = mix(c, orig, keep); gl_FragColor = vec4(toL(clamp(c, 0.0, 1.0)), 1.0); }'
  ].join('\n');
  /* 조각 가장자리 밖을 이웃 색으로 채운다 (줄여 볼 때 틈이 안 보이게) */
  var FS2 = [
    'precision highp float; varying vec2 vU; uniform sampler2D uT; uniform vec3 cA; uniform float uPx;',
    'vec3 toL(vec3 c){ return pow(c, vec3(2.2)); }',
    'void main(){ vec4 a = texture2D(uT, vU); if (a.a > 0.5){ gl_FragColor = vec4(a.rgb, 1.0); return; } vec4 s = vec4(0.0);',
    '  for (int r = 1; r <= 4; r++){ for (int k = 0; k < 8; k++){ float g = float(k) * 0.7854; s += texture2D(uT, vU + vec2(cos(g), sin(g)) * float(r) * uPx); } if (s.a > 0.5) break; }',
    '  gl_FragColor = vec4(s.a > 0.0 ? s.rgb / s.a : toL(cA), 1.0); }'
  ].join('\n');

  /* ---------- 씨앗 → 숫자 ---------- */
  function rng(s){ s = (s >>> 0) || 1; return function(){ s = (s + 0x6D2B79F5) >>> 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function hash(s){ var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  /* 얼룩 자리: 몸 치수에서 뽑는다 */
  function spot(B, z){
    var m = (B.back + B.belly) / 2, L = B.neckZ - B.hipZ, s = z.s || 1, e = B.ed;
    function hd(x, y, f){ return [B.eye[0] + (B.lat[0] * x + B.fw[0] * f) * e, B.eye[1] + (y + B.lat[1] * x) * e, B.eye[2] + (B.lat[2] * x + B.fw[2] * f) * e]; }
    switch (z.at){
      case 'eye': return hd(0.55 * s, 0.2, -0.12);
      case 'headSide': return hd(0.78 * s, 0.45, -0.55);
      case 'crown': return hd(0.1 * s, 1.15, -0.65);
      case 'nape': return [B.eye[0] * 0.4, B.back + 0.09, B.neckZ - 0.1];
      case 'saddle': return [0.05 * s, B.back - 0.02, B.hipZ + L * 0.5];
      case 'flank': return [B.hw * 0.95 * s, m + 0.06, B.hipZ + L * (z.t || 0.5)];
      case 'shoulder': return [B.hw * 0.95 * s, m + 0.09, B.neckZ - 0.06];
      case 'rump': return [B.hw * 0.4 * s, B.back - 0.04, B.hipZ - 0.02];
      case 'hip': return [B.hw * 0.95 * s, m + 0.05, B.hipZ];
      case 'tail': return [B.tail[0], B.tail[1] + 0.03, B.tail[2] - 0.03];
      case 'loin': return [-0.04 * s, B.back - 0.01, B.hipZ + L * 0.22];
    }
    return [0, 0, 0];
  }
  /* 바둑이식 얼룩 놓기: 머리 1~2 + 몸 2~5, 겹치지 않게 */
  function patches(o, B, r, amt, colors){
    var s = r() < 0.5 ? 1 : -1, e = B.ed, L = [], col = function(){ return colors > 1 ? (r() < 0.5 ? 0 : 1) : 0; };
    function put(at, rad, c, sg, t){ var q = spot(B, { at: at, s: sg || s, t: t }); L.push({ p: q, r: rad * (0.88 + r() * 0.3), c: c == null ? col() : c }); }
    var hk = r();
    if (hk < 0.45){ put('eye', e * 0.42, 0, s); put('headSide', e * 0.62, 0, s); ear(o, s, 1); if (r() < 0.5) ear(o, -s, 1); }
    else { var c2 = col(); put('eye', e * 0.42, 0, 1); put('headSide', e * 0.66, 0, 1); put('eye', e * 0.42, c2, -1); put('headSide', e * 0.66, c2, -1); o.uEar2 = c2 ? 1 : 0; o.uEar.set(1, 1); }
    var pool = [['rump', 0.15], ['saddle', 0.165], ['shoulder', 0.14, 1], ['flank', 0.135, 1], ['hip', 0.14, -1], ['loin', 0.145], ['nape', 0.1], ['flank', 0.1, -1], ['shoulder', 0.1, -1]];
    var n = Math.round(amt), i;
    for (i = pool.length - 1; i > 0; i--){ var j = Math.floor(r() * (i + 1)), t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    var got = [];
    for (i = 0; i < pool.length && got.length < n; i++){
      var q = spot(B, { at: pool[i][0], s: (pool[i][2] || 1) * s, t: 0.3 + r() * 0.45 }), ok = true;
      got.forEach(function(g){ if (Math.hypot(g[0] - q[0], g[1] - q[1], g[2] - q[2]) < 0.19) ok = false; });
      if (!ok) continue; got.push(q);
      var R0 = pool[i][1] * (0.72 + r() * 0.4), cc = col(), f = r() < 0.5 ? 1 : -1;   /* 큰 얼룩 하나에 작은 것 하나를 겹쳐 도장처럼 동그랗지 않게 */
      L.push({ p: q, r: R0, c: cc }, { p: [q[0] * (0.6 + r() * 0.5), q[1] + (r() - 0.35) * 0.12, q[2] + f * R0 * (0.7 + r() * 0.4)], r: R0 * (0.45 + r() * 0.35), c: cc });
    }
    if (r() < 0.75) put('tail', 0.075, 0);
    L.slice(0, 18).forEach(function(b, k){ o.uBlob[k].set(b.p[0], b.p[1], b.p[2], b.r); o.uBlobC[k] = b.c; });
  }
  function ear(o, side, v){ if (side > 0) o.uEar.y = v; else o.uEar.x = v; }   /* x = 오른쪽 귀(-x) · y = 왼쪽 귀(+x) */
  function socks(o, r, lo, hi, p){ var a = ['x', 'y', 'z', 'w']; a.forEach(function(k){ o.uSock[k] = r() < p ? lo + (hi - lo) * r() : 0; }); }
  function one(r, a){ return a[Math.floor(r() * a.length) % a.length]; }

  /* ---------- 무늬 책 ----------  [이름표, 만드는 법(o = 값, r = 난수, B = 몸)] */
  var BOOK = {
    original: ['원래 무늬', function(o){ o.uOrig = 1; }],
    solid: ['한 가지 색', function(o, r, B, a){ var c = one(r, a); o.cA = c; o.cW = c === 'black' || c === 'choco' ? 'charcoal' : 'white'; o.uUnder = c === 'black' || c === 'choco' ? 0.12 : 0.5; if (r() < 0.35){ o.cW = 'white'; o.uBib = 0.32 + r() * 0.2; } }],
    urajiro: ['배가 하얀 털', function(o, r, B, a){ o.cA = one(r, a); o.cW = 'white'; o.uUnder = 1; o.uMuzzle = 0.85 + r() * 0.15; o.uBib = 0.5 + r() * 0.25; o.uSaddle = 0.35; o.uSaddleY = 0.75; o.cB = o.cA === 'black' ? 'black' : 'tanDeep'; socks(o, r, 0.25, 0.5, 0.8); }],
    badook: ['바둑이', function(o, r, B, a){ var c = one(r, a); o.cA = 'white'; o.cB = c; o.cW = 'white'; patches(o, B, r, 2 + r() * 3, 1); if (r() < 0.35) o.uTick = 0.1 + r() * 0.12; }],
    tricolor: ['세 가지 색', function(o, r, B, a){ o.cA = one(r, a); o.cB = 'black'; o.cC = 'tan'; o.cW = 'white'; o.uSaddle = 1; o.uSaddleY = 0.5 + r() * 0.12; o.uTan = 0; o.uEar.set(r() < 0.6 ? 1 : 0, 0); o.uEar.y = o.uEar.x; o.uCap = r() < 0.5 ? 0.9 : 0; o.uBlaze = 0.13 + r() * 0.12; o.uMuzzle = 0.9 + r() * 0.15; o.uBib = 0.65 + r() * 0.2; o.uCollar = r() < 0.5 ? 0.03 + r() * 0.035 : 0; o.uRise = 0.05 + r() * 0.12; socks(o, r, 0.55, 1.05, 1); o.uTailTip = 0.25 + r() * 0.25; }],
    blacktan: ['네눈박이', function(o, r, B, a){ o.cA = one(r, a); o.cC = r() < 0.5 ? 'tan' : 'honey'; o.uTan = 1; o.cW = 'charcoal'; o.uUnder = 0.1; if (r() < 0.45){ o.cW = 'white'; o.uUnder = 0; o.uBib = 0.35 + r() * 0.2; } }],
    bicolor: ['두 가지 색', function(o, r, B, a){ o.cA = one(r, a); o.cW = 'white'; o.uBlaze = r() < 0.75 ? 0.1 + r() * 0.16 : 0; o.uMuzzle = 0.8 + r() * 0.25; o.uBib = 0.6 + r() * 0.3; o.uRise = r() < 0.6 ? 0.08 + r() * 0.2 : -1; socks(o, r, 0.4, 1.0, 0.95); o.uCollar = r() < 0.4 ? 0.035 + r() * 0.04 : 0; o.uTailTip = r() < 0.75 ? 0.2 + r() * 0.35 : 0; o.uSaddle = 0.35; o.uSaddleY = 0.75; o.cB = { black: 'black', grey: 'charcoal', brown: 'choco' }[o.cA] || 'rust'; }],
    brindle: ['호피', function(o, r, B, a){ o.cA = one(r, a); o.cD = r() < 0.5 ? 'choco' : 'black'; o.uStripe.z = 0.92; o.uStripeN = 6 + r() * 3; o.cB = o.cD; o.uMask = r() < 0.6 ? 0.8 : 0; o.uEar.set(0.7, 0.7); o.cW = 'white'; if (r() < 0.6){ o.uBib = 0.4 + r() * 0.3; socks(o, r, 0.2, 0.55, 0.7); if (r() < 0.4) o.uBlaze = 0.09 + r() * 0.06; } }],
    saddle: ['등판 무늬', function(o, r, B, a){ o.cA = one(r, a); o.cB = r() < 0.7 ? 'black' : 'choco'; o.uSaddle = 0.95; o.uSaddleY = 0.55 + r() * 0.14; o.cW = 'milk'; o.uUnder = 0.6; o.uSoft = 0.17; o.uCap = 0; if (r() < 0.5) o.uMask = 0.75; if (r() < 0.4) o.uEar.set(0.8, 0.8); }],
    sable: ['검은 털끝', function(o, r, B, a){ o.cA = one(r, a); o.cD = 'choco'; o.uSable = 0.55 + r() * 0.25; o.cW = 'milk'; o.uUnder = 0.75; o.cB = 'choco'; o.uMask = r() < 0.5 ? 0.6 : 0; o.uEar.set(0.55, 0.55); }],
    merle: ['구름 얼룩', function(o, r, B, a){ var blue = one(r, a) === 'blue'; o.cA = blue ? 'silver' : 'sand'; o.cD = blue ? 'soot' : 'brown'; o.uMerle = 0.95; o.cC = 'tan'; o.uTan = blue ? 0.9 : 0; o.cW = 'white'; o.uBib = 0.5 + r() * 0.25; o.uMuzzle = r() < 0.6 ? 0.9 : 0; o.uBlaze = r() < 0.6 ? 0.1 + r() * 0.1 : 0; socks(o, r, 0.3, 0.8, 0.9); }],
    dots: ['점박이', function(o, r, B, a){ o.cA = 'white'; o.cB = one(r, a); o.cW = 'white'; o.uTick = 0.72; o.uTickN = 14 + r() * 5; o.uEar.set(1, r() < 0.6 ? 1 : 0); if (r() < 0.5){ var q = spot(B, { at: 'eye', s: 1 }); o.uBlob[0].set(q[0], q[1], q[2], B.ed * 0.42); } }],
    roan: ['서리 무늬', function(o, r, B, a){ o.cA = 'white'; o.cB = one(r, a); o.cW = 'white'; patches(o, B, r, 1 + r() * 2, 1); o.uRoan = 0.55; o.uTick = 0.12; }],
    husky: ['허스키', function(o, r, B, a){ var c = one(r, a); o.cA = c; o.cB = c; o.cW = 'white'; o.uSaddle = 0; o.uHusky = 1; o.uMuzzle = 1; o.uRise = 0.3 + r() * 0.16; o.uBib = 0.85; socks(o, r, 1.0, 1.2, 1); o.cD = c === 'black' ? 'black' : (c === 'rust' ? 'choco' : 'soot'); o.uSable = 0.4; o.uTailTip = r() < 0.5 ? 0.35 : 0; }],
    parti: ['얼룩 푸들', function(o, r, B, a){ o.cA = 'white'; o.cB = one(r, a); o.cW = 'white'; patches(o, B, r, 2 + r() * 1.6, 1); o.uSoft = 0.2; }],
    ears: ['귀만 색', function(o, r, B, a){ o.cA = r() < 0.7 ? 'white' : 'milk'; o.cB = one(r, a); o.cW = 'white'; o.uEar.set(0.85, 0.85); o.uSoft = 0.25; o.uUnder = 0.4; if (r() < 0.45){ var q = spot(B, { at: 'loin', s: 1 }); o.uBlob[0].set(q[0], q[1], q[2], 0.1); } }],
    butterfly: ['나비 얼굴', function(o, r, B, a){ var c = one(r, a); o.cA = 'white'; o.cB = c; o.cC = 'tan'; o.cW = 'white'; o.uEar.set(1, 1); [1, -1].forEach(function(s, k){ var q = spot(B, { at: 'eye', s: s }), h = spot(B, { at: 'headSide', s: s }); o.uBlob[k * 2].set(q[0], q[1], q[2], B.ed * 0.44); o.uBlob[k * 2 + 1].set(h[0], h[1], h[2], B.ed * 0.66); }); o.uBlaze = 0.1 + r() * 0.13; o.uMuzzle = 0.95; var z = [['rump', 1], ['flank', 1], ['shoulder', -1], ['hip', -1], ['saddle', 1]], n = 1 + Math.floor(r() * 3), i0 = Math.floor(r() * 5); for (var i = 0; i < n; i++){ var w = z[(i0 + i * 2) % 5], b = spot(B, { at: w[0], s: w[1], t: 0.4 }); o.uBlob[4 + i].set(b[0], b[1], b[2], 0.09 + r() * 0.05); } var tq = spot(B, { at: 'tail' }); if (r() < 0.6) o.uBlob[8].set(tq[0], tq[1], tq[2], 0.07); }],
    badger: ['머리 얼룩', function(o, r, B, a){ o.cA = 'white'; o.cB = one(r, a); o.cW = 'white'; o.uSoft = 0.45; var s = r() < 0.5 ? 1 : -1; [s, -s].forEach(function(g, k){ if (k && r() < 0.4) return; var h = spot(B, { at: 'headSide', s: g }); o.uBlob[k].set(h[0], h[1], h[2], B.ed * (0.7 + r() * 0.15)); ear(o, g, 0.9); }); if (r() < 0.6){ var t = spot(B, { at: 'tail' }); o.uBlob[3].set(t[0], t[1], t[2], 0.1); } }],
    /* 고양이 */
    calico: ['삼색이', function(o, r, B){ o.cA = 'white'; o.cB = 'black'; o.cC = r() < 0.6 ? 'orange' : 'honey'; o.cW = 'white'; patches(o, B, r, 4 + r() * 2, 2); o.uEar.set(1, 0); }],
    tortie: ['카오스', function(o, r){ o.cA = 'black'; o.cB = 'black'; o.cC = r() < 0.7 ? 'red' : 'honey'; o.uTort = 0.95; o.uUnder = 0; if (r() < 0.5){ o.cW = 'white'; o.uBib = 0.55; o.uMuzzle = r() < 0.5 ? 0.8 : 0; socks(o, r, 0.3, 0.8, 0.9); } }],
    mackerel: ['고등어', function(o, r, B, a){ var c = one(r, a); tabby(o, c); o.uStripe.set(1, 0, 0, 1); o.uStripeN = 4.6 + r() * 1.6; catWhite(o, r); }],
    classic: ['소용돌이 줄무늬', function(o, r, B, a){ tabby(o, one(r, a)); o.uStripe.set(0, 1, 0, 1); o.uStripeN = 4.5; catWhite(o, r); }],
    tuxedo: ['턱시도', function(o, r, B, a){ o.cA = one(r, a); o.cB = o.cA; o.cW = 'white'; o.uMuzzle = 0.85 + r() * 0.2; o.uBlaze = r() < 0.5 ? 0.07 + r() * 0.1 : 0; o.uBib = 0.7 + r() * 0.15; o.uRise = 0.04 + r() * 0.1; socks(o, r, 0.4, 0.75, 1); }],
    cow: ['젖소', function(o, r, B, a){ o.cA = 'white'; o.cB = one(r, a); o.cW = 'white'; patches(o, B, r, 3 + r() * 2, 1); }],
    point: ['샴', function(o, r, B, a){ o.cA = one(r, a); o.cB = r() < 0.6 ? 'seal' : (r() < 0.5 ? 'blue' : 'orange'); o.cW = 'white'; o.uPoint = 0.94; o.uUnder = 0.5; o.uSoft = 0.3; }],
    van: ['머리 꼬리만', function(o, r, B, a){ o.cA = 'white'; o.cB = one(r, a); o.cW = 'white'; o.uEar.set(1, 1); [1, -1].forEach(function(s, k){ var h = spot(B, { at: 'headSide', s: s }); o.uBlob[k].set(h[0], h[1], h[2], B.ed * 0.56); }); o.uTailB = 1; o.cD = o.cB; }],
    /* 드문 특별한 색 (예전 이로치와 같은 색) */
    iro_rosegold: ['로즈골드', function(o){ o.cA = '#eeb7a6'; o.cW = '#fbe3d8'; o.uUnder = 0.9; o.glow = 1; }],
    iro_lavender: ['라벤더', function(o){ o.cA = '#cdbdea'; o.cW = '#f1eafb'; o.uUnder = 0.9; o.glow = 1; }],
    iro_mint: ['민트', function(o){ o.cA = '#aee0cb'; o.cW = '#ecfaf3'; o.uUnder = 0.9; o.glow = 1; }],
    iro_gold: ['황금', function(o){ o.cA = '#eec04f'; o.cW = '#fdeebb'; o.uUnder = 0.9; o.glow = 1; }],
    iro_pearl: ['진주', function(o){ o.cA = '#ece6ea'; o.cW = '#ffffff'; o.uUnder = 0.9; o.glow = 1; }],
    iro_opal: ['무지개', function(o){ o.cA = 'white'; o.uIro = 1; o.glow = 1; }]
  };
  function tabby(o, c){
    var P = { silver: ['silver', 'soot', 'white'], brown: ['taupe', 'choco', 'milk'], orange: ['orange', 'rust', 'milk'], cream: ['cream', 'honey', 'white'], grey: ['grey', 'charcoal', 'ivory'] }[c] || ['silver', 'soot', 'white'];
    o.cA = P[0]; o.cD = P[1]; o.cW = P[2]; o.cB = P[1]; o.uUnder = 0.85; o.uMuzzle = 0.8; o.uEar.set(0.25, 0.25); o.uSaddle = 0.22; o.uSaddleY = 0.8;
  }
  function catWhite(o, r){ if (r() < 0.55){ o.cW = 'white'; o.uBib = 0.55 + r() * 0.25; o.uMuzzle = 0.9 + r() * 0.15; o.uRise = 0.05 + r() * 0.15; socks(o, r, 0.35, 0.95, 0.95); if (r() < 0.4) o.uBlaze = 0.08 + r() * 0.08; } }

  /* ---------- 몸마다 어울리는 무늬와 색 (실제 견종 색) ----------  [무늬, 뽑힐 비중, 색들] */
  var MIX = [['original', 1], ['badook', 5, ['black', 'black', 'brown', 'tan', 'red']], ['tricolor', 3, ['tan', 'red']], ['blacktan', 3, ['black', 'black', 'choco']], ['bicolor', 4, ['black', 'tan', 'red', 'brown', 'grey']], ['brindle', 2, ['tan', 'fawn', 'honey']], ['saddle', 2, ['tan', 'honey', 'fawn']], ['sable', 2, ['tan', 'fawn', 'wolf']], ['merle', 1.4, ['blue', 'red']], ['dots', 1, ['black', 'brown']], ['urajiro', 3, ['tan', 'red', 'black', 'gold']], ['solid', 2, ['cream', 'black', 'gold', 'choco', 'white']]];
  var LIST = {
    mix_small: MIX, mix_small_prick: MIX, mix_med_floppy: MIX, mix_med_semiprick: MIX, mix_med_prick: MIX, mix_large_floppy: MIX,
    baekgu: [['original', 2], ['urajiro', 4, ['tan', 'red', 'black', 'gold']], ['badook', 3, ['black', 'brown', 'tan']], ['blacktan', 2, ['black']], ['brindle', 2, ['tan', 'fawn']], ['solid', 2, ['cream', 'black', 'gold']]],
    maltese: [['original', 2], ['solid', 3, ['white', 'milk', 'ivory']], ['ears', 4, ['lemon', 'cream', 'honey']]],
    bichon: [['original', 2], ['solid', 3, ['white', 'milk', 'cream']], ['ears', 3, ['cream', 'lemon', 'fawn']]],
    poodle: [['original', 2], ['solid', 6, ['white', 'cream', 'honey', 'red', 'choco', 'black', 'silver', 'grey']], ['parti', 2, ['black', 'brown', 'honey']], ['blacktan', 1, ['black', 'choco']]],
    pome_spitz: [['original', 1], ['solid', 5, ['orange', 'white', 'cream', 'black', 'choco', 'honey']], ['sable', 3, ['orange', 'sand', 'gold']], ['blacktan', 2, ['black', 'choco']], ['parti', 1.5, ['orange', 'black']], ['merle', 0.7, ['blue']]],
    papillon: [['original', 2], ['butterfly', 9, ['black', 'black', 'red', 'brown', 'lemon', 'rust']]],
    welsh_corgi: [['original', 2], ['bicolor', 5, ['red', 'tan', 'gold', 'honey']], ['tricolor', 4, ['tan', 'red']], ['sable', 1, ['red', 'fawn']], ['merle', 0.8, ['blue']]],
    dachshund: [['original', 2], ['blacktan', 3, ['black', 'choco', 'liver']], ['solid', 3, ['red', 'cream', 'rust']], ['merle', 1.5, ['blue', 'red']], ['brindle', 1, ['red', 'tan']], ['badook', 1, ['choco', 'black']]],
    golden_retriever: [['original', 2], ['solid', 8, ['ivory', 'cream', 'gold', 'honey', 'red', 'lemon']]],
    husky_malamute: [['original', 2], ['husky', 8, ['black', 'charcoal', 'grey', 'rust', 'wolf', 'tanDeep']], ['solid', 1, ['white']]],
    pyrenees_chow: [['original', 2], ['solid', 4, ['white', 'cream', 'red', 'ivory', 'rust']], ['badger', 4, ['wolf', 'grey', 'lemon', 'fawn']]],
    cat_chubby: [['original', 1], ['calico', 3], ['tortie', 2], ['mackerel', 4, ['silver', 'brown', 'orange', 'grey']], ['classic', 2, ['silver', 'brown', 'orange']], ['tuxedo', 3, ['black', 'black', 'blue']], ['cow', 2.4, ['black', 'orange', 'grey']], ['point', 1.6, ['ivory', 'milk']], ['van', 1, ['orange', 'black']], ['solid', 2, ['white', 'black', 'blue', 'cream']]]
  };
  LIST.cat_cheese = LIST.cat_chubby;
  var IRO = ['iro_opal', 'iro_gold', 'iro_mint', 'iro_pearl', 'iro_rosegold', 'iro_lavender'];

  function pick(type, seed){
    var L = LIST[type] || MIX, r = rng(hash('p' + seed)), sum = 0, i; L.forEach(function(x){ sum += x[1]; });
    var t = r() * sum; for (i = 0; i < L.length; i++){ t -= L[i][1]; if (t <= 0) break; }
    return { id: L[Math.min(i, L.length - 1)][0], seed: seed >>> 0 };
  }
  function names(type){ return (LIST[type] || MIX).map(function(x){ return x[0]; }).concat(IRO).map(function(id){ return { id: id, label: BOOK[id][0] }; }); }

  /* ---------- 값 만들기 ---------- */
  function hex(c){ var k = new T.Color(); var s = C[c] || c; var v = parseInt(s.slice(1), 16); return k.setRGB(((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255); }
  function values(type, coat){
    var B = BODY[type], r = rng(hash(coat.id + '|' + coat.seed)), o = {
      cA: 'cream', cB: 'black', cC: 'tan', cW: 'white', cD: 'choco', uSeed: r() * 9, uSoft: 0.11, uWarp: 1, uFur: 0.32, uSaddle: 0, uSaddleY: 0.7, uUnder: 0, uSable: 0, uTan: 0, uPoint: 0, uMask: 0, uCap: 0,
      uStripe: new T.Vector4(0, 0, 0, 0), uStripeN: 5, uTickN: 34, uTick: 0, uMerle: 0, uTort: 0, uRoan: 0, uIro: 0, uOrig: 0, uEar: new T.Vector2(0, 0), uEar2: 0, uHusky: 0, uTailTip: 0, uBlaze: 0, uMuzzle: 0, uBib: 0, uCollar: 0, uRise: -1, uSock: new T.Vector4(0, 0, 0, 0), uTailB: 0,
      uCurl: (type === 'poodle' || type === 'bichon') ? 1 : 0, uBlob: [], uBlobC: [] };
    for (var i = 0; i < 18; i++){ o.uBlob.push(new T.Vector4(0, 0, 0, 0)); o.uBlobC.push(0); }
    var row = null; (LIST[type] || MIX).forEach(function(x){ if (x[0] === coat.id) row = x; });
    var bk = BOOK[coat.id] || BOOK.original;
    bk[1](o, r, B, (row && row[2]) || ['cream', 'tan', 'black']);
    return o;
  }

  /* ---------- 굽기 ---------- */
  var G = null, POOLS = [], KEEP = {}, tick = 0, stats = { baked: 0, ms: 0, off: false };
  function gpu(){
    if (G) return G;
    var u = {}; ['uMap', 'uKeep', 'uFit', 'uEye', 'uLat', 'uUp', 'uFw', 'uNose', 'uEd', 'uTop', 'uBack', 'uBelly', 'uHw', 'uFoot', 'uHip', 'uNeck', 'uEarC', 'uEarM', 'uPrick'].forEach(function(k){ u[k] = { value: null }; });
    u.uOff = { value: new T.Vector3() }; var d = values('mix_small', { id: 'solid', seed: 1 }); Object.keys(d).forEach(function(k){ if (/^(u|c[ABCWD]$)/.test(k)) u[k] = { value: d[k] }; });
    var opt = { depthTest: false, depthWrite: false, side: T.DoubleSide, toneMapped: false, blending: T.NoBlending };
    var m1 = new T.ShaderMaterial(Object.assign({}, opt, { uniforms: u, vertexShader: VS, fragmentShader: FS, depthTest: true, depthWrite: true, depthFunc: T.LessDepth }));
    var u2 = { uT: { value: null }, cA: { value: new T.Color() }, uPx: { value: 1 / SIZE } };
    var m2 = new T.ShaderMaterial(Object.assign({ uniforms: u2, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: FS2 }, opt));
    var s1 = new T.Scene(), s2 = new T.Scene(), quad = new T.Mesh(new T.PlaneGeometry(2, 2), m2); quad.frustumCulled = false; s2.add(quad);
    G = { quad: quad, u: u, u2: u2, m1: m1, m2: m2, s1: s1, s2: s2, cam: new T.Camera(), tmp: null, ok: 0 };
    return G;
  }
  function target(gl2, mips){ return new T.WebGLRenderTarget(SIZE, SIZE, { depthBuffer: !mips, stencilBuffer: false, generateMipmaps: !!mips, minFilter: mips ? T.LinearMipmapLinearFilter : T.NearestFilter, magFilter: mips ? T.LinearFilter : T.NearestFilter, encoding: gl2 ? T.sRGBEncoding : T.LinearEncoding }); }
  function bake(R, W){
    var g = gpu(), B = BODY[W.type], o = values(W.type, W.coat), u = g.u, t0 = performance.now(), gl2 = R.capabilities.isWebGL2;
    Object.keys(o).forEach(function(k){ if (u[k]) u[k].value = /^c[ABCWD]$/.test(k) ? hex(o[k]) : o[k]; });
    u.uMap.value = W.src; u.uKeep.value = KEEP[W.type].tex; u.uFit.value = W.fit; u.uEye.value = B.vEye; u.uLat.value = B.vLat; u.uUp.value = B.vUp; u.uFw.value = B.vFw; u.uNose.value = B.vNose;
    u.uEd.value = B.ed; u.uTop.value = B.top; u.uBack.value = B.back; u.uBelly.value = B.belly; u.uHw.value = B.hw; u.uFoot.value = B.foot; u.uHip.value = B.hipZ; u.uNeck.value = B.neckZ; u.uEarC.value = B.earC; u.uEarM.value = B.earM; u.uPrick.value = B.prick;
    if (!g.tmp) g.tmp = target(gl2, false);
    if (!g.mesh || g.mesh.geometry !== W.geo){ if (g.mesh) g.s1.remove(g.mesh); g.mesh = new T.Mesh(W.geo, g.m1); g.mesh.frustumCulled = false; g.s1.add(g.mesh); }
    var rt = R.getRenderTarget(), ac = R.autoClear, ca = R.getClearAlpha(), cc = R.getClearColor(new T.Color()), sm = R.shadowMap.autoUpdate, xr = R.xr.enabled;
    R.autoClear = false; R.shadowMap.autoUpdate = false; R.xr.enabled = false; R.setClearColor(0x000000, 0);
    R.setRenderTarget(g.tmp); R.clear(true, true, false);
    /* 제자리를 먼저 그리고, 반 칸씩 비킨 그림은 빈 틈에만 (한 칸보다 가는 조각도 제 색을 갖게). 이미 칠한 곳은 깊이로 건너뛰어 가볍다 */
    [[0, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]].forEach(function(q, i){ u.uOff.value.set(q[0] * 1.4 / SIZE, q[1] * 1.4 / SIZE, i * 0.1); R.render(g.s1, g.cam); });
    g.u2.uT.value = g.tmp.texture; g.u2.cA.value.copy(u.cA.value); R.setRenderTarget(W.slot.rt); R.render(g.s2, g.cam);
    R.setRenderTarget(rt); R.autoClear = ac; R.shadowMap.autoUpdate = sm; R.xr.enabled = xr; R.setClearColor(cc, ca);
    W.src.dispose(); KEEP[W.type].tex.dispose();   /* 굽고 나면 그래픽 메모리에서 뺀다 (다시 구울 때 자동으로 다시 올라간다) */
    W.slot.key = W.key; stats.baked++; stats.ms = +(performance.now() - t0).toFixed(1);
  }
  function slotFor(R, W){
    var s = null; tick++;
    POOLS.forEach(function(q){ if (q.owner === W) s = q; });
    if (!s && POOLS.length < POOL){ s = { rt: target(R.capabilities.isWebGL2, true), owner: null, at: 0 }; s.rt.texture.anisotropy = 4; POOLS.push(s); }
    if (!s) POOLS.forEach(function(q){ if (!s || q.at < s.at) s = q; });
    if (s.owner !== W){ if (s.owner) s.owner.slot = null; s.key = ''; }
    s.owner = W; s.at = tick; W.slot = s; return s;
  }
  function paint(R, W){
    slotFor(R, W); if (W.slot.key !== W.key) bake(R, W);
    var tx = W.slot.rt.texture; W.mats.forEach(function(m){ if (m.map !== tx){ var had = !!m.map && !!m.emissiveMap; m.map = tx; m.emissiveMap = tx; if (!had) m.needsUpdate = true; } });
  }
  function plain(W){ W.mats.forEach(function(m){ m.map = W.src; m.emissiveMap = W.src; m.needsUpdate = true; }); }   /* 이 기기에서 못 그리면 원래 털 */
  /* 한 화면에 한 마리씩만 굽는다 (여러 마리가 한꺼번에 나와도 멈칫하지 않게) */
  var Q = [], run = false;
  function queue(R, W){ if (Q.some(function(q){ return q.W === W; })) return; Q.push({ R: R, W: W }); if (!run){ run = true; requestAnimationFrame(step); } }
  function step(){
    var w = Q.length ? warm(Q[0].R, Q[0].W) : 1; if (!w){ requestAnimationFrame(step); return; }
    var q = Q.shift(); if (w < 0) stats.off = true;
    if (stats.off && q){ plain(q.W); if (q.W.done) q.W.done(); if (Q.length) requestAnimationFrame(step); else run = false; return; }
    if (q){ try { paint(q.R, q.W); } catch (e){ stats.off = true; plain(q.W); try { console.warn('[털무늬]', e); } catch (e2) {} } var d = q.W.done; q.W.done = null; if (d) d(); }
    if (Q.length) requestAnimationFrame(step); else run = false;
  }
  /* 그리는 법(셰이더)을 뒤에서 미리 준비 → 첫 마리 때 화면이 멈추지 않게. 1 = 준비됨 · -1 = 이 기기는 못 그림 */
  function warm(R, W){
    var g = gpu(), gl = R.getContext();
    if (!g.ok){
      var rt = R.getRenderTarget(), ck = R.debug.checkShaderErrors, a = new T.Scene(); a.add(new T.Mesh(W.geo, g.m1)); a.add(new T.Mesh(g.quad.geometry, g.m2));
      if (!g.tmp) g.tmp = target(R.capabilities.isWebGL2, false);
      R.debug.checkShaderErrors = false; R.setRenderTarget(g.tmp); R.compile(a, g.cam); R.setRenderTarget(rt); R.debug.checkShaderErrors = ck; g.ok = 2; g.t = performance.now();
    }
    if (g.ok === 2){
      var ps = [g.m1, g.m2].map(function(m){ return R.properties.get(m).currentProgram.program; }), ex = gl.getExtension('KHR_parallel_shader_compile');
      if (ex ? ps.some(function(q){ return !gl.getProgramParameter(q, ex.COMPLETION_STATUS_KHR); }) && performance.now() - g.t < 6000 : performance.now() - g.t < 700) return 0;
      g.ok = ps.every(function(q){ return gl.getProgramParameter(q, gl.LINK_STATUS); }) || gl.isContextLost() ? 1 : -1;
    }
    return g.ok;
  }
  function painted(W){ return !!(W.slot && W.slot.owner === W && W.slot.key === W.key); }
  function body(type){
    var B = BODY[type]; if (!B) return null; if (B.fit) return B;
    var a = B.rest, v = function(x){ return new T.Vector3(x[0], x[1], x[2]); };
    B.fit = new T.Matrix4().set(a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7], a[8], a[9], a[10], a[11], 0, 0, 0, 1);
    B.vEye = v(B.eye); B.vNose = v(B.nose); B.vLat = v(B.lat).normalize(); B.vFw = new T.Vector3().crossVectors(B.vLat, new T.Vector3(0, 1, 0)).normalize(); B.vUp = new T.Vector3().crossVectors(B.vFw, B.vLat); B.fw = B.vFw.toArray();
    B.earC = B.ears.map(function(e){ return v(e); }); B.earM = B.ears.map(function(e){ var m = new T.Matrix3(); return m.set.apply(m, e.slice(3)); });
    return B;
  }
  function keepTex(type, cb){
    var k = KEEP[type]; if (k){ if (k.tex) cb(); else k.wait.push(cb); return; }
    k = KEEP[type] = { tex: null, wait: [cb] };
    new T.TextureLoader().load(DIR + type + '.webp?v=1', function(t){ t.flipY = false; t.generateMipmaps = false; t.minFilter = T.LinearFilter; k.tex = t; k.wait.splice(0).forEach(function(f){ f(); }); }, undefined, function(){ delete KEEP[type]; k.wait.splice(0).forEach(function(f){ f(); }); });
  }
  /* root = v35CloneSkinned 복제본. 재질은 여기서 복제하므로 다른 아이에게 번지지 않는다 */
  function wear(R, root, type, coat, done){
    var B = body(type); if (!B || !coat || !BOOK[coat.id] || stats.off) return false;
    var W = root.userData.petCoat;
    if (!W){
      W = { type: type, mats: [], slot: null };
      root.traverse(function(o){ if (o.isSkinnedMesh && o.material && o.material.map && !W.geo){ W.geo = o.geometry; W.src = o.material.map; o.material = o.material.clone(); W.mats.push(o.material); W.mesh = o; } });
      if (!W.geo) return false;
      W.fit = B.fit.clone().multiply(W.mesh.skeleton.boneInverses[0]).multiply(W.mesh.bindMatrix);   /* 엉덩이뼈 기준 → 같은 뼈대면 다른 파일(3D 스튜디오)에서도 맞는다 */ root.userData.petCoat = W;
    }
    W.coat = coat; W.key = coat.id + '|' + coat.seed; W.done = done || null; W.bad = false; var glow = !!values(type, coat).glow;
    W.mats.forEach(function(m){ m.color.setRGB(1, 1, 1); m.emissive = new T.Color(glow ? '#fff1c9' : '#fff6e6'); m.emissiveIntensity = glow || coat.id === 'original' ? 1 : 0.6;   /* 게임의 다른 동물과 같은 밝기 */ });
    keepTex(type, function(){ if (W.key !== coat.id + '|' + coat.seed) return; if (KEEP[type] && KEEP[type].tex) queue(R, W); else { W.bad = true; if (done) done(); } });
    return true;
  }
  /* 화면에 나와 있는 동안 부른다 → true = 제 무늬로 보여도 됨 · false = 아직 굽는 중 */
  function keep(R, root){
    var W = root && root.userData && root.userData.petCoat; if (!W || !W.key || W.bad || stats.off) return true;
    if (painted(W)){ W.slot.at = ++tick; return true; }
    if (KEEP[W.type] && KEEP[W.type].tex) queue(R, W); return false;
  }
  function drop(root){ var W = root && root.userData && root.userData.petCoat; if (!W) return; if (W.slot){ W.slot.owner = null; W.slot.at = 0; W.slot.key = ''; W.slot = null; } }

  function reset(){ if (G) G.ok = 0; POOLS.forEach(function(q){ q.key = ''; }); }   /* 그래픽이 끊겼다 돌아왔을 때 다시 굽게 */

  window.PetCoats = { pick: pick, names: names, wear: wear, keep: keep, drop: drop, reset: reset, hash: hash, has: function(type){ return !!BODY[type]; }, types: Object.keys(BODY), label: function(id){ return BOOK[id] ? BOOK[id][0] : ''; }, stats: function(){ return { off: stats.off, baked: stats.baked, lastMs: stats.ms, pics: POOLS.length, max: POOL, size: SIZE }; }, dir: function(d){ DIR = d; } };
})();
