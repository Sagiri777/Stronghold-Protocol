// Optional suite rules. Compose new tables for this match; never modify an official version's shared records.
import { loadData } from '../data.js';

const legacyBands = ['band_orchid', 'band_ermengard', 'band_kirara', 'band_paganini', 'band_humus',
  'band_yu', 'band_vodfox', 'band_makiri', 'band_chiave'];
const legacyNames = new Set(legacyBands);
const balanceBonds = {
  yanShip: { base_atk: .33, atk_base: .33, atk_per_stack: .012, ex_atk_scale_base: .09 },
  siracusaShip: { base_attack_speed: 35, prob: p => p < .1 ? .06 : .4 },
  victoriaShip: { base_damage_scale: 1.35, layer: 20, share_equip_duration_base: 36 },
  iberiaShip: { dot_atk_scale_base: .15, prob_base: .3, range_radius: 2 },
};

export const SUITE_STRATEGY_RULES = Object.freeze(['legacy-bonds', 'legacy-strategies', 'strategy-balance']);
export const SUITE_RULES = Object.freeze([...SUITE_STRATEGY_RULES, ...Object.keys(balanceBonds)]);

let history;
/** The hosted match's getData() already points at the room's current version. */
function historical() {
  return (history ??= loadData());
}

const changeBuffs = (buffs, values) => (buffs || []).map(b => ({ ...b, bb: changeValues(b.bb, values) }));
function changeValues(bb, values) {
  return Object.fromEntries(Object.entries(bb || {}).map(([id, value]) => {
    const next = values[id];
    return [id, typeof next === 'function' ? next(value) : next ?? value];
  }));
}

function improveBand(b) {
  if (b.bandId === 'band_price') {
    const desc = '【内部货源】\n被动：装备购买价格始终减一。';
    const suiteText = Object.fromEntries(Object.entries({
      'zh-tw': '【內部貨源】\n被動：裝備購買價格始終減一。',
      en: 'Passive: All equipment purchases cost 1 less.',
      ja: 'パッシブ：装備の購入価格が常に1下がる。',
      ko: '패시브: 장비 구매 가격이 항상 1 감소합니다.',
    }).map(([locale, desc]) => [locale, { desc, descRaw: desc }]));
    return { ...b, desc, descRaw: desc, suiteText, skills: [],
      params: { count: 1 }, buffs: [{ key: 'suite_equip_buy_discount', bb: { count: 1 }, bbStr: {} }] };
  }
  const rules = {
    band_yan2: [{}, { cost: 0 }, '「黑白相易」消耗 1 → 0。'],
    band_amiya: [{ value_1: 2, value_2: 3, value_3: 4 }, {}, '激活盟约门槛 3/4/5 → 2/3/4。'],
    band_dance: [{}, { extraUses: 1 }, '每个等级每回合多 1 次指令。'],
    band_shield: [{}, { extraUses: 1 }, '每回合可标记 2 名不同干员。'],
    band_mberry: [{ prob: .4 }, {}, '攻击时获得护盾概率 25% → 40%。'],
    band_smith: [{}, {}, '额外在第 2、5、8、11 回合获得随机装备。'],
    band_gain: [{}, { extraUses: 1 }, '每回合可用 2 次。'],
    band_lisa: [{ count: 2 }, {}, '每回合可触发 2 名干员的获得时特质。'],
    band_victoria: [{ count: 2 }, {}, '每购买 2 名维多利亚干员即可获得装备。'],
    band_upgrade: [{}, { extraUses: 1 }, '每场模拟可用 2 次。'],
    band_mlyss: [{ count: 2 }, {}, '开局获得 2 个进阶博士投影。'],
    band_lmlee: [{}, {}, '第 1、2 回合各提前领取 2 资金，第 3 回合仍发放 15 资金。'],
  };
  const rule = rules[b.bandId];
  if (!rule) return null;
  const [values, { extraUses = 0, ...skill }, note] = rule;
  const adjust = buffs => {
    const next = changeBuffs(buffs, values);
    if (b.bandId === 'band_smith') {
      const grant = next.find(row => row.key === 'prep_start_random_equip_in_round');
      if (grant) for (const round of [2, 5, 8, 11]) next.push({ ...grant, bb: { ...grant.bb, round } });
    }
    if (b.bandId === 'band_lmlee') for (const row of next) {
      if (row.key === 'give_coin_in_round' && row.bb.round < 3) row.bb.coin = 2;
    }
    return next;
  };
  // Supplement the official description, including in other language packs.
  const append = desc => `${desc || ''}\n【房间调整】${note}`;
  return { ...b, suiteNote: note, desc: append(b.desc), descRaw: append(b.descRaw), buffs: adjust(b.buffs),
    ...(b.skills ? { skills: b.skills.map(row => ({ ...row, ...skill, availCount: row.availCount + extraUses,
      desc: append(row.desc), descRaw: append(row.descRaw), buffs: adjust(row.buffs) })) } : {}) };
}

