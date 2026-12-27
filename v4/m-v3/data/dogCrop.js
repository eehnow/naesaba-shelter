/* 내사바 v4 · m-v3 · 강아지 사진 위치/확대 공유 크롭 저장소 (v4.21)
   - localStorage['naesaba_v4_dog_crop_v1'][dog_id] = { x, y, z }
       x: 0~100 (object-position X %) · y: 0~100 (object-position Y %) · z: 1~3 (scale)
     v4.20 MY MINIROOM 아치 사진이 쓰던 저장소·좌표계를 그대로 이어받는다.
   - 이제 세 곳이 같은 값을 읽어 자동 적용한다:
       · MY MINIROOM 강아지 아치 사진 (meView.js — 읽기만)
       · 아이들 인스타 피드 카드 사진 (feedCard.js)
       · 아이 자세히 풀폭 매거진 큰 사진 (dogDetail.js — 여기서 '사진 위치 맞추기'로 편집)
   - 저장·변경하면 window 에 CustomEvent 'v4:dogcrop' { detail: { dogId } } 를 쏘아
     열려 있는 피드 카드·MY MINIROOM·다른 탭이 곧바로 다시 맞춘다. (서버·DB 쓰기 0) */
export const DOG_CROP_KEY = 'naesaba_v4_dog_crop_v1';
export const CROP_DEFAULT = { x: 50, y: 30, z: 1 };

function clampNum(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

export function readCrops() {
  try {
    const o = JSON.parse(localStorage.getItem(DOG_CROP_KEY) || '{}');
    return (o && typeof o === 'object') ? o : {};
  } catch (e) { return {}; }
}

export function getCrop(dogId) {
  const c = readCrops()[String(dogId || '')];
  const x = Number(c && c.x), y = Number(c && c.y), z = Number(c && c.z);
  return {
    x: isFinite(x) ? clampNum(x, 0, 100) : CROP_DEFAULT.x,
    y: isFinite(y) ? clampNum(y, 0, 100) : CROP_DEFAULT.y,
    z: isFinite(z) ? clampNum(z, 1, 3) : CROP_DEFAULT.z,
  };
}

function notify(dogId) {
  try {
    if (typeof window !== 'undefined' && window.dispatchEvent) {
      window.dispatchEvent(new CustomEvent('v4:dogcrop', { detail: { dogId: String(dogId || '') } }));
    }
  } catch (e) { /* 무시 */ }
}

export function saveCrop(dogId, c) {
  const id = String(dogId || '');
  if (!id || !c) return null;
  const v = {
    x: Math.round(clampNum(Number(c.x) || 0, 0, 100) * 10) / 10,
    y: Math.round(clampNum(Number(c.y) || 0, 0, 100) * 10) / 10,
    z: Math.round(clampNum(Number(c.z) || 1, 1, 3) * 100) / 100,
  };
  try {
    const all = readCrops();
    all[id] = v;
    localStorage.setItem(DOG_CROP_KEY, JSON.stringify(all));
  } catch (e) { /* 무시 */ }
  notify(id);
  return v;
}

/* 기본값(50% 30% · 1×)으로 되돌리기 — 저장된 항목을 지운다 */
export function resetCrop(dogId) {
  const id = String(dogId || '');
  if (!id) return;
  try {
    const all = readCrops();
    if (Object.prototype.hasOwnProperty.call(all, id)) {
      delete all[id];
      localStorage.setItem(DOG_CROP_KEY, JSON.stringify(all));
    }
  } catch (e) { /* 무시 */ }
  notify(id);
}

/* img 요소에 크롭 적용 (MY MINIROOM · 피드 카드 · 아이 자세히 공통) */
export function applyCrop(img, c) {
  if (!img || !img.style) return;
  const v = c || CROP_DEFAULT;
  img.style.objectPosition = v.x.toFixed(1) + '% ' + v.y.toFixed(1) + '%';
  img.style.transformOrigin = v.x.toFixed(1) + '% ' + v.y.toFixed(1) + '%';
  img.style.transform = (v.z && Math.abs(v.z - 1) > 0.001) ? 'scale(' + v.z.toFixed(3) + ')' : '';
}

export function applyCropForDog(img, dogId) {
  applyCrop(img, getCrop(dogId));
}

/* HTML 안에 바로 박는 인라인 style 문자열 (피드 카드 img 등) */
export function cropStyleAttr(dogId) {
  const c = getCrop(dogId);
  let s = 'object-position:' + c.x.toFixed(1) + '% ' + c.y.toFixed(1) + '%;transform-origin:' + c.x.toFixed(1) + '% ' + c.y.toFixed(1) + '%;';
  if (c.z && Math.abs(c.z - 1) > 0.001) s += 'transform:scale(' + c.z.toFixed(3) + ');';
  return s;
}

export function formatZoom(z) {
  const n = Math.round((Number(z) || 1) * 100) / 100;
  return String(n).replace(/\.0+$|(\.[0-9]*?)0+$/, '$1') + '×';
}
