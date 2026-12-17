'use strict';

/* What the letters and names in a map mean, and how they are drawn. All art is made here, in code.

   GROUND      one letter per cell in "ground"
   OBJECTS     one letter per cell in "objects"
   STRUCTURES  larger things, listed by name in "structures" */

const TILE = 16;

const INK = '#1c2a5c';
const COLORS = {
  grass: ['#5fae93', '#6dba97', '#79c29c', '#8acca3'],
  forest: ['#3f8a80', '#4b9787', '#57a28c', '#64ad92'],
  high: ['#79bd9f', '#8bc9a6', '#9ad3ae', '#b1dfba'],
  top: ['#98c9b2', '#abd6b9', '#bde0c3', '#d3ecd0'],
  path: ['#dba894', '#ecc3aa', '#f5d3ba', '#ffe6d0'],
  sand: ['#eebfa6', '#f8d6bd', '#ffe6d0', '#fff3e2'],
  rock: ['#5a5c9e', '#7876b8', '#9a94d0', '#c6bfea'],
  wood: ['#5c3d52', '#80545c', '#a8746a', '#cf9c86'],
  leaf: ['#1f4f63', '#2f6d70', '#43887c', '#63a98a', '#8fcb9c'],
  pine: ['#1b3f5e', '#245768', '#327070', '#4a8c7d', '#6fae90'],
  blossom: ['#8a6db0', '#b48fcb', '#dcb3dc', '#f7cfd9', '#ffe9e2'],
};

/* ---------- Drawing helpers ---------- */

// Repeatable pseudo-random number between 0 and 1.
function hash(x, y = 0, seed = 0) {
  let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed + 1, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1103515245);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

// Smooth noise between 0 and 1.
function noise(x, y, seed = 0) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const ease = (t) => t * t * (3 - 2 * t);
  const tx = ease(x - x0), ty = ease(y - y0);
  const top = hash(x0, y0, seed) * (1 - tx) + hash(x0 + 1, y0, seed) * tx;
  const bottom = hash(x0, y0 + 1, seed) * (1 - tx) + hash(x0 + 1, y0 + 1, seed) * tx;
  return top * (1 - ty) + bottom * ty;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dither = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

// Picks a colour for a value between 0 and 1, with a dithered edge between neighbours.
function ramp(colors, value, x, y, softness = 0.5) {
  const position = Math.max(0, Math.min(0.9999, value)) * (colors.length - 1);
  const step = Math.floor(position);
  const edge = (position - step - 0.5) / softness + 0.5;
  return colors[step + (edge > dither(x, y) ? 1 : 0)];
}

// Calls paint(dot) with a function that fills a rectangle of pixels.
function sprite(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  paint((x, y, color, w = 1, h = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }, ctx);
  return canvas;
}

// Draws a dark line around everything already on the canvas. Leave one empty pixel at the sides.
function outline(ctx, color = INK) {
  const { width, height } = ctx.canvas;
  const { data } = ctx.getImageData(0, 0, width, height);
  const filled = (x, y) => x >= 0 && y >= 0 && x < width && y < height && data[(y * width + x) * 4 + 3] > 200;
  ctx.fillStyle = color;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!filled(x, y) && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) ctx.fillRect(x, y, 1, 1);
    }
  }
}

// A leafy mass made of overlapping balls [x, y, radius], lit from the top left.
function foliage(dot, balls, colors, seed) {
  const size = Math.max(...balls.map(([x, y, r]) => Math.max(x, y) + r)) + 1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let best = null;
      for (const [cx, cy, r] of balls) {
        const dx = (x + 0.5 - cx) / r, dy = (y + 0.5 - cy) / r;
        const height = 1 - dx * dx - dy * dy;
        if (height > 0 && (!best || height * r > best.depth)) best = { depth: height * r, light: 0.42 - dx * 0.28 - dy * 0.42 + height * 0.12 };
      }
      if (!best) continue;
      const leaf = (noise(x / 2.2, y / 1.7, seed) - 0.5) * 0.5;
      dot(x, y, ramp(colors, best.light + leaf, x, y, 0.35));
    }
  }
}

