// 아이 직접 정하기 검색: 이름 · 초성 · 쓰는 중 · 비슷한 이름 · 산책 오래된 순
// index.html 안의 검색 함수만 꺼내서 실행한다 (화면·DB 없이)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// 함수는 index.html 과 js/ui · js/game 에 나뉘어 있다
const root = new URL('../', import.meta.url);
const html = ['index.html', ...['js/ui', 'js/game'].flatMap((d) => fs.readdirSync(new URL(d + '/', root)).map((n) => d + '/' + n))]
  .map((n) => fs.readFileSync(new URL(n, root), 'utf8')).join('\n');
function grab(start) {
  const i = html.indexOf(start); assert.ok(i >= 0, start);
  let d = 0, j = html.indexOf('{', i);
  for (;; j++) { if (html[j] === '{') d++; else if (html[j] === '}') { d--; if (!d) break; } }
  return html.slice(i, j + 1) + (start.startsWith('var') ? ';' : '');
}
const code = ['var V4JAMO = {', 'var V4CHO2 = {', 'var V4CHOJ = {', 'function v4Jamo(', 'function v4JamoDist(', 'function v4NumSay(', 'function v4NameSay(', 'function v4Cho(',
  'function v4PickKey(', 'function v4PickAt(', 'function v4PickScore(', 'function v4PickFind('].map(grab).join('\n') + '\nthis.find = v4PickFind;';
const names = ['콩이', '콩콩이', '코야', '벅스', '바니', '몽룡이', '사랑2', '사랑이', '꼬미', '라떼/수', '감자', '가비', '밤비', '태산'];
const ctx = { walked: { 벅스: 900, 태산: 5 }, v4CareWalkedMap: () => ctx.walked, v4VoiceDogs: () => ({ on: names.map((n) => ({ id: '', name: n, room: 'k' })), off: [] }) };
vm.createContext(ctx); vm.runInContext(code, ctx);
const hits = (q) => Array.from(ctx.find(q)).filter((d) => !d.near).map((d) => d.name);
const near = (q) => Array.from(ctx.find(q)).filter((d) => d.near).map((d) => d.name);

test('초성으로 찾는다', () => {
  assert.deepEqual(hits('ㅋㅇ').slice(0, 2).sort(), ['코야', '콩이'].sort());
  assert.ok(hits('ㅋㅋㅇ').includes('콩콩이'));
  assert.deepEqual(hits('ㅁㄹ'), ['몽룡이']);
  assert.ok(hits('ㄱㅁ').includes('꼬미'), '된소리도 예사소리 초성으로');
});
test('자판이 붙여 버린 겹자음도 초성 두 개로 푼다', () => { assert.deepEqual(hits('ㅄ'), hits('ㅂㅅ')); assert.ok(hits('ㅄ').includes('벅스')); });
test('이름 일부 · 쓰는 중인 글자', () => {
  assert.equal(hits('콩이')[0], '콩이');
  assert.ok(hits('코').includes('콩이') && hits('코').includes('코야'));
  assert.deepEqual(hits('콩ㅋ'), ['콩콩이']);
  assert.ok(hits('갑').includes('가비'));
  assert.ok(hits('룡').includes('몽룡이'));
  assert.deepEqual(hits('수'), ['라떼/수']);
});
test('비슷한 이름은 따로 표시하고 아래에', () => {
  assert.deepEqual(hits('벅쓰'), []); assert.equal(near('벅쓰')[0], '벅스');
  assert.equal(near('꽁이')[0], '콩이');
  assert.equal(near('감쟈')[0], '감자');
  assert.equal(hits('사랑투')[0], '사랑2');
});
test('없는 이름은 비어 있다', () => { assert.equal(ctx.find('햄버거집').length, 0); });
test('빈 칸 = 모두, 산책한 지 오래된 아이부터', () => { const a = hits(''); assert.equal(a.length, names.length); assert.deepEqual(a.slice(-2), ['태산', '벅스']); });
