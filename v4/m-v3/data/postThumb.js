/* 내사바 v4 · m-v3 · 게시판 목록 썸네일 자동 해석 (v4.23d)
   - thumbMap.js 에 정적 WebP 가 이미 있는 글은 그대로 쓴다(0ms · 추가 요청 0).
   - 없는 글만 board_posts 에서 image_url 만 소량 보충 조회한다.
     · 목록에서 body 는 절대 받지 않는다 — 단, 유튜브·틱톡 영상 ID 를 뽑아야 하는 글만
       서버 필터(or body ilike youtu/tiktok)로 본문이 맞는 그 글만 작게 받는다.
     · 수 MB data:image/... base64 는 서버에서 not.like.*data:image* 로 막는다.
       (공지 원본은 ["data:image/..."] JSON 배열 문자열이라 맨 앞이 'data:' 가 아니므로 앞뒤 * 와일드카드를 쓴다)
     · image_url 의 JSON 배열([{"url":..,"caption":..}]) · 단일 URL 문자열 모두 parseImageField 로 안전하게
       첫 http/https 사진 URL 을 뽑는다.
     · 유튜브: image_url 이 없으면 본문의 유튜브 링크에서 ID → img.youtube.com hqdefault.jpg (실패 시 mqdefault.jpg)
     · 틱톡: 본문의 영상 ID → thumbMap TIKTOK_THUMBS 로컬 WebP 가 있으면 표시, 없으면 빈 값(카드의 깔끔한 태그 타일)
     · 인스타: media URL → URL_THUMBS 로컬 썸네일 우선, 없으면 원격 media URL(로드 실패 시 카드가 태그 타일로 폴백)
   - 결과: Map<postId, { url, urls:[후보…], count, source }> — 실패해도 절대 throw 하지 않는다. */
import { sbGet } from '../api.js';
import { parseImageField } from './format.js';
import { postThumb, postThumbs, thumbForUrl, hasThumbForUrl, tiktokThumb } from './thumbMap.js';
import { ytIdFromUrl, tiktokIdFromUrl, extractLinks } from './media.js';

