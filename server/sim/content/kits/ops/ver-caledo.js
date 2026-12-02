import { num, talentBb, traitBb } from '../shared/tier1.js';
import { kitSkills } from '../shared/version.js';
import { ELEMENT } from '../../../constants.js';

const S1 = 'skchr_caledo_1', S2 = 'skchr_caledo_2';

function caledo(_bb, chess, def) {
  const talent = talentBb(chess, 0), trait = traitBb(chess);
  const onEachHit = ratio => ({ battle, unit, target }) => {
    if (!target.alive) return;
    const scale = unit.blocking.length ? num(trait.ep_damage_scale, 1) : 1;
    battle.dealElementDamage({ source: unit, target, element: 'rampage', amount: unit.s.atk * ratio * scale });
  };
  const { skill, skills } = kitSkills(chess, def, (id, _rec, bb) => {
    if (id === S1) return { kind: 'instant', attack: { atkScale: num(bb.atk_scale, 1), hitAllBlocked: true,
      onEachHit: onEachHit(num(bb.ep_damage_ratio)) } };
    if (id !== S2) return null;
    return { kind: 'duration', mods: { atkPct: num(bb.atk), hpPct: num(bb.max_hp) },
      attack: { hitAllBlocked: true, onEachHit: onEachHit(num(bb['attack@ep_damage_ratio'])) },
      onStart({ battle, unit, skill }) {
        battle.addBuff(unit, { key: 'caledo:convert', duration: skill.timeLeft,
          injury(ctx) {
            const { type, amount, defer } = ctx;
            if (type !== 'phys' && type !== 'arts') return;
            const converted = amount * num(bb.ep_damage_ratio);
            ctx.amount = amount * (1 - num(bb.damage_resistance));
            defer(() => { if (unit.alive) battle.dealElementDamage({ source: unit, target: unit, amount: converted, element: 'rampage' }); });
          },
        });
      },
      onEnd({ battle, unit }) { battle.removeBuff(unit, 'caledo:convert'); },
    };
  });
  return { skill, skills, install(battle, unit) {
    if (talent.max_hp) battle.addBuff(unit, { key: 'caledo:hp', mods: { hpPct: talent.max_hp }, persist: true, allowDead: true });
    battle.on('elementBurst', ({ target, element }) => {
      if (target !== unit) return;
      const config = ELEMENT[element];
      const duration = config.ally?.duration ?? config.duration;
      const ratio = num(element === 'rampage' ? talent.hp_ratio_2 : talent.hp_ratio_1);
      if (ratio > 0 && duration > 0) battle.addBuff(unit, { key: 'caledo:regeneration', duration, mods: { hpRegenRatio: ratio } });
    }, { owner: unit });
  } };
}

export default { char_4169_caledo: caledo };
