'use strict';

// Turns the keyboard and the touch pad into one direction, and calls onLook for the action button.
const DIRECTIONS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

// event.code is the position of the key, so WASD becomes ZQSD on a French keyboard.
const KEYS = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
};
const LOOK_KEYS = ['KeyE', 'Space', 'Enter'];

const input = {
  held: [], // Keys held down, latest last.
  pad: null,
  onLook: () => {},
  get direction() {
    return this.pad || KEYS[this.held.at(-1)] || null;
  },
};

function releaseAll() {
  input.held.length = 0;
  setPad(null);
}

addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (KEYS[event.code]) {
    event.preventDefault();
    if (!input.held.includes(event.code)) input.held.push(event.code);
  } else if (LOOK_KEYS.includes(event.code) && !event.target.closest('a, button')) {
    event.preventDefault();
    if (!event.repeat) input.onLook();
  }
});
addEventListener('keyup', (event) => {
  input.held = input.held.filter((code) => code !== event.code);
});
addEventListener('blur', releaseAll);

const padElement = document.getElementById('pad');

function setPad(direction) {
  input.pad = direction;
  for (const arm of padElement.children) arm.classList.toggle('on', arm.className.split(' ')[0] === direction);
}

// The thumb can slide from one direction to another without being lifted.
function readPad(event) {
  const box = padElement.getBoundingClientRect();
  const x = event.clientX - box.left - box.width / 2;
  const y = event.clientY - box.top - box.height / 2;
  if (Math.hypot(x, y) < 10) return;
  setPad(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'down' : 'up'));
}

padElement.addEventListener('pointerdown', (event) => {
  padElement.setPointerCapture(event.pointerId);
  readPad(event);
});
padElement.addEventListener('pointermove', (event) => {
  if (padElement.hasPointerCapture(event.pointerId)) readPad(event);
});
for (const type of ['pointerup', 'pointercancel']) padElement.addEventListener(type, () => setPad(null));
document.addEventListener('contextmenu', (event) => event.preventDefault());

document.getElementById('look').addEventListener('click', () => input.onLook());

const showTouch = () => document.documentElement.classList.add('touch');
if (matchMedia('(pointer: coarse)').matches) showTouch();
addEventListener('pointerdown', (event) => { if (event.pointerType === 'touch') showTouch(); });
