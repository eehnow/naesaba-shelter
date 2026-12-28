/* 내사바 v4 · m-v2 · 목록 카드 HTML 조각 (홈 · 아이들 · 게시판이 함께 쓴다)
   - 목록의 썸네일은 정적 WebP(thumbMap) 우선, 없으면 boardView 가 소량 보충 조회(postThumb.js)로 푼
     첫 http/https 사진·유튜브·틱톡 썸네일(p._thumb)을 그린다. base64 원본은 여기로 절대 오지 않는다.
   - 썸네일이 없거나 로드 실패(onerror)면 아이는 이름 첫 글자 타일, 글은 태그 타일로 대신한다. */
import { esc, roomLabel, dogStatus, relTime, tagClass, tagShort } from '../data/format.js';
import { dogThumb, postThumbs } from '../data/thumbMap.js';
import { dogPhoto } from '../data/photoMap.js';
import * as share from './share.js';

const TINTS = ['#e3f4ee', '#fdeedd', '#e7eefb', '#f6e7f4', '#fbf3d5', '#e6f2f7', '#eef0e2'];

export function tintOf(id) {
  const s = String(id || '');
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return TINTS[h % TINTS.length];
}

/* 아이 카드 (가로 레일 · 격자 공용) — data-dog-id 로 눌러 상세를 연다 */
export function dogCardHtml(d, opts) {
  const o = opts || {};
  const t = dogPhoto(d.id) || dogThumb(d.id);   /* v4: 121마리 photoMap 우선 */
  const st = dogStatus(d);
  const name = String(d.name || '이름 없음');
  const cls = o.rail ? 'v2-rail-card' : 'v2-dog-card';
  const thumb = t
    ? '<span class="v2-dog-thumb"><img src="' + esc(t) + '" alt="" width="200" height="150" loading="lazy" decoding="async"></span>'
    : '<span class="v2-dog-thumb is-initial" style="background:' + tintOf(d.id) + '"><span class="v2-initial" aria-hidden="true">' + esc(name.slice(0, 1)) + '</span></span>';
  const badge = st.key !== 'here' ? '<span class="v2-mini-badge is-' + st.tone + '">' + esc(st.label) + '</span>' : '';
  return '<button type="button" class="' + cls + '" data-dog-id="' + esc(d.id) + '">' +
    thumb +
    '<span class="v2-dog-info">' +
      '<span class="v2-dog-name">' + esc(name) + badge + '</span>' +
      '<span class="v2-dog-meta">' + esc(roomLabel(d.room_id)) + '</span>' +
    '</span>' +
  '</button>';
}

/* 게시글 카드 (홈 피드 · 게시판 목록 공용) — data-post-id 로 눌러 상세를 연다 */
export function postCardHtml(p) {
  const id = String(p.id || '');
  const tag = String(p.tag || '소식');
  const tc = tagClass(tag);
  /* v4.23d: p._thumb = { url, urls:[후보…], count, source } — 없으면 정적 thumbMap 그대로 */
  const th = (p && p._thumb) || null;
  const staticUrls = postThumbs(id).filter(Boolean);
  const urls = (th && th.urls && th.urls.length) ? th.urls.slice() : (th && th.url ? [th.url] : staticUrls);
  const thumbCount = (th && th.count > 0) ? th.count : staticUrls.length;
  const count = thumbCount > 1 ? '<span class="v2-photo-count">사진 ' + thumbCount + '장</span>' : '';
  let thumbHtml;
  if (urls.length) {
    const alts = urls.slice(1);
    thumbHtml = '<span class="v2-post-thumb"><img src="' + esc(urls[0]) + '" alt="" width="132" height="132" loading="lazy" decoding="async" data-post-thumb="1" data-thumb-tag="' + esc(tag) + '"' +
      (alts.length ? ' data-thumb-alts="' + esc(JSON.stringify(alts)) + '"' : '') + '>' + count + '</span>';
  } else {
    thumbHtml = '<span class="v2-post-thumb is-tile v2-tile-' + tc + '"><span aria-hidden="true">' + esc(tagShort(tag)) + '</span></span>';
  }
  return '<div class="v2-post-card" data-post-id="' + esc(id) + '">' +
    '<button type="button" class="v2-post-open" data-post-open="' + esc(id) + '" aria-label="' + esc(String(p.title || '게시글')) + ' 열기">' +
      thumbHtml +
      '<span class="v2-post-main">' +
        '<span class="v2-post-top"><span class="v2-tag v2-tag-' + tc + '">' + esc(tag) + '</span><span class="v2-post-time">' + esc(relTime(p.created_at)) + '</span></span>' +
        '<span class="v2-post-title">' + esc(p.title) + '</span>' +
        '<span class="v2-post-meta">' + esc(p.author || '내사바') + '</span>' +
      '</span>' +
    '</button>' +
    share.shareButtonHtml({ cls: 'is-gold is-mini v2-post-share', attrs: 'data-post-share="' + esc(id) + '"', label: '공유', size: 14, aria: '게시글 공유' }) +
  '</div>';
}

/* 상세 시트 공용 뒤로가기 화살표 (UI 이모지 대신 인라인 SVG) */
export const BACK_SVG = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
