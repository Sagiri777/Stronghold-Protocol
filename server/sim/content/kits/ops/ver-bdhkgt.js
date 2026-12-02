import { num, talentBb, traitBb } from '../shared/tier1.js';
import { kitSkills } from '../shared/version.js';
import { dirVec } from '../../../dir.js';

const S1 = 'skchr_bdhkgt_1', S2 = 'skchr_bdhkgt_2';

function bdhkgt(_bb, chess, def) {
  const talent = talentBb(chess, 0), trait = traitBb(chess);
  const { skill, skills } = kitSkills(chess, def, (id, _rec, bb) => {
    if (id === S1) return { kind: 'duration', mods: { atkPct: num(bb.atk), aspd: num(bb.attack_speed) } };
    if (id !== S2) return null;
    return { kind: 'duration', attack: { noAttack: true },
      onStart({ battle, unit, skill }) {
        const [dr, dc] = dirVec(unit.dir);
        // [ASSUMED] The web sim places the wheel at the forward centre of the attack range.
        const distance = Math.max(1, ...unit.def.rangeGrid.filter(([r]) => r === 0).map(([, c]) => c));
        const to = { x: unit.x + dc * distance, y: unit.y + dr * distance };
        const deploy = unit.deploySeq;
        const cast = skill.activations;
        const running = () => unit.alive && unit.deployed && unit.deploySeq === deploy && skill.active && skill.activations === cast;
        const pulse = () => {
          if (!running()) return;
          const radius = num(bb.projectile_range);
          battle.fx('pulse', { x: to.x, y: to.y, r: radius, id: unit.id });
          for (const target of battle.foesInRadius(to.x, to.y, radius, true)) {
            battle.dealDamage({ source: unit, target, amount: unit.s.atk * num(bb.atk_scale), type: 'phys', isSkill: true });
            if (target.alive) battle.addBuff(target, { key: `bdhkgt:wheel:slow:${unit.id}`, source: unit,
              duration: num(bb.slow_down_duration), mods: { moveMul: 1 + num(bb.move_speed) } });
          }
          battle.after(num(bb.interval, 1), pulse, { owner: unit });
        };
        battle.addProjectile({ from: unit, to, speed: 8, visual: 'bomb', source: unit,
          onHit: () => { if (running()) pulse(); } });
      },
    };
  });
  return { skill, skills, install(battle, unit) {
    if (trait.def_penetrate_fixed) battle.addBuff(unit, { key: 'bdhkgt:penetration', mods: { defIgnoreFlat: trait.def_penetrate_fixed }, persist: true, allowDead: true });
    battle.on('deploy', ({ unit: u }) => {
      if (u !== unit || unit.mem.bdhkgtDeployed) return;
      unit.mem.bdhkgtDeployed = true;
      // The initial deployment in this mode is free, so its runtime DP discount does not produce DP.
      battle.addBuff(unit, { key: 'bdhkgt:first-deploy', mods: { atkPct: num(talent.atk) } });
    }, { owner: unit });
  } };
}

export default { char_4078_bdhkgt: bdhkgt };
