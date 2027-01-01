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

// Games and films grew in version 3 (game 1x2 -> 2x3, film 1x2 -> 2x2):
// a case could hold twenty of either, which constrained nothing.
// Locked and archived cases keep the sizes they were packed at; an open
// case reflows each item to its new size where it fits, games first.
function resizeGamesAndFilms(items, canReflow) {
  for (const item of items) {
    if ((item.type === 'game' || item.type === 'film') && !item.fixed) item.fixed = [1, 2];
  }
  if (!canReflow) return;
  const order = { game: 0, film: 1 };
  const growing = items.filter(i => i.fixed && i.type in order)
    .sort((a, b) => order[a.type] - order[b.type]);
  for (const item of growing) {
    const { fixed, ...resized } = item;
    const spot = nearestSpot(items, resized, item.x, item.y);
    if (spot) { delete item.fixed; Object.assign(item, spot); }
  }
}

// Version 4 sizes (Alex's realistic month): game 2x3 -> 2x2, film 2x2 -> 1x2,
// TV season 2x2 -> 2x3. Shrinking items keep their spot; growing box sets
// reflow to the nearest fit, or keep their old size if the case is too full.
function resizeV4(data) {
  for (const item of data.items) {
    if (item.type !== 'boxset' || item.fixed) continue;
    const { fixed, ...resized } = item;
    const spot = nearestSpot(data.items, resized, item.x, item.y, data.difficulty);
    if (spot) Object.assign(item, spot);
    else item.fixed = [2, 2];
  }
}

export function migrate(data) {
  if (data.version === 4) return data;
  if (data.version === 3) { resizeV4(data); data.version = 4; return data; }
  if (data.version !== 2) {
    convert(data.items, !data.lock);
    for (const past of data.archive ?? []) convert(past.items, false);
  }
  resizeGamesAndFilms(data.items, !data.lock);
  for (const past of data.archive ?? []) resizeGamesAndFilms(past.items, false);
  resizeV4(data);
  data.version = 4;
  return data;
}
