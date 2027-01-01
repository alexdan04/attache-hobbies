<script>
  import { PACKS } from '../lib/packs.js';
  import { TYPES, COLOURS, DIFFICULTIES } from '../lib/config.js';
  import { app, importCase } from '../lib/state.svelte.js';
  import { firstSpot } from '../lib/case.js';
  import { suggest } from '../lib/covers.js';
  import Case from './Case.svelte';

  let { open = $bindable(false), onnotice } = $props();
  let preview = $state(null); // { pack, items }
  let loading = $state('');

  const norm = t => t.toLowerCase().replace(/[^a-z0-9]/g, '');

  async function openPack(pack) {
    loading = pack.id;
    const items = [];
    for (const [index, [type, title]] of pack.items.entries()) {
      let cover = null, coverAlt = null;
      try {
        const results = await suggest(TYPES[type].search, title, new AbortController().signal);
        const hit = results.find(r => norm(r.title) === norm(title) && r.cover)
          ?? results.find(r => norm(r.title).startsWith(norm(title)) && r.cover)
          ?? results.find(r => r.cover) ?? results[0];
        cover = hit?.cover ?? null; coverAlt = hit?.coverAlt ?? null;
      } catch { /* colour tile it is */ }
      const item = { id: `pack-${index}`, type, title, colour: COLOURS[index % COLOURS.length][1], cover, coverAlt, rot: false };
      const spot = firstSpot(items, item, pack.difficulty);
      if (spot) items.push({ ...item, ...spot });
    }
    loading = '';
    preview = { pack, items };
  }

  function makeMine() {
    const { pack, items } = preview;
    if (app.items.length && !confirm(`Replace your case with ${pack.name}? Your ${app.items.length} packed items will be removed.`)) return;
    importCase(items, pack.difficulty);
    onnotice?.(`${pack.name} is yours. ${DIFFICULTIES[pack.difficulty].label} briefcase, ${items.length} items. Make it your month.`);
    preview = null; open = false;
  }
</script>

{#if open}
  <div class="gallery" role="dialog" aria-modal="true" aria-label="Mood packs">
    <div class="gallery-card">
      <div class="gallery-head">
        <h2>{preview ? `${preview.pack.emoji} ${preview.pack.name}` : '🎒 Mood packs'}</h2>
        <button onclick={() => { if (preview) preview = null; else open = false; }}>{preview ? '← All packs' : '✕ Close'}</button>
      </div>
      {#if !preview}
        <p class="hint">Curated cases for a mood. Pick one, preview it, make it yours.</p>
        <div class="pack-grid">
          {#each PACKS as pack (pack.id)}
            <button class="pack-card" onclick={() => openPack(pack)} disabled={loading === pack.id}>
              <span class="pack-emoji">{pack.emoji}</span>
              <span class="pack-name">{pack.name}</span>
              <span class="pack-diff">{DIFFICULTIES[pack.difficulty].label} briefcase</span>
              <span class="pack-story">{loading === pack.id ? 'Packing…' : pack.story}</span>
              <span class="pack-items">{pack.items.map(i => i[1]).join(' · ')}</span>
            </button>
          {/each}
        </div>
      {:else}
        <p class="hint">{preview.pack.story} · {DIFFICULTIES[preview.pack.difficulty].label} briefcase · {preview.items.length} items</p>
        <Case items={preview.items} locked={true} difficulty={preview.pack.difficulty} selected={null} onblocked={() => {}} />
        <div class="gallery-foot">
          <button class="primary" onclick={makeMine}>Make it mine</button>
        </div>
      {/if}
    </div>
  </div>
{/if}