function shadow(dot, cx, cy, rx, ry) {
  for (let y = -ry; y <= ry; y++) {
    const half = Math.round(rx * Math.sqrt(1 - (y / (ry + 0.5)) ** 2));
    dot(cx - half, cy + y, 'rgb(28 42 92 / .22)', half * 2, 1);
  }
}

/* ---------- Ground ---------- */

const GROUND = {
  '.': { kind: 'grass' },
  ',': { kind: 'forest' },
  1: { kind: 'high' },
  2: { kind: 'top' },
  ':': { kind: 'path' },
  s: { kind: 'sand' },
  '~': { kind: 'water', solid: true },
  '=': { kind: 'water', tile: 'planksAcross' }, // Bridge or dock, walked left and right.
  H: { kind: 'water', tile: 'planksDown' }, // The same, walked up and down.
  '#': { kind: 'rock', solid: true },
  S: { kind: 'rock', tile: 'stairs' },
};

const GROUND_TILES = {
  planksAcross: sprite(16, 16, (dot) => {
    for (let x = 0; x < 16; x += 4) {
      dot(x, 0, COLORS.wood[2], 4, 16);
      dot(x, 0, COLORS.wood[3], 1, 16);
      dot(x + 3, 0, COLORS.wood[0], 1, 16);
      dot(x + 1 + (x / 4) % 2, 4 + x / 2, COLORS.wood[1], 1, 3);
    }
  }),
  planksDown: sprite(16, 16, (dot) => {
    for (let y = 0; y < 16; y += 4) {
      dot(0, y, COLORS.wood[2], 16, 4);
      dot(0, y, COLORS.wood[3], 16, 1);
      dot(0, y + 3, COLORS.wood[0], 16, 1);
      dot(4 + y / 2, y + 1 + (y / 4) % 2, COLORS.wood[1], 3, 1);
    }
  }),
  stairs: sprite(16, 16, (dot) => {
    for (let y = 0; y < 16; y += 4) {
      dot(0, y, '#fff3e2', 16, 1);
      dot(0, y + 1, '#e4d3e6', 16, 2);
      dot(0, y + 3, COLORS.rock[1], 16, 1);
    }
  }),
};

const rgb = (color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));

/* Paints the whole ground of a map once. Edges between kinds are worked out per pixel, so paths and
   shores look natural without corner tiles. Water is left see-through: drawWater() shows below it. */
