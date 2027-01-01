// Everything that gets remembered, and the actions that change it.
import { KEY } from './config.js';
import { canRotate, nearestSpot, firstSpot } from './case.js';
import { migrate } from './migrate.js';

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function fresh() {
  const item = (title, type, colour, x) => ({ id: uid(), title, type, colour, x, y: 0, progress: 0 });
  return {
    version: 2,
    items: [
      item('Depeche Mode: Violator', 'album', '#a8323a', 0),
      item('The Hobbit', 'book', '#3f7a45', 2),
      item('Oblivion Remastered', 'game', '#b8621b', 3)
    ],
    lock: null, checkins: {}, archive: [], brokenLock: null
  };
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
  const spot = firstSpot(app.items, item);
  if (!spot) return null;
  app.items.push({ ...item, ...spot });
  return item.id;
}

export function remove(id) {
  if (!app.lock) app.items = app.items.filter(i => i.id !== id);
}

// Turns an item, sliding it to the nearest free position if it no longer fits where it was.
export function rotate(id) {
  const item = app.items.find(i => i.id === id);
  if (app.lock || !item || !canRotate(item)) return true;
  const turned = { ...item, rot: !item.rot };
  const spot = nearestSpot(app.items, turned, item.x, item.y);
  if (spot) Object.assign(item, { rot: turned.rot }, spot);
  return !!spot;
}

const nextMonthStart = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth() + 1, 1).getTime(); };

export function lockCase() {
  app.lock = { at: Date.now(), until: nextMonthStart() };
  app.checkins = {};
}

export function archiveCase() {
  app.archive.unshift({ month: app.lock.at, items: app.items, checkins: app.checkins, brokenLock: app.brokenLock });
  app.items = [];
  app.lock = null;
  app.checkins = {};
  app.brokenLock = null;
}

// Break-glass: unlocking is allowed, but the record does not lie about it.
// The break is remembered for the rest of the month, through relocking,
// onto the poster and into the archive.
export function breakLock() {
  if (!app.lock) return;
  app.brokenLock = { count: (app.brokenLock?.count ?? 0) + 1, lastAt: Date.now() };
  app.lock = null;
}

// Replace the current case with an imported/shared one. Fresh ids, no lock:
// an imported case is a starting point to pack from, not a locked month.
export function importCase(items) {
  app.items = items.map(item => ({ progress: 0, ...item, id: uid() }));
  app.lock = null;
  app.checkins = {};
  app.brokenLock = null;
}
