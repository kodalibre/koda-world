# Koda World

A small pixel art world to walk around in, right in your browser. There is a village, a forest, a lake, a hill and a meadow, and a few things to find on the way. No fights, no score, no hurry.

**Play it here: https://kodalibre.github.io/koda-world/**

## How to play

| | Keyboard | Touch screen |
| --- | --- | --- |
| Walk | Arrow keys or WASD (ZQSD on a French keyboard) | The pad on the left |
| Look at something | E, Space or Enter | The **Look** button |

Three dots above your character mean there is something to look at. The game remembers where you are, in your own browser. Nothing is sent anywhere.

If your system asks for less motion, the water, plants and clouds stand still.

## Run it locally

The game is plain HTML, CSS and JavaScript, with nothing to install or build.

```sh
git clone https://github.com/kodalibre/koda-world.git
```

Then open `index.html` in an up-to-date browser.

## Contribute

Bug reports and ideas are welcome in the [issues](https://github.com/kodalibre/koda-world/issues). For anything larger than a small fix, please open an issue before you start. To send a change, fork the repository, create a branch and open a pull request.

| File | Contents |
| --- | --- |
| `js/maps/world.js` | The world as data: ground, plants, buildings, texts and areas |
| `js/tiles.js` | What the letters in a map mean, and how they are drawn |
| `js/sprites.js` | Characters, drawn as text |
| `js/engine.js` | Movement, collisions, camera and drawing |
| `js/input.js` | Keyboard and touch controls |
| `js/save.js` | Remembers the player's position |
| `css/style.css` | Texts and touch controls around the game |

### Change the world

A map is made of two grids of letters, `ground` and `objects`, with one letter per cell of 16 by 16 pixels. The letters are listed at the top of `js/maps/world.js`. To plant a tree, put a `T` in `objects`. Keep every row the same length.

- **Building, sign or other large thing:** add a line to `structures`. Give it a `text` to let the player look at it.
- **Area with a name:** add a rectangle to `areas`.
- **New kind of plant or building:** add it to `OBJECTS` or `STRUCTURES` in `js/tiles.js`.
- **Character:** draw it in `js/sprites.js`, then add an entity to the `entities` list in `js/engine.js`. The player is the first one.

### Rules

- No frameworks, dependencies, build step or network requests.
- All art is original and drawn in code. Don't copy or trace other games, and don't add assets made by others.
- Keep maps free of code, and the engine free of things that belong to one map.
- Walk to the place you changed, with the keyboard and on a small touch screen, and check that nobody can get stuck.
- When you change a CSS or JavaScript file, raise the `?v=` number on every file in `index.html`. Otherwise browsers can mix old and new files.

The colours come from the landscape on the [kodalibre home page](https://kodalibre.github.io).

## License

[MIT](LICENSE)