function paintGround(map) {
  const { width, height } = map;
  const canvas = document.createElement('canvas');
  canvas.width = width * TILE;
  canvas.height = height * TILE;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(canvas.width, canvas.height);
  const pixels = image.data;
  const cell = (x, y) => map.ground[Math.max(0, Math.min(height - 1, y))][Math.max(0, Math.min(width - 1, x))];
  const kindAt = (x, y) => GROUND[cell(x, y)].kind;
  const cache = new Map();
  const isRock = new Uint8Array(canvas.width * canvas.height);
  const toRgb = (color) => cache.get(color) || (cache.set(color, rgb(color)), cache.get(color));

  for (let cy = 0; cy < height; cy++) {
    for (let cx = 0; cx < width; cx++) {
      // Most cells have the same kind all around them: those skip the edge calculation.
      const around = [];
      for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) around.push(kindAt(cx + x, cy + y));
      const uniform = around.every((kind) => kind === around[4]);
      const built = around.map((_, i) => Boolean(GROUND[cell(cx - 1 + i % 3, cy - 1 + Math.floor(i / 3))].tile));
      const soil = (x, y) => (['grass', 'forest', 'high', 'top'].includes(kindAt(x, y)) ? kindAt(x, y) : null);

      for (let py = 0; py < TILE; py++) {
        for (let px = 0; px < TILE; px++) {
          const x = cx * TILE + px, y = cy * TILE + py;
          const fx = (px + 0.5) / TILE - 0.5, fy = (py + 0.5) / TILE - 0.5;
          const sx = fx < 0 ? -1 : 1, sy = fy < 0 ? -1 : 1;
          const ax = Math.abs(fx), ay = Math.abs(fy);
          const wobble = uniform ? 0 : (noise(x / 5, y / 5, 3) - 0.5) * 0.3;
          // How much of each kind there is around this pixel, from 0 to 1.
          const share = (list, value) => (list[4] === value) * (1 - ax) * (1 - ay) + (list[4 + sx] === value) * ax * (1 - ay) +
            (list[4 + sy * 3] === value) * (1 - ax) * ay + (list[4 + sx + sy * 3] === value) * ax * ay;
          const amount = (kind) => (uniform ? +(around[4] === kind) : share(around, kind));

          let color;
          const patch = noise(x / 22, y / 22, 1) * 0.75 + noise(x / 5, y / 4, 2) * 0.25;
          const rock = amount('rock') + wobble * 0.5;
          const water = amount('water') + wobble;
          if (rock > 0.5) {
            isRock[y * canvas.width + x] = 1;
            // Cliff: a light rim at the top, cracks, and darker towards the bottom.
            const above = kindAt(cx, cy - 1) !== 'rock';
            const below = kindAt(cx, cy + 1) !== 'rock';
            const crack = noise(x / 2.6, y / 11, 5);
            const ledge = noise(x / 13, y / 2.5, 6);
            let light = 0.5 + (crack - 0.5) * 0.7 + (ledge - 0.5) * 0.5;
            if (above) light += 0.3 - py / TILE * 0.3;
            if (below) light -= py / TILE * 0.35;
            color = ramp(COLORS.rock, light, x, y, 0.3);
            if (rock < 0.56) color = above && py < 8 ? '#e9e2f7' : INK;
          } else if (water > 0.5) {
            if (water < 0.55) color = '#d9e6fb';
            else if (water < 0.68) color = '#8fb6f2';
            else if (water < 0.84 && (0.84 - water) / 0.16 > dither(x, y)) color = '#6a9cec';
            else continue;
          } else {
            let sand = amount('sand') + amount('water') * (amount('sand') > 0.1 ? 1 : 0) + wobble;
            let path = amount('path') + wobble * 0.8;
            // Paths run up to bridges and stairs, and meet sand without grass in between.
            if (path > 0.1) path += share(built, true);
            if (sand <= 0.5 && path <= 0.5 && sand > 0.15 && path > 0.15 && sand + path > 0.5) sand = path = 1;
            if (path > sand) sand = 0;
            if (sand > 0.5) {
              color = water > 0.4 ? COLORS.sand[0] : ramp(COLORS.sand, 0.15 + patch * 0.8, x, y);
              if (hash(x, y, 8) > 0.988) color = COLORS.sand[0];
            } else if (path > 0.5) {
              color = path < 0.58 ? COLORS.path[0] : ramp(COLORS.path, 0.1 + patch * 0.85, x, y);
              if (hash(x >> 1, y, 9) > 0.985) color = COLORS.path[0];
            } else {
              // The kind of soil under a path, shore or cliff is taken from its neighbours.
              // Looking a little to the side at random blends one soil into the next.
              const blend = soil(Math.round(cx + fx + (hash(x, y, 11) - 0.5) * 1.6), Math.round(cy + fy + (hash(x, y, 12) - 0.5) * 1.6));
              const kind = blend || soil(cx, cy) || soil(cx + sx * (ax > ay), cy + sy * (ax <= ay)) || soil(cx + sx, cy) || soil(cx, cy + sy) || 'grass';
              color = ramp(COLORS[kind], 0.12 + patch * 0.8, x, y, 0.6);
              if (water > 0.42) color = COLORS.leaf[2];
              // Little tufts of grass.
              const tx = x >> 3, ty = y >> 3;
              if (hash(tx, ty, 10) > 0.83) {
                const u = (x & 7) - 2, v = (y & 7) - 2;
                if ((v === 1 && (u === 0 || u === 3)) || (v === 2 && (u === 1 || u === 2))) color = COLORS[kind][0];
                if (v === 0 && (u === 0 || u === 3)) color = COLORS[kind][3];
              }
            }
          }
          const i = (y * canvas.width + x) * 4;
          const [r, g, b] = toRgb(color);
          pixels[i] = r;
          pixels[i + 1] = g;
          pixels[i + 2] = b;
          pixels[i + 3] = 255;
        }
      }
    }
  }
  // Cliffs cast a shadow on what lies below them.
  for (let y = 5; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const at = y * canvas.width + x;
      if (isRock[at] || !isRock[at - canvas.width * 5]) continue;
      pixels[at * 4] *= 0.68;
      pixels[at * 4 + 1] *= 0.74;
      pixels[at * 4 + 2] *= 0.86;
    }
  }
  ctx.putImageData(image, 0, 0);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const { tile } = GROUND[cell(x, y)];
      if (!tile) continue;
      const left = x * TILE, top = y * TILE;
      ctx.drawImage(GROUND_TILES[tile], left, top);
      const bare = (dx, dy) => GROUND[cell(x + dx, y + dy)].kind === 'water' && !GROUND[cell(x + dx, y + dy)].tile;
      ctx.fillStyle = INK;
      if (tile === 'stairs') {
        if (cell(x - 1, y) !== 'S') ctx.fillRect(left, top, 1, TILE);
        if (cell(x + 1, y) !== 'S') ctx.fillRect(left + 15, top, 1, TILE);
        continue;
      }
      // Edges and posts of bridges, with a shadow on the water.
      if (bare(0, -1)) ctx.fillRect(left, top, TILE, 1);
      if (bare(-1, 0)) ctx.fillRect(left, top, 1, TILE);
      if (bare(1, 0)) ctx.fillRect(left + 15, top, 1, TILE);
      if (bare(0, 1)) {
        ctx.fillRect(left, top + 15, TILE, 2);
        ctx.fillRect(left + 2, top + 15, 3, 6);
        ctx.fillStyle = COLORS.wood[1];
        ctx.fillRect(left + 3, top + 14, 1, 5);
        ctx.fillStyle = 'rgb(28 42 92 / .3)';
        ctx.fillRect(left, top + 17, TILE, 4);
      }
    }
  }
  return canvas;
}

