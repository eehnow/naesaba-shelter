// js/data/*.js 자료표 모양 검사 — 값을 고친 뒤 이 검사가 통과해야 합니다 (node --test)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ctx = {};
vm.createContext(ctx);
for (const f of ['shop-items', 'outfits', 'dogs', 'texts']) {
  vm.runInContext(fs.readFileSync(new URL(`../js/data/${f}.js`, import.meta.url), 'utf8'), ctx, { filename: f });
}
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('본문보다 먼저 자료표를 부른다', () => {
  const main = html.indexOf('<script>', html.indexOf('js/bond.js'));
  for (const f of ['shop-items', 'outfits', 'dogs', 'texts']) {
    const at = html.indexOf(`js/data/${f}.js`);
    assert.ok(at > 0 && at < main, f);
  }
});
test('후원품마다 이름과 값이 있다', () => {
  for (const [key, name] of ctx.V4_DONATE_DEF) { assert.ok(name, key); assert.ok(ctx.V4_GIVE_PRICE[key] > 0, key); }
});
test('의상 목록: 번호 · 이름 · 등급 · 파일 이름, 파일이 실제로 있다', () => {
  for (const g of ['f', 'm']) for (const row of ctx.V4_OUTFIT_LIST[g]) {
    assert.equal(row.length, 4, row[0]);
    assert.ok(fs.existsSync(new URL(`../assets/chars_small/${row[3]}.glb`, import.meta.url)), row[3]);
  }
});
test('값은 0 이상의 숫자', () => {
  for (const t of [ctx.V4_WEAR_PRICE, ctx.V4_GIVE_PRICE, ctx.V4_PET_PRICE])
    for (const [k, v] of Object.entries(t)) assert.ok(Number.isInteger(v) && v >= 0, k);
});
