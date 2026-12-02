// Suite-only adaptation of field defenses from Reclamation Algorithm and Endfield.
// Source: ArknightsGameData sandbox_perm_table.json (SANDBOX_V2 / sandbox_1, buildingItemData)
// and character_table.json (the matching trap's HP, DEF, block and taunt).
export const ADMINISTRATOR = 'band_suite_administrator';
export const ADMIN_ICON_URL = '/suite-art/endministrator-female.png';
export const ADMIN_EFFECT = 'aceffect_suite_administrator';
export const ADMIN_REWARD = 'suite_draw_building';

const adminNames = ['管理员', '管理員', 'Administrator', '管理人', '관리자'];
const descriptions = [
  '冷却3回合。消耗3资金，随机获得一个最高阶生息演算建筑、战术小车或终末地战斗设施。',
  '冷卻3回合。消耗3資金，隨機獲得一個最高階生息演算建築、戰術小車或終末地戰鬥設施。',
  'Spend 3 funds to draw a top-tier Reclamation Algorithm building, tactical vehicle, or Endfield combat facility at random. Cooldown: 3 rounds.',
  '資金を3消費し、生息演算の最高ランクの建築物、戦術車両、エンドフィールドの戦闘設備からランダムに1つ獲得する。クールダウン：3ラウンド。',
  '자금 3을 사용해 최고 등급 생존연산 건축물, 전술 차량, 엔드필드 전투 시설 중 하나를 무작위로 획득한다. 재사용 대기 시간: 3라운드.',
];
const texts = (names, descs) => Object.fromEntries(['zh', 'zh-tw', 'en', 'ja', 'ko'].map((lang, i) => [
  lang, { name: names[i], desc: descs[i], descRaw: descs[i] },
]));
const bandText = texts(adminNames, descriptions);
const skill = {
  effectId: ADMIN_EFFECT, type: 'ACTIVE', cost: 3, availType: 'COOLDOWN', availCount: 3,
  targetType: 'NO_TARGET', unlockParam: [], next: null, ...bandText.zh,
  buffs: [{ key: ADMIN_REWARD, bb: {}, bbStr: {} }],
};
const band = {
  bandId: ADMINISTRATOR, sortId: 999, bandType: 'GENERAL', iconId: ADMINISTRATOR,
  modeTypeList: ['SINGLE', 'MULTI'], totalHp: 28, effectId: ADMIN_EFFECT,
  effectName: adminNames[0], buffs: [], params: {}, bondIds: [], skills: [skill],
  ...bandText.zh, suiteText: bandText,
};

