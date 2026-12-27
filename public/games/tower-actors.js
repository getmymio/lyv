// Dead Air Tower • broadcast sprites. Art pixels are local to a 44 × 52 frame.
// Each apartment keeps one ten-frame strip. A new order replaces its old strip.
const W = 44, H = 52, FRAMES = 10;
const tenants = new Map();
const street = new Map();

// Ink, dusk, midtone, lamplight and hot edge. Dark colours pick up the violet sky.
const dye = row => row.split(' ').map(value => {
  const rgb = Number.parseInt(value, 16);
  return (0xff000000 | ((rgb & 255) << 16) | (rgb & 0xff00) | (rgb >>> 16)) >>> 0;
});
const coats = [
  '21182a 8b3928 d76a24 ffae36 ffed92', '151529 205269 148990 24cebc beffda',
  '20152e 7d2241 d34448 f97855 ffc980', '151732 353e87 557bdd 84c5fe e4faff',
  '1b1633 543267 985192 dc87b3 ffdfc2', '121831 3f5368 8c9eab d5d8cc fff4c8',
  '191831 314844 548255 9db963 edec8b',
].map(dye);
const skin = [
  '2d1926 994439 cb7150 ed9961 ffda99', '281526 683044 97503f ca774c f1b077',
  '211628 552642 7b3e44 a96248 e9955c', '2e1826 a34b46 e28a6d ffb48a ffe1b4',
].map(dye);
const hair = [
  '110f21 201832 3d2d41 6b4c51 c5876b', '281321 613031 ab5034 e4843f ffd076',
  '121727 2c2746 454969 717a90 b1cad1', '23162c 935332 d39443 f9cf72 fff0a7',
].map(dye);
const denim = dye('101225 1f233b 353a59 55597a 84a8c2');
const iron = dye('12152c 343753 566389 95b1c1 e5f9ef');
const fever = dye('231123 572639 716758 9dba88 d7ebaa');
const rag = dye('130e21 45162b 6b2540 a63347 e4514b');
const ash = dye('160d20 421931 6d253c 943243 d75d50');
const spark = dye('ff3d37 ffa45b fff9d7 3ccccb 8cfff5');
const night = dye('080d1c 1b2035 382336 94454b ff5746');
const mist = dye('1a1d2f 2d2b40 4a3449 b55553 ff7050');

