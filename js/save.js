'use strict';

// Remembers where the player is. Storage can be blocked or full: the game then simply starts over.
const SAVE_KEY = 'kodalibre.koda-world';

function loadSave() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    const valid = saved && Object.hasOwn(MAPS, saved.map) && Object.hasOwn(DIRECTIONS, saved.dir) &&
      Number.isFinite(saved.x) && Number.isFinite(saved.y);
    return valid ? saved : null;
  } catch (error) {
    console.warn('The saved position could not be read.', error);
    return null;
  }
}

let saveWarned = false;

function storeSave(position) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(position));
  } catch (error) {
    if (!saveWarned) console.warn('The position could not be saved.', error);
    saveWarned = true;
  }
}
