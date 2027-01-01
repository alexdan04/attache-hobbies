<script>
  import { TYPES } from '../lib/config.js';
  import { position } from '../lib/case.js';

  let { item, selected = false, tag = 'button', ...events } = $props();
  let broken = $state(false); // some items have no artwork: fall back to the colour tile
  let src = $state(null);
  $effect(() => { src = item.cover; broken = false; });
  // Try the fallback cover before giving up on artwork altogether.
  const onError = () => { if (item.coverAlt && src !== item.coverAlt) src = item.coverAlt; else broken = true; };
</script>

<svelte:element this={tag} type={tag === 'button' ? 'button' : undefined}
  class={['item', item.type, { sel: selected, done: item.progress === 2 }]}
  style={position(item)} title="{item.title} ({TYPES[item.type].label})"
  aria-label="{item.title}, {TYPES[item.type].label}{item.progress === 2 ? ', finished' : ''}" {...events}>
  <span class="face" style="--c:{item.colour}">
    {#if src && !broken}<img class="backdrop" src={src} alt="" draggable="false" aria-hidden="true"><img class="cover" src={src} alt="" draggable="false" onerror={onError}>{/if}
    <span class="name">{item.title}</span>
  </span>
  {#if item.progress === 2}<span class="tick">✓</span>{/if}
</svelte:element>
