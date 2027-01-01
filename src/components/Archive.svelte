<script>
  import { monthName } from '../lib/config.js';
  import { app } from '../lib/state.svelte.js';
  import Tile from './Tile.svelte';

  const done = s => s.items.filter(i => i.progress === 2).length;
  const rate = s => (s.items.length ? done(s) / s.items.length : 0);
  const percent = n => Math.round(n * 100);
  const average = $derived(app.archive.reduce((n, s) => n + rate(s), 0) / app.archive.length);
  const best = $derived(app.archive.reduce((a, b) => (rate(b) > rate(a) ? b : a), app.archive[0]));
</script>

{#if !app.archive.length}
  <section><h2>No past cases yet</h2><p>When a locked month ends, archive it and it will appear here.</p></section>
{:else}
  <section>
    <h2>{percent(average)}% finished on average</h2>
    <p>Best month: {monthName(best.month)}, {percent(rate(best))}% finished.</p>
  </section>
  {#each app.archive as s}
    {const marks = $derived(Object.values(s.checkins))}
    <article class="past">
      <h2>{monthName(s.month)}</h2>
      <p class="hint">{done(s)} of {s.items.length} finished.{s.brokenLock ? ` Lock broken${s.brokenLock.count > 1 ? ` ×${s.brokenLock.count}` : ''}.` : ''}{marks.length ? ` On the shelf ${marks.filter(Boolean).length} of ${marks.length} days logged.` : ''}</p>
      <div class="case"><div class="grid mini">{#each s.items as item (item.id)}<Tile {item} tag="div" />{/each}</div></div>
      <ul>{#each s.items as item}<li>{item.title}: {['not started', 'started', 'finished'][item.progress]}</li>{/each}</ul>
    </article>
  {/each}
{/if}
