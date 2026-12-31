// Brings cases saved with the earlier item types up to date without losing anything.
import { nearestSpot } from './case.js';

const OLD = {
  album: ['album', 1, 1], vinyl: ['album', 2, 2],
  paperback: ['book', 1, 2], hardcover: ['book', 2, 2], manga: ['book', 1, 1]
};

function convert(items, canReflow) {
  // Start with every item at its old size, which is known to be a valid layout.
  for (const item of items) {
    if (!OLD[item.type]) continue;
    const [type, w, h] = OLD[item.type];
    Object.assign(item, { type, fixed: [w, h] });
  }
  // Locked and archived cases stay as they were packed. An open case gets the new sizes where they fit.
  if (!canReflow) return;
  for (const item of items.filter(i => i.fixed)) {
    const { fixed, ...resized } = item;
    const spot = nearestSpot(items, resized, item.x, item.y);
    if (spot) { delete item.fixed; Object.assign(item, spot); }
  }
}

export function migrate(data) {
  if (data.version === 2) return data;
  convert(data.items, !data.lock);
  for (const past of data.archive ?? []) convert(past.items, false);
  data.version = 2;
  return data;
}