// One 64 by 64 pixel piece of water, in eight frames that loop.
const WATER_FRAMES = Array.from({ length: 8 }, (_, frame) => sprite(64, 64, (dot) => {
  const turn = Math.PI * 2, phase = frame / 8 * turn;
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const u = x / 64 * turn, v = y / 64 * turn;
      const wave = Math.sin(u * 2 + Math.sin(v * 3 + phase) * 1.3) + Math.sin(v * 6 + Math.sin(u + phase) * 2) + Math.sin(u * 3 - v * 2 + phase) * 0.6;
      let color = wave > 0.2 && wave / 3 > dither(x, y) ? '#5a8de4' : '#4a7fdc';
      if (wave < -1.5) color = '#3f74d4';
      if (wave > 2.02 && y % 2 === 0) color = '#a9c3f5';
      if (wave > 2.4 && y % 2 === 0) color = '#fff0e2';
      dot(x, y, color);
    }
  }
}));

/* ---------- Objects ---------- */

// Sways from side to side: each frame leans the tips by one pixel.
const swaying = (width, height, paint) => [0, 1, 0, -1].map((lean) => sprite(width, height, (dot, ctx) => paint(dot, lean, ctx)));

function tree(colors, balls, seed) {
  return sprite(34, 46, (dot, ctx) => {
    for (let y = 30; y < 43; y++) {
      const flare = y > 40 ? 1 : 0;
      dot(14 - flare, y, COLORS.wood[1], 6 + flare * 2);
      dot(15, y, COLORS.wood[2], 2);
      dot(19 + flare, y, COLORS.wood[0]);
    }
    foliage(dot, balls, colors, seed);
    outline(ctx);
  });
}

const ROUND = [[17, 12, 10], [10, 19, 8.5], [24, 19, 8.5], [17, 23, 10]];
const TALL = [[17, 10, 8.5], [12, 18, 9], [22, 18, 9], [17, 25, 9.5]];
const WIDE = [[12, 15, 9], [22, 14, 9], [9, 22, 7], [25, 22, 7], [17, 23, 9]];

