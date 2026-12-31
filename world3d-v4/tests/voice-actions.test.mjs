// 14차: 음성·채팅 행동 명령(물 주기 · 수확 · 들쥐 잡기) + 비슷한 말 · 초성 알아듣기 검사
// index.html 안의 파서 함수만 꺼내서 실행한다 (화면·DB 없이)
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
const parts = ['var V4VC = {', 'var V4JAMO = {', 'function v4Jamo(', 'function v4JamoDist(', 'function v4NumSay(', 'function v4VoiceDogs(',
  'function v4VoiceName(', 'function v4VoiceParse(', 'function v4VcCall(', 'function v4VoicePlace(', 'function v4Cho(', 'function v4VcActFuzzy('];
const ai = html.indexOf('var V4VCACT = [');
const code = parts.map(grab).join('\n') + '\n' + html.slice(ai, html.indexOf('];', ai) + 2) + '\nthis.parse = v4VoiceParse;';
const ctx = { V4DOGS: { rows: [{ id: '1', name: '벅스', room: 'k1' }, { id: '2', name: '수아', room: 'k1' }] },
  ROSTER: { kennels: {}, npcs: [] }, ESCORT: { phase: 'idle' }, v4NameSay: (x) => x, v4VcInfoFind: () => null };
vm.createContext(ctx); vm.runInContext(code, ctx);
const kind = (t) => { const r = ctx.parse(t); return r.ok ? r.kind : '-'; };

const CASES = {
  water: ['물 줘', '물 좀 줘', '꽃에 물 주자', '물주기', '물주끼', '무주기', '물쥬', 'ㅁㅈㄱ'],
  harvest: ['수확', '수확하자', '수확해 줘', '수학해', 'ㅅㅎ'],
  mouse: ['들쥐 잡아', '쥐잡기', '들지 잡아'],
  poop: ['똥 치워', '똥치어', '똥 치어 줘', 'ㄸㅊㅇ'],
  pet: ['쓰다듬어', '쓰담어'],
  weed: ['잡초뽑기', '작초 뽑기'],
  gift: ['선물 줘'],
  call: ['벅스', '수아', '벅스야', '벅스 어디 있어'],   // 이름만 부르면 그 아이가 대답한다 (js/bond.js)
  '-': ['물 주지 마', '수확 언제 해', '물어봐', '오늘 물 마셨어', '뭐줘', '수박', '안녕', '강아지가 물을 너무 많이 마셔요', 'ㅋㅋ', 'ㅇㅇ']
};
for (const [want, list] of Object.entries(CASES)) {
  test('행동 명령 → ' + want, () => { for (const t of list) assert.equal(kind(t), want, JSON.stringify(t)); });
}
test('비슷하게 들은 말은 무엇으로 알아들었는지 남긴다', () => {
  assert.equal(ctx.parse('물주끼').heard, '물 주기');
  assert.equal(ctx.parse('ㅁㅈㄱ').via, 'cho');
  assert.equal(ctx.parse('물 줘').heard, undefined);
});
