// Miniatures for the port. +Z faces the promenade, Y is height.
// District details are built once and folded into the board's vertex-colour batches.
const ivory = '#fff5d8', chalk = '#fffefa', sandstone = '#e9bc83', brick = '#bd6046'
const gold = '#ffb728', lemon = '#fff080', bronze = '#bd6728', red = '#f14038', wine = '#98253b'
const navy = '#153253', slate = '#405272', sea = '#11637a', glass = '#40b4c8', shine = '#a1f1ed'
const sides = [-1, 1], tau = Math.PI * 2

// Four pitched faces with a short ridge and painted occlusion under the eaves.
function hip(k, x, y, z, w, h, d, ridge, enamel, shadow) {
  const fl = [x - w/2, y, z + d/2], fr = [x + w/2, y, z + d/2]
  const bl = [x - w/2, y, z - d/2], br = [x + w/2, y, z - d/2]
  const a = [x - ridge/2, y + h, z], b = [x + ridge/2, y + h, z]
  k.box(x, y - 1.1, z, w, 2.25, d, shadow)
  k.tri(fl, fr, b, enamel)
  k.tri(br, bl, a, enamel)
  k.tri(bl, fl, a, shadow)
  k.tri(fr, br, b, shadow)
  if (ridge) {
    k.tri(fl, b, a, enamel)
    k.tri(br, a, b, enamel)
    k.box(x, y + h, z, ridge + 3, 2, 3.5, enamel)
  }
}

function stairs(k, w, z, n, x = 0) {
  for (let i = 0; i < n; i++) {
    k.box(x, n - i, z + i * 4, w + i * 2, (n - i) * 2, 4.2, i % 2 ? '#f3d5ae' : ivory)
  }
}

function awning(k, x, y, z, width, colour, count = 9) {
  const w = width / count
  for (let i = 0; i < count; i++) {
    const u = x + (i + .5) * w - width/2, stripe = i % 2 ? chalk : colour
    k.box(u, y, z, w, 2.1, 14, stripe, .48)
    k.box(u, y - 4.5, z + 6, w, 4, 1.8, stripe)
  }
}

function lighthouse(k) {
  // Granite breakwater, front steps and the keeper's copper-roofed cottage.
  k.cyl(0, 3, 0, 38, 43, 6, '#7f747b')
  for (let i = 1; i < 12; i++) {
    const a = tau * i / 13, r = 32 + (i % 3) * 2
    k.cyl(Math.sin(a) * r, 8, Math.cos(a) * r, 7 + i % 5, 12, 7 + i % 4 * 1.1,
      ['#7c8691', '#a4a4a1', '#636580'][i % 3], 5, .23, i)
  }
  k.cyl(0, 10, 0, 33, 35, 5, sandstone)
  k.cyl(0, 13, 0, 34, 34, 2, ivory)
  stairs(k, 15, 23, 7, -9)
  k.box(25, 21, 6, 27, 18, 32, ivory)
  k.box(25, 20, 22.4, 10, 14, 2, sea)
  k.box(34, 35, -3, 5, 13, 6, brick)
  hip(k, 25, 30, 6, 35, 10, 37, 12, '#24839b', navy)
  const x = -9, z = -5
  k.cyl(x, 16, z, 24, 26, 5, slate, 20)
  for (let i = 0; i < 5; i++) {
    k.cyl(x, 25 + 14*i, z, 20 - 2*i, 22 - 2*i, 14, i % 2 ? chalk : red, 24)
  }
  k.box(x, 26, 16, 12, 16, 3, ivory)
  k.box(x, 25, 18, 8, 14, 1.5, navy)
  for (let i = 0; i < 3; i++) {
    const dz = 12 - 4*i
    k.box(x, 40 + 20*i, dz, 5, 8, 3.4, navy)
    k.box(x, 36 + 20*i, dz + 1, 7, 1.6, 3, sandstone)
  }
  k.cyl(x, 88, z, 19, 12, 6, wine, 20)
  k.cyl(x, 92, z, 20, 20, 3, ivory, 24)
  k.cyl(x, 94, z, 19, 19, 1.5, navy, 24)
  k.cyl(x, 103, z, 9, 10, 17, gold)
  k.cyl(x, 105, z, 10, 10, 9, '#fffcae')
  for (let i = 0; i < 10; i++) {
    const a = tau * i/10
    const u = Math.sin(a), v = Math.cos(a)
    k.cyl(x + u*18, 98, z + v*18, .72, .72, 8, navy, 5)
    k.cyl(x + u*10, 103, z + v*10, 1, 1, 18, navy, 5)
  }
  k.ring(x, 102, z, 18, .95, navy, Math.PI/2)
  k.cyl(x, 112, z, 14, 14, 3, wine, 24)
  k.cyl(x, 118, z, 2, 15, 10, red, 24)
  k.cyl(x, 127, z, .7, 1.4, 10, bronze)
  k.ball(x, 132, z, 2.3, 2.3, 2.3, gold)
}

