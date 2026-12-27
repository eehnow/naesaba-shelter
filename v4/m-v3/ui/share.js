/* 내사바 v4 · m-v3 · 입양 홍보 공유 버튼 + 링크 복사 (v4.19 · 88번)
   - 아이 피드 카드 · 아이 상세 · 사진 전체화면 · 게시글마다 크림/황금 톤 '공유' 버튼.
   - 누르면 navigator.share(제목·문구·딥링크) → 미지원/실패 시 링크 복사 + "링크를 복사했어요!" 토스트.
   - 아이 링크는 정적 og 카드(v4/share/{id}.html · 카톡 미리보기용) → 열리면 ../?dog={id} 로 즉시 이동.
   - 게시글 링크는 ?post={id} 딥링크. 둘 다 비로그인(게스트)도 그대로 열린다.
   - UI 이모지 없음 — 황금 반짝이는 인라인 SVG. */
import { esc, roomLabel } from '../data/format.js';

const SPARKLE_PATH = 'M12 2.6l1.9 5.4a2 2 0 0 0 1.2 1.2l5.4 1.9-5.4 1.9a2 2 0 0 0-1.2 1.2L12 19.6l-1.9-5.4a2 2 0 0 0-1.2-1.2L3.5 11.1l5.4-1.9a2 2 0 0 0 1.2-1.2L12 2.6Z';
const SPARKLE_SMALL = 'M19 3l.9 2.4 2.4.9-2.4.9L19 9.6l-.9-2.4-2.4-.9 2.4-.9L19 3Z';

export function sparkleSvg(size, extraClass) {
  const s = Number(size) || 16;
  return '<svg class="v4-spark' + (extraClass ? ' ' + extraClass : '') + '" viewBox="0 0 24 24" width="' + s + '" height="' + s + '" aria-hidden="true" focusable="false">' +
    '<path class="v4-spark-a" d="' + SPARKLE_PATH + '" fill="currentColor"/>' +
    '<path class="v4-spark-b" d="' + SPARKLE_SMALL + '" fill="currentColor" opacity=".85"/>' +
  '</svg>';
}

/* 공유 버튼 HTML — cls 로 크기·모양을 정한다(v4-share-btn is-gold / is-mini / is-icon) */
export function shareButtonHtml(opts) {
  const o = opts || {};
  const cls = 'v4-share-btn' + (o.cls ? ' ' + o.cls : '');
  const attrs = o.attrs || '';
  const label = o.label || '공유';
  const iconOnly = !!o.iconOnly;
  return '<button type="button" class="' + cls + '" ' + attrs + ' aria-label="' + esc(o.aria || (label + ' · 입양 홍보 링크 보내기')) + '">' +
    '<span class="v4-share-ico" aria-hidden="true">' + sparkleSvg(o.size || 16) + '</span>' +
    (iconOnly ? '<span class="v4-sr-only">' + esc(label) + '</span>' : '<span class="v4-share-txt">' + esc(label) + '</span>') +
  '</button>';
}

function baseUrl() {
  try { return new URL('./', document.baseURI).href; } catch (e) { return './'; }
}

export function dogShareUrl(id) {
  return new URL('share/' + encodeURIComponent(String(id || '')) + '.html', baseUrl()).href;
}
export function postShareUrl(id) {
  return new URL('./?post=' + encodeURIComponent(String(id || '')), baseUrl()).href;
}

export function dogSharePayload(dog) {
  const d = dog || {};
  const id = String(d.id || '');
  const name = String(d.name || '아이');
  const room = roomLabel(d.room_id || '');
  const title = name + '의 가족이 되어 주세요!';
  const text = '내사랑바둑이 1보호소' + (room ? ' · ' + room : '') + ' — ' + name + ' 사진 보고 입양에 관심 가져 주세요.';
  return { kind: 'dog', id: id, url: dogShareUrl(id), title: title, text: text };
}

export function postSharePayload(post) {
  const p = post || {};
  const id = String(p.id || '');
  const t = String(p.title || '내사바 소식');
  return { kind: 'post', id: id, url: postShareUrl(id), title: t + ' · 내사바', text: '내사바 게시판에서 함께 봐 주세요.' };
}

/* 공유 상태(검수용 — 민감 정보 없음) */
const DBG = { calls: 0, last: null, copies: 0, mode: '' };

function showToast(msg) {
  let t = document.getElementById('v4-toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'v4-toast'; t.className = 'v4-toast'; t.setAttribute('role', 'status');
    document.body.appendChild(t);
  }
  t.textContent = msg; t.classList.add('on');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(function () { t.classList.remove('on'); }, 2000);
}

async function copyText(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) { /* 권한·비보안 컨텍스트 → 아래 폴백 */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select(); ta.setSelectionRange(0, text.length);
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  } catch (e) { return false; }
}

/* 핵심 — payload 를 공유한다. 성공/복사 여부를 돌려준다. */
export async function shareTarget(payload) {
  const p = payload || {};
  if (!p.url) return { ok: false, mode: 'none' };
  DBG.calls += 1;
  DBG.last = { kind: p.kind || '', id: p.id || '', url: p.url, title: p.title || '', at: Date.now() };
  const data = { title: p.title || '내사바', text: p.text || '', url: p.url };
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share(data);
      DBG.mode = 'share';
      return { ok: true, mode: 'share' };
    } catch (e) {
      if (e && (e.name === 'AbortError' || e.name === 'NotAllowedError')) {
        /* 사용자가 공유창을 닫았거나 제스처가 끊긴 경우 — 아래 복사로 이어 간다 */
      }
    }
  }
  const copied = await copyText(p.url);
  if (copied) {
    DBG.copies += 1; DBG.mode = 'copy';
    showToast('링크를 복사했어요!');
    return { ok: true, mode: 'copy' };
  }
  DBG.mode = 'fail';
  showToast('링크를 복사하지 못했어요. 주소창의 주소를 복사해 주세요.');
  return { ok: false, mode: 'fail' };
}

export function shareDog(dogId, dogName, roomId) {
  return shareTarget(dogSharePayload({ id: dogId, name: dogName, room_id: roomId }));
}
export function sharePost(post) {
  return shareTarget(postSharePayload(post));
}

export function debug() { return Object.assign({}, DBG); }
