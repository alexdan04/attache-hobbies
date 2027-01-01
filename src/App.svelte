<script>
  import { COLS, ROWS, KEY, monthName } from './lib/config.js';
  import { size } from './lib/case.js';
  import { app, save, reload, lockCase } from './lib/state.svelte.js';
  import Case from './components/Case.svelte';
  import ItemPanel from './components/ItemPanel.svelte';
  import PackForm from './components/PackForm.svelte';
  import Month from './components/Month.svelte';
  import Archive from './components/Archive.svelte';
  import { renderCasePng, shareOrDownload } from './lib/exportPng.js';

  let view = $state(location.hash === '#archive' ? 'archive' : 'case');
  let selected = $state(null), now = $state(Date.now()), saved = $state(true), notice = $state('');
  let dialog;
  let exporting = $state(false);

  $effect(() => { saved = save(); });
  $effect(() => { const t = setInterval(() => (now = Date.now()), 15000); return () => clearInterval(t); });

  const used = $derived(app.items.reduce((n, i) => n + size(i).w * size(i).h, 0));
  const done = $derived(app.items.filter(i => i.progress === 2).length);
  const days = $derived(app.lock ? Math.max(0, Math.ceil((app.lock.until - now) / 864e5)) : 0);
  const lastDay = $derived.by(() => {
    const d = new Date(now);
    return new Date(d.getFullYear(), d.getMonth() + 1, 0).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  });

  const blocked = isBlocked => (notice = isBlocked ? 'No room to turn that. Make a gap first.' : '');
  const go = v => { view = v; location.hash = v; };
  function lock() { lockCase(); now = Date.now(); selected = null; dialog.close(); }

  async function exportPng() {
    exporting = true; notice = '';
    try {
      const label = monthName(app.lock ? app.lock.at : now);
      const blob = await renderCasePng({ items: app.items, monthLabel: label, locked: !!app.lock });
      const filename = `attache-${label.toLowerCase().replace(/\s+/g, '-')}.png`;
      await shareOrDownload(blob, filename, `My attaché for ${label}`);
    } catch {
      notice = 'The PNG export failed in this browser. A screenshot of the case still works.';
    } finally { exporting = false; }
  }
</script>

<svelte:window
  onhashchange={() => (view = location.hash === '#archive' ? 'archive' : 'case')}
  onstorage={e => e.key === KEY && reload()} />
<svelte:document onvisibilitychange={() => (now = Date.now())} />

<header>
  <h1>Attache Shelf</h1>
  <nav aria-label="Screens">
    <button aria-pressed={view === 'case'} onclick={() => go('case')}>The case</button>
    <button aria-pressed={view === 'archive'} onclick={() => go('archive')}>Archive</button>
  </nav>
</header>

<main>
  {#if !saved}<p class="msg" role="alert">This browser isn't saving data, so your case will be lost when you close the page.</p>{/if}

  {#if view === 'archive'}
    <Archive />
  {:else}
    <div class="status">
      <h2>{monthName(app.lock ? app.lock.at : now)}</h2>
      <p>
        {#if app.lock}{now >= app.lock.until ? 'Month over' : `Locked, ${days} ${days === 1 ? 'day' : 'days'} left`}. {done} of {app.items.length} finished.
        {:else}{used} of {COLS * ROWS} slots filled{/if}
      </p>
    </div>
    <Case bind:selected onblocked={blocked} />
    <p class="msg" role="status">{notice}</p>
    <ItemPanel {selected} onblocked={blocked} />
    {#if app.items.length}
      <div class="row" style="margin-top:14px">
        <button onclick={exportPng} disabled={exporting}>{exporting ? 'Drawing your attaché…' : 'Export PNG'}</button>
        <p class="hint">Here is your attaché for this month, as a picture to share.</p>
      </div>
    {/if}
    {#if app.lock}
      <Month {now} />
    {:else}
      <PackForm bind:selected />
      <div class="row">
        <button class="primary" disabled={!app.items.length} onclick={() => dialog.showModal()}>Lock the case</button>
        <p class="hint">{app.items.length ? `Freezes these ${app.items.length} until the month ends.` : 'Add something before you lock.'}</p>
      </div>
    {/if}
  {/if}
</main>

<footer>Saved in this browser only. Covers from <a href="https://coverartarchive.org">Cover Art Archive</a>, <a href="https://music.apple.com">Apple Music</a>, <a href="https://openlibrary.org">Open Library</a>, <a href="https://www.stremio.com">Cinemeta</a>, <a href="https://www.tvmaze.com">TVmaze</a>, <a href="https://www.wikidata.org">Wikidata</a>/Steam and <a href="https://www.freetogame.com">FreeToGame</a>.</footer>

<dialog bind:this={dialog}>
  <h2>Lock the case?</h2>
  <p>Your {app.items.length} items stay in the case until the end of {lastDay}. You can't add, remove, move or rotate anything, and there is no unlock button.</p>
  <!-- svelte-ignore a11y_autofocus -->
  <div class="row"><button class="primary" onclick={lock}>Lock it</button><button autofocus onclick={() => dialog.close()}>Keep packing</button></div>
</dialog>