const block = ['可阻挡敌人前进。', '可阻擋敵人前進。', 'Blocks enemies.', '敵をブロックする。', '적을 저지한다.'];
const detour = [
  '地面敌人优先绕行；无法绕行时会被阻挡并攻击壁障。', '地面敵人優先繞行；無法繞行時會被阻擋並攻擊壁障。',
  'Ground enemies detour when possible. Otherwise, they are blocked and attack the barrier.',
  '地上の敵は迂回し、迂回できない場合は足を止めて障壁を攻撃する。', '지상 적은 우회하며, 우회할 수 없으면 멈춰서 방벽을 공격한다.',
];
const reactive = ['反应壁障', '反應壁障', 'Reactive Barrier', '反応障壁', '반응 방벽'];
const urban = ['都市风壁障', '都市風壁障', 'Urban Barrier', '都市風障壁', '도시풍 방벽'];
const shadow = ['虚影壁障', '虛影壁障', 'Phantom Barrier', '虚影障壁', '허상 방벽'];
const watch = ['监视哨站', '監視哨站', 'Watchtower', '監視哨所', '감시 초소'];
const net = ['缚网发射台', '縛網發射台', 'Net Launcher', 'ネット発射台', '그물 발사대'];
const platform = ['高台工事', '高台工事', 'Raised Platform', '高台工事', '고지 발판'];
const reveal = r => [
  `使${r}格内隐匿的敌人现形。`, `使${r}格內隱匿的敵人現形。`, `Reveals stealthed enemies within ${r} tiles.`,
  `${r}マス以内のステルス状態の敵を可視化する。`, `${r}칸 내 은신한 적을 드러낸다.`,
];
const bind = [
  '每4秒束缚2格内最近的一名地面敌人，持续2秒。', '每4秒束縛2格內最近的一名地面敵人，持續2秒。',
  'Every 4 seconds, binds the nearest ground enemy within 2 tiles for 2 seconds.',
  '4秒ごとに、2マス以内で最も近い地上の敵1体を2秒間バインドする。', '4초마다 2칸 내 가장 가까운 지상 적 하나를 2초간 속박한다.',
];
const elevate = [
  '将一个空的地面部署格改建为高台，持续整局。地面敌人仍可从下方通过。',
  '將一個空的地面部署格改建為高台，持續整局。地面敵人仍可從下方通過。',
  'Converts an empty ground deployment tile into a raised tile for the match. Ground enemies can pass below it.',
  '空いている地上配置マス1つを試合終了まで高台にする。地上の敵は下を通過できる。',
  '빈 지상 배치 칸 하나를 경기 종료까지 고지로 바꾼다. 지상 적은 아래를 통과할 수 있다.',
];
const ramCart = ['应急修理车·冲撞型', '應急修理車·衝撞型', 'Repair Cart · Ram', '緊急修理車・突撃型', '긴급 수리차 · 돌격형'];
const gunCart = ['应急修理车·火力型', '應急修理車·火力型', 'Repair Cart · Gunner', '緊急修理車・射撃型', '긴급 수리차 · 사격형'];
const ram = [
  '自动开向最近能攻击的地面敌人，靠近后冲撞并造成物理伤害。不阻挡敌人。',
  '自動駛向最近能攻擊的地面敵人，靠近後衝撞並造成物理傷害。不阻擋敵人。',
  'Drives toward the nearest reachable ground enemy and rams it for physical damage. Does not block.',
  '攻撃可能な最寄りの地上敵へ移動し、接近して物理ダメージを与える。敵をブロックしない。',
  '공격할 수 있는 가장 가까운 지상 적에게 접근해 물리 피해를 준다. 적을 저지하지 않는다.',
];
const gun = [
  '自动追击最近能攻击的敌人，在2格内开火，可攻击飞行敌人。不阻挡敌人。',
  '自動追擊最近能攻擊的敵人，在2格內開火，可攻擊飛行敵人。不阻擋敵人。',
  'Chases the nearest reachable enemy and fires from up to 2 tiles away. Can hit aerial enemies. Does not block.',
  '攻撃可能な最寄りの敵を追い、2マス以内から射撃する。飛行敵も攻撃でき、敵をブロックしない。',
  '공격할 수 있는 가장 가까운 적을 쫓아 2칸 이내에서 사격한다. 공중 적을 공격할 수 있고 적을 저지하지 않는다.',
];
const tokens = Object.fromEntries([
  ['trap_458_xbbarir', 'Ⅰ', reactive, block, 2000, 600, 5, false],
  ['trap_458_xbbarir', 'Ⅲ', reactive, block, 6000, 600, 5, false],
  ['trap_405_xbroadblock', 'Ⅰ', urban, detour, 1500, 200, 3, true],
  ['trap_405_xbroadblock', 'Ⅲ', urban, detour, 4000, 200, 5, true],
  // A single contact slot lets enemies destroy the phantom wall when no detour exists.
  ['trap_491_xbtwal', 'Ⅱ', shadow, detour, 5000, 200, 1, true],
  ['trap_459_xblight', 'Ⅰ', watch, reveal(2), 4000, 200, 3, false, 'reveal', 2],
  ['trap_459_xblight', 'Ⅱ', watch, reveal(3), 5000, 200, 3, false, 'reveal', 3],
  ['trap_459_xblight', 'Ⅲ', watch, reveal(4), 8000, 200, 3, false, 'reveal', 4],
  ['trap_423_bondtw', 'Ⅱ', net, bind, 7000, 300, 1, false, 'bind', 2],
  ['trap_457_xbfort', 'Ⅲ', platform, elevate, 0, 0, 0, false, 'platform'],
  // [ASSUMED] Combat variants of 生息演算's 応急 repair cart, adapted for auto battles.
  ['trap_421_repairman', '', ramCart, ram, 1800, 160, 0, false, 'vehicle', .68, { atk: 320, moveSpeed: 2.8, baseAttackTime: 1.25 }],
  ['trap_421_repairman', '', gunCart, gun, 1300, 100, 0, false, 'vehicle', 2, { atk: 230, moveSpeed: 2.2, baseAttackTime: 1.4 }],
].map(([trap, level, names, descs, maxHp, def, blockCnt, obstacle, effect, radius, vehicle], i) => {
  const id = `token_suite_building_${i + 1}`;
  const suiteText = texts(names.map((name, lang) => level ? `${name}${lang >= 2 ? ' ' : ''}${level}` : name), descs);
  return [id, {
    tokenId: id, avatar: trap, spine: trap, profession: 'TOKEN', position: 'MELEE', placeable: true,
    suiteBuilding: true, suiteObstacle: obstacle, suiteEffect: effect, suiteRadius: radius,
    ...suiteText.zh, suiteText, rangeGrid: [],
    ...(vehicle ? { dmgType: 'phys', attackKind: radius > 1 ? 'ranged' : 'melee',
      projectile: radius > 1 ? 'bullet' : 'none', canHitFly: radius > 1 } : {}),
    stats: { maxHp, atk: 0, def, res: 0, cost: 0, blockCnt, tauntLevel: -1, ...vehicle },
  }];
}));

