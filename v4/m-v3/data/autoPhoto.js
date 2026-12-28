/* 내사바 v4 · m-v3 · 사진 소식(옛 자동 사진 글) 판별 · 아이 id 해석 (v4.23f)
   - v4.23f 부터 새 사진을 올려도 board_posts 에 자동 '자유글' 글을 만들지 않는다(중복 소식 OFF).
   - 이미 올라와 있는 옛 자동 사진 글(body === '아이 피드에 새 사진이 올라왔어요!')은 DB 에서 지우지 않고
       · 게시판(자유글 · 전체) 목록에서는 숨기고
       · 홈 '최근 소식' 과 종 알림에서는 '사진 · {아이 이름} 새 사진이 올라왔어요' 로 보여 주며
       · 누르면 게시글 상세가 아니라 그 아이 피드(openDog)로 바로 간다.
   - board_posts 에는 dog_id 컬럼이 따로 없어(스키마 변경 0) 기존 필드에서 안전하게 읽는다:
       ① row.dog_id (혹시 생기면)
       ② image_url 의 Storage 경로 /dog-photos/<dogId>/
       ③ 제목의 아이 이름 → 아이 명부(dogs) 이름 일치
     셋 다 없으면 dogId '' → 화면은 기존 게시글 상세로 폴백한다. */
export const AUTO_PHOTO_BODY = '아이 피드에 새 사진이 올라왔어요!';
export const AUTO_PHOTO_TAG = '사진';
export const AUTO_PHOTO_TITLE_RE = /^(?:사진\s*·\s*|📸\s*)(.+?)\s*새 사진이 올라왔어요\s*$/;
export const AUTO_PHOTO_TITLE_TAIL = ' 새 사진이 올라왔어요';

function normName(v) { return String(v === undefined || v === null ? '' : v).replace(/\s+/g, '').toLowerCase(); }

export function isAutoPhotoBody(body) {
  return String(body === undefined || body === null ? '' : body).trim() === AUTO_PHOTO_BODY;
}

/* 제목에서 아이 이름 꺼내기 — '사진 · 진순 새 사진이 올라왔어요' / '📸 누리 새 사진이 올라왔어요' 둘 다 */
export function autoPhotoNameFromTitle(title) {
  const m = AUTO_PHOTO_TITLE_RE.exec(String(title === undefined || title === null ? '' : title).trim());
  return m ? String(m[1] || '').trim() : '';
}
export function isAutoPhotoTitle(title) { return !!autoPhotoNameFromTitle(title); }

/* 행 전체를 볼 수 있을 때: body 가 정확히 자동 문구면 자동 사진 글(제일 정확) */
export function isAutoPhotoRow(row) {
  if (!row) return false;
  if (row.body !== undefined && row.body !== null) return isAutoPhotoBody(row.body);
  return isAutoPhotoTitle(row.title);
}

export function autoPhotoTitle(name) {
  return '사진 · ' + (String(name || '').trim() || '아이') + AUTO_PHOTO_TITLE_TAIL;
}

/* Storage 공개 URL(.../dog-photos/<dogId>/<file>) 에서 dogId 꺼내기 — data URL · JSON 배열 문자열은 '' */
export function dogIdFromPhotoUrl(url) {
  let v = url;
  if (Array.isArray(v)) v = v[0];
  if (typeof v === 'string' && v.charAt(0) === '[') {
    try { const a = JSON.parse(v); if (Array.isArray(a)) v = a[0]; } catch (e) { /* 무시 */ }
  }
  if (typeof v !== 'string' || !v) return '';
  const m = /\/dog-photos\/([^/?#"']+)\//.exec(v);
  if (!m) return '';
  try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; }
}

/* 아이 명부(dogs) → 이름으로 id 찾는 함수 (정확 일치 먼저, 띄어쓰기·대소문자 무시 일치 다음) */
export function makeDogNameIndex(dogs) {
  const exact = new Map();
  const loose = new Map();
  (Array.isArray(dogs) ? dogs : []).forEach(function (d) {
    if (!d || !d.id) return;
    const n = String(d.name === undefined || d.name === null ? '' : d.name).trim();
    if (!n) return;
    if (!exact.has(n)) exact.set(n, String(d.id));
    const k = normName(n);
    if (k && !loose.has(k)) loose.set(k, String(d.id));
  });
  return function lookup(name) {
    const s = String(name === undefined || name === null ? '' : name).trim();
    if (!s) return '';
    return exact.get(s) || loose.get(normName(s)) || '';
  };
}

/* 자동 사진 글 행 → { dogId, name } */
export function resolveAutoPhotoDog(row, dogsOrLookup) {
  if (!row) return { dogId: '', name: '' };
  const lookup = (typeof dogsOrLookup === 'function') ? dogsOrLookup : makeDogNameIndex(dogsOrLookup);
  const name = autoPhotoNameFromTitle(row.title);
  let dogId = String(row.dog_id === undefined || row.dog_id === null ? '' : row.dog_id).trim();
  if (!dogId && row.image_url) dogId = dogIdFromPhotoUrl(row.image_url);
  if (!dogId && name) dogId = lookup(name);
  return { dogId: dogId, name: name };
}
