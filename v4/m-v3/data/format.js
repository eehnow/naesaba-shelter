/* 내사바 v4 · m-v2 · 표시용 포맷 도우미
   - 방 이름·상태·시간·이미지 필드 해석처럼 화면 곳곳에서 쓰는 순수 함수만 모은다.
   - UI 이모지는 쓰지 않는다(데이터에 들어 있는 글자·이모지는 그대로 보여 준다). */

export function esc(v) {
  return String(v === undefined || v === null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function pad2(n) { return (n < 10 ? '0' : '') + n; }

export function toDate(v) {
  if (v instanceof Date) return v;
  if (typeof v === 'number') return new Date(v);
  const d = new Date(String(v || ''));
  return isNaN(d.getTime()) ? null : d;
}

/* '12/26 05:06' (기기 시간대 기준) */
export function fmtDateTime(v) {
  const d = toDate(v);
  if (!d) return '';
  return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}

/* '2026년 12월 26일 05:06' */
export function fmtFull(v) {
  const d = toDate(v);
  if (!d) return '';
  return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}

export function relTime(v) {
  const d = toDate(v);
  if (!d) return '';
  const diff = Date.now() - d.getTime();
  if (diff < 0) return '곧';
  const min = Math.floor(diff / 60000);
  if (min < 1) return '방금 전';
  if (min < 60) return min + '분 전';
  const hr = Math.floor(min / 60);
  if (hr < 24) return hr + '시간 전';
  const day = Math.floor(hr / 24);
  if (day < 7) return day + '일 전';
  return (d.getMonth() + 1) + '/' + d.getDate();
}

const WEEKDAYS = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
export function todayLabel(d) {
  const x = d || new Date();
  return (x.getMonth() + 1) + '월 ' + x.getDate() + '일 ' + WEEKDAYS[x.getDay()];
}

/* KST 기준 YYYY-MM-DD (하루마다 같은 '오늘의 아이들' 을 고르기 위한 씨앗) */
export function kstDateKey(d) {
  const x = d || new Date();
  const k = new Date(x.getTime() + 9 * 3600 * 1000);
  return k.getUTCFullYear() + '-' + pad2(k.getUTCMonth() + 1) + '-' + pad2(k.getUTCDate());
}

/* ---------- 방(room_id) 이름 — main/geom.json 정식 표기와 1:1 ---------- */
const SPECIAL_ROOMS = {
  cat: '고양이방', jjokomi: '쪼꼬미방', kkomul: '꼬물이방', mungkeu: '뭉크방',
  office: '사무실', yard: '운동장', gani: '간이견사 1', gani2: '간이견사 2',
  adopted: '입양', star: '별이 된 아이',
  'away-hospital': '병원', 'away-academy': '대표님 학원',
  'away-ceo-home': '대표님 집', 'away-vice-home': '부대표님 집',
  '2-1': '외부 2칸 1번', '2-2': '외부 2칸 2번',
  '3-1': '외부 3칸 1번', '3-2': '외부 3칸 2번', '3-3': '외부 3칸 3번',
  'L-W': '견사(좌) 창고 통로', 'R-W': '견사(우) 문앞',
  'L-C': '견사(좌) 복도', 'R-C': '견사(우) 복도',
  '__TRAY__': '임시 대기',
};

/* main CMAP full 이름 그대로 — 왼쪽 아래 칸은 14번~26번, 오른쪽 아래 칸은 13번~22번으로 이어 센다 */
export function roomLabel(roomId) {
  const k = String(roomId === undefined || roomId === null ? '' : roomId).trim();
  if (!k) return '방 미정';
  if (SPECIAL_ROOMS[k]) return SPECIAL_ROOMS[k];
  let m = /^L-T(\d+)$/.exec(k); if (m) return '견사(좌) ' + m[1] + '번';
  m = /^L-B(\d+)$/.exec(k); if (m) return Number(m[1]) >= 14 ? '견사(좌) 보라 외 2' : '견사(좌) ' + (Number(m[1]) + 13) + '번';
  m = /^R-T(\d+)$/.exec(k); if (m) return '견사(우) ' + m[1] + '번';
  m = /^R-B(\d+)$/.exec(k);
  if (m) return Number(m[1]) === 11 ? '견사(우) 봄이 외 5' : Number(m[1]) >= 12 ? '견사(우) 대형방' : '견사(우) ' + (Number(m[1]) + 12) + '번';
  return k;
}

function seq(prefix, from, to) { const a = []; for (let i = from; i <= to; i++) a.push(prefix + i); return a; }

/* 좌측 견사: L-T1~13 · L-B1~14 + 좌측 복도(L-C) + 창고 통로(L-W, 창고 앞) */
const LEFT_IDS = seq('L-T', 1, 13).concat(seq('L-B', 1, 14), ['L-W', 'L-C']);
/* 우측 견사: R-T1~12 · R-B1~10 + 우측 복도(R-W) + 큰방(R-B11 '봄이 외 5', R-B12 '대형방') */
const BIGROOM_IDS = ['R-B11', 'R-B12'];
const RIGHT_IDS = seq('R-T', 1, 12).concat(seq('R-B', 1, 10), ['R-W'], BIGROOM_IDS);
/* 운동장으로 합치는 방: 운동장 + 간이견사(gani·gani2) + 외부 2·3칸(2-1, 2-2, 3-1, 3-2, 3-3) + 뭉크방(mungkeu) */
export const YARD_IDS = ['yard', 'gani', 'gani2', '2-1', '2-2', '3-1', '3-2', '3-3', 'mungkeu'];

/* v4.13: 아이들 탭 '방 배치별' — 11개 → 8개 통합
   v4.14(26번): '상태별' 둘째 줄 삭제 → 1줄 9개 (+ 입양)
   확정 순서: 방 전체 → 견사(좌) → 견사(우) → 쪼꼬미방 → 꼬물이방 → 고양이방 → 운동장 → 사무실 → 입양
   입양(adopted) · 별이 된 아이(star) · 병원·학원(away-*) 은 방 그룹 없음('none'). */
export const ROOM_FILTER_ORDER = ['left', 'right', 'jjokomi', 'kkomul', 'cat', 'yard', 'office', 'adopted'];
export const ROOM_FILTER_LABELS = {
  all: '방 전체', left: '견사(좌)', right: '견사(우)', jjokomi: '쪼꼬미방', kkomul: '꼬물이방',
  cat: '고양이방', yard: '운동장', office: '사무실', adopted: '입양',
};

export function roomGroupKey(roomId) {
  const r = String(roomId === undefined || roomId === null ? '' : roomId).trim();
  if (!r) return 'office';
  if (r.indexOf('L-') === 0) return 'left';
  if (r.indexOf('R-') === 0 || BIGROOM_IDS.indexOf(r) >= 0) return 'right';
  if (r === 'jjokomi' || r === 'kkomul' || r === 'cat' || r === 'office') return r;
  if (YARD_IDS.indexOf(r) >= 0) return 'yard';
  return 'none';
}

export const ROOM_GROUPS = [
  { key: '', label: '방 전체', ids: null },
  { key: 'left', label: '견사(좌)', ids: LEFT_IDS },
  { key: 'right', label: '견사(우)', ids: RIGHT_IDS },
  { key: 'jjokomi', label: '쪼꼬미방', ids: ['jjokomi'] },
  { key: 'kkomul', label: '꼬물이방', ids: ['kkomul'] },
  { key: 'cat', label: '고양이방', ids: ['cat'] },
  { key: 'yard', label: '운동장', ids: YARD_IDS },
  { key: 'office', label: '사무실', ids: ['office'] },
];

export function roomGroupIds(key) {
  const g = ROOM_GROUPS.filter(function (x) { return x.key === key; })[0];
  return g ? g.ids : null;
}

/* ---------- 아이 상태 ----------
   v4.13: 상태 칩은 '전체' · '입양 간 아이' 2개만. (병원·부재 · 별이 된 아이 데이터는 DB에 그대로 보존) */
const AWAY_ROOM = /^away-/;

export function dogStatus(d) {
  const room = String((d && d.room_id) || '');
  if (room === 'adopted') return { key: 'adopted', label: '입양', tone: 'calm' };
  if (room === 'star') return { key: 'star', label: '별이 된 아이', tone: 'calm' };
  if (d && d.absent) return { key: 'absent', label: String(d.absent_note || '부재 중'), tone: 'warn' };
  if (AWAY_ROOM.test(room)) return { key: 'away', label: roomLabel(room), tone: 'warn' };
  return { key: 'here', label: '보호 중', tone: 'ok' };
}

/* 기본 '전체'에 보이는 보호 중 아이 — 입양(adopted) · 별이 된 아이(star)만 뺀다.
   병원·대표님 학원(away-*)과 부재(absent) 아이는 보호 중인 아이이므로 그대로 보인다. */
export function isProtectedDog(d) {
  const r = String((d && d.room_id) || '').trim();
  return r !== 'adopted' && r !== 'star';
}
export function isAdoptedDog(d) {
  return String((d && d.room_id) || '').trim() === 'adopted';
}

export const DOG_STATUS_FILTERS = [
  { key: 'all', label: '전체' },
  { key: 'adopted', label: '입양 간 아이' },
];

/* 상태 칩(key)에 맞는 아이인지 — 'all' = 보호 중(입양·별이 된 아이 제외) · 'adopted' = 입양 간 아이(room_id === 'adopted') */
export function dogMatchesStatus(d, key) {
  return key === 'adopted' ? isAdoptedDog(d) : isProtectedDog(d);
}

/* dogs.zone 은 대부분 '' 이고, 일부만 '{"sex":"암","age_m":3,"birth":"2026-12-20"}' JSON 문자열 */
export function parseZone(zone) {
  if (!zone) return null;
  const s = String(zone).trim();
  if (!s) return null;
  if (s.charAt(0) === '{') {
    try {
      const j = JSON.parse(s);
      if (j && typeof j === 'object') return j;
    } catch (e) { /* 아래에서 일반 글자로 처리 */ }
  }
  return { note: s };
}

export function sexLabel(v) {
  const s = String(v || '').trim();
  if (!s) return '';
  if (s === '암' || s === '여' || s === '암컷') return '암컷';
  if (s === '수' || s === '남' || s === '수컷') return '수컷';
  if (s === '중성') return '중성화';
  return s;
}

/* ---------- 대부·대모 (성별에 맞는 후원 표현) ----------
   - 수컷(남·수·수컷·M·male·boy) → '대부' / 암컷(여·암·암컷·F·female·girl) → '대모' / 모르면 '대부·대모'
   - dogs.zone 의 sex(JSON) 또는 dog.sex · dog.gender 톤을 본다. */
const SPONSOR_MALE = ['남', '남아', '남자', '수', '수컷', 'm', 'male', 'boy'];
const SPONSOR_FEMALE = ['여', '여아', '여자', '암', '암컷', 'f', 'female', 'girl'];

export function dogSexRaw(d) {
  if (!d) return '';
  if (typeof d === 'string') return d.trim();
  const z = parseZone(d.zone);
  const fromZone = z && (z.sex || z.gender);
  return String(fromZone || d.sex || d.gender || '').trim();
}

/* 'male' | 'female' | '' (모름) */
export function dogSponsorKind(d) {
  const s = dogSexRaw(d).toLowerCase();
  if (!s) return '';
  if (SPONSOR_MALE.indexOf(s) >= 0) return 'male';
  if (SPONSOR_FEMALE.indexOf(s) >= 0) return 'female';
  /* '암컷(중성화)' 같은 복합 문구는 앞 단어로 판단한다 */
  const head = s.split(/[\s(\/,]/)[0];
  if (SPONSOR_MALE.indexOf(head) >= 0) return 'male';
  if (SPONSOR_FEMALE.indexOf(head) >= 0) return 'female';
  return '';
}

/* 아이나 기록의 성별에 따른 표현: '대부' | '대모' | '대부·대모' */
export function sponsorWordOf(d) {
  const k = dogSponsorKind(d);
  return k === 'male' ? '대부' : k === 'female' ? '대모' : '대부·대모';
}

/* zone → ['암컷', '생후 3개월 (2026-12-20생)'] 같은 줄 목록 */
export function zoneLines(zone) {
  const z = parseZone(zone);
  if (!z) return [];
  const out = [];
  if (z.sex) out.push({ k: '성별', v: sexLabel(z.sex) });
  if (z.birth) {
    let age = '';
    const b = new Date(String(z.birth) + 'T00:00:00');
    if (!isNaN(b.getTime())) {
      const now = new Date();
      let months = (now.getFullYear() - b.getFullYear()) * 12 + (now.getMonth() - b.getMonth());
      if (now.getDate() < b.getDate()) months -= 1;
      if (months >= 0) age = months < 12 ? ('생후 ' + months + '개월') : ('생후 ' + Math.floor(months / 12) + '년 ' + (months % 12) + '개월');
    }
    out.push({ k: '나이', v: (age ? age + ' · ' : '') + z.birth + '생' });
  } else if (z.age_m !== undefined && z.age_m !== null && z.age_m !== '') {
    out.push({ k: '나이', v: '약 ' + z.age_m + '개월' });
  }
  if (z.note) out.push({ k: '참고', v: String(z.note) });
  return out;
}

/* ---------- 이미지 필드 해석 (board_posts.image_url) ---------- */
const IG_MEDIA = /^https?:\/\/(www\.)?instagram\.com\/(p|reel)\/([^/]+)\/media\//i;

function classifyImage(url, caption) {
  if (url.indexOf('data:image/') === 0) return { type: 'image', url: url, caption: caption, embedded: true };
  const ig = IG_MEDIA.exec(url);
  if (ig) return { type: 'image', url: url, caption: caption, instagram: true, href: 'https://www.instagram.com/' + ig[2] + '/' + ig[3] + '/' };
  const path = url.split('#')[0].split('?')[0].toLowerCase();
  if (/\.(jpe?g|png|webp|gif|bmp)$/.test(path)) return { type: 'image', url: url, caption: caption, remote: true };
  let href = url, label = url;
  try {
    const u = new URL(url);
    href = u.href;
    label = u.hostname.replace(/^www\./, '');
  } catch (e) { /* 그대로 */ }
  return { type: 'link', url: url, caption: caption, href: href, label: label };
}

/* image_url 문자열 → [{type:'image'|'link', url, caption, ...}] */
export function parseImageField(v) {
  const out = [];
  if (!v) return out;
  const push = function (url, caption) {
    const u = String(url === undefined || url === null ? '' : url).trim();
    if (!u) return;
    out.push(classifyImage(u, String(caption || '').trim()));
  };
  if (typeof v !== 'string') v = JSON.stringify(v);
  const t = v.trim();
  if (t.indexOf('data:') === 0 || t.indexOf('http') === 0) { push(t, ''); return out; }
  try {
    const j = JSON.parse(t);
    if (typeof j === 'string') push(j, '');
    else if (Array.isArray(j)) {
      j.forEach(function (x) {
        if (typeof x === 'string') push(x, '');
        else if (x && typeof x === 'object' && x.url) push(x.url, x.caption || '');
      });
    } else if (j && typeof j === 'object' && j.url) push(j.url, j.caption || '');
  } catch (e) {
    push(t, '');
  }
  return out;
}

/* 글 본문: HTML 이스케이프 + 줄바꿈 유지(white-space:pre-wrap).
   v4 수정: URL 은 눌러서 밖으로 나가지 못하게 클릭 불가한 선택 가능 글자(span.v4-plain-url)로만 보여 준다. */
export function linkify(text) {
  const e = esc(text);
  return e.replace(/(https?:\/\/[^\s<]+)/g, function (m) {
    let u = m, tail = '';
    while (/[).,;!?]$/.test(u)) { tail = u.slice(-1) + tail; u = u.slice(0, -1); }
    return '<span class="v4-plain-url">' + u + '</span>' + tail;
  });
}

/* ---------- 결정적 난수 (오늘의 아이들 고르기) ---------- */
export function hashStr(s) {
  let h = 2166136261;
  const str = String(s || '');
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function seededRandom(seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededShuffle(arr, rnd) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

/* ---------- 게시글 태그 색 분류 ---------- */
export function tagClass(tag) {
  const t = String(tag || '');
  if (t === '공지') return 'notice';
  if (t === '멍냥 신문') return 'news';
  if (t === '카페 소식') return 'cafe';
  if (t === '인스타') return 'insta';
  if (t === '유튜브') return 'yt';
  if (t === '틱톡') return 'tt';
  if (t === '자유글') return 'free';
  if (t === '사진') return 'photo';   /* v4.23f: 홈 '최근 소식' 의 사진 소식 배지 */
  return 'etc';
}

export function tagShort(tag) {
  const t = String(tag || '소식');
  if (t === '멍냥 신문') return '소식';
  if (t === '카페 소식') return '카페';
  if (t === '인스타') return '인스';
  if (t === '유튜브') return '유튜';
  return t.slice(0, 3);
}

/* 공지 제목 앞의 '[역대]' 같은 꼬리표는 티커에서만 떼고 보여 준다 */
export function stripTitlePrefix(title) {
  return String(title || '').replace(/^\s*(\[[^\]]*\]\s*)+/, '').trim() || String(title || '');
}

/* 인증 컨텍스트의 닉네임 (1단계 appShell 과 같은 규칙) */
export function nicknameOf(ctx) {
  const p = ctx && ctx.profile;
  if (p && p.nickname) return String(p.nickname);
  const u = ctx && ctx.user;
  const meta = (u && u.user_metadata) || {};
  if (meta.nickname) return String(meta.nickname);
  /* 카카오·구글 간편 로그인 사용자의 provider 프로필 이름 */
  if (meta.name) return String(meta.name);
  if (meta.full_name) return String(meta.full_name);
  if (meta.user_name) return String(meta.user_name);
  if (meta.preferred_username) return String(meta.preferred_username);
  if (meta.login_id) return String(meta.login_id);
  const email = String((u && u.email) || '');
  if (email) {
    const local = email.split('@')[0];
    if (local.indexOf('id_') === 0) return local.slice(3);
    if (local.indexOf('h_') === 0) return '한글 아이디';
    return local;
  }
  return '닉네임 없음';
}