function pine(seed) {
  return sprite(30, 46, (dot, ctx) => {
    dot(13, 37, COLORS.wood[1], 4, 6);
    dot(16, 37, COLORS.wood[0], 1, 6);
    for (const [top, bottom, half] of [[21, 39, 13], [12, 29, 11], [2, 18, 8]]) {
      for (let y = top; y <= bottom; y++) {
        const t = (y - top) / (bottom - top);
        const reach = half * t + 1;
        for (let x = -Math.ceil(reach); x <= Math.ceil(reach); x++) {
          const ragged = y === bottom ? hash(x >> 1, top, seed) * 4 : 0;
          if (Math.abs(x) > reach - (hash(x, y >> 1, seed) > 0.6 ? 1 : 0) || ragged > 2) continue;
          const light = 0.72 - t * 0.45 - x / half * 0.28 + (noise((x + 20) / 1.6, y / 2.4, seed) - 0.5) * 0.4;
          dot(15 + x, y, ramp(COLORS.pine, light, x + 20, y, 0.35));
        }
      }
    }
    outline(ctx);
  });
}

const FLOWER_COLORS = [['#fff3e2', '#ffd27a'], ['#f7a8a0', '#fff3e2'], ['#c9b6f2', '#ffe9a8'], ['#a5c4f7', '#fff3e2']];

function flowers(seed) {
  return swaying(16, 16, (dot, lean) => {
    for (let i = 0; i < 3; i++) {
      const x = 2 + Math.floor(hash(i, seed, 20) * 4) + i * 4, y = 4 + Math.floor(hash(i, seed, 21) * 7);
      const [petal, heart] = FLOWER_COLORS[Math.floor(hash(i >> 1, seed, 22) * 4)];
      dot(x + 1, y + 3, COLORS.leaf[2], 1, 3);
      dot(x + 2, y + 4, COLORS.leaf[3]);
      dot(x + 1 + lean, y, petal, 1, 3);
      dot(x + lean, y + 1, petal, 3, 1);
      dot(x + 1 + lean, y + 1, heart);
    }
  });
}

function tallGrass(seed) {
  return swaying(18, 18, (dot, lean) => {
    for (const [row, shades] of [[0, [1, 2]], [1, [1, 3]], [2, [2, 4]]]) {
      for (let i = 0; i < 8; i++) {
        const x = 1 + i * 2 + hash(i, seed, 30 + row) * 1.5, tall = 6 + Math.floor(hash(i, seed, 40 + row) * 4);
        const base = 10 + row * 3;
        for (let k = 0; k < tall; k++) {
          const bend = k > tall * 0.6 ? lean : 0;
          dot(x + bend, base + 1 - k, COLORS.leaf[k > tall - 3 ? shades[1] : shades[0]]);
        }
      }
    }
  });
}

/* solid: blocks the way. flat: lies on the ground, below characters.
   frames: pictures, one list per variant. They stand on the bottom middle of their cell. */