// Curved greenhouse glazing with ribs on every second seam.
function cupola(k, y, z, radius, height, tints, frame) {
  const point = (i, j, delta = 0) => {
    const theta = tau*i/24, phi = j*Math.PI/12, r = (radius + delta) * Math.cos(phi)
    return [r*Math.sin(theta), y + (height + delta)*Math.sin(phi), z + r*Math.cos(theta)]
  }
  for (let i = 0; i < 24; i++) {
    for (let j = 0; j < 6; j++) {
      const a = point(i, j), b = point(i+1, j), c = point(i+1, j+1), d = point(i, j+1)
      const tint = tints[(i + (j === 3 ? 1 : 0)) % tints.length]
      k.tri(a, b, d, tint)
      if (j < 5) k.tri(b, c, d, tint)
      if (!(i % 2)) k.bar(...point(i,j,.25), ...point(i,j+1,.25), 1.1, frame, 5)
      if (j === 2 || j === 4) k.bar(...a, ...b, .78, frame, 5)
    }
  }
}

function conservatory(k) {
  const jade = '#0e8275', leaf = '#5ba843'
  k.cyl(0, 3, -4, 44, 46, 6, sandstone, 16)
  k.cyl(0, 7, -4, 45, 45, 3, ivory, 16)
  k.cyl(0, 23, -4, 36, 37, 31, jade, 16)
  for (let i = 0; i < 16; i++) {
    const a = tau*i/16
    k.cyl(Math.sin(a)*38, 23, Math.cos(a)*38 - 4, 1.7, 2, 32, ivory, 8)
    k.box(Math.sin(a)*36.5, 24, Math.cos(a)*36.5 - 4, 1.6, 27, 1.6, shine, 0, a)
  }
  k.cyl(0, 39, -4, 42, 40, 4, ivory, 24)
  k.cyl(0, 42, -4, 40, 41, 3, jade, 24)
  cupola(k, 43, -4, 39, 37, ['#24bfa4', '#3fd1ae', '#119d89', '#21ae9d', '#6fe7c9', '#28a69d'], '#fff2b5')
  k.cyl(0, 80, -4, 10, 12, 4, gold, 16)
  k.cyl(0, 85, -4, 7, 8, 7, jade)
  k.cyl(0, 92, -4, 1, 10, 8, gold)
  k.ball(0, 98, -4, 2.7, 3, 2.7, gold)
  stairs(k, 27, 35, 4)
  k.box(0, 17, 32, 19, 19, 5, navy)
  k.box(0, 26, 34, 31, 4, 14, ivory)
  k.box(0, 29, 34, 33, 3, 16, gold)
  hip(k, 0, 33, 34, 34, 7, 17, 14, jade, sea)
  for (const s of sides) {
    k.cyl(s*12, 16, 38, 2, 2.5, 17, ivory)
    k.box(s*5, 17, 35, 7, 14, 1, glass)
    k.cyl(29*s, 6, 28, 9, 7, 12, brick, 8)
    for (let i = 0; i < 7; i++) {
      const a = tau*i/7
      k.cyl(29*s + Math.sin(a)*5, 17 + i%3, 28 + Math.cos(a)*5, 0, 5, 17 + i%4*2,
        i % 2 ? '#86c94c' : leaf, 5, .68*Math.cos(a), 0, -.68*Math.sin(a))
    }
  }
}

