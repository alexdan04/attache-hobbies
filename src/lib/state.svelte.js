// Everything that gets remembered, and the actions that change it.
import { KEY } from './config.js';
import { canRotate, nearestSpot, firstSpot } from './case.js';
import { migrate } from './migrate.js';

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function fresh() {
  // A brand-new visitor opens an empty case: the first pack is theirs.
  return { version: 3, items: [], difficulty: 'normal' };
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && Array.isArray(saved.items)) return migrate(saved);
  } catch { /* unreadable or blocked storage: start fresh */ }
  return fresh();
}

export const app = $state(load());

export function save() {
  const text = JSON.stringify(app); // reads every field, so an $effect re-runs on any change
  try { localStorage.setItem(KEY, text); return true; } catch { return false; }
}
export const reload = () => Object.assign(app, load());

export function add(details) {
  const item = { id: uid(), progress: 0, ...details };
  const spot = firstSpot(app.items, item, app.difficulty);
  if (!spot) return null;
  app.items.push({ ...item, ...spot });
  return item.id;
}

export function remove(id) {
  app.items = app.items.filter(i => i.id !== id);
}

// Turns an item, sliding it to the nearest free position if it no longer fits where it was.
export function clearCase() {
  app.items = [];
  save();
}

export function rotate(id) {
  const item = app.items.find(i => i.id === id);
  if (!item || !canRotate(item)) return true;
  const turned = { ...item, rot: !item.rot };
  const spot = nearestSpot(app.items, turned, item.x, item.y, app.difficulty);
  if (spot) Object.assign(item, { rot: turned.rot }, spot);
  return !!spot;
}

// Replace the current case with an imported/shared one. Fresh ids, no lock:
// an imported case is a starting point to pack from, not a locked month.
export function importCase(items, difficulty) {
  if (difficulty) app.difficulty = difficulty;
  app.items = items.map(item => ({ progress: 0, ...item, id: uid() }));
}

// Switch briefcase: keep everything that still fits (reflowing to the nearest
// spot), report what had to come out. Growing never loses anything.
export function setDifficulty(difficulty) {
  app.difficulty = difficulty;
  const kept = [], removed = [];
  for (const item of app.items) {
    const spot = nearestSpot(kept, item, item.x, item.y, difficulty);
    if (spot) kept.push({ ...item, ...spot });
    else removed.push(item.title);
  }
  app.items = kept;
  return removed;
}