const OBJECTS = {
  T: { solid: true, shade: 12, frames: [[tree(COLORS.leaf, ROUND, 1)], [tree(COLORS.leaf, TALL, 2)], [tree(COLORS.leaf, WIDE, 3)]] },
  B: { solid: true, shade: 12, frames: [[tree(COLORS.blossom, ROUND, 4)], [tree(COLORS.blossom, WIDE, 5)]] },
  P: { solid: true, shade: 11, frames: [[pine(1)], [pine(2)], [pine(3)]] },
  b: {
    solid: true, shade: 7,
    frames: [6, 7].map((seed) => [sprite(20, 17, (dot, ctx) => {
      foliage(dot, [[6, 9, 5], [13, 9, 5.5], [10, 7, 5.5]], COLORS.leaf, seed);
      if (seed === 7) for (const [x, y] of [[6, 8], [11, 5], [14, 10], [9, 11]]) dot(x, y, '#f58f7c', 2, 2);
      outline(ctx);
    })]),
  },
  r: {
    solid: true, shade: 7,
    frames: [0, 1].map((kind) => [sprite(18, 15, (dot, ctx) => {
      foliage(dot, kind ? [[7, 7, 5.5], [12, 10, 5]] : [[7, 9, 5.5], [11, 8, 6], [5, 12, 4]], COLORS.rock, 12 + kind);
      ctx.clearRect(0, 13, 18, 2);
      outline(ctx);
    })]),
  },
  F: {
    solid: true,
    frames: [[sprite(16, 15, (dot) => {
      for (const y of [4, 9]) {
        dot(0, y, '#fff3e2', 16, 2);
        dot(0, y + 2, '#b9a5c4', 16, 1);
      }
      for (const x of [2, 10]) {
        dot(x - 1, 1, INK, 5, 14);
        dot(x, 2, '#fff3e2', 3, 12);
        dot(x + 2, 2, '#d8c5d6', 1, 12);
      }
    })]],
  },
  // The side of a fence, seen from its end.
  I: {
    solid: true,
    frames: [[sprite(16, 18, (dot) => {
      dot(5, 0, INK, 6, 18);
      dot(6, 0, '#fff3e2', 4, 18);
      dot(9, 0, '#d8c5d6', 1, 18);
      for (const y of [5, 13]) dot(6, y, '#b9a5c4', 4, 1);
    })]],
  },
  o: {
    solid: true, shade: 7,
    frames: [[sprite(16, 13, (dot, ctx) => {
      dot(2, 5, COLORS.wood[1], 12, 6);
      dot(3, 11, COLORS.wood[0], 10, 1);
      dot(3, 2, COLORS.wood[3], 10, 6);
      dot(2, 3, COLORS.wood[3], 12, 4);
      dot(5, 4, COLORS.wood[2], 6, 2);
      dot(7, 4, COLORS.wood[1], 2, 1);
      outline(ctx);
    })]],
  },
  w: { frames: [tallGrass(1), tallGrass(2), tallGrass(3)] },
  '*': { flat: true, frames: [1, 2, 3, 4, 5, 6].map(flowers) },
  m: {
    flat: true,
    frames: ['#f58f7c', '#c9b6f2'].map((cap) => [sprite(16, 16, (dot) => {
      for (const [x, y] of [[3, 7], [9, 4]]) {
        dot(x + 1, y + 3, '#fff3e2', 2, 3);
        dot(x - 1, y + 1, INK, 6, 2);
        dot(x, y, INK, 4, 1);
        dot(x, y + 1, cap, 4, 2);
        dot(x + 1, y + 1, '#fff3e2');
      }
    })]),
  },
  l: {
    frames: [swaying(16, 20, (dot, lean) => {
      for (const [x, tall] of [[3, 12], [7, 16], [11, 13]]) {
        for (let k = 0; k < tall; k++) dot(x + (k > tall / 2 ? lean : 0), 19 - k, COLORS.leaf[k % 5 ? 2 : 3]);
        dot(x - 1 + lean, 18 - tall, COLORS.wood[1], 2, 4);
      }
    })],
  },
  // On water.
  L: {
    solid: true, flat: true,
    frames: [0, 1].map((bloom) => [sprite(16, 16, (dot, ctx) => {
      foliage(dot, [[6, 8, 4.5]], COLORS.leaf.slice(2), 9);
      ctx.clearRect(7, 7, 4, 1);
      if (bloom) {
        dot(10, 9, '#f7cfd9', 4, 2);
        dot(11, 8, '#fff3e2', 2, 2);
      }
    })]),
  },
};

/* ---------- Structures ---------- */

const ROOFS = {
  blue: ['#1a41a0', '#2b5fc4', '#4a7fdc', '#7ba6ee'],
  coral: ['#a64f68', '#d46a70', '#f08b7e', '#ffb7a0'],
  violet: ['#5a4a96', '#7a68b8', '#9c8ad4', '#c6b8ee'],
};