// A medallion tilted back slightly so the design stays legible on a steep camera.
function star(k, y, z, radius, tilt) {
  const point = (x, v, n) => [x, y + v*Math.cos(tilt) + n*Math.sin(tilt), z - v*Math.sin(tilt) + n*Math.cos(tilt)]
  const tip = (i, r, n) => {
    const a = i * tau/10, size = r * (i % 2 ? .49 : 1)
    return point(Math.sin(a) * size, Math.cos(a) * size, n)
  }
  for (let i = 0; i < 10; i++) {
    k.tri(tip(i+1, radius, 0), tip(i, radius, 0), point(0, 0, 0), wine)
    k.tri(tip(i+1, radius*.88, 1), tip(i, radius*.88, 1), point(0, 0, radius*.34), i % 2 ? lemon : gold)
  }
}

function cinema(k) {
  k.box(0, 3, 0, 94, 6, 76, bronze)
  k.box(0, 28, -6, 90, 45, 61, '#ad2e41')
  k.box(0, 52, -6, 93, 5, 63, gold)
  k.box(0, 57, -6, 86, 5, 56, wine)
  k.box(0, 25, 25, 63, 38, 3, navy)
  stairs(k, 54, 32, 3)
  for (const s of sides) {
    k.box(s*36, 32, 12, 15, 54, 34, red)
    for (let i = 0; i < 3; i++) {
      const x = s*(41 - 5*i)
      k.box(x, 32 + i*2, 30, 2.5, 51 + i*4, 3, gold)
      k.box(x, 59 + i*4, 12, 3, 4, 38, gold)
    }
    k.box(s*29, 65, -11, 12, 26, 37, bronze)
    k.box(s*21, 76, -11, 11, 41, 36, gold)
    k.box(s*16, 82, -11, 6, 41, 37, lemon)
    for (const x of [6, 17]) {
      k.box(s*x, 16, 27, 9, 18, 2, sea)
      k.box(s*x, 20, 28, 9, 4, 2, glass)
    }
  }
  k.box(0, 78, -11, 28, 54, 34, wine)
  k.box(0, 103, -12, 14, 28, 31, gold)
  k.box(0, 116, -12, 6, 18, 20, lemon)
  star(k, 83, 18, 35, .45)
  // Projecting marquee with a running row of warm bulbs and a scalloped carpet.
  k.box(0, 31, 32, 80, 4, 30, gold)
  k.box(0, 38, 32, 78, 10, 29, ivory)
  k.box(0, 44, 32, 82, 4, 32, red)
  k.box(0, 47, 32, 76, 2, 28, gold)
  for (let i = -5; i <= 5; i++) k.cyl(i*7, 44, 48, 1.45, 1.45, 2, lemon, 8, Math.PI/2)
  k.box(0, 3.9, 38, 20, 1, 21, red, .28)
}

