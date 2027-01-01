<script>
  import { TYPES, COLOURS } from '../lib/config.js';
  import { add } from '../lib/state.svelte.js';
  import { suggest } from '../lib/covers.js';
  import CoverPicker from './CoverPicker.svelte';

  let { selected = $bindable() } = $props();
  let title = $state(''), type = $state('album'), colour = $state(COLOURS[4][1]);
  let cover = $state(null), coverAlt = $state(null), message = $state('');
  let query = $state(''); // what the person typed; picking a suggestion doesn't search again
  let results = $state([]), status = $state('idle'), open = $state(false), active = $state(-1);

  const kind = $derived(TYPES[type].search);
  const customRow = $derived(results.length); // the last row is always "add as typed"

  // Search shortly after typing stops. A newer keystroke cancels the older search.
  $effect(() => {
    const text = query.trim(), source = kind;
    results = []; active = -1;
    if (!source || text.length < 3) { status = 'idle'; return; }
    status = 'searching';
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        results = await suggest(source, text, stop.signal);
        status = results.length ? 'found' : 'none';
      } catch {
        if (!stop.signal.aborted) status = 'failed';
      }
    }, 700);
    return () => { clearTimeout(timer); stop.abort(); };
  });

  // keep the highlighted row visible in a long list
  $effect(() => { if (active >= 0) document.getElementById(`option-${active}`)?.scrollIntoView({ block: 'nearest' }); });

  function typed() { query = title; open = true; message = ''; }
  function changeType() { query = title; open = false; }

  function choose(i) {
    if (i < customRow) { title = results[i].title.slice(0, 80); cover = results[i].cover; coverAlt = results[i].coverAlt ?? null; }
    else { cover = null; coverAlt = null; }
    open = false; active = -1;
  }

  function keydown(e) {
    if (!open || status === 'idle') return;
    const count = results.length + 1;
    if (e.key === 'ArrowDown') { e.preventDefault(); active = (active + 1) % count; }
    else if (e.key === 'ArrowUp') { e.preventDefault(); active = (active <= 0 ? count : active) - 1; }
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); choose(active); }
    else if (e.key === 'Escape') { e.preventDefault(); open = false; }
  }

  function submit(e) {
    e.preventDefault();
    if (!title.trim()) { message = 'Type a title first.'; return; }
    const id = add({ title: title.trim(), type, colour, cover, coverAlt });
    if (!id) { message = 'No gap that size. Rearrange or rotate something, or take something out.'; return; }
    selected = id;
    title = ''; query = ''; cover = null; coverAlt = null; open = false; message = '';
  }

  const hideBroken = e => (e.currentTarget.style.visibility = 'hidden');
  const listed = $derived(open && status !== 'idle');
</script>

<section>
  <h2>Pack something</h2>
  <form onsubmit={submit} autocomplete="off">
    <div>
      <label for="type">Type</label>
      <select id="type" bind:value={type} onchange={changeType}>
        {#each Object.entries(TYPES) as [key, t]}<option value={key}>{t.label} ({t.w}×{t.h})</option>{/each}
      </select>
    </div>
    <div class="combo">
      <label for="title">Title</label>
      <input type="text" id="title" maxlength="80" bind:value={title} oninput={typed} onkeydown={keydown}
        onfocus={e => setTimeout(() => e.currentTarget.scrollIntoView({ block: 'center', behavior: 'smooth' }), 350)}
        onblur={() => setTimeout(() => (open = false), 150)} role="combobox" aria-expanded={listed} aria-controls="suggestions"
        aria-autocomplete="list" aria-activedescendant={listed && active >= 0 ? `option-${active}` : undefined}
        placeholder={{ music: 'Start typing an album or artist', books: 'Start typing a book title', games: 'Start typing a game title', films: 'Start typing a film title', tv: 'Start typing a show title' }[kind] ?? 'Type a title'}>
      {#if listed}
        <!-- choose on pointerdown: on touch, cancelling pointerdown can swallow the click entirely -->
        <ul class="results" id="suggestions" role="listbox">
          {#each results as r, i (r.id)}
            <!-- svelte-ignore a11y_click_events_have_key_events -->
            <li id="option-{i}" role="option" aria-selected={active === i} onpointerdown={e => { e.preventDefault(); choose(i); }} onclick={() => choose(i)}>
              {#if r.cover}<img src={r.cover} alt="" loading="lazy" onerror={hideBroken}>{:else}<span class="blank"></span>{/if}
              <span>{r.title}{#if r.note}<small>{r.note}</small>{/if}</span>
            </li>
          {/each}
          {#if status !== 'found'}
            <li class="note" role="presentation">{status === 'searching' ? 'Searching…' : status === 'none' ? 'No matches found.' : 'The search didn’t answer. Wait a few seconds and try again.'}</li>
          {/if}
          <!-- svelte-ignore a11y_click_events_have_key_events -->
          <li id="option-{customRow}" role="option" aria-selected={active === customRow} onpointerdown={e => { e.preventDefault(); choose(customRow); }} onclick={() => choose(customRow)}>
            <span>Use “{title.trim()}” as a custom title</span>
          </li>
        </ul>
      {/if}
    </div>
    <div class="full">
      <span>Colour</span>
      <div class="row">
        {#each COLOURS as [name, hex]}
          <button type="button" class="sw" style="--c:{hex}" title={name} aria-label={name} aria-pressed={colour === hex} onclick={() => (colour = hex)}></button>
        {/each}
      </div>
    </div>
    <div class="full">
      <CoverPicker {title} {type} {cover} {coverAlt} oncover={(c, alt) => { cover = c; coverAlt = alt; }} />
    </div>
    <div class="full row">
      <button type="submit" class="primary">Add to case</button>
    </div>
  </form>
  <p class="msg" role="status">{message}</p>
</section>
