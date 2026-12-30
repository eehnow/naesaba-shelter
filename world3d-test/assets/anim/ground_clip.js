/* ground_clip.js — 옷마다 발 높이를 같은 바닥(y=0)에 맞추는 공통 규칙 하나 (three.js r147 기준, 의존성 없음)
 *
 * 왜 필요한가: 모션은 뼈만 맞춰 주기 때문에, 옷마다 신발 두께·길이가 다르면 같은 모션도 뜨거나 바닥에 묻힌다.
 *
 * 사용법 (옷 1벌 = 자 1개, 모션마다 한 번):
 *   const ruler = makeFootRuler(outfit.scene);           // 옷을 막 불러온 기본 자세에서 신발 바닥 점을 고름
 *   const clip  = groundClip(ruler, rawClip);            // 바닥에 맞춘 새 클립 (원본 클립은 그대로)
 *   mixer.clipAction(clip).play();
 *
 * 규칙 (모든 옷·모션 공통, 손으로 넣은 값 없음):
 *   1) 디딘 발뒤꿈치가 바닥에 오도록 몸 전체를 한 번만 올리거나 내린다 → 몸의 출렁임은 원래 모션 그대로.
 *   2) 그래도 신발이 바닥 밑으로 들어가는 순간에는 무릎을 그만큼 굽혀 발만 올린다 → 발 방향은 그대로.
 *   달릴 때 발이 공중에 뜨는 것은 원래 모션이므로 건드리지 않는다.
 *
 * 바닥 = scene 을 담은 부모의 y=0, 모델 앞 = +Z. 부모의 크기·위치·방향은 상관없고, 재생 중에 불러도 자세를 그대로 돌려놓는다.
 * 자는 모션을 틀기 전(기본 자세)에 만들어야 한다. 매 프레임 하는 일은 없다.
 */
function atFloor(scene, stand, work) {                  // 부모에서 잠깐 떼어 바닥을 y=0 으로 두고 일한 뒤, 자세까지 원래대로
  const parent = scene.parent, pose = [];                 // stand = 자를 만들 때 모델이 서 있던 위치·기울기 (게임이 몸을 잠깐 기울인 순간에도 똑바로 잼)
  scene.traverse(o => { if (o === scene || o.isBone) pose.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]); });
  scene.parent = null;
  if (stand){ scene.position.copy(stand.position); scene.quaternion.copy(stand.quaternion); }
  try { return work(); }
  finally {
    pose.forEach(p => { p[0].position.copy(p[1]); p[0].quaternion.copy(p[2]); p[0].scale.copy(p[3]); });
    scene.parent = parent;
    scene.updateWorldMatrix(true, true);
  }
}

function makeFootRuler(scene) { return atFloor(scene, null, () => measureFeet(scene)); }

function groundClip(ruler, clip) { return atFloor(ruler.scene, ruler.stand, () => bakeGrounded(ruler, clip)); }

function measureFeet(scene) {
  scene.updateMatrixWorld(true);
  const bones = {}, legs = [], v = new THREE.Vector3();
  let mesh = null;
  scene.traverse(o => {
    if (o.isBone) bones[o.name.replace(/^mixamorig:?/i, '')] = o;
    if (o.isSkinnedMesh && (!mesh || o.geometry.attributes.position.count > mesh.geometry.attributes.position.count)) mesh = o;
  });
  if (!mesh || !bones.Hips) throw new Error('no skinned body');
  const g = mesh.geometry.attributes, sideOf = mesh.skeleton.bones.map(b => (/(Left|Right)(Foot|Toe)/.exec(b.name) || [])[1]);
  const ruler = { scene, bones, legs, height: 1, stand: { position: scene.position.clone(), quaternion: scene.quaternion.clone() } };
  const at = i => {                                     // 정점 i 의 지금 위치
    v.fromBufferAttribute(g.position, i);
    mesh[mesh.applyBoneTransform ? 'applyBoneTransform' : 'boneTransform'](i, v);
    return v.applyMatrix4(mesh.matrixWorld);
  };
  ruler.pose = () => { scene.updateMatrixWorld(true); mesh.skeleton.update(); };
  ruler.lowest = pts => { let y = Infinity; for (const i of pts) y = Math.min(y, at(i).y); return y; };

  ruler.pose();
  let top = -Infinity, bottom = Infinity;
  const feet = { Left: [], Right: [] };
  const read = (a, i) => [a.getX(i), a.getY(i), a.getZ(i), a.getW(i)];
  for (let i = 0; i < g.position.count; i++) {
    const idx = read(g.skinIndex, i), w = read(g.skinWeight, i), p = at(i);
    top = Math.max(top, p.y); bottom = Math.min(bottom, p.y);
    for (const side in feet) {
      let sum = 0;
      for (let k = 0; k < 4; k++) if (sideOf[idx[k]] === side) sum += w[k];
      if (sum > 0.5) feet[side].push({ i, y: p.y, z: p.z });
    }
  }
  ruler.height = top - bottom;
  for (const side in feet) {
    const f = feet[side], up = bones[side + 'UpLeg'] || bones[side + 'UpperLeg'], shin = bones[side + 'Leg'] || bones[side + 'LowerLeg'], foot = bones[side + 'Foot'];
    if (!f.length || !up || !shin || !foot) throw new Error('no ' + side + ' foot');
    const y0 = Math.min(...f.map(p => p.y)), z0 = Math.min(...f.map(p => p.z)), z1 = Math.max(...f.map(p => p.z));
    const low = f.filter(p => p.y < y0 + ruler.height * 0.03);
    legs.push({
      up, low: shin, foot,
      sole: low.map(p => p.i),
      heel: low.filter(p => p.y < y0 + ruler.height * 0.012 && p.z < z0 + (z1 - z0) / 3).map(p => p.i)
    });
    if (!legs[legs.length - 1].heel.length) throw new Error('no ' + side + ' heel');
  }
  return ruler;
}

