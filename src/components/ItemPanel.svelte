<script>
  import { TYPES } from '../lib/config.js';
  import { size, canRotate } from '../lib/case.js';
  import { app, remove, rotate } from '../lib/state.svelte.js';
  import CoverPicker from './CoverPicker.svelte';

  let { selected, onblocked } = $props();
  const item = $derived(app.items.find(i => i.id === selected));
</script>

<section class="panel" aria-live="polite">
  {#if !item}
    <p class="hint" style="margin:0">Drag to rearrange. Tap something to mark progress, rotate it or take it out. Keyboard: arrows move, R rotates, Delete removes.</p>
  {:else}
    <h2>{item.title}</h2>
    <p class="hint">{TYPES[item.type].label}, {size(item).w}×{size(item).h}</p>
    <div class="row">
      {#each ['Not started', 'Started', `Finished (${TYPES[item.type].verb})`] as label, i}
        <button aria-pressed={item.progress === i} onclick={() => (item.progress = i)}>{label}</button>
      {/each}
      {#if canRotate(item)}<button onclick={() => onblocked(!rotate(item.id))}>Rotate</button>{/if}
      <button onclick={() => remove(item.id)}>Take out of case</button>
    </div>
    <CoverPicker title={item.title} type={item.type} cover={item.cover} coverAlt={item.coverAlt}
      oncover={(c, alt) => { item.cover = c; item.coverAlt = alt; }} />
  {/if}
</section>
