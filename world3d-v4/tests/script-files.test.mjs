// js/ui · js/game 파일 검사 — 나눠 둔 파일에는 function 선언만 있고, 본문보다 먼저 불러야 합니다 (node --test)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const html = fs.readFileSync(new URL('index.html', root), 'utf8');
const main = html.indexOf('<script>', html.indexOf('js/data/texts.js'));
const files = ['js/ui', 'js/game'].flatMap((d) => fs.existsSync(new URL(d + '/', root))
  ? fs.readdirSync(new URL(d + '/', root)).filter((f) => f.endsWith('.js')).map((f) => `${d}/${f}`) : []);

test('나눠 둔 파일이 있다', () => { assert.ok(files.length > 0); });
for (const f of files) {
  test(`${f}: 본문보다 먼저 부르고, 읽히는 순간에는 아무것도 실행하지 않는다`, () => {
    const at = html.indexOf(`src="${f}?v=`);
    assert.ok(at > 0 && at < main, f);
    const ctx = vm.createContext({});
    const before = new Set(Object.getOwnPropertyNames(ctx));
    vm.runInContext(fs.readFileSync(new URL(f, root), 'utf8'), ctx, { filename: f });
    for (const k of Object.getOwnPropertyNames(ctx)) if (!before.has(k)) assert.equal(typeof ctx[k], 'function', k);
  });
}