function station(k) {
  const copper = '#218381'
  k.box(0, 4, -4, 96, 8, 67, sandstone)
  k.box(0, 24, -8, 88, 32, 54, brick)
  k.box(0, 26, 19, 85, 22, 2, sea)
  for (let i = -4; i <= 4; i++) {
    k.cyl(i*10, 23, 22, 1.7, 2.2, 30, ivory, 8)
  }
  k.box(0, 40, -5, 93, 6, 63, ivory)
  hip(k, 0, 45, -5, 99, 22, 67, 60, copper, sea)
  // Front ribs of the train shed.
  for (const s of sides) {
    for (let i = 0; i < 3; i++) {
      k.bar(s*(21 + i*12), 45, 28, s*(17 + i*6), 67, -5, 1.2, '#78bdae')
    }
    k.box(40*s, 48, -22, 6, 46, 8, brick)
    k.box(40*s, 72, -22, 8, 4, 10, sandstone)
  }
  stairs(k, 34, 31, 4)
  k.box(0, 48, 14, 33, 80, 36, brick)
  k.box(0, 20, 32, 25, 25, 2, ivory)
  k.box(0, 19, 33, 18, 24, 3, navy)
  k.cyl(0, 31, 33, 9, 9, 3, navy, 16, Math.PI/2)
  for (const s of sides) {
    k.box(s*15, 45, 32, 4, 74, 3, sandstone)
    k.box(s*5, 19, 34, 7, 20, 2, glass)
  }
  k.box(0, 45, 20, 39, 4, 41, ivory)
  k.box(0, 87, 14, 39, 7, 41, ivory)
  hip(k, 0, 92, 14, 41, 23, 43, 0, copper, sea)
  k.cyl(0, 118, 14, 1, 3, 12, gold)
  k.ball(0, 125, 14, 2.5, 2.5, 2.5, gold)
  const tilt = .27, sa = Math.sin(tilt), ca = Math.cos(tilt)
  const dial = (x, y, d) => [x, 65 + ca*y + sa*d, 38 - sa*y + ca*d]
  for (const [r, d, colour] of [[22,0,navy], [20.5,2,gold], [18.5,3,ivory]]) {
    k.cyl(...dial(0, 0, d), r, r, 3.3, colour, 32, Math.PI/2 - tilt)
  }
  for (let i = 0; i < 12; i++) {
    const a = tau*i/12, x = Math.sin(a), y = Math.cos(a)
    k.bar(...dial(14*x, 14*y, 5), ...dial(17*x, 17*y, 5), i % 3 ? .82 : 1.5, navy, 6)
  }
  k.bar(...dial(-9, 5, 6), ...dial(0, 0, 6), 1.8, navy)
  k.bar(...dial(0, 0, 6), ...dial(9, 9, 6), 1.55, navy)
  k.cyl(...dial(0, 0, 7), 2.6, 2.6, 3, red, 12, Math.PI/2 - tilt)
}

// The axle and gondolas have independent pivots. Rotate the wheel around Z
// and translate each cabin to the rim so the doors stay vertical.
export const wheelPivot = [0, 68, 0]
export const cabinRadius = 42, cabinCount = 10

function pier(k) {
  k.box(0, 3, 0, 86, 6, 62, wine)
  k.box(0, 7, 0, 90, 3, 66, ivory)
  k.box(0, 9, 0, 82, 2, 56, '#f6a665')
  stairs(k, 31, 31, 5)
  for (const s of sides) {
    for (const t of sides) {
      k.box(s*26, 11, t*20, 13, 5, 13, red)
      k.bar(s*26, 13, t*20, 0, wheelPivot[1], t*14, 3, wine)
      k.bar(s*28, 13, t*21, 0, wheelPivot[1], t*15, 1.8, gold)
    }
    k.bar(-21, 24, s*19, 21, 24, s*19, 2, red)
    k.box(s*33, 17, 29, 14, 16, 12, red)
    k.box(s*33, 19, 35, 10, 7, 2, navy)
    hip(k, s*33, 25, 29, 19, 8, 18, 0, ivory, gold)
  }
  k.cyl(0, wheelPivot[1], 0, 6, 6, 36, gold, 16, Math.PI/2)
  k.cyl(0, wheelPivot[1], 19, 10, 10, 4, red, 20, Math.PI/2)
  star(k, wheelPivot[1], 21.3, 9.6, 0)
}

export function wheel(k, angle = 0) {
  const y = wheelPivot[1]
  const spoke = (i, r, z) => {
    const a = angle + i * tau/cabinCount
    return [r*Math.cos(a), y + r*Math.sin(a), z]
  }
  for (const s of sides) {
    k.ring(0, y, s*8, cabinRadius, 2.15, red, 0, 0, 0, 40)
    k.ring(0, y, s*8, 34, 1.1, gold, 0, 0, 0, 40)
    for (let i = 0; i < cabinCount; i++) {
      k.bar(0, y, s*7, ...spoke(i, cabinRadius, s*8), 1.1, gold, 6)
      k.bar(...spoke(i, cabinRadius, s*8), ...spoke(i+.5, 34, s*8), 1, ivory, 5)
      k.bar(...spoke(i+.5, 34, s*8), ...spoke(i+1, cabinRadius, s*8), 1, ivory, 5)
    }
  }
  for (let i = 0; i < cabinCount; i++) {
    k.bar(...spoke(i, cabinRadius, -8), ...spoke(i, cabinRadius, 8), 1.35, gold)
  }
}