const RESOLVED = new Map();   /* postId → 썸네일 결과 (세션 캐시 — 실패(null)는 캐시하지 않는다) */
const IMAGE_EXT = /\.(?:jpe?g|png|gif|webp|avif|bmp)(?:[?#].*)?$/i;

function imageEntries(field) {
  if (!field) return [];
  return parseImageField(field).filter(function (e) {
    return e && e.type === 'image' && /^(https?:\/\/|data:image\/)/i.test(String(e.url || ''));
  });
}

function resolveOne(p, imageField, body) {
  const id = String((p && p.id) || '');
  const st = postThumb(id);
  if (st) return { url: st, urls: [st], count: postThumbs(id).filter(Boolean).length, source: 'static' };

  const tag = String((p && p.tag) || '');
  let urls = [];
  let count = 0;

  /* 1) image_url — 첫 http/https 사진 URL (인스타 media 는 로컬 WebP 가 있으면 우선) */
  const imgs = imageEntries(imageField);
  count = imgs.length;
  imgs.forEach(function (e) {
    let u = String(e.url);
    if (e.instagram && hasThumbForUrl(u)) {
      const local = thumbForUrl(u);
      if (local && local !== u) u = local;
    }
    if (urls.indexOf(u) < 0) urls.push(u);
  });

  /* 2) 영상 링크(유튜브·틱톡) — image_url 이 사진이 아니면 거기 링크와 body(서버 필터로 온 글만)에서 찾는다 */
  const candidates = [];
  if (imageField) {
    parseImageField(imageField).forEach(function (e) { if (e && e.url) candidates.push(String(e.url)); });
  }
  if (body) {
    extractLinks(body).forEach(function (u) { if (u && candidates.indexOf(u) < 0) candidates.push(u); });
  }
  if (!urls.length) {
    for (let i = 0; i < candidates.length; i++) {
      const u = candidates[i];
      const yid = ytIdFromUrl(u);
      if (yid) {
        urls = [
          'https://img.youtube.com/vi/' + yid + '/hqdefault.jpg',
          'https://i.ytimg.com/vi/' + yid + '/hqdefault.jpg',
          'https://img.youtube.com/vi/' + yid + '/mqdefault.jpg',
        ];
        return { url: urls[0], urls: urls, count: 0, source: 'youtube', videoId: yid };
      }
      const tid = tiktokIdFromUrl(u);
      if (tid) {
        const local = tiktokThumb(tid);
        if (local) return { url: local, urls: [local], count: 0, source: 'tiktok', videoId: tid };
        continue;   /* 이 영상은 로컬 커버 없음 → 다음 링크의 커버가 있으면 그걸 쓴다 */
      }
      if (IMAGE_EXT.test(u.split('#')[0].split('?')[0])) {
        return { url: u, urls: [u], count: 1, source: 'body' };
      }
    }
  }

  if (urls.length) {
    const isIg = tag === '인스타' || /instagram\.com/i.test(urls[0]);
    return { url: urls[0], urls: urls, count: count || urls.length, source: isIg ? 'instagram' : 'image_url' };
  }
  return null;
}

/* rows(목록 페이지 10개) → Map<id, { url, urls, count, source } | null>
   - 정적 thumbMap 우선. 없는 글만 image_url 1회 + (영상 링크가 있는 글만) body 1회 보충 조회. */
export async function resolvePostThumbs(rows) {
  const out = new Map();
  const list = Array.isArray(rows) ? rows : [];
  const need = [];
  list.forEach(function (p) {
    const id = String((p && p.id) || '');
    if (!id) return;
    const st = postThumb(id);
    if (st) { out.set(id, { url: st, urls: [st], count: postThumbs(id).filter(Boolean).length, source: 'static' }); return; }
    if (RESOLVED.has(id)) { out.set(id, RESOLVED.get(id)); return; }
    need.push(p);
  });
  if (!need.length) return out;

  const ids = need.map(function (p) { return String(p.id); });
  const imageFieldById = {};
  try {
    /* not.like.*data:image* = SQL NOT LIKE '%data:image%' — base64(공지 3.9MB 포함) 원본 행은 내려오지 않는다 */
    const path = 'board_posts?select=id,image_url&id=in.(' + ids.map(encodeURIComponent).join(',') +
      ')&image_url=' + encodeURIComponent('not.like.*data:image*');
    const rowsImg = await sbGet(path, { timeoutMs: 8000 });
    (Array.isArray(rowsImg) ? rowsImg : []).forEach(function (r) {
      if (r && r.id && r.image_url !== undefined) imageFieldById[String(r.id)] = r.image_url;
    });
  } catch (e) { /* 이미지 필드를 못 받아도 아래 영상 추출과 타일 폴백으로 동작 */ }

  /* 카페 소식 글은 image_url 이 data:image(인라인 base64)로 올라오는 경우가 있어 따로 보충한다.
     공지(수 MB base64)는 tag 로 제외되어 안 받는다. */
  const cafeIds = need.filter(function (p) { return String((p && p.tag) || '') === '카페 소식'; }).map(function (p) { return String(p.id); });
  if (cafeIds.length) {
    try {
      const pathD = 'board_posts?select=id,image_url&id=in.(' + cafeIds.map(encodeURIComponent).join(',') +
        ')&tag=eq.' + encodeURIComponent('카페 소식') + '&image_url=like.data:image*';
      const rowsD = await sbGet(pathD, { timeoutMs: 8000 });
      (Array.isArray(rowsD) ? rowsD : []).forEach(function (r) {
        if (r && r.id && r.image_url !== undefined && imageFieldById[String(r.id)] === undefined) imageFieldById[String(r.id)] = r.image_url;
      });
    } catch (eD) {}
  }

  /* image_url 에 http 사진이 없는 글만: 영상 링크가 들어 있는 글의 body 만 서버가 먼저 걸러서 준다 */
  const pending = need.filter(function (p) {
    const id = String(p.id);
    return imageEntries(imageFieldById[id]).length === 0;
  });
  const bodyById = {};
  if (pending.length) {
    const pids = pending.map(function (p) { return String(p.id); });
    try {
      const pathB = 'board_posts?select=id,body&id=in.(' + pids.map(encodeURIComponent).join(',') +
        ')&or=(body.ilike.*youtu*,body.ilike.*tiktok*)&limit=' + pids.length;
      const rowsB = await sbGet(pathB, { timeoutMs: 8000 });
      (Array.isArray(rowsB) ? rowsB : []).forEach(function (r) {
        if (r && r.id && r.body !== undefined) bodyById[String(r.id)] = r.body;
      });
    } catch (e) { /* 본문을 못 받으면 유튜브·틱톡은 타일 폴백 */ }
  }

  need.forEach(function (p) {
    const id = String(p.id);
    const r = resolveOne(p, imageFieldById[id] || null, bodyById[id] || '');
    if (r) { RESOLVED.set(id, r); out.set(id, r); }
    else out.set(id, null);   /* null → 카드가 태그 타일을 그대로 유지 */
  });
  return out;
}

export function clearPostThumbCache() { RESOLVED.clear(); }

export function debugPostThumbs() {
  const o = {};
  RESOLVED.forEach(function (v, k) { o[k] = { url: v.url, source: v.source, count: v.count }; });
  return o;
}

