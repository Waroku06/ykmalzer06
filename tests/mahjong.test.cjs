const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const root = fs.existsSync(path.join(__dirname, '../dist/core.js')) ? '../dist/' : '../';
require(root + 'core.js');
require(root + 'model.js');
const C = globalThis.MahjongCore,
  M = globalThis.HandModel;
const hand = (text, extra = {}) => ({ ...M.empty(), tiles: M.parse(text), ...extra });
const finish = (text, extra) => M.analyze(hand(text, extra)).analysis.cases;

test('三色同顺 · 三面听区分普通和赤五，剩余张数不重复', () => {
  const { waits } = M.analyze(hand('3456788m234p234s'));
  assert.deepEqual(
    waits.map((w) => [w.id, w.red, w.remaining, w.analysis.cases.riichiRon.score.total]),
    [
      [1, false, 4, 8000],
      [4, false, 2, 3900],
      [4, true, 1, 7700],
      [7, false, 2, 3900],
    ],
  );
});
test('平和的自摸与荣和符数', () => {
  const cases = finish('234567m345p2278s6s');
  assert.equal(cases.damaTsumo.fu, 20);
  assert.equal(cases.riichiRon.fu, 30);
  assert.equal(cases.riichiRon.score.total, 3900);
});
test('双碰荣和只改变最后一刻的明暗属性', () => {
  // 20 + 10 + 8 + 8 + 4 + 2 = 52
  const ron = finish('111m999p345s55777z').damaRon;
  assert.equal(ron.waitType, 'shanpon');
  assert.equal(ron.fu, 60);
  assert.equal(ron.score.total, 2000);
});
test('同一手牌切换和牌张会改变判定', () => {
  const ron = finish('111m33p777s555666z').damaRon;
  assert.equal(ron.yakuman.length, 0);
  const tanki = finish('111m777s555666z33p').damaRon;
  assert.equal(tanki.yakuman[0].label, '四暗刻单骑');
  assert.equal(tanki.score.total, 64000);
});
test('双碰四暗刻只在自摸时成立', () => {
  const h = hand('111m33p77s555666z');
  for (const w of M.analyze(h).waits) {
    assert.equal(w.analysis.cases.damaTsumo.score.total, 32000);
    assert.equal(w.analysis.cases.damaRon.yakuman.length, 0);
  }
  const route = M.analyze(h, true);
  assert.equal(route.shanten, 0);
  assert.ok(route.improvements.some((x) => x.route === '四暗刻' && x.remaining === 4));
});
test('国士十三面与三麻拔北共用剩余张数', () => {
  const h = hand('19m19p19s1234567z', { sanma: true, kita: 2 });
  const { waits } = M.analyze(h);
  assert.equal(waits.length, 13);
  assert.ok(waits.every((w) => w.analysis.cases.damaRon.score.total === 64000));
  assert.equal(waits.find((w) => w.id === 30).remaining, 1);
  const row = M.analyze(h, true).improvements.find((r) => r.route === '国士无双十三面');
  assert.equal(row.remaining, 37);
});
test('三麻拔北与北宝牌叠加，北用尽不再推荐', () => {
  const h = hand('123456p789s1114z', { sanma: true, kita: 2, dora: [30] });
  const { waits } = M.analyze(h);
  assert.equal(waits[0].remaining, 1);
  assert.equal(waits[0].analysis.cases.damaRon.dora, 6);
  h.kita = 3;
  assert.equal(M.analyze(h).kind, 'draw');
  h.kita = 4;
  assert.match(M.error(h), /超过四张/);
});
test('纯正九莲宝灯的九种和牌均为双倍役满', () => {
  const { waits } = M.analyze(hand('1112345678999p'));
  assert.equal(new Set(waits.map((w) => w.id)).size, 9);
  assert.ok(waits.every((w) => w.analysis.cases.damaRon.yakumanCount === 2));
});
test('七对子固定 25 符且计入赤宝牌', () => {
  const result = finish('1105p3388s112266z').damaRon;
  assert.equal(result.fu, 25);
  assert.equal(result.han, 3);
});
test('无役不能仅凭宝牌和牌', () => {
  const h = hand('456p789s1122m2m', { dora: [1] });
  assert.equal(M.add(h, 'chi', 0), '');
  assert.equal(M.analyze(h).analysis.cases.damaRon.score, null);
});
test('手牌、副露、指示牌共享每种四枚的限制', () => {
  const h = hand('111p');
  assert.equal(M.add(h, 'dora', 10), '');
  assert.match(M.add(h, 'hand', 9), /超过四张/);
  assert.ok(M.error(hand('000p')));
  assert.ok(M.error(hand('5555s')));
  assert.equal(M.error(hand('0555s')), '');
});
test('万子指示牌按三麻规则循环，三麻不可吃', () => {
  assert.equal(C.doraFromIndicator(0, true), 8);
  assert.equal(C.indicatorForDora(8, true), 0);
  assert.ok(M.add(M.empty(true), 'chi', 10));
  assert.ok(M.add(M.empty(true), 'hand', 4));
});
test('赤五暗杠为四枚实体牌、三张有效牌和一个赤宝牌', () => {
  const h = M.empty();
  assert.equal(M.add(h, 'ankan', 4), '');
  assert.equal(M.size(h), 3);
  assert.equal(C.fixedCounts(h.melds, false)[4], 4);
  assert.equal(C.doraHan(C.countsFromTiles([]), h.melds, M.options(h)), 1);
});
test('牌谱往返保留副露、赤牌、宝牌、三麻场况和最后一张', () => {
  const h = hand('678p44z6s', { sanma: true, kita: 1, dora: [8], seatWind: 29 });
  assert.equal(M.add(h, 'pon', 22, true), '');
  assert.deepEqual(M.importRecord(M.summary(h), M.empty()), h);
  assert.equal(M.notation(M.parse('12m 340P 6s 1z 3m')), '12m340p6s1z3m');
  for (const text of ['', '8z', '0z', '12mm', 'xyz', '123456789123456789123456789123m'])
    assert.throws(() => M.parse(text));
});
test('推荐切牌不会把刚打掉的牌算成可用进张', () => {
  const h = hand('12469m34588p2367s');
  const r = M.analyze(h);
  assert.equal(r.kind, 'discard');
  const seen = C.countsFromTiles(h.tiles);
  for (const d of r.discards) for (const u of d.ukeire) assert.equal(u.remaining, 4 - seen[u.id]);
});
test('14 张牌的役满路线有明确的舍牌建议', () => {
  const res = M.analyze(hand('3456788m234p234s2m'), true);
  assert.ok(res.improvements.length);
  assert.ok(res.improvements.some((r) => r.discards?.length));
});
