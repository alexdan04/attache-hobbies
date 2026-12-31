/* Settings you are likely to tweak: grid size, item types, colours. Plus small helpers.
   If you change COLS or ROWS, also update .grid (aspect-ratio, background-size) in styles.css. */

const COLS = 8, ROWS = 5, KEY = 'attacheShelf.v1';
const TYPES = {
  album:    {label:'Album (CD)',            w:1,h:1, verb:'listened'},
  vinyl:    {label:'Double album or vinyl', w:2,h:2, verb:'listened'},
  paperback:{label:'Paperback book',        w:1,h:2, verb:'read'},
  hardcover:{label:'Hardcover or big book', w:2,h:2, verb:'read'},
  game:     {label:'Game',                  w:1,h:2, verb:'played'},
  film:     {label:'Film',                  w:1,h:2, verb:'watched'},
  manga:    {label:'Manga volume',          w:1,h:1, verb:'read'},
  boxset:   {label:'TV season box set',     w:2,h:2, verb:'watched'}
};
const COLOURS = [['Red','#a8323a'],['Orange','#b8621b'],['Green','#3f7a45'],['Teal','#1f7280'],['Blue','#33579c'],['Purple','#6d4490'],['Pink','#a63d6e'],['Graphite','#55565e']];
const $ = id => document.getElementById(id);
const el = (tag, props={}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,7);
const dayKey = d => d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const monthName = t => new Date(t).toLocaleDateString('en-GB',{month:'long',year:'numeric'});