// Maps face right. Uppercase catches light. The eye, radio and work lights
// deliberately bypass the material ramps so they still read in tiny rooms.
const face = [
  '..hhsssssss', '.hhsSSSFFFFF', 'hhhsSSSFFFFF', 'hhhsSSSSFFFF',
  'hhhssShhhSSS', 'hhsSsssIWISS', 'hhsFsSSIIISF', 'hhssSSSSSSFFF',
  '.hhsSSSSSSss', '..hsSSSSsIII', '...ssSSSSSSF', '...dssSSSSS',
];
const turned = [
  '.hddssSSSSF', 'hhssSSsSSSSF', 'hhssSSSsSSSS', 'hhhssSSSSssSS',
  'hhhsdsIIIIIII', 'hhssdIIIRRRR', 'hhdssIIIRWWR', 'hdsssSSSSIISF',
  '.ddssSsIIIs', '..dssIIWWWII', '...dsIIIRRI', '...ddRIRR',
];
const cuts = [
  [0, 0, ['....HHHHHHLL', '..HHHLLLLHLLL', '.HHHLLHHHHHHHH', 'hHHLHHHhhHHHH',
    'hHHHHhhhhhhH', 'hHhhhhh', 'hhh.h']],
  [-2, 0, ['...HHH..HHHH', '..HLLHHHLLHHLH', '.HLHHHLLHHHHHHL', 'HHHHHHHHHhHhHHH',
    'hHHHHHhHHhhh.hh', 'hHHHhhh', '.hhhhhh', '..hhhh', '...hh']],
  [-1, 0, ['....CCCCCCAA', '..CCCCCCCAAAC', '.CCCCCCCAAAAC', 'cCCCCCCCCCCCC',
    'cCCAAAAAAAAAAAAA', '.cccccIIIIII', '.hhhhh']],
  [-2, 0, ['.....LLLLLLLL', '...LLLHHHHHHLL', '..LHHHHHHHHHHL', '.LHHHHHhhHHHHH',
    'LHHHHHhh.hhHHH', 'HHHHHHh...h.HH', 'HHHHHh', 'HHHHHh', 'hHHHhh', '.HHHh', '.hHHh', '..hh']],
  [0, 0, ['...AAAAAAA', '..AAAABBAAA', '.AAAABBBBAAA', '.CCCCCBBCCCC',
    'CCCCCIIWWWIIAA', 'cCCCCIIWWWIIC', 'cccccIIIIII']],
  [-1, 0, ['....HHHLL..LLL', '..HLLLLHHHLHH', '.HHHHHHHHHHHH', 'hHHHHHhhhhhh',
    'hHhhhHHHHhh', 'hhhhhHhh', 'hhhhhh']],
];
const ponytail = [
  '...AHH', '..AHHHH', '.LHHHHH', 'LHHHhh', 'LHHhh', 'HHhh',
  'HHhh', 'Hhh', 'Hhh', 'hh', 'h',
];
const jacket = [
  '..ccccCCCCCCC', '.cCCCCAAAACCAA', 'cCCCccCCCAAACBA', 'CCCcccCCcCCCCAC',
  'CCcccCCCcBCCcAC', 'cccccCCccBCCcAC', 'cccccCCCcBCCcAC', 'ccccccCCcBCCCCA',
  'ccccccCCcBCCcAC', 'cccccCCccBCCCCA', 'ccccCCcccBCCcAC', 'ccccccccccBCCCA',
  'ccccCCCCccBCCCA', 'cccCCCCCccBCCCC', 'cccccIIIIIIGGII', '.cIIImMMMMIGGII',
];
const kit = [
  '.MMMMMMMM', 'MMmmmmmmm', 'MmDDDDDmm', 'MmAAAAAmm', 'Mmcccccmm',
  'mmDDDDDmm', 'mMMmmmmmm', 'mMmmmmmmm', 'mmDDDmmDD', 'mmDDDmmDD', '.mmmmm',
];
const shoe = ['mmDDD', 'mDDmmM', 'mDDDDmmMM', 'IIIIIIIIII'];
const battery = [
  '.MMMMMM', 'MmIIIIIm', 'mIqqqqIm', 'mIQQQQIm', 'mIqqqqIm',
  'mIQQQQIm', 'mIIIIIIm', 'mMmIIImm', 'mMMmImMm', 'ImmmmmmI',
];
const medkit = [
  '....MMMMM', '...Mm...mM', '.QQQQQQQQQQQ', 'qqqqqWWWqqqqq',
  'qqqqqWWWqqqqq', 'qqqWWWWWWWqqq', 'qqqWWWWWWWqqq', 'qqqqqWWWqqqqq',
  'qqqqqWWWqqqqq', 'mmmmmmmmmmmmm', 'IIIIIIIIIIIII',
];

