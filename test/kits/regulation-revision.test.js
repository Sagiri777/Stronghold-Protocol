import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { loadData } from '../../server/data.js';
import { DataSource } from '../../server/sim/simdata.js';
import { setGameData } from '../../server/sim/content/support/index.js';
import { makeBattle } from '../helpers/battleHarness.js';

const raw = loadData(fileURLToPath(new URL('../../data/versions/act3autochess-v3_1_1/', import.meta.url)), {
  log: { warn() {}, error() {}, info() {} },
});
const dog = 'enemy_1000_gopro_2';
const token = 'token_10073_morphs_ghost';
const morphs = 'char_4152_morphs';
const enemy = (c, r = 10) => ({ key: dog, pos: [r, c], mods: { hpMul: 1000, speedMul: 0, atkMul: 0 } });
const ghosts = h => h.allies().filter(u => u.alive && u.defId === token);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, `${a} vs ${b}`);
before(() => setGameData(raw));
after(() => setGameData(null));

function field(piece, enemies = []) {
  const h = makeBattle({ data: new DataSource(raw), units: [{ uid: 1, row: 10, col: 4, dir: 'RIGHT', ...piece }],
    enemies, autoFinish: false, captureNoisy: true, timeLimit: 50 });
  h.battle.start();
  h.step(1);
  return { h, b: h.battle, u: h.unit(1) };
}

test('镜匠 S2 converts damage, regenerates during a burst, and deals the enemy version of the gauge', () => {
  const { h, b, u } = field({ chessId: 'chess_char_1_20_a', skillIndex: 1 }, [enemy(8)]);
  const e = h.enemy(dog);
  assert.equal(u.skill.activate('manual', { free: true }), true);
  const amount = u.s.def + 100;
  const before = u.hp;
  near(b.dealDamage({ source: e, target: u, type: 'phys', amount }), 100 * (1 - u.skill.bb.damage_resistance));
  near(before - u.hp, 100 * (1 - u.skill.bb.damage_resistance));
  near(u.elem.rampage, 100 * u.skill.bb.ep_damage_ratio);
  assert.ok(b.forceAttack(u, [e]));
  assert.ok(e.elem.rampage > 0);
  const aspd = u.s.aspd;
  b.dealElementDamage({ source: u, target: u, element: 'rampage', amount: 1000 });
  assert.equal(u.s.aspd, aspd + 50);
  assert.ok(u.s.hpRegen > 0);
  h.run(15);
  assert.ok(!u.s.flags.burstLock);
  assert.equal(u.elem.rampage, 0);
});

test('enemy rampage deals 15 periodic ticks before clearing the gauge', () => {
  const { h, b, u } = field({ chessId: 'chess_char_1_20_a' }, [enemy(9)]);
  const e = h.enemy(dog), before = e.hp, aspd = e.s.aspd;
  b.dealElementDamage({ source: u, target: e, element: 'rampage', amount: 1000 });
  assert.equal(e.s.aspd, aspd + 20);
  h.run(15);
  const hits = h.hooksOf('damaged').filter(d => d.target === e && d.dmg.element === 'rampage' && d.dmg.type === 'elemental');
  assert.equal(hits.length, 15);
  assert.equal(hits[0].amount, 290);
  assert.equal(hits.at(-1).amount, 2110);
  near(before - e.hp, hits.reduce((s, d) => s + d.amount, 0));
});

test('截云 S2 throws a wheel which damages and slows only near its landing point and stops on retreat', () => {
  const { h, b, u } = field({ chessId: 'chess_char_2_24_a', skillIndex: 1 }, [enemy(8), enemy(5, 12)]);
  const [nearWheel, far] = h.enemies();
  assert.ok(u.findBuff('bdhkgt:first-deploy'));
  assert.equal(u.skill.activate('manual', { free: true }), true);
  const a = nearWheel.hp, z = far.hp;
  h.run(0.7);
  assert.ok(nearWheel.hp < a);
  assert.ok(nearWheel.findBuff(`bdhkgt:wheel:slow:${u.id}`), 'the damage came from the wheel');
  assert.equal(far.hp, z);
  const stop = nearWheel.hp;
  b.retreat(u);
  h.run(2);
  assert.equal(nearWheel.hp, stop);
  assert.ok(!nearWheel.findBuff(`bdhkgt:wheel:slow:${u.id}`));
  assert.ok(b.redeploy(u, { free: true }));
  assert.ok(!u.findBuff('bdhkgt:first-deploy'));
});

test('莫菲丝 S1 hits sleepers, stacks 卡尔顿, then respawns the one she defeats', () => {
  const { h, b, u } = field({ diy: { slot: 6, charId: morphs, skillIndex: 0 } }, [enemy(5)]);
  const sleeper = h.enemy(dog);
  assert.equal(u.def.charId, morphs);
  assert.equal(u.skill.maxCharges, 2);
  b.applyStatus(sleeper, 'sleep', { duration: 10 });
  const old = sleeper.hp;
  u.skill.activate('manual', { free: true });
  assert.ok(sleeper.hp < old);
  for (let i = 0; i < 5; i++) b.kill(h.spawn(dog, { pos: [10, 5] }), u);
  assert.equal(ghosts(h).length, 4);
  const stacked = ghosts(h).find(t => t.mem.morphsLayers > 1);
  assert.ok(stacked);
  assert.ok(stacked.s.blockCnt > 1);
  b.dealDamage({ source: sleeper, target: stacked, amount: stacked.hp + 100, type: 'true' });
  assert.equal(stacked.mem.morphsLayers, 1);
  assert.equal(stacked.alive, true);
  u.skill.activate('manual', { free: true });
  assert.equal(stacked.alive, false);
  h.step(2);
  assert.equal(ghosts(h).length, 4);
  assert.ok(u.mem.morphsS1 > 0);
});

test('莫菲丝 S2 converts existing sleep to nightmare; S3 redirects damage into the weakest summon', () => {
  const s2 = field({ diy: { slot: 6, charId: morphs, skillIndex: 1 } }, [enemy(5)]);
  const sleeper = s2.h.enemy(dog);
  s2.b.applyStatus(sleeper, 'sleep', { duration: 1 });
  s2.u.skill.activate('manual', { free: true });
  assert.equal(ghosts(s2.h).length, 1);
  assert.ok(sleeper.findBuff(`morphs:nightmare:${s2.u.id}`));
  s2.b.addBuff(s2.u, { key: 'test:disarm', flags: { disarm: true } });
  for (const t of ghosts(s2.h)) s2.b.addBuff(t, { key: 'test:disarm', flags: { disarm: true } });
  s2.h.run(1.2);
  assert.ok(s2.h.hooksOf('damaged').some(d => d.source === s2.u && d.dmg?.tags.includes('morphs:wake') && d.amount > 0));
  const { h, b, u } = field({ diy: { slot: 6, charId: morphs, skillIndex: 2 } }, [enemy(9)]);
  u.skill.activate('manual', { free: true });
  assert.equal(ghosts(h).length, 4);
  const weakest = ghosts(h).at(-1);
  b.dealDamage({ target: weakest, type: 'true', amount: 100 });
  const before = weakest.hp;
  const ratio = u.skill.bb.damage_morphs_resistance;
  near(b.dealDamage({ source: h.enemy(dog), target: u, amount: u.s.def + 100, type: 'phys' }), 100 * (1 - ratio));
  near(before - weakest.hp, 100 * ratio);
});