function towerRange(radius, forward = false) {
  const cells = [];
  for (let r = -radius; r <= radius; r++) for (let c = -radius; c <= radius; c++) {
    if (r * r + c * c <= radius * radius && (!forward || (c > 0 && Math.abs(r) <= c))) cells.push([r, c]);
  }
  return cells;
}

// Endfield Talos Wiki: https://endfield.wiki.gg/wiki/Facility
// [ASSUMED] Convert the source ranges, damage and status values to board scale.
// Thermal, electric and nature damage all use the suite's arts damage settlement.
for (const [key, names, descs, atk, baseAttackTime, radius, dmgType, projectile, attack] of [
  ['gun', ['铳械塔', '銃械塔', 'Gun Tower', '銃器塔', '총기 타워'], [
    '连续发射能量弹，造成物理伤害。', '連續發射能量彈，造成物理傷害。',
    'Fires energy bolts that deal physical damage.', 'エネルギー弾を連射し、物理ダメージを与える。', '에너지탄을 연사해 물리 피해를 준다。',
  ], 240, 2, 3, 'phys', 'bullet', {}],
  ['heavy-gun', ['扩装铳械塔', '擴裝銃械塔', 'Heavy Gun Tower', '強襲銃器塔', '확장 총기 타워'], [
    '发射物理能量弹，每第4次攻击额外命中一次。', '發射物理能量彈，每第4次攻擊額外命中一次。',
    'Fires physical energy bolts. Every fourth attack hits twice.', '物理ダメージを与え、4回に1回は2ヒットする。', '물리 피해를 주며, 4번째 공격마다 두 번 적중한다。',
  ], 360, 2, 3, 'phys', 'bullet', { burstEvery: 4 }],
  ['torrent', ['“暴雨”铳械塔', '「暴雨」銃械塔', 'Torrent Gun Tower', '「豪雨」銃器塔', '폭우 총기 타워'], [
    '发射物理能量弹，每第6次攻击额外命中一次。', '發射物理能量彈，每第6次攻擊額外命中一次。',
    'Fires physical energy bolts. Every sixth attack hits twice.', '物理ダメージを与え、6回に1回は2ヒットする。', '물리 피해를 주며, 6번째 공격마다 두 번 적중한다。',
  ], 480, 2, 3, 'phys', 'bullet', { burstEvery: 6 }],
  ['grenade', ['榴弹塔', '榴彈塔', 'Grenade Tower', '榴弾塔', '유탄 타워'], [
    '发射榴弹，对地面敌人造成范围法术伤害。', '發射榴彈，對地面敵人造成範圍法術傷害。',
    'Lobs grenades for area arts damage against ground enemies.', '地上の敵に範囲術ダメージを与える榴弾を撃つ。', '유탄을 발사해 지상 적에게 범위 마법 피해를 준다。',
  ], 280, 3, 2, 'arts', 'bomb', { splash: 1.1 }],
  ['he-grenade', ['高爆榴弹塔', '高爆榴彈塔', 'HE Grenade Tower', '高火力榴弾塔', '고폭 유탄 타워'], [
    '发射高爆榴弹，留下持续伤害地面敌人的燃烧区。', '發射高爆榴彈，留下持續傷害地面敵人的燃燒區。',
    'Lobs explosive grenades that leave a burning zone damaging ground enemies.', '高火力榴弾を撃ち、地上の敵に継続ダメージを与える燃焼地帯を残す。', '고폭 유탄을 발사해 지상 적에게 지속 피해를 주는 화염 지대를 남긴다。',
  ], 380, 3, 2, 'arts', 'bomb', { splash: 1.1, zone: 'fire' }],
  ['surge', ['电涌塔', '電湧塔', 'Surge Tower', 'サージ塔', '서지 타워'], [
    '发射电弧，造成法术伤害，最多弹射两次。', '發射電弧，造成法術傷害，最多彈射兩次。',
    'Deals arts damage with an arc that can jump twice.', '最大2回跳躍する電弧で術ダメージを与える。', '최대 두 번 튕기는 전기 아크로 마법 피해를 준다。',
  ], 460, 3, 2, 'arts', 'beam', { chain: true }],
  ['beam', ['射线塔', '射線塔', 'Beam Tower', '光線塔', '빔 타워'], [
    '蓄能后发射射线，对单个敌人造成高额法术伤害。', '蓄能後發射射線，對單個敵人造成高額法術傷害。',
    'Fires a charged beam for heavy arts damage to one enemy.', '充填した光線で敵1体に大きな術ダメージを与える。', '충전한 빔을 발사해 적 하나에게 큰 마법 피해를 준다。',
  ], 1250, 8, 2, 'arts', 'beam', {}],
  ['hyper-beam', ['高能射线塔', '高能射線塔', 'Hyper Beam Tower', '強化光線塔', '고에너지 빔 타워'], [
    '发射高能射线，优先对精英或首领造成高额法术伤害。', '發射高能射線，優先對精英或首領造成高額法術傷害。',
    'Fires a powerful arts beam, prioritizing elite enemies and bosses.', '精鋭やボスを優先し、強力な光線で術ダメージを与える。', '정예나 보스를 우선해 강력한 빔으로 마법 피해를 준다。',
  ], 1700, 8, 3, 'arts', 'beam', { priority: 'elite' }],
  ['sentry', ['哨戒塔', '哨戒塔', 'Sentry Tower', '哨戒塔', '감시 타워'], [
    '远距离狙击，优先对精英或首领造成物理伤害。', '遠距離狙擊，優先對精英或首領造成物理傷害。',
    'Deals long-range physical damage, prioritizing elite enemies and bosses.', '精鋭やボスを優先し、遠距離から物理ダメージを与える。', '정예나 보스를 우선해 장거리 물리 피해를 준다。',
  ], 930, 5, 4, 'phys', 'bullet', { priority: 'elite' }],
  ['marsh-gas', ['“毒沼”MK-Ⅰ', '「毒沼」MK-I', 'Marsh Gas Mk I', '毒ガスMK-Ⅰ', "'포이즌 머드' MK-I"], [
    '发射毒雾弹，留下持续伤害并减速地面敌人的毒雾。', '發射毒霧彈，留下持續傷害並減速地面敵人的毒霧。',
    'Lobs gas grenades that leave a cloud damaging and slowing ground enemies.', '毒ガス弾を撃ち、地上の敵に継続ダメージと減速を与える。', '독가스탄을 발사해 지상 적에게 지속 피해와 감속을 준다。',
  ], 470, 5, 4, 'arts', 'bomb', { splash: 1.1, zone: 'gas' }],
  ['acid-soaker', ['“酸洗”MK-Ⅰ', '「酸洗」MK-I', 'Acid Soaker Mk I', '酸液MK-Ⅰ', "'피클링' MK-I"], [
    '发射酸蚀榴弹，对范围内地面敌人造成法术伤害并降低防御。', '發射酸蝕榴彈，對範圍內地面敵人造成法術傷害並降低防禦。',
    'Lobs acid grenades that deal area arts damage and reduce ground enemies’ defense.', '酸性榴弾で地上の敵に範囲術ダメージを与え、防御力を下げる。', '산성 유탄으로 지상 적에게 범위 마법 피해를 주고 방어력을 낮춘다。',
  ], 560, 5, 4, 'arts', 'bomb', { splash: 1.1, shred: true }],
  ['electrocharger', ['甲二型“电荷”', '甲二型「電荷」', 'Electrocharger Model A-2', '甲二型「電荷」', "갑2형 '전하'"], [
    '发射最多弹射两次的电弧，并留下持续造成法术伤害的电球。', '發射最多彈射兩次的電弧，並留下持續造成法術傷害的電球。',
    'Fires an arc that jumps up to twice and leaves a damaging electric orb.', '最大2回跳躍する電弧を放ち、継続術ダメージを与える電球を残す。', '최대 두 번 튕기는 전기 아크를 발사하고 지속 피해를 주는 전기 구체를 남긴다。',
  ], 650, 5, 3, 'arts', 'beam', { chain: true, zone: 'electric' }],
  ['sledgehammer', ['重锤迫击炮', '重錘迫擊炮', 'Sledgehammer Mortar', '鉄槌迫撃砲', '중추 박격포'], [
    '向地面敌人发射重型炮弹，造成高额范围物理伤害。', '向地面敵人發射重型砲彈，造成高額範圍物理傷害。',
    'Fires heavy shells that deal massive area physical damage to ground enemies.', '重砲弾で地上の敵に大きな範囲物理ダメージを与える。', '중포탄을 발사해 지상 적에게 큰 범위 물리 피해를 준다。',
  ], 1750, 8, 4, 'phys', 'bomb', { splash: 1.5 }],
  ['armor-fragger', ['AF1“熔甲者”', 'AF1「熔甲者」', 'AF1 Armor Fragger', 'AF1装甲融解', "AF1 '아머 멜터'"], [
    '持续喷火，对前方范围内的地面敌人造成法术伤害。', '持續噴火，對前方範圍內的地面敵人造成法術傷害。',
    'Projects flames that repeatedly deal arts damage to ground enemies in front.', '火炎を放ち、前方範囲内の地上の敵に継続術ダメージを与える。', '화염을 뿜어 전방의 지상 적에게 지속 마법 피해를 준다。',
  ], 210, 1, 2, 'arts', 'beam', { forward: true, ground: true, all: true }],
  ['ln', ['液氮塔', '液態氮塔', 'LN Tower', '液体窒素塔', '액체 질소 타워'], [
    '发射液氮晶体，减速爆点周围的地面敌人。', '發射液氮晶體，減速爆點周圍的地面敵人。',
    'Fires liquid nitrogen crystals that slow ground enemies around the impact.', '液体窒素結晶を撃ち、着弾点周囲の地上の敵を減速させる。', '액체 질소 결정을 발사해 충돌 지점 주변의 지상 적을 감속시킨다。',
  ], 0, 5, 3, 'arts', 'bomb', { control: 'slow', ground: true }],
  ['sonic', ['全向声波塔', '全向聲波塔', 'Omnidirectional Sonic Tower', '音波塔', '전 방향 음파 타워'], [
    '发射震荡波，使范围内除首领外的敌人眩晕。', '發射震盪波，使範圍內除首領外的敵人暈眩。',
    'Blasts a shockwave that stuns enemies in range except bosses.', '衝撃波を放ち、範囲内のボス以外の敵をスタンさせる。', '충격파로 범위 내 보스를 제외한 적을 기절시킨다。',
  ], 0, 5, 1, 'arts', 'none', { control: 'stun' }],
  ['deluge', ['激流塔', '激流塔', 'Deluge Tower', '激流塔', '급류 타워'], [
    '向前喷射激流，推开范围内重量较低的地面敌人。', '向前噴射激流，推開範圍內重量較低的地面敵人。',
    'Fires a water jet that pushes lighter ground enemies in front.', '前方に激流を放ち、軽い地上の敵を押し出す。', '전방으로 물줄기를 쏘아 가벼운 지상 적을 밀어낸다。',
  ], 0, 5, 3, 'arts', 'none', { forward: true, control: 'push', ground: true }],
]) {
  const id = `token_suite_building_${key}`;
  const suiteText = texts(names, descs);
  tokens[id] = {
    tokenId: id, avatar: id, spine: id, profession: 'TOKEN', position: 'MELEE', placeable: true,
    suiteBuilding: true, suiteEffect: 'endfield', suiteAttack: attack, ...suiteText.zh, suiteText,
    rangeGrid: towerRange(radius, attack.forward), dmgType, attackKind: 'ranged', projectile,
    canHitFly: !attack.splash && !attack.ground, targetPriority: attack.priority,
    stats: { maxHp: 1800, atk, def: 120, res: 0, cost: 0, blockCnt: 0, tauntLevel: -1, baseAttackTime },
  };
}
export const buildingIds = Object.keys(tokens);
// Keep the retired variants readable for existing pieces and assets.
const retiredBuildingIds = new Set([1, 3, 6, 7].map(n => `token_suite_building_${n}`));
export const buildingRewardIds = buildingIds.filter(id => !retiredBuildingIds.has(id));

