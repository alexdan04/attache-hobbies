/* Drawing the case screen and the archive from the current state. */

/* ---------- rendering ---------- */
function render(){
  const locked = !!state.lock, over = isOver();
  const grid = $('grid');
  grid.replaceChildren(...state.items.map(item => {
    const node = tile(item);
    node.type = 'button';
    node.dataset.id = item.id;
    node.setAttribute('aria-label', item.title+', '+TYPES[item.type].label+(item.progress===2?', finished':''));
    if(item.id===selected) node.classList.add('sel');
    node.addEventListener('pointerdown', e => startDrag(e, item, node));
    node.addEventListener('click', () => select(item.id));
    node.addEventListener('keydown', e => itemKey(e, item));
    return node;
  }));
  $('caseWrap').classList.toggle('locked', locked);

  const used = state.items.reduce((n,i)=>n+TYPES[i.type].w*TYPES[i.type].h, 0);
  const done = state.items.filter(i=>i.progress===2).length;
  $('monthTitle').textContent = monthName(locked ? state.lock.at : Date.now());
  if(!locked) $('count').textContent = `${used} of ${COLS*ROWS} slots filled`;
  else {
    const days = Math.max(0, Math.ceil((state.lock.until - Date.now())/864e5));
    $('count').textContent = (over ? 'Month over' : `Locked, ${days} ${days===1?'day':'days'} left`) + `. ${done} of ${state.items.length} finished.`;
  }

  $('packing').hidden = locked;
  $('month').hidden = !locked;
  $('lockBtn').disabled = !state.items.length;
  $('lockHint').textContent = state.items.length ? `Freezes these ${state.items.length} until the month ends.` : 'Add something before you lock.';
  $('checkin').hidden = over;
  $('over').hidden = !over;
  const today = state.checkins[dayKey(new Date())];
  $('yes').setAttribute('aria-pressed', today===true);
  $('no').setAttribute('aria-pressed', today===false);
  const marks = Object.values(state.checkins);
  $('checkinNote').textContent = marks.length ? `On the shelf ${marks.filter(Boolean).length} of ${marks.length} days logged.` : 'An honest log. Nothing happens if the answer is no.';
  renderSelected();
}

function renderSelected(){
  const box = $('selected'), item = state.items.find(i=>i.id===selected);
  if(!item){
    box.replaceChildren(el('p',{className:'hint',style:'margin:0',textContent: state.lock
      ? 'Tap something in the case to mark your progress.'
      : 'Drag things to rearrange them. Tap one to see it or take it out. With a keyboard, arrow keys move the focused item.'}));
    return;
  }
  const t = TYPES[item.type];
  const actions = el('div',{className:'row'});
  if(state.lock){
    ['Not started','Started','Finished'].forEach((label,i)=>{
      const b = el('button',{textContent: i===2 ? 'Finished ('+t.verb+')' : label});
      b.setAttribute('aria-pressed', item.progress===i);
      b.onclick = () => { item.progress=i; save(); render(); };
      actions.append(b);
    });
  } else {
    actions.append(el('button',{textContent:'Take out of case', onclick:()=>remove(item.id)}));
  }
  box.replaceChildren(el('h2',{textContent:item.title}), el('p',{className:'hint',textContent:`${t.label}, ${t.w}×${t.h}`}), actions);
}

function select(id){ selected = id; render(); document.querySelector(`[data-id="${id}"]`)?.focus({preventScroll:true}); }
function remove(id){
  if(state.lock) return;
  state.items = state.items.filter(i=>i.id!==id); selected = null; $('msg').textContent=''; save(); render();
}
function itemKey(e, item){
  if(state.lock) return;
  if(e.key==='Delete'||e.key==='Backspace'){ e.preventDefault(); remove(item.id); return; }
  const d = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(!d) return;
  e.preventDefault();
  // step past neighbours until a free position is found
  for(let x=item.x+d[0], y=item.y+d[1]; x>=0&&y>=0&&x<COLS&&y<ROWS; x+=d[0], y+=d[1]){
    if(fits(item.type,x,y,item.id)){ item.x=x; item.y=y; save(); select(item.id); return; }
  }
}

const rate = s => s.items.length ? s.items.filter(i=>i.progress===2).length/s.items.length : 0;
function renderArchive(){
  const view = $('viewArchive');
  if(!state.archive.length){
    view.replaceChildren(el('section',{}, el('h2',{textContent:'No past cases yet'}),
      el('p',{textContent:'When a locked month ends, archive it and it will appear here.'})));
    return;
  }
  const avg = state.archive.reduce((n,s)=>n+rate(s),0)/state.archive.length;
  const best = state.archive.reduce((a,b)=>rate(b)>rate(a)?b:a);
  const out = [el('section',{}, el('h2',{textContent:`${Math.round(avg*100)}% finished on average`}),
    el('p',{textContent:`Best month: ${monthName(best.month)}, ${Math.round(rate(best)*100)}% finished.`}))];
  for(const s of state.archive){
    const grid = el('div',{className:'grid mini'}, ...s.items.map(i=>tile(i,'div')));
    const marks = Object.values(s.checkins);
    out.push(el('article',{className:'past'},
      el('h2',{textContent:monthName(s.month)}),
      el('p',{className:'hint',textContent:`${s.items.filter(i=>i.progress===2).length} of ${s.items.length} finished.` + (marks.length?` On the shelf ${marks.filter(Boolean).length} of ${marks.length} days logged.`:'')}),
      el('div',{className:'case'}, grid),
      el('ul',{}, ...s.items.map(i=>el('li',{textContent:`${i.title}: ${['not started','started','finished'][i.progress]}`})))));
  }
  view.replaceChildren(...out);
}

function show(view){
  const arch = view==='archive';
  $('viewCase').hidden = arch; $('viewArchive').hidden = !arch;
  $('tabCase').setAttribute('aria-pressed',!arch); $('tabArchive').setAttribute('aria-pressed',arch);
  arch ? renderArchive() : render();
}
const route = () => show(location.hash==='#archive' ? 'archive' : 'case');
