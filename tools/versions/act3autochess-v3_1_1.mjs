// 规程·修订期 (2.8.01, 2026-12-02): https://ak.hypergryph.com/news/6239
import sequenceI from './act3autochess-v3_1.mjs';

export default Object.freeze({
  ...sequenceI,
  id: 'act3autochess@V3_1_1',
  section: Object.freeze(['AUTOCHESS', 'act3autochess', 'V3_1_1']),
  pins: Object.freeze({ default: '35949bf82406c91c122011149f099281104d4698' }),
  equipmentPools: Object.freeze({
    ...sequenceI.equipmentPools,
    // 承曦格雷伊's garrison_119 names all three rewards; equal weights are [ASSUMED].
    pool_equip_greyy: { items: ['eff_acarm132', 'eff_acarm063', 'eff_acarm124'], assumed: true },
  }),
  // [ASSUMED] The measured Sequence I draft rates and unannounced rule switches carry over.
  expect: Object.freeze({ ...sequenceI.expect, visibleNonDiy: 142, maxMB: 8 }),
});
