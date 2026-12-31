/* The case itself: collision checks, drawing a tile, drag and drop. */

/* ---------- grid logic ---------- */
function fits(type, x, y, ignoreId){
  const {w,h} = TYPES[type];
  if(x<0 || y<0 || x+w>COLS || y+h>ROWS) return false;
  return !state.items.some(o => o.id!==ignoreId &&
    x < o.x+TYPES[o.type].w && x+w > o.x && y < o.y+TYPES[o.type].h && y+h > o.y);
}
function firstSpot(type){
  for(let y=0;y<ROWS;y++) for(let x=0;x<COLS;x++) if(fits(type,x,y)) return {x,y};
  return null;
}
function place(node, type, x, y){
  const {w,h} = TYPES[type];
  Object.assign(node.style, {left:x/COLS*100+'%', top:y/ROWS*100+'%', width:w/COLS*100+'%', height:h/ROWS*100+'%'});
}
function tile(item, tag='button'){
  const face = el('span',{className:'face'}, el('span',{className:'name',textContent:item.title}));
  face.style.setProperty('--c', item.colour);
  const node = el(tag,{className:'item '+item.type + (item.progress===2?' done':'')}, face);
  if(item.progress===2) node.append(el('span',{className:'tick',textContent:'✓'}));
  node.title = item.title+' ('+TYPES[item.type].label+')';
  place(node, item.type, item.x, item.y);
  return node;
}

/* ---------- drag and drop ---------- */
function startDrag(e, item, node){
  if(state.lock || e.button!==0) return;
  const grid = $('grid'), box = grid.getBoundingClientRect(), r = node.getBoundingClientRect();
  const cw = box.width/COLS, ch = box.height/ROWS;
  const offX = e.clientX-r.left, offY = e.clientY-r.top;
  const ghost = el('div',{className:'ghost'});
  let moved = false, target = null;
  node.setPointerCapture(e.pointerId);

  const move = ev => {
    if(!moved && Math.hypot(ev.clientX-e.clientX, ev.clientY-e.clientY) < 5) return;
    if(!moved){ moved = true; node.classList.add('dragging'); grid.append(ghost); }
    const px = ev.clientX-box.left-offX, py = ev.clientY-box.top-offY;
    node.style.left = px+'px'; node.style.top = py+'px';
    const {w,h} = TYPES[item.type];
    const x = Math.max(0, Math.min(COLS-w, Math.round(px/cw)));
    const y = Math.max(0, Math.min(ROWS-h, Math.round(py/ch)));
    const ok = fits(item.type,x,y,item.id);
    ghost.classList.toggle('bad', !ok);
    place(ghost, item.type, x, y);
    target = ok ? {x,y} : null;
  };
  const end = ev => {
    node.removeEventListener('pointermove', move);
    node.removeEventListener('pointerup', end);
    node.removeEventListener('pointercancel', end);
    if(!moved) return;
    if(ev.type==='pointerup' && target) Object.assign(item, target);
    selected = item.id; save(); render();
  };
  node.addEventListener('pointermove', move);
  node.addEventListener('pointerup', end);
  node.addEventListener('pointercancel', end);
}
