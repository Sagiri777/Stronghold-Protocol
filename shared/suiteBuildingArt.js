// The same model parts back the 3D board and the projected icon for the 2D board and cards.
// Each part is [x, y, z (base), width, depth, height, color].
const base = [0, 0, 0, .88, .64, .12, 0x333d44];
const palettes = [
  { panel: 0x425b66, metal: 0x83959b, signal: 0xe6ac4e },
  { panel: 0x796147, metal: 0x9c9b88, signal: 0xffb751 },
  { panel: 0x37667b, metal: 0x223849, signal: 0x8cf7f1 },
];

function wall(i) {
  const type = i < 2 ? 0 : i < 4 ? 1 : 2;
  const elite = i === 1 || i === 3;
  const { panel, metal, signal } = palettes[type];
  const height = type === 2 ? .72 : elite ? .85 : .66;
  const parts = [base];
  if (type === 0) {
    parts.push([0, 0, .1, .74, .43, height - .1, panel],
      [0, -.225, .22, .57, .035, .1, metal],
      [0, -.235, height - .17, .45, .04, .07, signal]);
  } else if (type === 1) {
    for (const x of [-.255, 0, .255]) parts.push([x, 0, .12, .23, .48, height - .12, panel],
      [x, -.25, .26, .12, .04, .13, signal]);
    parts.push([0, 0, height - .14, .82, .53, .08, metal]);
  } else {
    parts.push([0, 0, .19, .62, .23, height - .22, panel]);
    for (const z of [.20, .40, .60]) parts.push([0, -.126, z, .58, .035, .038, signal]);
  }
  for (const x of [-.36, .36]) parts.push([x, 0, .105, .13, .50, height - .08, metal]);
  if (elite) parts.push([0, 0, height, .37, .33, .065, signal]);
  return { parts, height: height + .08, size: 1, signal };
}
function tower(i) {
  const head = .57 + .16 * i;
  const signal = 0xffdc73;
  const parts = [base, [0, 0, .1, .31, .33, .22, 0x526351]];
  for (const x of [-.18, .18]) {
    parts.push([x, 0, .26, .09, .19, head - .24, 0x8a9d7d]);
  }
  parts.push([0, 0, head, .55, .31, .29, 0x506455],
    [0, 0, head + .27, .64, .42, .075, 0x839e8c],
    [0, -.166, head + .08, .39, .04, .13, signal],
    [0, .166, head + .08, .39, .04, .13, signal]);
  return { parts, height: head + .35, signal };
}

const net = { height: .69, signal: 0x9bd9e9, parts: [
  base, [0, 0, .12, .37, .40, .39, 0x465469],
  [0, 0, .5, .50, .51, .12, 0x7d8ba0],
  [0, -.10, .60, .65, .13, .08, 0x43677a],
  [0, .10, .60, .65, .13, .08, 0x43677a],
  [-.245, 0, .49, .12, .64, .19, 0x9bd9e9],
  [.245, 0, .49, .12, .64, .19, 0x9bd9e9],
] };
const platform = { height: .46, parts: [
  base, [-.29, 0, .1, .14, .48, .26, 0x7d8a90], [.29, 0, .1, .14, .48, .26, 0x7d8a90],
  [0, 0, .36, .94, .9, .1, 0x788863],
  [0, .43, .38, .87, .05, .05, 0xffb754],
] };

function cart(gunner) {
  const paint = gunner ? 0x507e8a : 0xc18a40;
  const signal = gunner ? 0x9de8ec : 0xffce69;
  const parts = [[0, 0, .105, .76, .44, .16, 0x424e53], [-.14, 0, .26, .35, .34, .14, paint],
    [-.22, 0, .4, .15, .27, .05, 0x9aa8a8], [.20, 0, .265, .29, .34, .08, paint]];
  for (const x of [-.25, .25]) for (const y of [-.24, .24]) {
    parts.push([x, y, .014, .225, .135, .22, 0x263036], [x, y * 1.28, .071, .11, .03, .10, 0x8a9999]);
  }
  if (gunner) parts.push([.12, 0, .35, .29, .26, .10, 0x6a8590], [.29, 0, .44, .36, .082, .08, 0x293d48],
    [.47, 0, .435, .065, .12, .105, signal]);
  else parts.push([.4, 0, .115, .17, .58, .14, paint], [.49, 0, .14, .032, .44, .06, signal]);
  return { parts, height: gunner ? .54 : .45, signal, vehicle: true };
}

