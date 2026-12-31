/* What gets remembered, and how it is saved in localStorage. */

/* ---------- state ---------- */
function freshState(){
  return {items:[
    {id:uid(), title:'Depeche Mode: Violator', type:'album', colour:'#a8323a', x:0, y:0, progress:0},
    {id:uid(), title:'The Hobbit', type:'paperback', colour:'#3f7a45', x:1, y:0, progress:0},
    {id:uid(), title:'Oblivion Remastered', type:'game', colour:'#b8621b', x:2, y:0, progress:0}
  ], lock:null, checkins:{}, archive:[]};
}
function load(){
  try{
    const s = JSON.parse(localStorage.getItem(KEY));
    if(s && Array.isArray(s.items)) return s;
  }catch(e){}
  return freshState();
}
function save(){
  try{ localStorage.setItem(KEY, JSON.stringify(state)); }
  catch(e){ $('storageWarn').hidden = false; }
}
let state = load(), selected = null, colour = COLOURS[4][1];

const isOver = () => !!state.lock && Date.now() >= state.lock.until;
