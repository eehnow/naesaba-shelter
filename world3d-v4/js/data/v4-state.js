/* world3d-v4 · js/data/v4-state.js — 조이스틱·카메라·로딩 글씨의 처음 값.
   js/ui · js/game 에는 function 선언만 두기로 해서 여기에 모음. */
  // js/ui/v4-stick.js
  var V4STK = { init: 0, el: null, ring: null, thumb: null, pid: null, mode: '', t0: 0, lp: 0, x0: 0, y0: 0,
    cx: 0, cy: 0, r: 56, sx: 0, sy: 0, vx: 0, vy: 0, moving: false, cfgIdx: -1, pts: {},
    keys: {}, keyInit: 0, keyMoving: false };
  // js/game/chars-cam.js
  var CAMRIG = { zoom: 1, zoomTo: 1, wall: 1, wallTo: 1, wallV: 0, wallHold: 0, lift: 0, liftTo: 0, liftV: 0, tall: false, lastX: null, lastZ: null, lastDrag: 0 };
  // js/game/chars-cam.js
  var CAM_SPAN_MIN = 1.1, CAM_SPAN_MAX = 65;   // 화면 세로에 보이는 월드 높이(wu)의 최소·최대 (사람 키 0.8 · 맵 29×22)
  // js/game/chars-cam.js
  var _cutV = null;
  // js/game/chars-cam.js
  var CAM_AIM_Y = 0.4, CAM_NEAR = 1.8, CAM_TOP_PHI = 18;
  // js/game/wb-webgl.js
  var finalTexts = 0;
