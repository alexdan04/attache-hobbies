// Everything that gets remembered, and the actions that change it.
import { KEY } from './config.js';
import { canRotate, nearestSpot, firstSpot } from './case.js';
import { migrate } from './migrate.js';

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function fresh() {
  // A brand-new visitor opens an empty case: the first pack is theirs.
  return { version: 3, items: [], lock: null, checkins: {}, brokenLock: null };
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

// Month over: clear the case for the next pack. Past months live on as
// exported posters and share links, not in the browser.
export function finishCase() {
  app.items = [];
  app.lock = null;
  app.checkins = {};
  app.brokenLock = null;
}

// 24-hour grace: mistakes made right after locking can be fixed cleanly.
// After that, unlocking is break-glass and gets marked.
export const GRACE_MS = 24 * 60 * 60 * 1000;
export function graceUnlock() {
  if (!app.lock || Date.now() - app.lock.at > GRACE_MS) return false;
  app.lock = null;
  return true;
}

// Break-glass: unlocking is allowed, but the record does not lie about it.
// The break is remembered for the rest of the month, through relocking,
// and onto the poster and share link.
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
