/* 내사바 v4 · m-v3 · 게시글 미디어 해석 (유튜브 · 쇼츠 · 인스타 릴스 · 틱톡 · 사진)
   legacy-v35.html(v3.5) 의 boardMediaOf · ytIdFromUrl · insta* · tiktok* · boardBodyCaptionMap 규칙을 그대로 옮겼다.
   - image_url 에 든 항목 → 사진(인스타 /p/…/media/ 포함) · 영상(유튜브·쇼츠·릴스·틱톡·mp4) · 기타 링크 카드
   - 본문(body)의 URL  → 같은 규칙으로 영상·사진을 찾고, 번호 줄("1. …")을 캡션으로 붙인다
   - 인스타그램은 shortcode 로 중복을 막는다(사진으로 이미 잡힌 글의 본문 링크를 다시 영상으로 만들지 않는다)
   getPostMedia(post) → { videos:[…], images:[…], links:[…] } */
import { parseImageField } from './format.js';
import { hasThumbForUrl, thumbForUrl, tiktokThumb } from './thumbMap.js';

/* ---------- 유튜브 ---------- */
export function ytIdFromUrl(u) {
  u = String(u || ''); let m;
  if ((m = u.match(/(?:youtu\.be\/|youtube\.com\/(?:shorts|live|embed)\/)([A-Za-z0-9_-]{11})/))) return m[1];
  if (/youtube\.com\/watch/i.test(u) && (m = u.match(/[?&]v=([A-Za-z0-9_-]{11})/))) return m[1];
  return null;
}
export function ytIsShortsUrl(u) { return /youtube\.com\/shorts\//i.test(String(u || '')); }
export function ytThumbUrl(id, vertical) {
  id = encodeURIComponent(String(id || ''));
  if (vertical) return 'https://i.ytimg.com/vi/' + id + '/oardefault.jpg';
  return 'https://img.youtube.com/vi/' + id + '/hqdefault.jpg';
}
export function ytEmbedUrl(id) {
  return 'https://www.youtube.com/embed/' + encodeURIComponent(String(id || '')) +
    '?autoplay=1&playsinline=1&rel=0&iv_load_policy=3&fs=0&modestbranding=1&controls=1&enablejsapi=1';
}

/* ---------- 인스타그램 ---------- */
const IG_RE = /instagram\.com\/(reel|reels|p|tv)\/([A-Za-z0-9_-]{5,})/i;
function igMatch(u) {
  const m = String(u || '').match(IG_RE);
  if (!m) return null;
  return { kind: m[1].toLowerCase() === 'p' ? 'p' : 'reel', code: m[2] };
}
export function instaCodeFromUrl(u) { const g = igMatch(u); return g ? g.code : ''; }
export function instaKindFromUrl(u) { const g = igMatch(u); return g ? g.kind : ''; }
/* 인스타그램은 /p/ 도 /reel/ 도 모두 릴스로 본다 — 항상 /reel/{code}/embed/ 로 재생 */
export function instaEmbedUrl(code) {
  return 'https://www.instagram.com/reel/' + encodeURIComponent(String(code || '')) + '/embed/';
}
export function instaThumbUrl(code) {
  return 'https://www.instagram.com/p/' + encodeURIComponent(String(code || '')) + '/media/?size=l';
}
/* 인스타 shortcode → 미리 받아 둔 로컬 WebP 썸네일(있으면). 없으면 빈 문자열 */
function localIgThumb(code) {
  const c = String(code || '');
  if (!c) return '';
  const mediaUrl = 'https://www.instagram.com/p/' + c + '/media/?size=l';
  if (hasThumbForUrl(mediaUrl)) return thumbForUrl(mediaUrl);
  const reelUrl = 'https://www.instagram.com/reel/' + c + '/media/?size=l';
  if (hasThumbForUrl(reelUrl)) return thumbForUrl(reelUrl);
  return '';
}

/* ---------- 틱톡 ---------- */
export function tiktokIdFromUrl(u) {
  u = String(u || ''); let m;
  m = u.match(/tiktok\.com\/(?:@[^\/\s?#]+\/(?:video|photo)|embed\/v2|player\/v1|v)\/(\d{6,})/i);
  if (m) return m[1];
  m = u.match(/[?&](?:video_id|videoId)=(\d{6,})/);
  if (m) return m[1];
  return '';
}
export function tiktokIsUrl(u) {
  u = String(u || '');
  if (!/tiktok\.com/i.test(u)) return false;
  return !!(tiktokIdFromUrl(u) || /tiktok\.com\/t\/[A-Za-z0-9]+/i.test(u) || /(?:vm|vt)\.tiktok\.com\//i.test(u));
}
/* 숫자 영상 ID 가 있을 때만 인앱 재생 주소를 만든다 (짧은 링크 vt./vm. 은 빈 문자열 → 외부 링크 폴백)
   - TikTok 공식 Embed Player(player/v1) 를 쓴다: autoplay=1 이 실제로 동작하고, embed/v2 는 자동재생이 없다.
   - 플레이어가 자동재생 시 스스로 음소거(onMute)하므로 mediaViewer 가 onPlayerReady 때 unMute 메시지를 보낸다. */
export function tiktokEmbedUrl(id) {
  const t = String(id || '').trim();
  if (!/^\d{6,}$/.test(t)) return '';
  return 'https://www.tiktok.com/player/v1/' + encodeURIComponent(t) + '?autoplay=1&controls=1&description=0&music_info=0&rel=0';
}

const VIDEO_EXT = /\.(?:mp4|webm|mov|m4v)(?:[?#].*)?$/i;
const IMAGE_EXT = /\.(?:jpe?g|png|gif|webp|avif|bmp)(?:[?#].*)?$/i;

export function extractLinks(text) {
  const out = [];
  String(text || '').replace(/https?:\/\/[^\s<>"')]+/g, function (u) {
    let url = u;
    while (/[.,!?)\]}]+$/.test(url)) url = url.slice(0, -1);
    if (url && out.indexOf(url) < 0) out.push(url);
    return u;
  });
  return out;
}

/* 본문 번호 줄("1. 제목") → 그 아래 링크의 캡션 */
export function bodyCaptionMap(body) {
  const map = {};
  let cur = null;
  String(body || '').split(/\r?\n/).forEach(function (ln) {
    let m = ln.match(/^\s*(\d+)[.)]\s*(.+)$/);
    if (m) { cur = m[1] + '. ' + m[2].trim(); return; }
    m = ln.match(/^\s*[•·]\s+(.+)$/);
    if (m) { cur = '• ' + m[1].trim(); return; }
    if (cur) {
      extractLinks(ln).forEach(function (u) {
        let x = u; while (/[.,!?)\]}]+$/.test(x)) x = x.slice(0, -1);
        if (x && !map[x]) map[x] = cur;
      });
    }
  });
  return map;
}

/* post → { videos, images, links }
   videos: { kind:'yt'|'ig'|'tt'|'file', id?, url, embed?, thumb?, vertical, caption }
   images: { kind:'image', src, fallback, alt, caption, href?, instagram? }
   links : { url, href, label, caption }  (기존 링크 카드 모양 그대로) */
export function getPostMedia(post) {
  const videos = [];
  const images = [];
  const links = [];
  const vIndex = {};     /* video key → videos 안 위치 */
  const seen = {};
  const seenIg = {};     /* 인스타 shortcode → 'image' | 'video' */

  function addVideo(v) {
    const key = v.kind === 'yt' ? ('y:' + v.id)
      : v.kind === 'ig' ? ('g:' + v.id)
      : v.kind === 'tt' ? ('t:' + (v.id || v.url))
      : ('f:' + v.src);
    if (Object.prototype.hasOwnProperty.call(vIndex, key)) {
      const ex = videos[vIndex[key]];
      if (v.caption && !ex.caption) ex.caption = v.caption;
      return;
    }
    vIndex[key] = videos.length;
    videos.push(v);
  }

  function addImage(src, fallback, caption, instagram, href, embedded) {
    const key = 'i:' + (instagram && href ? href : src);
    if (seen[key]) return;
    seen[key] = 1;
    images.push({
      kind: 'image',
      src: src,
      fallback: fallback || '',
      alt: caption || ('사진 ' + (images.length + 1)),
      caption: caption || '',
      instagram: !!instagram,
      href: href || '',
      embedded: !!embedded,
    });
  }

  function addUrl(rawUrl, caption, fromField) {
    let u = String(rawUrl || '').trim();
    if (!u) return;
    caption = String(caption || '').trim().slice(0, 120);

    if (u.indexOf('data:image/') === 0) {
      const key = 'd:' + u.length + ':' + u.slice(-32);
      if (seen[key]) return; seen[key] = 1;
      images.push({ kind: 'image', src: u, fallback: '', alt: caption || ('사진 ' + (images.length + 1)), caption: caption, instagram: false, href: '', embedded: true });
      return;
    }

    const yid = ytIdFromUrl(u);
    if (yid) {
      const vertical = ytIsShortsUrl(u);
      addVideo({ kind: 'yt', id: yid, url: u, vertical: vertical, caption: caption, thumb: ytThumbUrl(yid, vertical), embed: ytEmbedUrl(yid) });
      return;
    }

    const ig = igMatch(u);
    if (ig) {
      /* 사용자 확인: 인스타 모든 글이 릴스다. /p/ 링크도 /reel/{code}/embed/ 영상으로 낸다. */
      seenIg[ig.code] = 'video';
      addVideo({
        kind: 'ig', id: ig.code, igKind: 'reel',
        url: 'https://www.instagram.com/' + ig.kind + '/' + ig.code + '/',
        vertical: true, caption: caption,
        thumb: localIgThumb(ig.code) || instaThumbUrl(ig.code),
        embed: instaEmbedUrl(ig.code),
      });
      return;
    }

    if (tiktokIsUrl(u)) {
      const tid = tiktokIdFromUrl(u) || '';
      addVideo({ kind: 'tt', id: tid, url: u, vertical: true, caption: caption, thumb: tiktokThumb(tid), embed: tiktokEmbedUrl(tid) });
      return;
    }

    const bare = u.split('#')[0].split('?')[0];
    if (VIDEO_EXT.test(bare)) {
      addVideo({ kind: 'file', src: u, url: u, caption: caption, vertical: false });
      return;
    }
    if (IMAGE_EXT.test(bare)) {
      const local = hasThumbForUrl(u) ? thumbForUrl(u) : '';
      addImage(u, local, caption, false, '', false);
      return;
    }

    if (fromField) {
      let href = u, label = u;
      try { const pu = new URL(u); href = pu.href; label = pu.hostname.replace(/^www\./, ''); } catch (e) { /* 그대로 */ }
      links.push({ url: u, href: href, label: label, caption: caption });
    }
  }

  /* 본문 URL 미리 읽기 — shortcode → { url, caption } (본문의 /reel/·/reels/·/p/ 링크 전부) */
  const body = String((post && post.body) || '');
  const capMap = body ? bodyCaptionMap(body) : {};
  const bodyIg = {};   /* shortcode → { url, caption } */
  if (body) {
    extractLinks(body).forEach(function (u) {
      let x = u; while (/[.,!?)\]}]+$/.test(x)) x = x.slice(0, -1);
      const g = igMatch(x);
      if (g && !bodyIg[g.code]) {
        bodyIg[g.code] = { url: x, caption: capMap[x] || capMap[u] || '' };
      }
    });
  }

  /* 1) image_url — v3.5 boardImageEntries 와 같은 순서(배열 → 항목별 url·caption)
     사용자 확인: 인스타 모든 글이 릴스다 — /p/{code}/media/ 사진도 정적 사진으로 두지 않고
     /reel/{code}/embed/ 영상 카드로 낸다(미리 받아 둔 로컬 WebP 를 포스터로). */
  const parsed = parseImageField(post && post.image_url);
  parsed.forEach(function (e) {
    if (!e || !e.url) return;
    if (e.type === 'image' && e.instagram) {
      const g = igMatch(e.url) || igMatch(e.href);
      const code = g ? g.code : '';
      if (!code) { addUrl(e.url, e.caption || '', true); return; }
      const bref = bodyIg[code] || null;
      seenIg[code] = 'video';
      const localThumb = hasThumbForUrl(e.url) ? thumbForUrl(e.url) : localIgThumb(code);
      addVideo({
        kind: 'ig', id: code, igKind: 'reel',
        url: bref ? bref.url : ('https://www.instagram.com/reel/' + code + '/'),
        vertical: true,
        caption: e.caption || (bref && bref.caption) || '',
        thumb: localThumb || instaThumbUrl(code),
        embed: instaEmbedUrl(code),
      });
      return;
    }
    addUrl(e.url, e.caption || '', true);
  });

  /* 2) 본문 URL — 캡션은 위 번호 줄에서 가져온다 */
  if (body) {
    extractLinks(body).forEach(function (u) {
      let x = u; while (/[.,!?)\]}]+$/.test(x)) x = x.slice(0, -1);
      addUrl(x, capMap[x] || capMap[u] || '', false);
    });
  }

  return { videos: videos, images: images, links: links };
}

/* 틱톡 썸네일 폴백(매핑에 없는 영상만) — oEmbed 가 thumbnail_url 을 주면 받아 오고, 없으면 조용히 포기(자리표시 유지) */
const ttThumbCache = {};
export async function resolveTikTokThumb(url) {
  const u = String(url || '');
  if (!u) return '';
  if (ttThumbCache[u] !== undefined) return ttThumbCache[u];
  ttThumbCache[u] = '';
  try {
    const r = await fetch('https://www.tiktok.com/oembed?url=' + encodeURIComponent(u), { credentials: 'omit' });
    if (!r.ok) return '';
    const j = await r.json();
    if (j && j.thumbnail_url) ttThumbCache[u] = String(j.thumbnail_url);
  } catch (e) { /* CORS·오프라인 등 — 조용히 무시 */ }
  return ttThumbCache[u];
}
