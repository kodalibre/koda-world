'use strict';

/* Loads a map, moves the characters, and draws. Positions are in game pixels.
   x, y of an entity is the middle of its feet. */

const SPEED = 78; // Game pixels per second.
const STEP_LENGTH = 9; // Distance between two pictures of the walk.
const LOOK_REACH = 14; // How far the player can look at something.
const FEET = { half: 5, height: 7 }; // The part of a character that bumps into things.

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const areaElement = document.getElementById('area');
const helpElement = document.getElementById('help');
const dialogElement = document.getElementById('dialog');
const lookElement = document.getElementById('look');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- Map ---------- */

// Turns the map data into what the game needs: the painted ground, what blocks the way, and what stands where.
function buildScene(id) {
  const data = MAPS[id];
  const map = { ...data, width: data.ground[0].length, height: data.ground.length };
  const solid = new Uint8Array(map.width * map.height);
  const flat = [];
  const standing = [];
  const spots = []; // Places with a text.
  const smoke = [];
  const flowerCells = [];

  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (GROUND[map.ground[y][x]].solid) solid[y * map.width + x] = 1;
      const letter = map.objects[y][x];
      if (letter === ' ') continue;
      const object = OBJECTS[letter];
      if (object.solid) solid[y * map.width + x] = 1;
      if (letter === '*') flowerCells.push([x, y]);
      const frames = object.frames[Math.floor(hash(x, y, 70) * object.frames.length)];
      // Trees are moved by a few pixels, so that they don't stand in straight lines.
      const shift = object.shade > 10 ? Math.round((hash(x, y, 71) - 0.5) * 5) : 0;
      (object.flat ? flat : standing).push({
        x: x * TILE + TILE / 2 + shift, y: (y + 1) * TILE - (object.solid && !object.flat ? 2 : 0), frames, shade: object.shade,
        phase: x * 0.45 + y * 0.3,
      });
    }
  }

  for (const item of map.structures) {
    const type = STRUCTURES[item.type];
    const picture = type.variants ? type.variants[item.variant] : type.picture;
    for (let y = item.y; y < item.y + type.h; y++) for (let x = item.x; x < item.x + type.w; x++) solid[y * map.width + x] = 1;
    const thing = { x: (item.x + type.w / 2) * TILE, y: (item.y + type.h) * TILE - 1, frames: [picture], shade: type.shade, phase: 0, floats: type.floats };
    standing.push(thing);
    if (type.smoke) smoke.push([thing.x - picture.width / 2 + type.smoke[0], thing.y - picture.height + type.smoke[1], thing.y]);
    if (item.text) spots.push({ x: item.x, y: item.y, w: type.w, h: type.h, text: item.text });
  }
  for (const note of map.notes) spots.push({ w: 1, h: 1, ...note });

  return { id, map, solid, flat, standing, spots, smoke, flowerCells, ground: paintGround(map) };
}

function isBlocked(x, y) {
  const { map, solid } = scene;
  const left = Math.floor((x - FEET.half) / TILE), right = Math.floor((x + FEET.half - 0.01) / TILE);
  const top = Math.floor((y - FEET.height) / TILE), bottom = Math.floor((y - 0.01) / TILE);
  if (left < 0 || top < 0 || right >= map.width || bottom >= map.height) return true;
  return Boolean(solid[top * map.width + left] || solid[top * map.width + right] ||
    solid[bottom * map.width + left] || solid[bottom * map.width + right]);
}

/* ---------- Characters ---------- */

// The player is an entity like any other. Characters and creatures can join this list later.
function createEntity(spriteName, x, y, dir) {
  return { sprite: spriteName, x, y, dir, moving: false, walked: 0 };
}

function walk(entity, direction, distance) {
  entity.moving = false;
  if (!direction) return;
  entity.dir = direction;
  const [dx, dy] = DIRECTIONS[direction];
  for (let left = distance; left > 0; left--) {
    const step = Math.min(1, left);
    if (!isBlocked(entity.x + dx * step, entity.y + dy * step)) {
      entity.x += dx * step;
      entity.y += dy * step;
    } else {
      // At the corner of an obstacle, slide around it instead of getting stuck.
      const side = [1, 2, 3, 4, 5, 6, 7].flatMap((far) => [far, -far])
        .find((far) => !isBlocked(entity.x + dx * 2 + dy * far, entity.y + dy * 2 + dx * far));
      if (!side) return;
      const slideX = dy * Math.sign(side) * step, slideY = dx * Math.sign(side) * step;
      if (isBlocked(entity.x + slideX, entity.y + slideY)) return;
      entity.x += slideX;
      entity.y += slideY;
    }
    entity.moving = true;
    entity.walked += step;
  }
}

/* ---------- Areas and texts ---------- */

const cellOf = (entity) => [Math.floor(entity.x / TILE), Math.floor((entity.y - 4) / TILE)];
const contains = (box, x, y) => x >= box.x && y >= box.y && x < box.x + box.w && y < box.y + box.h;

let areaName = null;
let areaTimer = 0;

