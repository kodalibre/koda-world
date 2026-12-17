'use strict';

/* Characters, drawn as text: one letter per pixel. Add a character here, then use its name as
   the "sprite" of an entity. Each has a picture facing down, up and right (left is mirrored):
   a body, and three positions of the legs. */

const SPRITE_COLORS = {
  o: '#1c2a5c', h: '#5d4a8f', H: '#7f68b5', s: '#ffdcc6', S: '#f0b8a6', e: '#1c2a5c',
  c: '#3a70d6', C: '#2850b8', r: '#f58f7c', R: '#d46a70', b: '#80545c', B: '#5c3d52', p: '#f2a59a',
  y: '#ffe3a3', Y: '#e0b074',
};

const CHARACTERS = {
  traveller: {
    down: {
      body: [
        '.....oooooo.....',
        '...oohHHHHhoo...',
        '..ohHHHHHHHHho..',
        '..ohHHhHHhHHho..',
        '..ohhhshhshhho..',
        '..ohhssssssHho..',
        '..ohsessssesho..',
        '..ohsesssseSho..',
        '...ospssssSpo...',
        '...oorrrrrroo...',
        '..ocrrrrrrRRco..',
        '..occcrRcccCCo..',
        '..oscCrRcccCso..',
        '..ooccRccccCoo..',
        '...oCccccccCo...',
      ],
      legs: [
        ['...oobbooBBoo...', '....obbooBBo....', '....oooooooo....'],
        ['...oobbooBBoo...', '....obbo.ooo....', '....oooo........'],
        ['...oobbooBBoo...', '....ooo.oBBo....', '........oooo....'],
      ],
    },
    up: {
      body: [
        '.....oooooo.....',
        '...oohHHHHhoo...',
        '..ohHHHHHHHHho..',
        '..ohHHHHHHHHho..',
        '..ohHHhHHhHHho..',
        '..ohHhHHHHhHho..',
        '..ohhhHhhHhhho..',
        '..ohhhhhhhhhho..',
        '...ohhhhhhhho...',
        '...oorrrrrroo...',
        '..occoyyyYocco..',
        '..occoyyyYocCo..',
        '..oscoYYYYocso..',
        '..oocoyyyYocoo..',
        '...oCoooooCCo...',
      ],
      legs: [
        ['...oobbooBBoo...', '....obbooBBo....', '....oooooooo....'],
        ['...oobbooBBoo...', '....obbo.ooo....', '....oooo........'],
        ['...oobbooBBoo...', '....ooo.oBBo....', '........oooo....'],
      ],
    },
    right: {
      body: [
        '.....oooooo.....',
        '...oohHHHHhoo...',
        '..ohHHHHHHHHho..',
        '..ohHHHHHHhhho..',
        '..ohHHHHhhsssoo.',
        '..ohhHHhsssssso.',
        '..ohhhhhsssesso.',
        '..ohhhhssssesso.',
        '...ohhhSsspsso..',
        '....oorrrrroo...',
        '...oyorrrrro....',
        '..oyYoccccCo....',
        '..oyYocsscCo....',
        '..oyYocsscCo....',
        '...oooCcccCo....',
      ],
      legs: [
        ['.....oobBoo.....', '.....obbBBo.....', '.....oooooo.....'],
        ['....oobboBBoo...', '....obbo.oBBo...', '....oooo.oooo...'],
        ['.....oobBoo.....', '......obbBo.....', '......ooooo.....'],
      ],
    },
  },
};

const WALK_CYCLE = [1, 0, 2, 0]; // Which legs to show, in order. The body rises on 0.

function drawText(rows, flip = false) {
  const canvas = document.createElement('canvas');
  canvas.width = rows[0].length;
  canvas.height = rows.length;
  const ctx = canvas.getContext('2d');
  rows.forEach((row, y) => [...row].forEach((letter, x) => {
    if (letter === '.') return;
    ctx.fillStyle = SPRITE_COLORS[letter];
    ctx.fillRect(flip ? row.length - 1 - x : x, y, 1, 1);
  }));
  return canvas;
}

// characterFrames.traveller.left[0..2]
const characterFrames = Object.fromEntries(Object.entries(CHARACTERS).map(([name, views]) => {
  const frames = (view, flip) => view.legs.map((legs) => drawText([...view.body, ...legs], flip));
  return [name, {
    down: frames(views.down), up: frames(views.up), right: frames(views.right), left: frames(views.right, true),
  }];
}));