/** Compact patch sent to the lobby view and the match host. No generated data is edited. */
export function suiteRulePatch(data, selected) {
  const rules = new Set(selected);
  const patch = {};
  const put = (file, key, value) => ((patch[file] ||= {})[key] = value);
  const old = rules.has('legacy-bonds') || rules.has('legacy-strategies') ? historical() : null;
  const bands = data.bands || {};
  const laterano = data.bonds?.lateranoShip ?? old?.bonds?.lateranoShip;

  if (rules.has('legacy-bonds') && laterano) {
    // The player opted into this bond, so it is exempt from the random core draw and mode bans.
    for (const mode of Object.values(data.config?.modes || {})) {
      if (mode.inactiveBondIds?.includes('lateranoShip')) put('modes', mode.modeId,
        { ...mode, inactiveBondIds: mode.inactiveBondIds.filter(id => id !== 'lateranoShip') });
    }
    if (!data.bonds?.lateranoShip) {
      const roster = new Set(laterano.visibleMembers.map(id => old.chess[id]?.charId));
      const existing = new Set(Object.values(data.chess || {}).filter(c => c.visible && !c.isDiy).map(c => c.charId));
      for (const c of Object.values(data.chess || {})) if (c.visible && !c.isDiy && roster.has(c.charId)) {
        put('chess', c.chessId, { ...c, bonds: [...new Set([...(c.bonds || []), 'lateranoShip'])] });
      }
      const idOf = id => id ? id.replace('chess_char_', 'chess_legacy_') : id;
      for (const c of Object.values(old.chess || {})) {
        if (!c.visible || c.isDiy || !roster.has(c.charId) || existing.has(c.charId)) continue;
        const chessId = idOf(c.chessId);
        const garrisonIds = (c.garrisonIds || []).flatMap(id => {
          const g = old.garrisons?.[id];
          if (!g) return [];
          const name = `suite_${id}`;
          put('garrisons', name, { ...g, garrisonId: name });
          return [name];
        });
        put('chess', chessId, { ...c, chessId, baseId: idOf(c.baseId), goldenId: idOf(c.goldenId),
          upgradeChessId: idOf(c.upgradeChessId), garrisonIds,
          bonds: c.bonds.filter(id => id === 'lateranoShip' || data.bonds?.[id]) });
      }
    }
    // Older versions reuse chess ids. Publish the actual ids of this match's Laterano roster.
    const members = Object.values({ ...data.chess, ...patch.chess })
      .filter(c => !c.isDiy && !c.isGolden && c.bonds?.includes('lateranoShip'));
    put('bonds', 'lateranoShip', { ...laterano, weight: 0, suiteRestored: true, members: members.map(c => c.chessId),
      visibleMembers: members.filter(c => c.visible).map(c => c.chessId) });
  }
  if (rules.has('legacy-strategies') && old) {
    const names = new Set(Object.values(bands).map(b => b.name));
    for (const b of Object.values(old.bands || {})) {
      if (!legacyNames.has(b.bandId) || names.has(b.name) || bands[b.bandId] ||
          b.bondIds?.some(id => !patch.bonds?.[id] && !data.bonds?.[id])) continue;
      put('bands', b.bandId, { ...b, bandType: b.bondIds?.length ? 'BONDRELEVANT' : 'GENERAL', sortId: 100 + b.sortId });
      for (const { bbStr } of b.buffs || []) {
        const pool = bbStr?.pool;
        if (pool && !data.choices?.pools?.[pool] && old.choices?.pools?.[pool]) put('pools', pool, old.choices.pools[pool]);
      }
    }
  }
  if (rules.has('strategy-balance')) for (const b of Object.values({ ...bands, ...patch.bands })) {
    const improved = improveBand(b);
    if (improved) {
      put('bands', b.bandId, improved);
      if (b.bandId === 'band_amiya') for (const skill of improved.skills || []) {
        const effect = data.effects?.[skill.effectId];
        if (effect) put('effects', skill.effectId, { ...effect, buffs: skill.buffs });
      }
    }
  }
  for (const [id, values] of Object.entries(balanceBonds)) {
    const b = data.bonds?.[id];
    if (!b || !rules.has(id)) continue;
    const describe = text => typeof text !== 'string' ? text : id === 'victoriaShip' ? text.replaceAll('25层', '20层')
      : id === 'siracusaShip' && b.bb?.prob < .1 ? text.replaceAll('3%', '6%') : text;
    put('bonds', id, { ...b, suiteBalanced: true, buffs: changeBuffs(b.buffs, values), bb: changeValues(b.bb, values),
      desc: describe(b.desc), descRaw: describe(b.descRaw),
      effectDesc: describe(b.effectDesc), effectDescRaw: describe(b.effectDescRaw),
      layerMilestones: (b.layerMilestones || []).map(row => values.layer ? { ...row, layer: values.layer } : row) });
    for (const effectId of id === 'yanShip' ? ['bondeffect_yan'] : id === 'victoriaShip' ? ['bondeffect_victoria_2'] : []) {
      const effect = data.effects?.[effectId];
      if (effect) put('effects', effectId, { ...effect, buffs: changeBuffs(effect.buffs, values) });
    }
  }
  return patch;
}

export function applySuitePatch(data, patch) {
  if (!patch || !Object.keys(patch).length) return data;
  const { modes, pools, ...files } = patch;
  const out = { ...data };
  for (const [file, records] of Object.entries(files)) out[file] = { ...data[file], ...records };
  if (modes) out.config = { ...data.config, modes: { ...data.config.modes, ...modes } };
  if (pools) out.choices = { ...data.choices, pools: { ...data.choices.pools, ...pools } };
  return out;
}
