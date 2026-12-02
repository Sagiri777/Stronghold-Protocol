import { reserveTransfer } from '../../../attack.js';
import { COLS } from '../../../constants.js';
import { tileKeyOf } from '../../../targeting.js';
import { num, skillRec, talentBb, traitBb, up } from '../shared/tier1.js';
import { chargeKind, kitSkills } from '../shared/version.js';

const TOKEN = 'token_10073_morphs_ghost';
const S1 = 'skchr_morphs_1', S2 = 'skchr_morphs_2', S3 = 'skchr_morphs_3';
const TRANSFER = 'morphs:transfer', COLLISION = 'morphs:collision';
const on = (unit, id) => up(unit) && unit.skill?.id === id && unit.skill.active;
const owns = (unit, token) => token?.defId === TOKEN && token.ownerUnit === unit;
const ghosts = (battle, unit) => battle.allyUnits.filter(t => up(t) && owns(unit, t));
const all = { canHitFly: true, hitSleep: true };
const keyAt = (r, c) => r * COLS + c;

function morphs(_bb, chess, def) {
  const spawn = talentBb(chess, 0), collision = talentBb(chess, 1), trait = traitBb(chess);
  const bb2 = skillRec(chess, S2)?.bb ?? {}, bb3 = skillRec(chess, S3)?.bb ?? {};
  const nightmare = unit => `morphs:nightmare:${unit.id}`;
  const skillCap = unit => on(unit, S2) ? bb2['talent@skill_token_cnt_add'] : on(unit, S3) ? bb3['talent@skill_token_cnt_add'] : 0;
  const penetration = new WeakMap();
  const addPen = target => {
    const cap = num(collision['morphs_t_2[penetrate].max_stack_cnt']);
    if (cap > 0) penetration.set(target, Math.min(cap, (penetration.get(target) ?? 0) + 1));
  };

  function setLayers(battle, token, layers) {
    token.mem.morphsLayers = layers;
    if (layers > 1) battle.addBuff(token, { key: 'morphs:stack', mods: { blockCnt: (layers - 1) * num(spawn.block_cnt, 1) } });
    else battle.removeBuff(token, 'morphs:stack');
  }

  function summon(battle, unit, r, c, { exact = false, exclude = null } = {}) {
    if (!up(unit)) return null;
    const present = ghosts(battle, unit);
    if (present.length < num(spawn.max_token_cnt) + num(skillCap(unit))) {
      if (battle.rangeChanged(unit)) battle._refreshRange(unit);
      // [ASSUMED] Prefer the indicated tile, then the closest ground tile in range; break distance ties by board order.
      const keys = exact ? [keyAt(r, c)] : [...new Set([keyAt(r, c), ...unit.rangeKeys])];
      keys.sort((a, b) => (a === keyAt(r, c) ? -1 : b === keyAt(r, c) ? 1
        : ((a / COLS | 0) - r) ** 2 + (a % COLS - c) ** 2 - ((b / COLS | 0) - r) ** 2 - (b % COLS - c) ** 2 || a - b));
      for (const k of keys) {
        const row = k / COLS | 0, col = k % COLS;
        if (k === exclude || !battle.grid.inRect(row, col) || !battle.grid.isLow(row, col)
          || !battle.grid.canStand(row, col) || battle.isReservedTile(row, col)) continue;
        const token = battle.spawnToken(unit, TOKEN, row, col, { kit: {
          skill: null,
          trait: { hitSleep: true, yieldOnDeploy: true },
          install(b, t) { setLayers(b, t, 1); },
        } });
        if (token) return token;
      }
    }
    if (exact || !present.length) return null;
    // [ASSUMED] Stack the least-stacked summon, using deployment order for ties.
    const token = present.reduce((a, b) => a.mem.morphsLayers <= b.mem.morphsLayers ? a : b);
    setLayers(battle, token, token.mem.morphsLayers + 1);
    return token;
  }

  function ghostDamage(battle, unit, token, amount, tags = []) {
    battle.dealDamage(unit, token, { amount, type: 'arts', isSkill: true, noSp: true, tags });
  }

  function wake(battle, unit, target) {
    if (!up(unit) || !up(target)) return;
    for (const e of battle.foesInRadius(target.x, target.y, 1.5, true)) {
      battle.dealDamage(unit, e, { amount: unit.s.atk * num(bb2['attack@wake_atk_scale']), type: 'arts', isSkill: true,
        isSplash: true, tags: ['morphs:wake'] });
    }
  }

  function markNightmare(battle, unit, target) {
    const key = nightmare(unit);
    if (!on(unit, S2) || target.side !== 'enemy' || !up(target) || !target.s.flags.sleep || target.findBuff(key)) return;
    battle.addBuff(target, { key, source: unit, visible: true, onTick() {
      if (target.s.flags.sleep) return;
      battle.removeBuff(target, key);
      wake(battle, unit, target);
    } });
    const k = tileKeyOf(target);
    if (k >= 0) summon(battle, unit, k / COLS | 0, k % COLS);
  }

  const { skills, skill, sid } = kitSkills(chess, def, (id, rec, bb) => {
    if (id === S1) return { kind: chargeKind(rec), onStart({ battle, unit }) {
      const amount = unit.s.atk * (num(bb.base_atk_scale) + num(bb.extra_atk_scale) * (unit.mem.morphsS1 ?? 0));
      unit.mem.morphsS1 = 0;
      const here = new Set(unit.rangeKeys);
      const tokens = ghosts(battle, unit).filter(t => here.has(keyAt(t.tileR, t.tileC)));
      for (const e of battle.enemiesInKeys(unit.rangeKeys, unit, all)) {
        battle.dealDamage(unit, e, { amount, type: 'arts', ignoreSleep: true, isSkill: true });
      }
      for (const token of tokens) if (up(token)) ghostDamage(battle, unit, token, amount, ['morphs:s1']);
    } };
    if (id === S2) return { kind: 'duration', mods: { atkPct: num(bb.atk), aspd: num(bb.attack_speed) },
      attack: { maxTargets: num(bb['attack@max_target']), hitSleep: true,
        priority: (e, u) => e.findBuff(nightmare(u)) ? 0 : 1 },
      onStart({ battle, unit }) {
        for (const target of battle.enemies) markNightmare(battle, unit, target);
      },
    };
    if (id === S3) return { kind: 'duration', mods: { atkPct: num(bb.atk) }, attack: {
      maxTargets: num(bb['attack@max_target']), hitSleep: true, atkScale: num(bb['attack@atk_scale'], 1),
      onEachHit({ battle, unit, target, kind }) {
        if (kind !== 'main') return;
        // [ASSUMED] S2's wake and S3's impact use a 1.5-tile circle.
        const amount = unit.s.atk * num(bb['attack@splash_atk_scale']);
        const inRange = t => (target.x - t.x) ** 2 + (target.y - t.y) ** 2 <= 1.5 ** 2;
        for (const token of ghosts(battle, unit).filter(inRange)) ghostDamage(battle, unit, token, amount);
        for (const e of battle.foesInRadius(target.x, target.y, 1.5, true)) if (e !== target) {
          battle.dealDamage(unit, e, { amount, type: 'arts', ignoreSleep: true, isSkill: true, isSplash: true });
        }
      },
    }, onStart({ battle, unit }) {
      for (let n = 0; n < num(bb.spawn_cnt_start); ++n) summon(battle, unit, unit.tileR, unit.tileC);
    } };
    return null;
  });

  return { skill, skills, trait: {
    extraEnemyTargets: (battle, unit) => ghosts(battle, unit).flatMap(t => t.blocking),
  }, install(battle, unit) {
    battle.on('hit', ({ source, target, dmg }) => {
      if (source !== unit || target.side !== 'enemy' || dmg.type !== 'arts') return;
      dmg.resIgnoreFlat += (penetration.get(target) ?? 0) * num(collision.pen_per_stack);
      if (dmg.isAttack && owns(unit, target.blockedBy)) dmg.amount *= num(trait.atk_scale, 1);
    }, { owner: unit });
    battle.on('statusApplied', ({ target, status }) => {
      if (status === 'sleep') markNightmare(battle, unit, target);
    }, { owner: unit });
    battle.on('damaged', ({ source, target, amount, dmg }) => {
      if (target.side !== 'enemy' || !(amount > 0)) return;
      const fromToken = owns(unit, source) || (source === unit && dmg?.tags?.includes(COLLISION));
      if (fromToken) addPen(target);
      if ((fromToken || source === unit) && !dmg?.tags.includes('morphs:wake') && on(unit, S2) && up(target)
        && battle.rng.chance(num(bb2['attack@sleep_prob']))) {
        battle.applyStatus(target, 'sleep', { source: unit, duration: num(bb2['attack@sleep']) });
      }
    }, { owner: unit });
    battle.on('hpDamage', ctx => {
      if (owns(unit, ctx.target) && ctx.target.mem.morphsLayers > 1 && ctx.amount >= ctx.target.hp) {
        ctx.amount = 0;
        setLayers(battle, ctx.target, ctx.target.mem.morphsLayers - 1);
        battle.heal(ctx.target, ctx.target, ctx.target.s.maxHp, { self: true });
      }
      if (ctx.target !== unit || !on(unit, S3) || (ctx.dmg.type !== 'phys' && ctx.dmg.type !== 'arts')
        || ctx.dmg.tags?.includes(TRANSFER)) return;
      const token = ghosts(battle, unit).reduce((a, b) => !a || b.hp < a.hp ? b : a, null);
      if (token) reserveTransfer(ctx, num(bb3.damage_morphs_resistance), TRANSFER, (amount, tags) => {
        battle.dealDamage(unit, token, { amount, type: 'true', canDodge: false, noSp: true, tags });
      });
    }, { owner: unit });
    battle.on('death', ({ unit: dead, reason, killer }) => {
      if (reason !== 'killed' || !up(unit)) return;
      const { tileR: r, tileC: c } = dead;
      if (dead.side === 'enemy') {
        const k = tileKeyOf(dead);
        if (unit.rangeKeySet?.has(k)) summon(battle, unit, k / COLS | 0, k % COLS);
        return;
      }
      if (!owns(unit, dead)) return;
      if (sid === S1 && killer === unit) {
        const bb = skillRec(chess, S1)?.bb ?? {};
        unit.mem.morphsS1 = Math.min(num(bb.max_stack_cnt), (unit.mem.morphsS1 ?? 0) + 1);
      }
      const target = battle.rng.pick(battle.foesInRadius(dead.x, dead.y, num(collision.range_radius), true));
      const time = num(collision.damage_duration), interval = num(collision.interval);
      if (target && time > 0 && interval > 0 && !target.findBuff(COLLISION)) {
        battle.addBuff(target, { key: COLLISION, duration: time, interval, source: unit, onTick() {
          if (up(unit)) battle.dealDamage(unit, target, { amount: unit.s.atk * num(collision.damage_scale),
            type: 'arts', tags: [COLLISION], ignoreSleep: true });
        } });
      }
      const seq = unit.deploySeq;
      const reappear = battle.rng.chance(num(killer === unit ? spawn.spawn_prob_morphs : spawn.spawn_prob));
      const extra = on(unit, S3) && battle.rng.chance(num(bb3['talent@skill_spawn_prob']));
      if (reappear || extra) battle.after(0, () => {
        if (!up(unit) || unit.deploySeq !== seq) return;
        if (reappear) summon(battle, unit, r, c, { exact: true });
        if (extra) summon(battle, unit, r, c, { exclude: keyAt(r, c) });
      }, { owner: unit });
    }, { owner: unit });
  } };
}

export default { char_4152_morphs: morphs };
