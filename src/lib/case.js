// The rules of the case. Plain JavaScript, no Svelte.
import { TYPES, dims } from './config.js';

// Footprint of an item, swapped when it is rotated.
// `fixed` keeps the old size of things packed before album and book sizes changed.
export function size({ type, rot, fixed }) {
  const [w, h] = fixed ?? [TYPES[type].w, TYPES[type].h];
  return rot ? { w: h, h: w } : { w, h };
}

export const canRotate = item => size(item).w !== size(item).h;

// Would this item fit at x,y without leaving the case or overlapping another?
export function fits(items, item, x, y, difficulty) {
  const { cols, rows } = dims(difficulty);
  const { w, h } = size(item);
  if (x < 0 || y < 0 || x + w > cols || y + h > rows) return false;
  return !items.some(o => {
    const s = size(o);
    return o.id !== item.id && x < o.x + s.w && x + w > o.x && y < o.y + s.h && y + h > o.y;
  });
}

// The free position closest to (nearX, nearY), or null.
export function nearestSpot(items, item, nearX = 0, nearY = 0, difficulty) {
  const { cols, rows } = dims(difficulty);
  let best = null, bestDistance = Infinity;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const d = Math.abs(x - nearX) + Math.abs(y - nearY);
    if (d < bestDistance && fits(items, item, x, y, difficulty)) { best = { x, y }; bestDistance = d; }
  }
  return best;
}

export function firstSpot(items, item, difficulty) {
  const { cols, rows } = dims(difficulty);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (fits(items, item, x, y, difficulty)) return { x, y };
  return null;
}

export function position(item, difficulty) {
  const { cols, rows } = dims(difficulty);
  const { w, h } = size(item);
  return `left:${item.x / cols * 100}%;top:${item.y / rows * 100}%;width:${w / cols * 100}%;height:${h / rows * 100}%`;
}