const pixels = new Uint32Array(W * H);
function paint(out, id, job, wounded, f, crowd) {
  pixels.fill(0);
  const sick = crowd || job === 'claw' || job === 'howl' || job === 'jam';
  const jacketInk = sick ? rag : coats[(id * 3 + Math.floor(id / 5)) % coats.length];
  const skinInk = sick ? fever : skin[(id * 3 + Math.floor(id / 7)) % skin.length];
  const hairInk = sick ? ash : hair[Math.floor((id * 13) / 5) % hair.length];
  const ink = {
    I: denim[0], D: denim[1], m: iron[1], M: iron[3], W: spark[2], G: spark[1], R: spark[0],
    q: sick ? rag[3] : spark[3], Q: sick ? spark[0] : spark[4],
    c: jacketInk[1], C: jacketInk[2], A: jacketInk[3], B: jacketInk[4],
    d: skinInk[1], s: skinInk[2], S: skinInk[3], F: skinInk[4],
    h: hairInk[1], H: hairInk[2], L: hairInk[3],
  };
  const dot = (x, y, color) => { if (x >= -22 && x < 22) pixels[y * W + x + 22] = color; };
  const stamp = (x, y, map) => {
    for (let r = 0; r < map.length; r++) {
      const row = map[r];
      for (let c = 0; c < row.length; c++) {
        if (row[c] !== '.') dot(x + c, y + r, ink[row[c]]);
      }
    }
  };
  // A bevel on the upper edge keeps articulated sleeves and knees readable.
  function bone(x, y, endX, endY, w, color, back = false) {
    const dx = endX - x, dy = endY - y, n = Math.max(Math.abs(dx), Math.abs(dy), 1);
    const vertical = Math.abs(dy) >= Math.abs(dx);
    for (let i = 0; i <= n; i++) {
      const u = x + Math.round(dx * i / n), v = y + Math.round(dy * i / n);
      for (let j = 0; j < w; j++) {
        const a = j - (w >> 1);
        const t = vertical ? j : w - j - 1;
        const tone = t === w - 1 ? 3 : t < w / 3 ? 1 : 2;
        dot(u + (vertical ? a : 0), v + (vertical ? 0 : a), color[back ? tone - 1 : tone]);
      }
    }
  }

  const reach = [0, 0, 1, 2, 3, 3, 2, 1, 1, 0][f];
  const swing = [0, 0, -1, -2, -1, 3, 4, 3, 2, 1][f];
  const hammer = job === 'board' || job === 'cover';
  const kneel = job === 'search' || job === 'heal';
  const lean = job === 'claw' || hammer ? swing : reach - 1;
  const x = -3 + (job === 'howl' ? -lean : lean);
  const slump = crowd ? 6 + id % 4 : kneel ? 8 : sick && job !== 'howl' ? 3 : wounded ? 2 : 0;
  const y = 17 + slump + (hammer ? Math.round(swing / 2) : reach >> 1);
  const headX = x - 4 + (sick || kneel ? 3 : 0);
  const headY = y - 15 + (kneel || job === 'claw' ? 2 : 0) + (kneel && f >= 6 ? 1 : 0);
  const style = (id + Math.floor(id / 8)) % cuts.length;

  // Foot positions stay fixed through the entire cycle, even during a lunge.
  for (const far of [true, false]) {
    const hipX = x + (far ? 4 : -3);
    const toeX = far ? 5 : -9;
    const kneeX = toeX + (kneel ? 7 : 2) + (lean >> 1);
    const kneeY = kneel ? (far ? 36 : 47) : 40 + (slump >> 1);
    bone(hipX, y + 13, kneeX, kneeY, 7, denim, far);
    bone(kneeX, kneeY - 1, toeX, 49, 5, denim, far);
    if (!far) stamp(kneeX - 3, kneeY - 2, ['mMMMM', 'mDDDD', 'DDDD']);
    stamp(toeX - 3, 48, shoe);
  }

  // Far arm carries the weight. The near hand performs the action.
  const shoulderX = x - 4, shoulderY = y + 3;
  const shoulder = x + 4;
  const farX = job === 'howl' ? 11 : 14;
  const farY = crowd && id % 3 === 2 ? 11 - reach : sick ? 25 - reach * 2 : kneel ? 38 : hammer ? 29 : 27;
  bone(shoulder, shoulderY, shoulder + 4, y + 10, 6, jacketInk, true);
  bone(shoulder + 4, y + 10, farX, farY, 4, sick ? skinInk : jacketInk, true);
  stamp(farX - 1, farY - 2, sick ? ['ssSSFF', 'sSSS..F', 'sS.SSS', 'sS...S'] : ['sssS', 'ssSFS', 'sSSSS', '.sss']);
  stamp(x - 12, y + 2, kit);
  stamp(x - 7, y, jacket);
  if (sick) {
    stamp(x - 7, y + 4, ['.dd....Rd', 'dd..d..RR', '..d.RR.R', '..R..d.R', '.....d']);
    stamp(x - 7, y + 15, ['cc.cc..c', 'c..c...c', '...c']);
  }
  stamp(headX, headY + 4, sick ? turned : face);
  const [dx, dy, hairMap] = cuts[style];
  if (style === 3) stamp(headX - 7, headY + 4 + (f < 5 ? 0 : 1), ponytail);
  stamp(headX + dx, headY + dy, hairMap);
  if (sick) {
    stamp(headX + 5, headY + 13, ['dIWWW', 'dIRRI', 'dIRI', '.dR']);
    stamp(headX + 6, headY + 8, ['IIIIIII', 'IIRRRRI', 'IIWWRR', '.SSIII']);
    stamp(headX - 1, headY + 4, ['.dd', 'Rd.h', 'd..h', '...R']);
    if (job === 'howl' && reach > 0) {
      stamp(headX + 5, headY + 15, ['dIIIRR', 'dIIIRR', 'sIIWWWI']);
      for (let i = 0; i < reach; i++) {
        stamp(headX + 15 + 3 * i, headY + 9 - i, ['R', '.R', '..R', '..R', '.R', 'R']);
      }
    }
  } else {
    if (wounded) stamp(headX + 5, headY + 6, ['WWWWWWW', 'MMMRRMM', '...R']);
    if (id % 5 === 3) stamp(headX + 6, headY + 11, ['hhHhh', 'hHHHHh', 'hhHHHH', '.hhhHh']);
    if (id % 5 === 1) stamp(headX + 3, headY + 8, ['IIIIIIIIII', '....IQqIqI', '....IqqIqI', '.....IIIII']);
  }
  stamp(x - 6, y - 1, ['..cccccccccc', '.ACCCCCCCCCC', 'CBBAAAAAAAC', 'cCccCCCCCC']);

  function arm(elbowX, elbowY, handX, handY) {
    bone(shoulderX, shoulderY, elbowX, elbowY, 7, jacketInk);
    stamp(shoulderX - 3, shoulderY - 2, ['.ABBBB', 'CAAACA', 'cCCCcCA', 'cCCccCA', 'ccCCcC']);
    bone(elbowX, elbowY, handX, handY, 5, sick ? skinInk : jacketInk);
    stamp(elbowX - 2, elbowY - 2, ['cAAA', 'ccCCC', 'ccCC', 'cCc']);
    stamp(handX - 2, handY - 2, ['.sSS', 'sSSFF', 'sSSSS', 'dsss', '.dd']);
  }

  if (hammer) {
    // A claw hammer traces an arc, holds contact on 5–6, then kicks back.
    const u = [7, 7, 6, 5, 8, 10, 11, 9, 8, 7][f];
    const v = [22, 20, 16, 12, 14, 24, 25, 24, 24, 23][f];
    const tipX = [12, 11, 8, 5, 13, 17, 17, 16, 14, 13][f];
    const tipY = [15, 12, 7, 3, 7, 22, 22, 20, 18, 16][f];
    bone(u - 1, v + 2, tipX, tipY, 3, hair[1]);
    stamp(tipX - 4, tipY - 2, ['.MMMMMMMM', 'MmMMMmMMM', 'm.mmIIIMM', '....m..mm']);
    arm(x + 1, y + 10 - Math.max(0, 24 - v), u, v);
    if (job === 'cover') stamp(shoulderX - 4, shoulderY, ['QQQQQQQ', 'QqqWqqQ', 'QqWWWqQ', '.QqWqQ', '..QQQ']);
    if (f === 5 || f === 6) stamp(15, 15, ['W....G', '.G..W', '...W', '.....G', '...G', '......W']);
  } else if (kneel) {
    if (job === 'heal') {
      stamp(7, 41, medkit);
      const bandageY = 40 - 3 * reach - (f > 6 ? 2 : 0);
      stamp(8, bandageY - 4, ['.WWWW', 'WMMWWM', 'WMMWWM', '.WWWMM', '..MM.W', '.....W']);
      arm(x - 2, y + 11, 8, bandageY);
      if (f >= 3 && f < 7) stamp(14, 31 - f, ['..Q', '..Q', 'QQWQQ', '..Q', '..Q']);
    } else {
      const lampY = 33 + reach;
      stamp(6, lampY - 2, ['.....MMWW', 'MMMMMmmWW', 'IIIIIImWW', 'IIIIIImWW', '.....mmWW']);
      stamp(16, lampY - 2 + (f >= 6 ? 1 : -1), ['..G', 'G...G', '.WWGG', 'G...G', '..G']);
      stamp(15 + (f % 4), 46 - (f % 3), ['.G', 'GWG', '.G']);
      arm(x - 2, y + 12, 7, lampY);
    }
  } else if (job === 'power' || job === 'jam') {
    const radioY = 22 + (slump >> 1);
    bone(15, radioY, 15, radioY - 9, 1, iron);
    stamp(9, radioY, battery);
    if (f < 7) {
      stamp(14, radioY - 10, ['QQQ', '.Q']);
      stamp(18, radioY - 13, ['Q', '.Q', '..Q', '..Q', '.Q', 'Q']);
    }
    const crankX = [7, 9, 10, 10, 9, 7, 5, 4, 4, 5][f];
    const crankY = radioY + [3, 4, 6, 8, 10, 11, 10, 8, 6, 4][f];
    bone(11, radioY + 7, crankX, crankY, 2, iron);
    arm(x - 1, y + 11, crankX, crankY);
  } else if (crowd) {
    const raised = id % 4 < 2;
    const clawX = -13 + reach, clawY = (raised ? 10 : 20) - reach;
    arm(-8 - id % 5, 18, clawX, clawY);
    stamp(clawX - 6, clawY - 7, [
      '.....F', 'F....F....F', 'F....F....F', '.F...F...F', '..F..F..F...F',
      '..FFFFFFF..F', '...FFFFFF.F', '...FFFFFFF', '....FFFFF',
    ]);
  } else if (job === 'claw') {
    const clawX = [9, 9, 7, 5, 8, 12, 13, 11, 10, 9][f];
    const clawY = [21, 15, 10, 7, 10, 20, 25, 31, 28, 23][f];
    arm(x - 1, y + 5 + swing, clawX, clawY);
    stamp(clawX + 1, clawY - 4, ['.SSSFF', 'SSS...F', 'SSSSFF', 'SSS...F', 'SSSFF', '.SS..F']);
    if (f === 5 || f === 6) stamp(15, clawY - 12, ['R..R', '.R..R', '..R..R', '..R..R', '...R.R', '...R']);
  } else {
    arm(-10, 29, -14 - reach, 23 - 2 * reach);
    stamp(-17 - reach, 18 - 2 * reach, ['F.F..F', 'F.F.F', '.FFFF', '.SSSS']);
  }

  // Outline once after all the overlapping parts have been stamped.
  // On the street only the shape, wet rim and occasional red eye survive.
  const dark = crowd ? (id % 2 ? mist : night) : null;
  const low = dark ? dark[0] : sick ? rag[0] : denim[0];
  const rim = dark ? dark[3] : sick ? rag[4] : jacketInk[4];
  out.set(pixels);
  for (let i = W; i < pixels.length; i++) {
    if (!pixels[i]) continue;
    const top = !pixels[i - W], front = !pixels[i + 1] && i % W !== W - 1;
    if (dark) {
      const eye = pixels[i] === ink.R && (i / W | 0) === headY + 9;
      out[i] = eye && id % 3 === 0 ? dark[4] : top ? dark[2] : dark[0];
    }
    if (top && front) out[i] = rim;
    if (top) out[i - W] = dark ? dark[1] : low;
    if (front) out[i + 1] = low;
    if (!pixels[i - 1] && i % W) out[i - 1] = low;
    if (i + W < pixels.length && !pixels[i + W]) out[i + W] = low;
  }
}

