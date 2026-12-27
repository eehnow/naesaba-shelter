/* 내사바 v4 · m-v3 · 앱 통합 검색 — 순수 함수만 (메모리 검색 · 추가 서버 호출 0회)
   - 대상: 이미 불러온 아이 명부(dogs) · 게시글 머리말(board_posts) · 아이 댓글(dog_comments)
   - 한글 초성 검색 (ㅅㅁ → 세모) · 띄어쓰기 무시 · 여러 단어는 AND (초코 상처)
   - 초성 + 일반 글자가 섞인 검색도 글자별로 맞춰 본다 (세ㅁ → 세모) */
import { roomLabel } from './format.js';

const CHOSUNG = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';   /* 초성 19자 (유니코드 호환 자모 순) */

export function isChosungChar(ch) {
  return ch >= 'ㄱ' && ch <= 'ㅎ';
}
export function isChosungToken(t) {
  const s = String(t || '');
  if (!s) return false;
  for (let i = 0; i < s.length; i++) if (!isChosungChar(s.charAt(i))) return false;
  return true;
}
/* '세모' → 'ㅅㅁ' · 한글 음절이 아닌 글자는 그대로 둔다 */
export function toChosung(text) {
  const str = String(text === undefined || text === null ? '' : text);
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    if (c >= 0xAC00 && c <= 0xD7A3) out += CHOSUNG.charAt(Math.floor((c - 0xAC00) / 588));
    else out += str.charAt(i);
  }
  return out;
}
function norm(text) {
  let t = String(text === undefined || text === null ? '' : text);
  try { if (t.normalize) t = t.normalize('NFC'); } catch (e) { /* 무시 */ }
  return t.toLowerCase().replace(/\s+/g, '');
}

/* 한 단어가 글 안에 있는지 — 초성만이면 초성끼리, 섞여 있으면 글자별로(초성 자리는 초성과도) */
export function tokenMatch(token, text) {
  const t = norm(token);
  if (!t) return true;
  const n = norm(text);
  if (!n) return false;
  if (n.indexOf(t) >= 0) return true;
  if (isChosungToken(t)) return toChosung(n).indexOf(t) >= 0;
  /* 초성 + 일반 글자 혼합 (예: '세ㅁ' → '세모'), 어디서든 시작해도 된다 */
  const cs = toChosung(n);
  for (let start = 0; start < n.length; start++) {
    let i = 0;
    for (let k = start; k < n.length && i < t.length; k++) {
      const tc = t.charAt(i), nc = n.charAt(k);
      if (nc === tc || (isChosungChar(tc) && cs.charAt(k) === tc)) i++;
      else break;
    }
    if (i === t.length) return true;
  }
  return false;
}

/* 띄어쓰기로 나눈 모든 단어가 맞아야 한다 (AND) */
export function matchTokens(query, text) {
  const q = String(query || '').trim();
  if (!q) return false;
  const tokens = q.split(/\s+/);
  for (let i = 0; i < tokens.length; i++) if (!tokenMatch(tokens[i], text)) return false;
  return true;
}

function allChosungQuery(q) {
  const tokens = String(q || '').trim().split(/\s+/);
  for (let i = 0; i < tokens.length; i++) if (tokens[i] && !isChosungToken(tokens[i])) return false;
  return true;
}

/* dogs.zone 의 참고 메모(없으면 '') — {"sex":"암","note":"…"} 또는 그냥 글자 */
function zoneNote(zone) {
  const s = String(zone || '').trim();
  if (!s) return '';
  if (s.charAt(0) === '{') {
    try { const j = JSON.parse(s); return (j && typeof j === 'object' && j.note) ? String(j.note) : ''; } catch (e) { return ''; }
  }
  return s;
}

/* data = { dogs:[…], posts:[…], comments:[…] } → { query, dogs, posts, comments } */
export function searchAll(query, data) {
  const q = String(query || '').trim();
  const out = { query: q, dogs: [], posts: [], comments: [] };
  if (!q) return out;
  const dogs = (data && Array.isArray(data.dogs)) ? data.dogs : [];
  const posts = (data && Array.isArray(data.posts)) ? data.posts : [];
  const comments = (data && Array.isArray(data.comments)) ? data.comments : [];
  const nq = norm(q);

  const dogById = new Map();
  dogs.forEach(function (d) { dogById.set(String(d.id), d); });

  /* 아이들 — 이름(과 참고 메모). 방 이름은 초성이 아닌 검색어일 때만 같이 본다
     (초성 ㅅㅁ → 세모 하나가 나오도록 — 사무실 같은 방 이름의 초성에 묻히지 않게)
     이름이 정확히 맞으면 → 앞에서 맞으면 → 나머지 순 */
  const onlyChosung = allChosungQuery(q);
  const dList = [];
  dogs.forEach(function (d, idx) {
    const name = String(d.name || '');
    const note = zoneNote(d.zone);
    const nameText = name + (note ? ' ' + note : '');
    const hit = onlyChosung ? matchTokens(q, nameText) : matchTokens(q, nameText + ' ' + roomLabel(d.room_id));
    if (!hit) return;
    let rank = 3;
    if (norm(name) === nq || toChosung(name) === nq) rank = 0;
    else if (norm(name).indexOf(nq) === 0 || toChosung(name).indexOf(nq) === 0) rank = 1;
    else if (matchTokens(q, nameText)) rank = 2;
    dList.push({ d: d, rank: rank, idx: idx });
  });
  dList.sort(function (a, b) { return a.rank - b.rank || a.idx - b.idx; });
  out.dogs = dList.slice(0, 40).map(function (x) { return x.d; });

  /* 게시글 — 제목·작성자·태그 */
  const pList = [];
  posts.forEach(function (p, idx) {
    const title = String(p.title || '');
    const text = title + ' ' + String(p.author || '') + ' ' + String(p.tag || '');
    if (!matchTokens(q, text)) return;
    let rank = 1;
    if (norm(title).indexOf(nq) >= 0 || toChosung(title).indexOf(nq) >= 0) rank = 0;
    pList.push({ p: p, rank: rank, idx: idx });
  });
  pList.sort(function (a, b) { return a.rank - b.rank || a.idx - b.idx; });
  out.posts = pList.slice(0, 20).map(function (x) { return x.p; });

  /* 댓글 — 내용·작성자·아이 이름 */
  const cList = [];
  comments.forEach(function (c, idx) {
    const dog = dogById.get(String(c.dog_id || ''));
    const text = String(c.content || '') + ' ' + String(c.author_name || '') + ' ' + (dog ? String(dog.name || '') : '');
    if (!matchTokens(q, text)) return;
    cList.push({ c: c, dog: dog || null, idx: idx });
  });
  out.comments = cList.slice(0, 15);
  return out;
}