export function cabin(k, index = 0) {
  const enamel = [red, '#079aa1', '#f55992', gold, '#6651c4'][index % 5]
  k.cyl(0, -2, 0, 3.5, 7.2, 4, enamel, 8)
  k.cyl(0, -4, 0, 7, 7, 1, ivory, 8)
  k.cyl(0, -7, 0, 5.6, 5.6, 6, navy, 8)
  k.cyl(0, -11, 0, 6.4, 4.8, 5, enamel, 8)
  k.box(0, -6, 5.2, 8, 2, 1, shine)
  for (const s of sides) k.box(s*4, -7, 4, 1.3, 6, 2, ivory)
}

function palace(k) {
  const blue = '#509cdd', azure = '#266bb0', ice = '#a8dbfa'
  k.box(0, 3, 0, 96, 6, 71, sandstone)
  stairs(k, 28, 36, 3)
  // Stepped sky terraces with rounded ends and continuous blue glass bands.
  for (let i = 0; i < 5; i++) {
    const x = 30 - i*5.5, z = -6 - i*2, y = 6 + i*18, depth = 58 - i*7, r = 13 - i
    k.box(0, y + 7, z, x*2, 14, depth, blue)
    k.box(0, y + 16, z, x*2 + 5, 4, depth + 4, ivory)
    for (let j = -Math.floor(x/8); j <= Math.floor(x/8); j++) {
      k.box(j*8, y + 7, z + depth/2, 5, 12, 1.5, sea)
      k.box(j*8, y + 10, z + depth/2 + .7, 5, 4, 1.3, shine)
    }
    for (const s of sides) {
      k.box(s*x, y + 7, z, 2*r, 14, depth - 2*r, azure)
      k.box(s*x, y + 16, z, 2*r + 4, 4, depth - 2*r, ivory)
      for (const t of sides) {
        const dz = z + t*(depth/2 - r)
        k.cyl(s*x, y + 7, dz, r, r, 14, blue, 20)
        k.cyl(s*x, y + 16, dz, r+2, r+2, 4, chalk, 20)
        for (let j = 0; j < 6; j++) {
          const a = tau*j/20
          k.box(s*(x + r*Math.sin(a)), y + 8, dz + t*r*Math.cos(a), 1.5, 11, 1.5, ice)
        }
      }
    }
  }
  k.cyl(0, 99, -14, 13, 14, 6, gold, 20)
  cupola(k, 102, -14, 12, 12, [azure, blue, ice], ivory)
  k.cyl(0, 124, -14, .8, 3, 22, gold)
  k.ball(0, 136, -14, 2.3, 2.3, 2.3, gold)
  k.box(0, 14, 24, 19, 17, 3, navy)
  k.box(0, 24, 26, 35, 3, 19, gold)
  k.box(0, 27, 26, 32, 3, 18, ivory)
  for (const s of sides) {
    k.cyl(s*14, 14, 33, 1.5, 2, 17, gold)
    k.cyl(s*29, 10, 27, 5, 4, 8, brick)
    k.cyl(s*29, 22, 27, .8, 6, 20, '#338752')
  }
}

const landmarks = [lighthouse, conservatory, cinema, station, pier, palace]

export function landmark(kit, index) {
  landmarks[index](kit)
}

