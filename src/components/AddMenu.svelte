<script>
  import { TYPES, COLOURS, dims } from '../lib/config.js';
  import { app, add } from '../lib/state.svelte.js';
  import { firstSpot, size } from '../lib/case.js';
  import { suggest } from '../lib/covers.js';
  import CoverPicker from './CoverPicker.svelte';

  let { open = $bindable(false), selected = $bindable(), onnotice } = $props();

  const TABS = [
    ['game', '🎮 Games'], ['film', '🎬 Films'], ['boxset', '📺 TV'],
    ['album', '💿 Albums'], ['book', '📚 Books']
  ];
  const TRENDING = {
    game: 'Elden Ring', film: 'Dune', boxset: 'Severance',
    album: 'Depeche Mode', book: 'The Hobbit'
  };

  let type = $state('game');
  let query = $state('');
  let results = $state([]);
  let status = $state('idle'); // idle | loading | done | failed
  let pick = $state(null);
  let colour = $state(COLOURS[0][1]);
  let manualCover = $state(null), manualAlt = $state(null);
  let controller = null, timer = null, input;

  const free = $derived.by(() => {
    const d = dims(app.difficulty);
    return d.cols * d.rows - app.items.reduce((n, i) => n + size(i).w * size(i).h, 0);
  });
  const norm = t => t.toLowerCase().replace(/[^a-z0-9]/g, '');
  const inCase = r => app.items.some(i => i.type === type && norm(i.title) === norm(r.title));
  const pickFits = $derived(pick ? !!firstSpot(app.items, { type, id: 'new' }, app.difficulty) : false);

  async function runSearch(text) {
    controller?.abort();
    controller = new AbortController();
    status = 'loading';
    try {
      results = await suggest(TYPES[type].search, text, controller.signal);
      status = 'done';
    } catch (e) {
      if (e.name !== 'AbortError') status = 'failed';
    }
  }

  function queueSearch() {
    clearTimeout(timer);
    pick = null;
    const text = query.trim();
    if (text.length < 2) { results = []; status = 'idle'; loadTrending(); return; }
    timer = setTimeout(() => runSearch(text), 450);
  }

  function loadTrending() {
    if (query.trim()) return;
    runSearch(TRENDING[type]);
  }

  function switchType(next) {
    type = next; pick = null; results = []; query = '';
    loadTrending();
    input?.focus();
  }

  $effect(() => {
    if (open) { loadTrending(); setTimeout(() => input?.focus(), 60); }
  });

  function addPick() {
    if (!pick || !pickFits) return;
    const id = add({
      type, title: pick.title, colour,
      cover: manualCover ?? pick.cover ?? null,
      coverAlt: manualAlt ?? pick.coverAlt ?? null
    });
    if (id) {
      selected = id;
      onnotice?.(`${pick.title} packed.`);
      open = false; pick = null; query = ''; manualCover = null; manualAlt = null;
    }
  }

  function addCustom() {
    const title = query.trim();
    if (!title) return;
    pick = { title, cover: manualCover, coverAlt: manualAlt, note: 'Custom title' };
    addPick();
  }
</script>

{#if open}
  <div class="gallery" role="dialog" aria-modal="true" aria-label="Add to your case">
    <div class="gallery-card">
      <div class="gallery-head">
        <h2>Add to your case</h2>
        <p class="hint">{free} slots free</p>
        <button onclick={() => (open = false)} aria-label="Close">✕</button>
      </div>
      <div class="row" role="tablist" aria-label="Media type">
        {#each TABS as [key, label]}
          <button role="tab" aria-selected={type === key} class={type === key ? 'primary' : ''}
            onclick={() => switchType(key)}>{label}</button>
        {/each}
      </div>
      <input bind:this={input} bind:value={query} oninput={queueSearch}
        placeholder="Search {TYPES[type].label.toLowerCase()}s…"
        onkeydown={e => { if (e.key === 'Escape') open = false; if (e.key === 'Enter' && pick) addPick(); }} />
      {#if status === 'loading'}<p class="hint">Searching…</p>{/if}
      {#if status === 'failed'}<p class="hint">The search didn't answer. Wait a few seconds and try again.</p>{/if}
      {#if !query.trim() && results.length}<p class="hint">Popular right now — or search for yours.</p>{/if}
      <div class="poster-grid">
        {#each results as r (r.id ?? r.title)}
          <button class="poster" class:picked={pick === r} class:in-case={inCase(r)} disabled={inCase(r)}
            onclick={() => { pick = r; manualCover = null; manualAlt = null; }}>
            {#if inCase(r)}<span class="in-case-badge">✓ In your case</span>{/if}
            {#if r.cover}
              <img src={r.cover} alt="" loading="lazy" onerror={e => { if (r.coverAlt && e.currentTarget.src !== r.coverAlt) e.currentTarget.src = r.coverAlt; else e.currentTarget.remove(); }} />
            {:else}
              <span class="poster-blank" style="background:{colour}">{r.title}</span>
            {/if}
            <span class="poster-title">{r.title}</span>
            <span class="poster-note">{r.note ?? ''}</span>
          </button>
        {/each}
      </div>
      {#if status === 'done' && !results.length}
        <p class="hint">No matches. <button onclick={addCustom}>Use “{query.trim()}” as a custom title</button></p>
      {/if}
      <div class="gallery-foot">
        <div class="row" aria-label="Colour">
          {#each COLOURS as [name, hex]}
            <button class="swatch" style="background:{hex}" aria-label={name} aria-pressed={colour === hex}
              onclick={() => (colour = hex)}></button>
          {/each}
        </div>
        {#if pick}
          <p class="hint"><strong>{pick.title}</strong> takes {TYPES[type].w}×{TYPES[type].h} — {pickFits ? 'fits ✓' : 'no room in this case'}</p>
          <CoverPicker title={pick.title} {type} cover={manualCover ?? pick.cover} coverAlt={pick.coverAlt}
            oncover={(c, alt) => { manualCover = c; manualAlt = alt; }} />
        {/if}
        <button class="primary" disabled={!pick || !pickFits} onclick={addPick}>Add to case</button>
      </div>
    </div>
  </div>
{/if}
