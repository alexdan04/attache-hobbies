// The rules of the case. Plain JavaScript, no Svelte.
import { COLS, ROWS, TYPES } from './config.js';

// Footprint of an item, swapped when it is rotated.
// `fixed` keeps the old size of things packed before album and book sizes changed.
export function size({ type, rot, fixed }) {
  const [w, h] = fixed ?? [TYPES[type].w, TYPES[type].h];
  return rot ? { w: h, h: w } : { w, h };
}

export const canRotate = item => size(item).w !== size(item).h;

// Would this item fit at x,y without leaving the case or overlapping another?
export function fits(items, item, x, y) {
  const { w, h } = size(item);
  if (x < 0 || y < 0 || x + w > COLS || y + h > ROWS) return false;
  return !items.some(o => {
    const s = size(o);
    return o.id !== item.id && x < o.x + s.w && x + w > o.x && y < o.y + s.h && y + h > o.y;
  });
}

// The free position closest to (nearX, nearY), or null.
export function nearestSpot(items, item, nearX = 0, nearY = 0) {
  let best = null, bestDistance = Infinity;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - nearX) + Math.abs(y - nearY);
    if (d < bestDistance && fits(items, item, x, y)) { best = { x, y }; bestDistance = d; }
  }
  return best;
}

export function firstSpot(items, item) {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (fits(items, item, x, y)) return { x, y };
  return null;
}

export function position(item) {
  const { w, h } = size(item);
  return `left:${item.x / COLS * 100}%;top:${item.y / ROWS * 100}%;width:${w / COLS * 100}%;height:${h / ROWS * 100}%`;
}