const models = [...Array.from({ length: 5 }, (_, i) => wall(i)), tower(0), tower(1), tower(2), net, platform, cart(false), cart(true)];
const turretModels = Object.fromEntries([
  ['gun', 'gun', 0xcaa259, 1], ['heavy-gun', 'gun', 0xeeb657, 2], ['torrent', 'gun', 0x75b9da, 3],
  ['grenade', 'mortar', 0xe49758, 1], ['he-grenade', 'mortar', 0xff7445, 2],
  ['marsh-gas', 'mortar', 0x8bc965, 2], ['acid-soaker', 'mortar', 0xd1e85e, 3], ['sledgehammer', 'mortar', 0xe2bf7e, 4],
  ['beam', 'beam', 0xeb7269, 1], ['hyper-beam', 'beam', 0xc1a3fa, 2], ['sentry', 'gun', 0xf5e2ac, 4],
  ['surge', 'coil', 0x79b6fc, 1], ['electrocharger', 'coil', 0xac9dff, 2], ['sonic', 'coil', 0xf5dc86, 3],
  ['ln', 'mortar', 0xa7e6fa, 1], ['armor-fragger', 'nozzle', 0xff9b58, 1], ['deluge', 'nozzle', 0x64d8dd, 2],
].map(([key, shape, signal, tier]) => {
  const deck = .38 + .035 * tier;
  const parts = [base, [0, 0, .1, .64, .47, .16, 0x536268], [0, 0, .24, .33, .31, deck - .23, 0x78898d]];
  if (shape === 'mortar') {
    parts.push([-.1, 0, deck, .51, .38, .21, 0x4b5961], [.09, 0, deck + .15, .32, .26, .16, 0x909b9c],
      [.16, 0, deck + .31, .22, .20, .04, signal]);
  } else if (shape === 'coil') {
    parts.push([0, 0, deck, .20, .21, .34, 0x70808b]);
    for (const z of [0, .14, .28]) parts.push([0, 0, deck + z, .42 + .04 * tier, .36, .06, signal]);
  } else {
    parts.push([-.12, 0, deck, .46, .52, .24, 0x4a5c67]);
    const barrels = shape === 'gun' && tier <= 3 ? tier : 1;
    const width = shape === 'beam' || shape === 'nozzle' ? .21 : .085;
    for (let i = 0; i < barrels; i++) {
      const y = (i - (barrels - 1) / 2) * .15;
      parts.push([.22, y, deck + .10, .43, width, .095, 0x89969b], [.42, y, deck + .09, .07, width + .036, .115, signal]);
    }
    if (shape === 'nozzle') for (const y of [-.23, .23]) parts.push([-.24, y, deck + .12, .26, .15, .18, signal]);
  }
  parts.push([-.18, -.247, deck + .015, .18, .035, .065, signal]);
  return [`token_suite_building_${key}`, { parts, height: deck + .36, signal, directional: shape === 'nozzle' }];
}));
export const buildingModel = id => {
  const match = typeof id === 'string' && /^token_suite_building_([1-9]\d*)$/.exec(id);
  return match ? models[Number(match[1]) - 1] ?? null : Object.hasOwn(turretModels, id) ? turretModels[id] : null;
};
export const buildingIcon = id => buildingModel(id) ? `/suite-buildings/${id}.svg` : null;

export function buildingSvg(id) {
  const model = buildingModel(id);
  if (!model) return null;
  const point = ([x, y, z]) => `${(50 + 63 * x - 39 * y).toFixed(1)},${(79 + 16 * x + 22 * y - 57 * z / Math.max(1, model.height)).toFixed(1)}`;
  const tint = (rgb, k) => '#' + [16, 8, 0].map(b => Math.min(255, Math.round(((rgb >> b) & 255) * k)).toString(16).padStart(2, '0')).join('');
  const faces = [];
  for (const [x, y, z, w, d, h, color] of model.parts) {
    const a = x - w / 2, b = x + w / 2, c = y - d / 2, e = y + d / 2, f = z + h;
    faces.push(
      { depth: y, pts: [[a,e,z],[b,e,z],[b,e,f],[a,e,f]], color: tint(color,.72) },
      { depth: y, pts: [[b,c,z],[b,e,z],[b,e,f],[b,c,f]], color: tint(color,.88) },
      { depth: y, pts: [[a,c,f],[b,c,f],[b,e,f],[a,e,f]], color: tint(color,1.22) },
    );
  }
  // Panels face the camera from either side on the board; the icon uses the same front-facing trim.
  for (const [x, y, z, w, d, h, color] of model.parts.filter(p => p[1] < -.12)) {
    const a=x-w/2, b=x+w/2, e=-y+d/2, f=z+h;
    faces.push({ depth: e, pts: [[a,e,z],[b,e,z],[b,e,f],[a,e,f]], color: tint(color,1.04) });
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><ellipse cx="51" cy="84" rx="39" ry="9" fill="#131e25" opacity=".55"/>${faces
    .sort((a,b) => a.depth - b.depth)
    .map(({ pts, color }) => `<polygon points="${pts.map(point).join(' ')}" fill="${color}" stroke="#1b252b" stroke-width=".85" stroke-linejoin="round"/>`).join('')}</svg>`;
}
