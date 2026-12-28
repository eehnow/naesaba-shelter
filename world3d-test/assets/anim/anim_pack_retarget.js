/* anim_pack_retarget.js — Mixamo 25-bone anim_pack.glb → 24벌 아웃핏 리타겟 헬퍼 (three.js r147 기준, 의존성 없음)
 *
 * 사용법:
 *   const [outfit, pack] = await Promise.all([loadGLB(outfitUrl), loadGLB(packUrl)]);
 *   const clips = retargetAnimPack(pack, outfit);        // { Run: AnimationClip, Jump: AnimationClip, ... }
 *   const mixer = new THREE.AnimationMixer(outfit.scene);
 *   mixer.clipAction(clips.Run).play();                  // 평소처럼 AnimationMixer로 재생
 *
 * 원리: 팩과 아웃핏이 같은 mixamorig 25본 계층을 쓰므로 'rotation' 트랙은 이름만 같으면 그대로 동작한다(절대 로컬 회전).
 *       'position' 트랙은 Hips만 남기고, 아웃핏 Hips rest 기준으로 델타를 스케일해서 다시 만든다.
 */
function retargetAnimPack(packGltf, outfitGltf) {
  const packRoot = packGltf.scene, outfitRoot = outfitGltf.scene;
  packRoot.updateMatrixWorld(true); outfitRoot.updateMatrixWorld(true);
  const packBones = {}, outBones = {};
  packRoot.traverse(o => { if (o.isBone) packBones[o.name] = o; });
  outfitRoot.traverse(o => { if (o.isBone) outBones[o.name] = o; });
  let hipsName = null;
  for (const n in packBones) if (/hips$/i.test(n)) hipsName = n;
  if (!hipsName || !outBones[hipsName]) throw new Error('Hips bone not found');
  const srcRest = packBones[hipsName].position.clone();
  const tgtRest = outBones[hipsName].position.clone();
  const ratio = tgtRest.length() / (srcRest.length() || 1);

  const out = {};
  for (const clip of (packGltf.animations || [])) {
    const tracks = [];
    for (const tr of clip.tracks) {
      const dot = tr.name.lastIndexOf('.');
      const bone = tr.name.slice(0, dot + 1);       // e.g. "mixamorigHips."
      const prop = tr.name.slice(dot + 1);          // "quaternion" | "position"
      if (prop === 'position') continue;            // Hips만 아래에서 다시 생성
      if (prop === 'scale') continue;               // 스케일 트랙 없음(정적)
      if (outBones[bone.slice(0, -1)]) tracks.push(tr.clone()); // 회전 트랙 그대로(이름 그대로 바인딩)
    }
    const hips = clip.tracks.find(tr => tr.name === hipsName + '.position');
    if (hips) {
      const times = hips.times, v = hips.values, vals = new Float32Array(v.length);
      for (let i = 0; i < times.length; i++) {
        vals[i * 3 + 0] = tgtRest.x + (v[i * 3 + 0] - srcRest.x) * ratio;
        vals[i * 3 + 1] = tgtRest.y + (v[i * 3 + 1] - srcRest.y) * ratio;
        vals[i * 3 + 2] = tgtRest.z + (v[i * 3 + 2] - srcRest.z) * ratio;
      }
      tracks.push(new THREE.VectorKeyframeTrack(hipsName + '.position', times, vals));
    }
    out[clip.name] = new THREE.AnimationClip(clip.name, clip.duration, tracks);
  }
  return out;
}