function updateArea() {
  const area = scene.map.areas.find((box) => contains(box, ...cellOf(player)));
  if (!area || area.name === areaName) return;
  areaName = area.name;
  areaElement.textContent = areaName;
  areaElement.classList.add('shown');
  clearTimeout(areaTimer);
  areaTimer = setTimeout(() => areaElement.classList.remove('shown'), 2600);
}

let spot = null; // What the player could look at now.

function updateSpot() {
  const [dx, dy] = DIRECTIONS[player.dir];
  const ahead = [(player.x + dx * LOOK_REACH) / TILE, (player.y - 4 + dy * LOOK_REACH) / TILE];
  const here = [player.x / TILE, (player.y - 4) / TILE];
  spot = scene.spots.find((box) => contains(box, ...ahead)) || scene.spots.find((box) => contains(box, ...here)) || null;
  lookElement.hidden = !spot && dialogElement.hidden;
}

function closeDialog() {
  dialogElement.hidden = true;
}

input.onLook = () => {
  if (!dialogElement.hidden) {
    closeDialog();
  } else if (spot) {
    dialogElement.textContent = spot.text;
    dialogElement.hidden = false;
    helpElement.classList.add('done');
  }
};

/* ---------- Screen ---------- */

const view = { width: 0, height: 0 };

// One game pixel covers a whole number of screen pixels, also on screens with a scale such as 125%.
function resize() {
  const ratio = devicePixelRatio || 1;
  const width = Math.round(innerWidth * ratio), height = Math.round(innerHeight * ratio);
  const scale = Math.max(1, Math.round(Math.min(width / 184, height / 216)));
  view.width = canvas.width = Math.ceil(width / scale);
  view.height = canvas.height = Math.ceil(height / scale);
  canvas.style.width = `${canvas.width * scale / ratio}px`;
  canvas.style.height = `${canvas.height * scale / ratio}px`;
}

/* ---------- Drawing ---------- */

const CLOUD = sprite(190, 110, (dot) => {
  for (let y = 0; y < 110; y++) {
    for (let x = 0; x < 190; x++) {
      const middle = 1 - Math.hypot((x - 95) / 95, (y - 55) / 55);
      if (middle * 1.3 + (noise(x / 24, y / 18, 90) - 0.5) * 1.1 > 0.25 + dither(x, y) * 0.12) dot(x, y, 'rgb(28 42 92 / .13)');
    }
  }
});

const shadows = new Map();
function shadowPicture(radius) {
  if (!shadows.has(radius)) shadows.set(radius, sprite(radius * 2, 9, (dot) => shadow(dot, radius, 4, radius, 4)));
  return shadows.get(radius);
}

const BUBBLE = sprite(15, 12, (dot, bubble) => {
  dot(2, 1, '#fff3e2', 11, 7);
  dot(1, 2, '#fff3e2', 13, 5);
  dot(6, 8, '#fff3e2', 3, 1);
  dot(7, 9, '#fff3e2');
  for (const x of [4, 7, 10]) dot(x, 4, INK);
  outline(bubble);
});

const WINGS = ['#fff3e2', '#f7a8a0', '#c9b6f2', '#a9c3f5'];

function draw(time) {
  const { map, ground } = scene;
  const worldWidth = map.width * TILE, worldHeight = map.height * TILE;
  const follow = (position, size, world) => (size >= world ? Math.round((world - size) / 2) : Math.max(0, Math.min(world - size, Math.round(position - size / 2))));
  const left = follow(Math.round(player.x), view.width, worldWidth);
  const top = follow(Math.round(player.y) - 8, view.height, worldHeight);
  const visible = (x, y, w, h) => x < left + view.width && x + w > left && y < top + view.height && y + h > top;

  ctx.setTransform(1, 0, 0, 1, -left, -top);
  const water = WATER_FRAMES[Math.floor(time * 5) % WATER_FRAMES.length];
  for (let y = Math.floor(top / 64) * 64; y < top + view.height; y += 64) {
    for (let x = Math.floor(left / 64) * 64; x < left + view.width; x += 64) ctx.drawImage(water, x, y);
  }
  drawRipples(time, visible);
  ctx.drawImage(ground, 0, 0);

  const picture = (thing) => thing.frames[thing.frames.length > 1 ? Math.floor(time * 2.2 + thing.phase) % thing.frames.length : 0];
  const place = (thing) => {
    const image = picture(thing);
    const x = Math.round(thing.x - image.width / 2);
    const y = thing.y - image.height + (thing.floats ? Math.round(Math.sin(time * 1.6)) : 0);
    if (!visible(x, y, image.width, image.height)) return;
    // What hides the player becomes see-through.
    const hides = image.height > 30 && player.y < thing.y - 4 && player.y > y + 18 && Math.abs(player.x - thing.x) < image.width / 2 - 2;
    if (hides) ctx.globalAlpha = 0.6;
    ctx.drawImage(image, x, y);
    ctx.globalAlpha = 1;
  };
  for (const thing of scene.flat) place(thing);

  const tall = scene.standing.filter((thing) => visible(thing.x - 45, thing.y - 85, 90, 90));
  for (const { x, y, shade } of tall) if (shade) ctx.drawImage(shadowPicture(shade), Math.round(x) - shade + 2, y - 5);
  for (const entity of entities) ctx.drawImage(shadowPicture(6), Math.round(entity.x) - 6, Math.round(entity.y) - 5);
  for (const thing of [...tall, ...entities].sort((a, b) => a.y - b.y)) {
    if (thing.frames) place(thing);
    else drawCharacter(thing);
  }

  drawSmoke(time);
  if (spot && dialogElement.hidden) ctx.drawImage(BUBBLE, Math.round(player.x) - 7, Math.round(player.y) - 31 + (Math.sin(time * 4) > 0 ? 1 : 0));
  drawButterflies(time);
  const track = worldWidth + CLOUD.width;
  for (let i = 0; i < 7; i++) {
    const x = Math.floor((hash(i, 0, 91) * track + time * 7) % track) - CLOUD.width;
    const y = Math.floor(hash(i, 1, 91) * (worldHeight - CLOUD.height));
    if (visible(x, y, CLOUD.width, CLOUD.height)) ctx.drawImage(CLOUD, x, y);
  }
}

