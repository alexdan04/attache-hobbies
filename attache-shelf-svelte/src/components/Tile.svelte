<script>
  import { TYPES } from '../lib/config.js';
  import { position } from '../lib/case.js';

  let { item, selected = false, tag = 'button', ...events } = $props();
  let broken = $state(false); // some albums have no artwork: fall back to the colour tile
  $effect(() => { item.cover; broken = false; });
</script>

<svelte:element this={tag} type={tag === 'button' ? 'button' : undefined}
  class={['item', item.type, { sel: selected, done: item.progress === 2 }]}
  style={position(item)} title="{item.title} ({TYPES[item.type].label})"
  aria-label="{item.title}, {TYPES[item.type].label}{item.progress === 2 ? ', finished' : ''}" {...events}>
  <span class="face" style="--c:{item.colour}">
    {#if item.cover && !broken}<img src={item.cover} alt="" draggable="false" onerror={() => (broken = true)}>{/if}
    <span class="name">{item.title}</span>
  </span>
  {#if item.progress === 2}<span class="tick">✓</span>{/if}
</svelte:element>
