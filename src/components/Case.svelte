<script>
  import { dims } from '../lib/config.js';
  import { size, fits, position } from '../lib/case.js';
  import { app, remove, rotate } from '../lib/state.svelte.js';
  import Tile from './Tile.svelte';

  let { selected = $bindable(), onblocked, items = null, locked = null, difficulty = null, skin = 'noir' } = $props();
  const diff = $derived(difficulty ?? app.difficulty ?? 'normal');
  const { cols, rows } = $derived(dims(diff));
  const shown = $derived(items ?? app.items);
  const isLocked = $derived(locked ?? false);
  let grid;
  let drag = $state(null); // { id, px, py, x, y, ok } while an item is being dragged

  function pointerdown(e, item) {
    if (isLocked || e.button !== 0) return;
    const node = e.currentTarget;
    const box = grid.getBoundingClientRect(), r = node.getBoundingClientRect();
    const offX = e.clientX - r.left, offY = e.clientY - r.top;
    node.setPointerCapture(e.pointerId);

    const move = ev => {
      if (!drag && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 5) return;
      const px = ev.clientX - box.left - offX, py = ev.clientY - box.top - offY;
      const { w, h } = size(item);
      const x = Math.max(0, Math.min(cols - w, Math.round(px / (box.width / cols))));
      const y = Math.max(0, Math.min(rows - h, Math.round(py / (box.height / rows))));
      drag = { id: item.id, px, py, x, y, ok: fits(shown, item, x, y, diff) };
    };
    const end = ev => {
      node.removeEventListener('pointermove', move);
      node.removeEventListener('pointerup', end);
      node.removeEventListener('pointercancel', end);
      if (!drag) return;
      if (ev.type === 'pointerup' && drag.ok) { item.x = drag.x; item.y = drag.y; }
      drag = null;
      selected = item.id;
    };
    node.addEventListener('pointermove', move);
    node.addEventListener('pointerup', end);
    node.addEventListener('pointercancel', end);
  }

  function keydown(e, item) {
    if (isLocked) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(item.id); return; }
    if (e.key.toLowerCase() === 'r') { onblocked(!rotate(item.id)); return; }
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    for (let x = item.x + d[0], y = item.y + d[1]; x >= 0 && y >= 0 && x < cols && y < rows; x += d[0], y += d[1]) {
      if (fits(shown, item, x, y, diff)) { item.x = x; item.y = y; return; }
    }
  }

  // While dragging, the tile follows the pointer; afterwards every tile snaps back to its slot.
  $effect(() => {
    for (const item of shown) {
      const node = grid.querySelector(`[data-id="${item.id}"]`);
      if (!node) continue;
      node.style.cssText = position(item, diff);
      const dragging = drag?.id === item.id;
      node.classList.toggle('dragging', dragging);
      if (dragging) { node.style.left = drag.px + 'px'; node.style.top = drag.py + 'px'; }
    }
  });
</script>

<div class={{ locked: isLocked }} style="--cols:{cols};--rows:{rows}">
  <div class="case skin-{skin}">
    <div class="handle" aria-hidden="true"></div>
    <div class="grid" bind:this={grid} aria-label="Attaché case, {cols} by {rows} slots" onclick={e => { if (e.target === e.currentTarget) selected = null; }}>
      {#if shown.length === 0 && !isLocked}
        <div class="empty-hint" aria-hidden="true">
          <p>Your month starts here.</p>
          <p class="empty-sub">Tap <strong>+ Add to your case</strong> and pack what you'll live with.</p>
        </div>
      {/if}
      {#each shown as item (item.id)}
        <Tile {item} selected={item.id === selected} data-id={item.id}
          onpointerdown={e => pointerdown(e, item)}
          onclick={e => { e.stopPropagation(); selected = selected === item.id ? null : item.id; }}
          onkeydown={e => keydown(e, item)} />
      {/each}
      {#if drag}
        {const item = $derived(shown.find(i => i.id === drag.id))}
        <div class={['ghost', { bad: !drag.ok }]} style={position({ ...item, x: drag.x, y: drag.y }, diff)}></div>
      {/if}
    </div>
  </div>
  <div class="latches" aria-hidden="true"><span class="latch"></span><span class="latch"></span></div>
</div>
