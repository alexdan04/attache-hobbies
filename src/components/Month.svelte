<script>
  import { dayKey } from '../lib/config.js';
  import { app, finishCase } from '../lib/state.svelte.js';

  let { now } = $props();
  const over = $derived(now >= app.lock.until);
  const today = $derived(app.checkins[dayKey(new Date(now))]);
  const marks = $derived(Object.values(app.checkins));
  const log = v => { if (Date.now() < app.lock.until) app.checkins[dayKey(new Date())] = v; };
</script>

<section>
  {#if over}
    <div class="panel">
      <h2>The month is over</h2>
      <p>Mark anything you still need to, export the poster if you want to keep it, then pack the next case.</p>
      <button class="primary" onclick={finishCase}>Pack a new case</button>
    </div>
  {:else}
    <div class="panel">
      <h2>Stayed on the shelf today?</h2>
      <div class="row" style="margin-top:12px">
        <button aria-pressed={today === true} onclick={() => log(true)}>Yes</button>
        <button aria-pressed={today === false} onclick={() => log(false)}>Not today</button>
      </div>
      <p class="hint">{marks.length ? `On the shelf ${marks.filter(Boolean).length} of ${marks.length} days logged.` : 'An honest log. Nothing happens if the answer is no.'}</p>
    </div>
  {/if}
</section>