function house(roof) {
  const colors = ROOFS[roof];
  return sprite(84, 82, (dot, ctx) => {
    // Walls.
    for (let y = 46; y < 80; y++) for (let x = 6; x < 78; x++) dot(x, y, y < 51 ? '#cdb4c8' : ramp(['#e3c8c8', '#f6e0d4', '#fff3e2'], 1 - (x - 6) / 110 - hash(x >> 2, y >> 1, 50) * 0.15, x, y));
    dot(6, 76, COLORS.rock[1], 72, 4);
    for (let x = 6; x < 78; x += 8) dot(x, 76, COLORS.rock[2], 6, 2);
    for (const x of [6, 75]) dot(x, 48, COLORS.wood[2], 3, 28);
    // Door.
    dot(34, 55, INK, 16, 25);
    dot(35, 56, COLORS.wood[2], 14, 24);
    for (const x of [39, 44]) dot(x, 56, COLORS.wood[1], 1, 24);
    dot(35, 56, COLORS.wood[3], 14, 1);
    dot(46, 68, '#ffe3a3', 2, 2);
    // Windows, with flower boxes.
    for (const x of [14, 56]) {
      dot(x, 55, INK, 14, 13);
      dot(x + 1, 56, '#ffe3a3', 12, 11);
      dot(x + 2, 57, '#fff3d0', 4, 4);
      dot(x + 6, 56, COLORS.wood[2], 2, 11);
      dot(x + 1, 61, COLORS.wood[2], 12, 1);
      dot(x - 1, 68, COLORS.wood[1], 16, 4);
      for (let i = 0; i < 7; i++) {
        dot(x + i * 2, 66 + i % 2, COLORS.leaf[3], 2, 2);
        dot(x + i * 2, 65 + i % 2, i % 3 ? '#f7a8a0' : '#fff3e2');
      }
    }
    // Roof: rows of shingles.
    for (let y = 8; y < 48; y++) {
      const inset = y < 14 ? 14 - y : 0;
      for (let x = 2 + inset; x < 82 - inset; x++) {
        const row = Math.floor((y - 8) / 5), line = (y - 8) % 5;
        const column = Math.floor((x + (row % 2) * 4) / 8), edge = (x + (row % 2) * 4) % 8;
        let light = 0.62 - row * 0.04 + (hash(column, row, 60) - 0.5) * 0.28 - (x - 42) / 260;
        if (line === 0) light += 0.2;
        dot(x, y, line === 4 || edge === 7 ? colors[line === 4 ? 0 : 1] : ramp(colors, light, x, y, 0.4));
      }
    }
    dot(9, 8, colors[3], 66, 2);
    dot(2, 46, colors[0], 80, 2);
    // Chimney.
    dot(60, 2, COLORS.rock[2], 10, 16);
    dot(66, 2, COLORS.rock[1], 4, 16);
    dot(59, 2, '#e9e2f7', 12, 3);
    dot(62, 3, INK, 6, 1);
    outline(ctx);
  });
}

const signFrame = sprite(18, 20, (dot, ctx) => {
  dot(8, 11, COLORS.wood[1], 3, 8);
  dot(2, 3, COLORS.wood[2], 14, 9);
  dot(2, 3, COLORS.wood[3], 14, 1);
  dot(2, 11, COLORS.wood[1], 14, 1);
  for (const [y, w] of [[6, 10], [8, 7]]) dot(4, y, COLORS.wood[0], w, 1);
  outline(ctx);
});

/* w, h: the cells it blocks. The picture stands on the bottom middle of them.
   smoke: where smoke comes out, from the top left of the picture. */