/* 발목을 dy 만큼 올림: 무릎을 더 굽히고, 발의 방향은 지킴 */
function liftFoot(leg, dy) {
  const P = b => b.getWorldPosition(new THREE.Vector3());
  const turn = (bone, q) => {                           // 월드 기준 회전 q 를 뼈에 적용
    const w = bone.getWorldQuaternion(new THREE.Quaternion()).premultiply(q);
    bone.quaternion.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(w));
    bone.updateMatrixWorld(true);
  };
  const keep = leg.foot.getWorldQuaternion(new THREE.Quaternion());
  const hip = P(leg.up), knee = P(leg.low), ankle = P(leg.foot);
  const goal = ankle.clone(); goal.y += dy;
  const a = knee.clone().sub(hip), b = ankle.clone().sub(knee), la = a.length(), lb = b.length();
  const reach = Math.min(la + lb, Math.max(Math.abs(la - lb) + 1e-4, goal.distanceTo(hip)));
  const bend = Math.acos(THREE.MathUtils.clamp((reach * reach - la * la - lb * lb) / (2 * la * lb), -1, 1));
  const axis = a.clone().cross(b);                      // 지금 굽어 있는 방향으로 더 굽힘 · 거의 펴졌으면 몸의 옆 방향
  if (axis.length() < la * lb * 0.02) axis.set(1, 0, 0).applyQuaternion(leg.up.parent.getWorldQuaternion(new THREE.Quaternion()));
  axis.normalize();
  turn(leg.low, new THREE.Quaternion().setFromAxisAngle(axis, bend - a.angleTo(b)));
  turn(leg.up, new THREE.Quaternion().setFromUnitVectors(P(leg.foot).sub(hip).normalize(), goal.sub(hip).normalize()));
  leg.foot.quaternion.copy(leg.foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(keep));
  leg.foot.updateMatrixWorld(true);
}

function bakeGrounded(ruler, clip) {
  const n = Math.max(12, Math.min(150, Math.round(clip.duration * 30)));
  const hips = ruler.bones.Hips, legs = ruler.legs;
  const mixer = new THREE.AnimationMixer(ruler.scene), action = mixer.clipAction(clip);
  action.setLoop(THREE.LoopOnce, 1); action.clampWhenFinished = true; action.play();
  const goTo = k => { action.paused = false; action.enabled = true; action.time = clip.duration * k / n; mixer.update(0); ruler.pose(); };

  /* 1) 디딘 뒤꿈치 높이 = 프레임마다 더 낮은 뒤꿈치를 모아 낮은 쪽 4분의 1 지점 */
  const heels = [], soles = legs.map(() => []);
  for (let k = 0; k < n; k++) {
    goTo(k);
    heels.push(Math.min(...legs.map(l => ruler.lowest(l.heel))));
    legs.forEach((l, j) => soles[j].push(ruler.lowest(l.sole)));
  }
  heels.sort((a, b) => a - b);
  const level = heels[Math.floor(n / 4)];

  /* 발마다 올릴 높이: 눈에 안 띄는 만큼(키의 0.3%)은 두고, 앞뒤 프레임으로 부드럽게 이어 무릎이 튀지 않게 함 (반복 모션이라 끝과 처음도 이음) */
  const SPREAD = 2;
  const lifts = soles.map(ys => {
    const need = ys.map(y => Math.max(0, level - y - ruler.height * 0.003));
    const near = (list, k) => { const out = []; for (let d = -SPREAD; d <= SPREAD; d++) out.push(list[(k + d + n) % n]); return out; };
    const wide = need.map((_, k) => Math.max(...near(need, k)));
    return need.map((_, k) => { const a = near(wide, k); return a.reduce((x, y) => x + y, 0) / a.length; });
  });

  /* 2) 몸을 그 높이만큼 옮긴 뒤, 바닥 밑으로 들어가는 발만 올려 새로 기록 */
  const times = new Float32Array(n + 1), pos = [], rot = new Map();
  legs.forEach(l => [l.up, l.low, l.foot].forEach(b => rot.set(b, [])));
  const shift = new THREE.Vector3(), moved = [hips].concat(Array.from(rot.keys()));
  for (let k = 0; k <= n; k++) {
    goTo(k);
    times[k] = clip.duration * k / n;
    const raw = moved.map(b => [b, b.position.clone(), b.quaternion.clone()]);
    hips.getWorldPosition(shift); shift.y -= level;
    hips.position.copy(hips.parent.worldToLocal(shift));
    ruler.pose();
    legs.forEach((leg, j) => { if (lifts[j][k % n] > 0) liftFoot(leg, lifts[j][k % n]); });
    pos.push(hips.position.x, hips.position.y, hips.position.z);
    rot.forEach((out, b) => out.push(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w));
    raw.forEach(r => { r[0].position.copy(r[1]); r[0].quaternion.copy(r[2]); });   // 믹서는 값이 안 바뀐 뼈를 다시 쓰지 않으므로 직접 되돌림
  }
  mixer.stopAllAction(); mixer.uncacheRoot(ruler.scene);

  const made = [new THREE.VectorKeyframeTrack(hips.name + '.position', times, pos)];
  rot.forEach((out, b) => made.push(new THREE.QuaternionKeyframeTrack(b.name + '.quaternion', times, out)));
  const replaced = made.map(t => t.name);
  const out = new THREE.AnimationClip(clip.name, clip.duration, clip.tracks.filter(t => replaced.indexOf(t.name) < 0).concat(made));
  out.floorLevel = level;
  return out;
}