function installTowerAttack(battle, unit) {
  const { suiteAttack: attack } = unit.def.raw;
  const { profile } = unit;
  if (attack.splash) profile.splashRadius = attack.splash;
  if (attack.all) profile.allInRange = true;
  if (attack.chain) profile.chain = { count: 3, radius: 1.5 };
  if (attack.burstEvery) {
    // Carry the bonus with the projectile, even if another shot fires before it lands.
    profile.releaseEnergy = (_b, u) => Number(u.stats.attacks % attack.burstEvery === 0);
    profile.hitsFn = (_b, _u, shot) => 1 + shot.energy;
  }
  if (attack.shred) profile.onEachHit = (b, source, target) => {
    if (target.alive) b.addBuff(target, { key: 'suite:acid', duration: 4, mods: { defMul: .75 }, source });
  };
  if (attack.zone) profile.afterHit = (b, source, _target, { x, y }) => {
    const radius = attack.splash ?? 1.1;
    const amount = source.s.atk * .25;
    b.fx('zone', { x, y, r: radius, dur: 3, kind: attack.zone });
    for (let second = 1; second <= 3; second++) b.after(second, () => {
      for (const foe of b.foesInRadius(x, y, radius, true)) {
        if (!profile.canHitFly && foe.isFlying) continue;
        b.dealDamage({ source, target: foe, amount, type: 'arts' });
        if (attack.zone === 'gas' && foe.alive) b.applyStatus(foe, 'slow', { duration: 1.1, value: .3, source });
      }
    });
  };
  if (attack.control) battle.every(unit.def.raw.stats.baseAttackTime, () => {
    if (!unit.canAct || unit.s.flags.disarm) return;
    const targets = battle.enemiesInKeys(unit.rangeKeys, unit, profile);
    if (!targets.length) return;
    const isBoss = foe => foe.isBoss || foe.def?.rank === 'BOSS';
    if (attack.control === 'push') {
      const dir = { x: unit.fwd[1], y: unit.fwd[0] };
      for (const foe of targets) if (!isBoss(foe) && foe.weight <= 2) {
        battle.push(foe, 2, { from: unit, dir, fixed: true, effect: true });
      }
    } else if (attack.control === 'stun') {
      battle.fx('sonic', { x: unit.x, y: unit.y, r: 1, id: unit.id });
      for (const foe of targets) if (!isBoss(foe)) battle.applyStatus(foe, 'stun', { duration: 1.5, source: unit });
    } else {
      const d2 = e => (e.x - unit.x) ** 2 + (e.y - unit.y) ** 2;
      targets.sort((a, b) => d2(a) - d2(b) || a.id - b.id);
      const target = targets[0];
      battle.addProjectile({ from: unit, target, speed: 8, visual: 'bomb', hitDead: true, onHit: ({ x, y }) => {
        battle.fx('ripple', { x, y, r: 1.1, id: unit.id });
        for (const foe of battle.foesInRadius(x, y, 1.1, true)) if (!foe.isFlying) {
          battle.applyStatus(foe, 'slow', { duration: 2.5, value: .5, source: unit });
        }
      } });
    }
  }, { owner: unit });
}