const STRUCTURES = {
  house: { w: 5, h: 3, shade: 40, variants: { blue: house('blue'), coral: house('coral'), violet: house('violet') }, smoke: [64, 2] },
  sign: { w: 1, h: 1, shade: 5, picture: signFrame },
  well: {
    w: 2, h: 2, shade: 16,
    picture: sprite(36, 44, (dot, ctx) => {
      for (const x of [4, 29]) dot(x, 12, COLORS.wood[1], 3, 20);
      dot(6, 18, COLORS.wood[0], 24, 2);
      dot(17, 20, '#fff3e2', 1, 7);
      for (let y = 26; y < 42; y++) {
        const half = Math.round(14 * Math.sqrt(1 - Math.max(0, (Math.abs(y - 33) - 4) / 8) ** 2));
        for (let x = 18 - half; x < 18 + half; x++) dot(x, y, (y - 26) % 5 === 4 || (x + (y > 35 ? 3 : 0)) % 7 === 0 ? COLORS.rock[1] : ramp(COLORS.rock, 0.95 - (x - 4) / 45, x, y));
      }
      dot(8, 28, INK, 20, 4);
      dot(9, 30, '#4a7fdc', 18, 2);
      for (let y = 2; y < 14; y++) for (let x = 18 - y - 3; x < 18 + y + 3; x++) dot(x, y, ramp(ROOFS.coral, 0.8 - (x - 2) / 55 - (y % 4 === 3 ? 0.4 : 0), x, y));
      outline(ctx);
    }),
  },
  lamp: {
    w: 1, h: 1, shade: 5,
    picture: sprite(12, 34, (dot, ctx) => {
      dot(5, 12, '#2a3a78', 2, 20);
      dot(4, 30, '#2a3a78', 4, 2);
      dot(3, 4, '#ffe3a3', 6, 7);
      dot(4, 5, '#fffbe8', 2, 4);
      dot(2, 2, '#2a3a78', 8, 2);
      dot(3, 11, '#2a3a78', 6, 1);
      outline(ctx);
    }),
  },
  bench: {
    w: 2, h: 1, shade: 14,
    picture: sprite(32, 18, (dot, ctx) => {
      for (const x of [4, 25]) dot(x, 4, COLORS.wood[0], 3, 13);
      dot(2, 3, COLORS.wood[3], 28, 2);
      dot(2, 5, COLORS.wood[2], 28, 2);
      dot(2, 9, COLORS.wood[3], 28, 2);
      dot(2, 11, COLORS.wood[1], 28, 2);
      outline(ctx);
    }),
  },
  telescope: {
    w: 1, h: 1, shade: 6,
    picture: sprite(22, 26, (dot, ctx) => {
      for (let i = 0; i < 10; i++) {
        dot(10 - i / 2, 14 + i, COLORS.wood[1], 2);
        dot(11 + i / 2, 14 + i, COLORS.wood[0], 2);
      }
      for (let i = 0; i < 14; i++) dot(3 + i, 12 - i / 2, i < 4 ? '#ffe3a3' : i % 5 === 4 ? '#12307f' : '#3a70d6', 2, 5);
      outline(ctx);
    }),
  },
  stone: {
    w: 1, h: 1, shade: 7,
    picture: sprite(18, 24, (dot, ctx) => {
      foliage(dot, [[9, 8, 6.5], [9, 14, 7.5]], COLORS.rock, 31);
      ctx.clearRect(0, 21, 18, 3);
      for (const [x, y, w, h] of [[8, 6, 2, 1], [6, 9, 1, 3], [11, 9, 1, 3], [7, 13, 4, 1], [9, 15, 1, 3]]) dot(x, y, '#e9e2f7', w, h);
      outline(ctx);
    }),
  },
  boat: {
    w: 2, h: 1, floats: true,
    picture: sprite(36, 20, (dot, ctx) => {
      for (let y = 5; y < 17; y++) {
        const half = Math.round(16 * Math.sqrt(1 - ((y - 9) / 8.5) ** 2));
        dot(18 - half, y, y < 12 ? '#f08b7e' : '#a64f68', half * 2);
      }
      for (let y = 6; y < 12; y++) {
        const half = Math.round(13 * Math.sqrt(1 - ((y - 8.5) / 4) ** 2));
        dot(18 - half, y, COLORS.wood[1], half * 2);
      }
      for (const x of [12, 21]) dot(x, 5, COLORS.wood[3], 3, 7);
      outline(ctx);
    }),
  },
  basket: {
    w: 2, h: 1, shade: 0,
    picture: sprite(34, 22, (dot, ctx) => {
      for (let y = 8; y < 21; y++) for (let x = 2; x < 32; x++) dot(x, y, ((x >> 2) + (y >> 2)) % 2 ? '#fff3e2' : '#a5c4f7');
      for (let x = 0; x < 10; x++) dot(12 + x, 6 - Math.sin(x / 9 * Math.PI) * 4, COLORS.wood[1], 1, 2);
      dot(11, 8, COLORS.wood[2], 12, 8);
      for (let y = 9; y < 16; y += 2) for (let x = 11; x < 23; x += 4) dot(x + y % 4, y, COLORS.wood[3], 2);
      dot(26, 12, '#f58f7c', 3, 3);
      outline(ctx);
    }),
  },
};