function sprite(cache, id, job, wounded, frame) {
  let entry = cache.get(id);
  if (!entry) {
    const strip = document.createElement('canvas');
    strip.width = W * FRAMES;
    strip.height = H;
    entry = { strip, ctx: strip.getContext('2d'), ready: 0 };
    cache.set(id, entry);
  }
  if (entry.job !== job || entry.wounded !== wounded) {
    entry.ready = 0;
    entry.job = job;
    entry.wounded = wounded;
  }
  if (!(entry.ready & (1 << frame))) {
    const image = entry.ctx.createImageData(W, H);
    const dots = new Uint32Array(image.data.buffer);
    paint(dots, id, job, wounded, frame, cache === street);
    entry.ctx.putImageData(image, frame * W, 0);
    entry.ready |= 1 << frame;
  }
  return entry.strip;
}

// Local origin at the feet, facing right. Both stream layouts use the same clock.
export function drawTenant(ctx, room, time) {
  const id = room.id;
  const f = Math.floor(Math.max(0, time) * (6 + (id % 4) / 2) + id * 3.7) % FRAMES;
  const job = room.infected ? (room.job || 'howl') : (room.job || 'power');
  const strip = sprite(tenants, id, job, room.hp === 1, f);
  const smooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(strip, f * W, 0, W, H, -22, -H, W, H);
  ctx.imageSmoothingEnabled = smooth;
}

export function drawHorde(ctx, width, time) {
  ctx.save();
  const bounds = new Path2D();
  bounds.rect(0, -H, width, H);
  ctx.clip(bounds);
  ctx.imageSmoothingEnabled = false;
  for (let row = 0; row < 2; row++) {
    for (let i = 0, x = 0; x < width + 22; i++, x += 21 + (i * 13) % 11) {
      const id = (i % 7) * 2 + 1 - row;
      const f = Math.floor(Math.max(0, time) * (3 + id % 3) + i * 3.7 + row) % FRAMES;
      const strip = sprite(street, id, 'horde', false, f);
      ctx.save();
      ctx.translate(x + 11 * row + Math.round(Math.sin(i + time)), 0);
      if (i % 3 === row) ctx.scale(-1, 1);
      const h = 44 + ((i * 5 + row * 3) % 9) - row * 8;
      ctx.drawImage(strip, f * W, 0, W, H, -22, -h, W, h);
      ctx.restore();
    }
  }
  ctx.restore();
}
