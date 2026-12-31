/* world3d · js/game/wb-props.js — 물웅덩이·조명·아치 후드 (world-build.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function addPool(x, z, r, key){
    var mat = new THREE.MeshBasicMaterial({
      map: S.tex.pool, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
      depthWrite: false, color: 0xffbf6a, toneMapped: false
    });
    var m = new THREE.Mesh(new THREE.CircleGeometry(r, 40), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.035, z);
    m.renderOrder = 4;
    S.scene.add(m);
    S.glow.pools.push({ mat: mat, key: key });
    return m;
  }
  function regEmis(mat, kind){
    S.glow.emis.push({ mat: mat, kind: kind });
    return mat;
  }
  function regPoint(light, kind){
    S.glow.points.push({ light: light, kind: kind });
    return light;
  }
  // ① 운동장 가로등 — _check_real_streetlamp.png 그대로:
  //    은색(회백색) 일자 기둥 + 둥근 받침 + 꼭대기 곡선 암 + 도톰한 반구 에나멜 갓 + 옆 스위치 박스 + 전선
  function buildStreetlamp(lt){
    var bx = wx(lt.base[0]), bz = wz(lt.base[1]);
    var gh = (lt.base[1] - lt.bulb[1]) / CO.ws;         // 38.2 map = 1.91 world (전구 높이)
    var reach = (lt.bulb[0] - lt.base[0]) / CO.ws;      // −0.215 world (갓이 서쪽으로)
    var g = new THREE.Group();
    g.position.set(bx, 0, bz);
    g.scale.setScalar(LAMP_SCALE);   // v2.5: 가로등은 도면 그대로 (배율 1.0)
    var metal = M(PAL.lampMetal, { roughness: 0.42, metalness: 0.35 });
    var metalD = M(PAL.lampDark, { roughness: 0.5, metalness: 0.3 });
    var shadeMat = M(PAL.lampShade, { roughness: 0.38, metalness: 0.18, side: THREE.DoubleSide });

    // 둥근 받침 (2단)
    put(g, new THREE.CylinderGeometry(0.215, 0.235, 0.07, 26), metalD, 0, 0.035, 0, 0, true, true);
    put(g, new THREE.CylinderGeometry(0.140, 0.170, 0.07, 24), metal, 0, 0.105, 0, 0, true, true);
    // 일자 기둥 (하늘로 쭉)
    var poleTop = 2.22;
    var pole = put(g, new THREE.CylinderGeometry(0.034, 0.046, poleTop - 0.14, 14), metal, 0, 0.14 + (poleTop - 0.14) / 2, 0, 0, true, true);
    // 꼭대기 곡선 암 (기둥 끝 → 서쪽 갓 위)
    var armY = poleTop;
    var shadeX = reach;                               // −0.215
    var shadeRimY = gh + 0.11;                        // 갓 입 아래 끝
    var shadeR = 0.165, shadeH = 0.17;
    var shadeTopY = shadeRimY + shadeH;
    var armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, armY - 0.06, 0),
      new THREE.Vector3(0, armY + 0.05, 0),
      new THREE.Vector3(shadeX * 0.35, armY + 0.09, 0),
      new THREE.Vector3(shadeX * 0.82, armY + 0.05, 0),
      new THREE.Vector3(shadeX, shadeTopY + 0.005, 0)
    ]);
    var armGeo = new THREE.TubeGeometry(armCurve, 18, 0.022, 8, false);
    put(g, armGeo, metal, 0, 0, 0, 0, true, false);
    // 스위치 박스 (기둥 오른쪽)
    var boxY = 1.90;
    put(g, rboxGeo(0.125, 0.155, 0.085, 0.02), M('#cfcbc2', { roughness: 0.5, metalness: 0.2 }), 0.082, boxY, 0, 0, true, false);
    put(g, rboxGeo(0.14, 0.022, 0.10, 0.008), metalD, 0.082, boxY + 0.155, 0, 0, false, false);
    // 전선 (박스 위 → 기둥 → 암)
    var wireCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.085, boxY + 0.17, 0.02),
      new THREE.Vector3(0.06, boxY + 0.26, 0.03),
      new THREE.Vector3(0.035, boxY + 0.30, 0.0),
      new THREE.Vector3(0.03, boxY + 0.42, 0)
    ]);
    put(g, new THREE.TubeGeometry(wireCurve, 10, 0.009, 6, false), M('#7d7a74', { roughness: 0.7 }), 0, 0, 0, 0, false, false);
    var wireCurve2 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.02, 2.10, 0.03),
      new THREE.Vector3(-0.03, 2.20, 0.035),
      new THREE.Vector3(-0.10, 2.30, 0.025),
      new THREE.Vector3(-0.19, 2.275, 0.0)
    ]);
    put(g, new THREE.TubeGeometry(wireCurve2, 12, 0.008, 6, false), M('#7d7a74', { roughness: 0.7 }), 0, 0, 0, 0, false, false);

    // 도톰한 반구 에나멜 갓 (두께 있는 반구: 바깥+안쪽+입술 림)
    var outer = new THREE.SphereGeometry(shadeR, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2);
    outer.scale(1, shadeH / shadeR, 1);
    put(g, outer, shadeMat, shadeX, shadeRimY, 0, 0, true, false);
    var innerR = shadeR - 0.018;
    var inner = new THREE.SphereGeometry(innerR, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    inner.scale(1, (shadeH - 0.015) / innerR, 1);
    var innerMat = regEmis(new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: new THREE.Color('#ffbe62'), emissiveIntensity: 0.12, roughness: 0.6, metalness: 0, side: THREE.BackSide }), 'streetlamp');
    put(g, inner, innerMat, shadeX, shadeRimY - 0.002, 0, 0, false, false);
    var rim = new THREE.TorusGeometry(shadeR - 0.006, 0.013, 8, 26);
    rim.rotateX(Math.PI / 2);
    put(g, rim, metalD, shadeX, shadeRimY, 0, 0, false, false);
    // 갓 꼭대기 피니얼
    put(g, new THREE.SphereGeometry(0.028, 10, 8), metal, shadeX, shadeRimY + shadeH + 0.012, 0, 0, false, false);

    // 전구 (갓 입 아래) — 밤에 은은한 앰버
    var bulbMat = regEmis(new THREE.MeshStandardMaterial({ color: '#fff6e0', emissive: new THREE.Color('#ffb757'), emissiveIntensity: 0.12, roughness: 0.4, metalness: 0 }), 'streetlamp');
    var bulbY = shadeRimY - 0.045;
    put(g, new THREE.SphereGeometry(0.062, 18, 14), bulbMat, shadeX, bulbY, 0, 0, false, false);

    var pl = new THREE.PointLight(0xffb45a, 0, 8.5, 1.8);
    pl.position.set(shadeX, bulbY - 0.08, 0);
    g.add(pl);
    regPoint(pl, 'streetlamp');
    S.lights.streetlamp = pl;
    addPool(bx + reach * LAMP_SCALE, bz, Math.min(lt.haloR / CO.ws, 2.9) * LAMP_SCALE, 'streetlamp');
    S.scene.add(g);
    S.objects.lamps.push(g);
    return g;
  }
  // ② 아치 최상단 등 (hoodL · hoodR) — v2.1
  //    클램프가 비닐하우스 박공 아치 프레임 꼭대기에 딱 고정, 짧은 전봇대식 브래킷이 냄비(갓)의 가장 봉긋한 꼭대기에 연결.
  //    v2.7 (2026-12-24 사용자 `[#70768]` "방향이 아니라 위치만 바꾸면 된다는거자나"):
  //      각 램프의 방향·기울기(side)는 그대로 두고, 앉는 아치 위치만 서로 맞바꿈! → 각 램프가 바깥(박공·운동장 쪽)을 비추게 됨.
  //      · hoodL(archL, 갓 열림 +U) → 오른쪽(+U) 끝 아치 u=+2.45
  //      · hoodR(archR, 갓 열림 −U) → 왼쪽(−U) 끝 아치 u=−2.70
  function buildArchHood(lt, key){
    var g = new THREE.Group();
    var HV = GW.halfV;
    var gl = 0.05;
    var topY = gl + GWH.rise;                    // 새 슈퍼타원 아치 '끝 아치' 프레임 정점 (파이프 중심선 y = gl + rise)
    g.position.set(wx(GW.cx), 0, wz(GW.cy));
    g.rotation.y = -GW.ang;
    // v2.6 (2026-12-24): 양쪽 끝 아치 최상단에 좌우 완전 대칭으로 클램프 고정.
    //   hoodL(archL) = 왼쪽(−U) 끝 아치 (OFFICE_ARCH_U 최솟값 −2.70) · 갓은 안쪽(+U)을 향해 열림
    //   hoodR(archR) = 오른쪽(+U) 끝 아치 (OFFICE_ARCH_U 최댓값 +2.45) · 갓은 안쪽(−U)을 향해 열림
    //   ※ 이전(v2.1~v2.5): uArch=±GW.halfU(±2.6466)라 실측 아치(−2.70/+2.45)에서 0.053/0.197 벗어나 클램프가 파이프를 감싸지 못하고
    //     한쪽(archL)은 지붕 끝(2.50) 밖 허공에 떠 있었고, 갓 크기도 0.17/0.195로 달랐음 → 실측 끝 아치 정점에 정확히 대칭 고정.
    // v2.7: 위치만 맞바꿈 (각 램프의 side·기울기는 그대로)
    var isL = (key === 'archL');
    var side = isL ? 1 : -1;                     // hoodL 갓 열림 +U / hoodR 갓 열림 −U (방향·기울기 유지)
    var uArch = isL ? Math.max.apply(null, OFFICE_ARCH_U) : Math.min.apply(null, OFFICE_ARCH_U);   // hoodL → +2.45 · hoodR → −2.70
    var metal = M(PAL.lampMetal, { roughness: 0.42, metalness: 0.35 });
    var metalD = M(PAL.lampDark, { roughness: 0.5, metalness: 0.3 });
    var shadeMat = M(PAL.lampShade, { roughness: 0.38, metalness: 0.18, side: THREE.DoubleSide });
    // v2.8 (2026-12-24 item3) — 이전 v2.7 클램프 구현을 버리고 9605·9606(인게임 캡처: 부착 위치·형태·방향 확인용)과
    //   원본 실측 치수(layout.json · v247_opp.js V258_ASSETS.lights) 100% 고증으로 재구성:
    //   ① 용마루(정점 v=0, y=gl+rise) × 아치 교차점 클램프(파이프 r=0.024 슬리브 링 + 몸통 + 볼트)
    //   ② 클램프 → 갓 꼭대기 소켓으로 이어지는 짧은 곡선 암 (gooseneck, r=0.012)
    //   ③ 둥근 반구 갓 (R=0.19) — 꼭짓점(소켓) 피벗, 바깥(side) 쪽으로 열린 방향 유지 (hoodL +U / hoodR −U)
    var R = 0.19;                                // 반구 갓 반지름 (지름 0.38 wu = 7.6 map ≈ 실측 스프라이트 6~8 map)
    var Hh = R * 0.92;
    var pipeR = 0.024;                           // 아치 파이프 반지름 (buildHoopShell TubeGeometry 0.024)

    // ① 용마루 × 아치 교차점 클램프 — 아치 파이프(V 방향)를 감싸는 슬리브 링 + 몸통 + 조임 볼트
    var clamp = new THREE.Group();
    clamp.position.set(uArch, topY, 0);
    g.add(clamp);
    put(clamp, new THREE.TorusGeometry(pipeR + 0.012, 0.011, 8, 22), metal, 0, 0, 0, 0, false, false);   // 파이프(r=0.024) 둘레 슬리브 링
    put(clamp, rboxGeo(0.064, 0.028, 0.052, 0.009), metalD, 0, 0.036, 0, 0, false, false);               // 클램프 몸통 (용마루 라인에 정렬)
    put(clamp, new THREE.SphereGeometry(0.012, 8, 6), metalD, 0, 0.034, 0.036, 0, false, false);         // 조임 볼트
    put(clamp, new THREE.SphereGeometry(0.012, 8, 6), metalD, 0, 0.034, -0.036, 0, false, false);

    // ② 짧은 곡선 암 — 클램프에서 위로 살짝 솟았다가 안쪽으로 꺾여 내려와 갓 꼭대기 소켓에 닿는다
    var apexX = uArch - side * 0.105;            // 갓 꼭대기 피벗: 아치 바로 안쪽(용마루 아래)에 매달림
    var apexY = topY - 0.045;
    var armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(uArch - side * 0.008, topY + 0.044, 0),
      new THREE.Vector3(uArch - side * 0.042, topY + 0.060, 0),
      new THREE.Vector3(uArch - side * 0.082, topY + 0.032, 0),
      new THREE.Vector3(apexX + side * 0.012, apexY + 0.030, 0),
      new THREE.Vector3(apexX, apexY, 0)
    ]);
    put(g, new THREE.TubeGeometry(armCurve, 18, 0.012, 8, false), metal, 0, 0, 0, 0, true, false);
    put(g, new THREE.SphereGeometry(0.021, 10, 8), metalD, apexX, apexY, 0, 0, false, false);            // 갓 꼭대기 소켓

    // ③ 둥근 반구 갓 — 꼭짓점(소켓)을 피벗으로 바깥(side) 쪽으로 열림 (hoodL +U / hoodR −U = 기존 방향 유지)
    var tilt = new THREE.Group();
    tilt.position.set(apexX, apexY, 0);
    tilt.rotation.z = side * 0.56;
    g.add(tilt);
    var outer = new THREE.SphereGeometry(R, 24, 15, 0, Math.PI * 2, 0, Math.PI / 2);
    outer.scale(1, Hh / R, 1);
    put(tilt, outer, shadeMat, 0, -Hh, 0, 0, true, false);
    var innerMat = regEmis(new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: new THREE.Color('#ffbe62'), emissiveIntensity: 0.12, roughness: 0.6, metalness: 0, side: THREE.BackSide }), key);
    var inner = new THREE.SphereGeometry(R - 0.016, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    inner.scale(1, (Hh - 0.012) / (R - 0.016), 1);
    put(tilt, inner, innerMat, 0, -Hh - 0.002, 0, 0, false, false);
    var rim = new THREE.TorusGeometry(R - 0.006, 0.012, 8, 26); rim.rotateX(Math.PI / 2);
    put(tilt, rim, metalD, 0, -Hh, 0, 0, false, false);
    var lip = new THREE.TorusGeometry(R + 0.002, 0.0065, 8, 26); lip.rotateX(Math.PI / 2);        // 살짝 벌어진 테두리(스커트)
    put(tilt, lip, shadeMat, 0, -Hh + 0.010, 0, 0, false, false);
    var bulbMat = regEmis(new THREE.MeshStandardMaterial({ color: '#fff6e0', emissive: new THREE.Color('#ffb757'), emissiveIntensity: 0.12, roughness: 0.4, metalness: 0 }), key);
    put(tilt, new THREE.SphereGeometry(R * 0.42, 14, 10), bulbMat, 0, -Hh * 0.86, 0, 0, false, false);

    var pl = new THREE.PointLight(0xffb45a, 0, 5.6, 1.8);
    pl.position.set(0, -Hh * 1.25, 0);
    tilt.add(pl);
    regPoint(pl, key);
    S.lights[key] = pl;

    // 바닥 앰버 풀 (실측 haloCenter)
    var hx = wx(lt.haloCenter[0]), hz = wz(lt.haloCenter[1]);
    addPool(hx, hz, Math.min(lt.haloR / CO.ws, 1.95), key);
    S.scene.add(g);
    S.objects.lamps.push(g);
    return g;
  }