// The facade colour identifies its district. Each upgrade changes the roofline
// so adjacent deeds are still distinguishable when their colours match.
export function house(k, tier, index, accent) {
  const plaster = ['#ffe4a6', '#fff2c5', '#ffd799', '#ffdcbb', '#ffe0d3', '#e5effc'][index]
  const shutter = ['#9c3039', '#15776b', '#ae531f', '#234b85', '#993b79', '#454c94'][index]
  const side = index % 2 ? 1 : -1
  k.box(0, 2, 0, 85, 4, 66, sandstone)
  k.box(0, 15, -4, 76, 23, 52, plaster)
  k.box(0, 13, 22, 68, 20, 2, navy)
  k.box(side*21, 13, 23.5, 14, 20, 2, shutter)
  k.box(side*21, 16, 25, 9, 10, 1.5, glass)
  k.box(-side*10, 13, 23, 40, 14, 2, sea)
  k.box(-side*10, 17, 24, 40, 5, 2, shine)
  k.box(-side*10, 13, 25, 2, 15, 1, ivory)
  k.box(-side*10, 6, 25, 45, 3, 5, accent)
  stairs(k, 18, 30, 2, side*21)
  awning(k, 0, 22, 29, 77, accent)
  for (const s of sides) {
    for (const z of [-18, 0, 14]) {
      k.box(s*38, 14, z, 2, 13, 9, sea)
      k.box(s*38, 8, z, 4, 2, 12, ivory)
    }
  }
  const top = tier - 1
  for (let i = 0; i < top; i++) {
    const y = 27 + i*17
    const inset = tier === 4 ? 3*i + 2 : 0
    const w = 76 - inset*2, d = 52 - inset*2
    k.box(0, y, -4, w + 8, 3, d + 8, ivory)
    k.box(0, y + 8.5, -4, w, 15, d, plaster)
    for (const s of sides) {
      for (const u of [-1, 1]) {
        k.box(s*w/2, y + 9, -4 + u*d/4, 1, 10, d/4, sea)
        k.box(s*w/2, y + 11, -4 + u*d/4, 2, 4, d/4, glass)
      }
    }
    for (let j = -1; j <= 1; j++) {
      const x = j*w*.31, z = d/2 - 4
      k.box(x, y + 9, z, 10, 12, 2, navy)
      k.box(x, y + 11, z + 1, 9, 5, 2, glass)
      for (const s of sides) k.box(x + s*7, y + 9, z, 3, 11, 2, accent)
      k.box(x, y + 3, z + 2, 17, 2, 6, ivory)
    }
    if (i || tier === 4) {
      k.box(0, y + 2, d/2 + 1, w, 2, 6, ivory)
      k.box(0, y + 6, d/2 + 3, w, 2, 2, shutter)
      for (const s of sides) k.box(s*(w/2 - 1), y + 4, d/2 + 3, 2, 4, 2, shutter)
    }
  }
  const eave = 27 + top*17
  if (tier < 4) {
    const ridge = [54, 32, 63, 40, 25, 52][index]
    k.box(0, eave, -4, 80, 3, 54, ivory)
    hip(k, 0, eave + 3, -4, 85, 17, 56, ridge, accent, accent)
    // Projecting courses of tile and ridge caps catch the sunlight.
    for (const t of [.25, .5, .75]) {
      k.box(0, eave + 3.2 + t*17, 24 - t*28, 84 - (85 - ridge)*t, 1.4, 2, accent, .24)
    }
    for (const s of sides) {
      k.bar(s*42, eave + 3, 24, s*ridge/2, eave + 20, -4, 1.3, accent, 6)
    }
    k.box(side*24, eave + 15, -3, 8, 14, 8, plaster)
    k.box(side*24, eave + 22, -3, 11, 3, 11, shutter)
    k.box(side*24, eave + 23.6, -3, 6, 1, 6, navy)
    // Dormers break the slope of the larger townhouses.
    if (tier > 1) {
      for (const x of (tier === 2 ? [0] : [-16, 16])) {
        k.box(x, eave + 10, 12, 15, 12, 13, ivory)
        k.box(x, eave + 11, 19, 9, 8, 2, sea)
        hip(k, x, eave + 17, 12, 19, 5, 17, 0, accent, shutter)
      }
    }
    return
  }
  // Penthouse with private plunge pool and a finial over the stair bulkhead.
  k.box(0, eave, -4, 68, 5, 47, ivory)
  k.box(0, eave + 3, -4, 63, 2, 42, accent)
  k.box(-side*11, eave + 5, 0, 34, 2, 26, chalk)
  k.box(-side*11, eave + 6, 0, 29, 2, 21, glass)
  k.box(-side*15, eave + 7, 3, 14, .5, 2, shine)
  k.box(side*17, eave + 11, -9, 22, 14, 25, plaster)
  k.box(side*17, eave + 12, 4, 13, 8, 1, sea)
  hip(k, side*17, eave + 19, -9, 26, 8, 28, 5, accent, shutter)
  k.cyl(side*17, eave + 29, -9, 1, 2, 7, gold, 6)
}
