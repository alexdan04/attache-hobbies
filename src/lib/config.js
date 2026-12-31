// Settings you are likely to tweak.
// If you change COLS or ROWS, also update .grid (aspect-ratio, background-size) in app.css.
export const COLS = 8;
export const ROWS = 5;
export const KEY = 'attacheShelf.v1'; // same key as v1, so your saved case carries over

export const TYPES = {
  album:  { label: 'Album',             w: 2, h: 2, verb: 'listened', search: 'music' },
  book:   { label: 'Book',              w: 1, h: 2, verb: 'read',     search: 'books' },
  game:   { label: 'Game',              w: 1, h: 2, verb: 'played',  search: 'games' },
  film:   { label: 'Film',              w: 1, h: 2, verb: 'watched', search: 'films' },
  boxset: { label: 'TV season box set', w: 2, h: 2, verb: 'watched', search: 'tv' }
};

export const COLOURS = [
  ['Red', '#a8323a'], ['Orange', '#b8621b'], ['Green', '#3f7a45'], ['Teal', '#1f7280'],
  ['Blue', '#33579c'], ['Purple', '#6d4490'], ['Pink', '#a63d6e'], ['Graphite', '#55565e']
];

export const monthName = t => new Date(t).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
export const dayKey = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