// [ASSUMED] Automatic effects replace manual facility skills in the suite's auto battles.
export function installBuildingEffect(battle, unit) {
  const { suiteEffect, suiteRadius } = unit.def.raw;
  if (suiteEffect === 'endfield') return installTowerAttack(battle, unit);
  const source = unit;
  if (suiteEffect === 'reveal') battle.every(.2, () => {
    for (const e of battle.enemiesInRadius(unit.x, unit.y, suiteRadius, true)) {
      if (e.hidden || !e.s.flags.stealth) continue;
      const revealed = e.s.flags.reveal;
      if (battle.applyStatus(e, 'reveal', { duration: .3, source, ignoreSelect: true }) && !revealed) {
        battle.fx('reveal', { x: e.x, y: e.y, id: e.id });
      }
    }
  }, { owner: unit });
  if (suiteEffect === 'bind') battle.every(4, () => {
    const enemies = battle.enemiesInRadius(unit.x, unit.y, suiteRadius, true).filter(e =>
      !e.hidden && (e.motion !== 'FLY' || e.s.flags.groundbind) && !e.s.flags.levitate &&
      (!e.s.flags.stealth || e.s.flags.reveal) && !e.s.flags.untargetable);
    const d2 = (e) => (e.x - unit.x) ** 2 + (e.y - unit.y) ** 2;
    enemies.sort((a, b) => d2(a) - d2(b) || a.id - b.id);
    if (enemies[0]) battle.applyStatus(enemies[0], 'bind', { duration: 2, source });
  }, { owner: unit });
}

export const administratorPatch = { bands: { [ADMINISTRATOR]: band }, tokens };

export function withAdministrator(data) {
  return { ...data, bands: { ...data.bands, ...administratorPatch.bands }, tokens: { ...data.tokens, ...tokens } };
}

export function localizeSuiteRecord(record, locale) {
  const text = record.suiteText?.[locale.toLowerCase()];
  if (!text || locale === 'zh') return record;
  return { ...record, ...text, ...(record.skills ? {
    effectName: text.name ?? record.effectName, skills: record.skills.map(s => ({ ...s, ...text })),
  } : {}) };
}

export function buildingPlan(ps, rng) {
  const id = buildingRewardIds[rng.int(buildingRewardIds.length)];
  return { apply: () => {
    const stack = [...ps.hand, ...ps.temp].find(p => p?.kind === 'token' && p.ownerUid == null && p.id === id);
    if (stack) stack.count += 1;
    else ps.stow(ps.newPiece('token', id), { allowTemp: true });
  } };
}
