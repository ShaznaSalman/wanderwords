// The game rules (js/domain/game.js) and how two devices' copies of them merge (js/domain/progress.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url), read = p => readFileSync(new URL(p, root), 'utf8');
// load the rules in a sandbox with a clock we can move
function world(now = '2026-12-22T10:00:00') {
  const ctx = { console, Date: class extends Date { constructor(...a) { super(...(a.length ? a : [ctx.now])) } static now() { return ctx.now } }, now: Date.parse(now) };
  vm.createContext(ctx);
  for (const f of ['js/domain/util.js', 'js/domain/progress.js', 'js/domain/game.js']) vm.runInContext(read(f), ctx);
  vm.runInContext(`var UNITS = [{ id: 1 }, { id: 2 }, { id: 3 }]; this.S = S;`, ctx);
  return { run: code => vm.runInContext(code, ctx), ctx, at: t => { ctx.now = Date.parse(t) } };
}

test('levels: level 1 lands the stop; levels only go up', () => {
  const w = world();
  w.run(`setLevel('fr', 1, 1); setLevel('fr', 1, 3); setLevel('fr', 1, 2)`);
  assert.equal(w.run(`levelOf('fr', 1)`), 3);
  assert.equal(w.run(`S.langs.fr.done[1]`), '2026-12-22', 'the stamp is dated');
  assert.equal(w.run(`levelOf('fr', 2)`), 0);
  w.run(`S.langs.fr.done[2] = '2026-12-01'`);
  assert.equal(w.run(`levelOf('fr', 2)`), 1, 'a stop landed before levels existed counts as level 1');
  assert.equal(w.run(`crowns('fr')`), 4);
});

test('hearts: lose one per mistake, one comes back every 30 minutes', () => {
  const w = world();
  assert.equal(w.run(`hearts()`), 5);
  w.run(`loseHeart(); loseHeart()`);
  assert.equal(w.run(`hearts()`), 3);
  w.at('2026-12-22T10:31:00');
  assert.equal(w.run(`hearts()`), 4);
  w.at('2026-12-22T12:00:00');
  assert.equal(w.run(`hearts()`), 5, 'never more than 5');
  w.run(`S.settings.hearts = false`);
  assert.equal(w.run(`loseHeart()`), 5, 'turned off: mistakes cost nothing');
});

test('streak freezes cover missed days, but only as many as you hold', () => {
  const w = world();
  w.run(`S.last = '2026-12-19'; S.streak = 10; S.freezes = 2`);   // missed the 20th and 21st
  assert.equal(w.run(`streakNow()`), 10, 'still alive: two freezes cover two days');
  w.run(`addXp(5)`);
  assert.equal(w.run(`S.streak`), 11); assert.equal(w.run(`S.freezes`), 0);
  assert.deepEqual([...w.run(`S.frozen`)], ['2026-12-20', '2026-12-21']);
  const x = world();
  x.run(`S.last = '2026-12-18'; S.streak = 10; S.freezes = 2`);   // three days missed
  assert.equal(x.run(`streakNow()`), 0);
  x.run(`addXp(5)`);
  assert.equal(x.run(`S.streak`), 1, 'not enough freezes: the streak starts again'); assert.equal(x.run(`S.freezes`), 2, 'and the freezes are kept');
});

test('quests: three a day, the same all day, and a chest when all are done', () => {
  const w = world();
  const q = w.run(`questsToday()`);
  assert.equal(q.list.length, 3); assert.equal(q.list[0].id, 'miles');
  assert.equal(new Set(q.list.map(x => x.id)).size, 3, 'three different quests');
  assert.deepEqual(JSON.parse(JSON.stringify(w.run(`questsToday()`))), JSON.parse(JSON.stringify(q)));
  assert.equal(w.run(`openChest()`), null, 'locked until all are done');
  w.run(`S.quests.list.forEach(x => x.have = x.goal)`);
  const prize = w.run(`openChest()`);
  assert.equal(prize.freeze, 1); assert.equal(w.run(`S.freezes`), 1); assert.equal(w.run(`S.chests`), 1);
  assert.equal(w.run(`openChest()`), null, 'only once a day');
  w.at('2026-12-23T09:00:00');
  assert.equal(w.run(`questsToday().date`), '2026-12-23', 'new quests tomorrow');
  // the combo quest keeps the best run, it doesn't add up
  w.run(`S.quests.list = [{ id: 'combo', goal: 10, have: 0 }]; questTick('combo', 4); questTick('combo', 2)`);
  assert.equal(w.run(`S.quests.list[0].have`), 4);
});

test('two devices: the highest level, the first story date, and the newer game state win', () => {
  const w = world();
  const a = { updated: 1, freezes: 2, langs: { si: { done: { 1: '2026-12-10' }, lv: { 1: 3 }, st: { 1: '2026-12-12' } } } };
  const b = { updated: 2, game: { freezes: 0, chests: 4 }, langs: { si: { done: { 1: '2026-12-11' }, lv: { 1: 2, 2: 1 }, st: { 1: '2026-12-15' } } } };
  const m = w.ctx.mergeState(a, b);
  assert.deepEqual({ ...m.langs.si.lv }, { 1: 3, 2: 1 });
  assert.equal(m.langs.si.st[1], '2026-12-12');
  assert.equal(m.freezes, 0, 'the newer copy (b) used its freezes'); assert.equal(m.chests, 4);
  assert.equal(m.game, undefined, 'the cloud wrapper is unpacked');
});
