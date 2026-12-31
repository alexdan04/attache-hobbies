/* Buttons, forms and timers. Loaded last, so it starts the app. */

/* ---------- packing, locking, archive ---------- */
for(const [k,t] of Object.entries(TYPES)) $('type').append(new Option(`${t.label} (${t.w}×${t.h})`, k));
COLOURS.forEach(([name,hex])=>{
  const b = el('button',{type:'button',className:'sw',title:name});
  b.setAttribute('aria-label',name); b.style.setProperty('--c',hex);
  b.setAttribute('aria-pressed', hex===colour);
  b.onclick = () => { colour=hex; [...$('swatches').children].forEach(c=>c.setAttribute('aria-pressed', c===b)); };
  $('swatches').append(b);
});

$('addForm').addEventListener('submit', e => {
  e.preventDefault();
  if(state.lock) return;
  const title = $('title').value.trim(), type = $('type').value;
  if(!title){ $('msg').textContent='Type a title first.'; $('title').focus(); return; }
  const spot = firstSpot(type);
  if(!spot){ const t=TYPES[type]; $('msg').textContent=`No ${t.w}×${t.h} gap left. Rearrange the case or take something out.`; return; }
  const item = {id:uid(), title, type, colour, ...spot, progress:0};
  state.items.push(item); selected=item.id;
  $('title').value=''; $('msg').textContent='';
  save(); render();
});

const nextMonthStart = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth()+1, 1).getTime(); };
$('lockBtn').onclick = () => {
  const last = new Date(nextMonthStart()-1).toLocaleDateString('en-GB',{day:'numeric',month:'long'});
  $('confirmText').textContent = `Your ${state.items.length} items stay in the case until the end of ${last}. You can't add, remove or move anything, and there is no unlock button.`;
  $('confirm').showModal();
  $('confirmNo').focus();
};
$('confirmNo').onclick = () => $('confirm').close();
$('confirmYes').onclick = () => {
  state.lock = {at:Date.now(), until:nextMonthStart()}; state.checkins = {};
  selected = null; $('confirm').close(); save(); render();
};
function checkin(v){ if(!state.lock || isOver()) return render(); state.checkins[dayKey(new Date())]=v; save(); render(); }
$('yes').onclick = () => checkin(true);
$('no').onclick = () => checkin(false);
$('archiveBtn').onclick = () => {
  state.archive.unshift({month:state.lock.at, items:state.items, checkins:state.checkins});
  state.items=[]; state.lock=null; state.checkins={}; selected=null;
  save(); render();
};

$('tabCase').onclick = () => { location.hash='case'; show('case'); };
$('tabArchive').onclick = () => { location.hash='archive'; show('archive'); };
addEventListener('hashchange', route);

/* keep the countdown, the date and other open tabs honest */
const refresh = () => { if(!document.querySelector('.dragging')) route(); };
let lastSeen = '';
setInterval(()=>{ const k = dayKey(new Date())+isOver(); if(lastSeen && k!==lastSeen) refresh(); lastSeen=k; }, 15000);
addEventListener('visibilitychange', ()=>{ if(!document.hidden) refresh(); });
addEventListener('storage', e => { if(e.key===KEY){ state=load(); refresh(); } });

/* keep a half-typed entry if the page is republished */
const hot = window.claude?.hot;
hot?.snapshot?.(()=>({title:$('title').value, type:$('type').value}));
const restore = d => { if(d?.title) $('title').value=d.title; if(d?.type) $('type').value=d.type; };
hot?.ready ? hot.ready(restore) : restore(hot?.data);

save();
route();