function drawCharacter(entity) {
  const step = entity.moving ? WALK_CYCLE[Math.floor(entity.walked / STEP_LENGTH) % WALK_CYCLE.length] : 0;
  const image = characterFrames[entity.sprite][entity.dir][step];
  ctx.drawImage(image, Math.round(entity.x) - image.width / 2, Math.round(entity.y) - image.height + (step ? 1 : 0));
}

function drawSmoke(time) {
  for (const [x, y] of scene.smoke) {
    for (let i = 0; i < 5; i++) {
      const age = (time * 0.22 + i / 5) % 1;
      const size = 2 + Math.floor(age * 4);
      ctx.fillStyle = `rgb(244 247 255 / ${(0.8 * (1 - age)).toFixed(2)})`;
      ctx.fillRect(Math.round(x + Math.sin(age * 6 + i) * 2 + age * 8), Math.round(y - age * 28), size, size);
    }
  }
}

// A few flowers have a butterfly that never goes far.
function drawButterflies(time) {
  scene.flowerCells.forEach(([cx, cy], index) => {
    if (hash(cx, cy, 92) > 0.14) return;
    const t = time * 0.7 + index * 2.1;
    const x = Math.round(cx * TILE + 8 + Math.sin(t) * 18 + Math.sin(t * 2.7) * 6);
    const y = Math.round(cy * TILE - 4 + Math.cos(t * 1.3) * 12);
    const open = Math.floor(time * 9 + index) % 2;
    ctx.fillStyle = WINGS[index % WINGS.length];
    if (open) {
      ctx.fillRect(x - 2, y - 1, 2, 2);
      ctx.fillRect(x + 1, y - 1, 2, 2);
    } else {
      ctx.fillRect(x - 1, y - 2, 1, 3);
      ctx.fillRect(x + 1, y - 2, 1, 3);
    }
    ctx.fillStyle = INK;
    ctx.fillRect(x, y - 1, 1, 3);
  });
}

// Rings on the water, each time somewhere else.
function drawRipples(time, visible) {
  for (let i = 0; i < 60; i++) {
    const clock = time / 3.5 + hash(i, 2, 93);
    const age = clock % 1;
    const x = Math.floor(hash(i, Math.floor(clock), 94) * scene.map.width * TILE);
    const y = Math.floor(hash(i, Math.floor(clock), 95) * scene.map.height * TILE);
    const radius = Math.floor(age * 9) + 1;
    if (age > 0.7 || !visible(x - 10, y - 5, 20, 10)) continue;
    ctx.fillStyle = '#a9c3f5';
    for (let angle = 0; angle < 6.28; angle += 0.4) ctx.fillRect(Math.round(x + Math.cos(angle) * radius), Math.round(y + Math.sin(angle) * radius * 0.5), 1, 1);
  }
}

/* ---------- Start ---------- */

const save = loadSave();
let scene = buildScene(save ? save.map : 'world');

function startPosition() {
  if (save && !isBlocked(save.x, save.y)) return [save.x, save.y, save.dir];
  const { x, y, dir } = scene.map.start;
  return [(x + 0.5) * TILE, (y + 1) * TILE - 2, dir];
}

const player = createEntity('traveller', ...startPosition());
const entities = [player];

let stored = '';
function savePosition() {
  const position = { map: scene.id, x: Math.round(player.x), y: Math.round(player.y), dir: player.dir };
  if (JSON.stringify(position) === stored) return;
  stored = JSON.stringify(position);
  storeSave(position);
}
setInterval(savePosition, 1000);
addEventListener('pagehide', savePosition);
document.addEventListener('visibilitychange', () => { if (document.hidden) savePosition(); });

addEventListener('resize', resize);
resize();

let lastTime = performance.now();
let clock = 0; // Drives everything that moves by itself. Stands still for people who prefer less motion.

function frame(now) {
  const elapsed = Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
  lastTime = now;
  if (!calm.matches) clock += elapsed;
  walk(player, input.direction, SPEED * elapsed);
  if (player.moving) {
    closeDialog();
    helpElement.classList.add('done');
  }
  updateArea();
  updateSpot();
  draw(clock);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
