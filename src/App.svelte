<script>
  import { COLS, ROWS, KEY, monthName } from './lib/config.js';
  import { size } from './lib/case.js';
  import { app, save, reload, lockCase, importCase, breakLock } from './lib/state.svelte.js';
  import Case from './components/Case.svelte';
  import ItemPanel from './components/ItemPanel.svelte';
  import PackForm from './components/PackForm.svelte';
  import Month from './components/Month.svelte';
  import Archive from './components/Archive.svelte';
  import { renderCasePng, shareOrDownload } from './lib/exportPng.js';
  import { shareLink, decodeCase, caseFromPng } from './lib/share.js';

  let view = $state(location.hash === '#archive' ? 'archive' : 'case');
  let selected = $state(null), now = $state(Date.now()), saved = $state(true), notice = $state('');
  let dialog;
  let exporting = $state(false);
  let shared = $state(null);       // a case opened from a share link, read-only
  let pendingImport = $state(null); // payload waiting on replace confirmation
  let importDialog, fileInput;
  let ceremony = $state(false);
  let holdProgress = $state(0), holdTimer = null, breakStep = $state(0);
  let breakDialog;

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
  function lock() { lockCase(); now = Date.now(); selected = null; dialog.close(); ceremony = true; }

  // A share link carries the whole case in the URL: show it read-only,
  // never overwrite the visitor's own case without asking.
  async function loadShared() {
    const match = location.hash.match(/^#shared=(.+)$/);
    if (!match) { shared = null; return; }
    try {
      const payload = await decodeCase(match[1]);
      shared = { month: payload.month ?? 'Shared case', broken: payload.broken ?? 0, items: payload.items.map((item, i) => ({ progress: 0, ...item, id: 'shared-' + i })) };
      view = 'case';
    } catch { notice = 'That share link could not be read.'; }
  }
  loadShared();

  async function copyShareLink() {
    notice = '';
    try {
      const link = await shareLink(app.items, monthName(app.lock ? app.lock.at : now), app.brokenLock?.count ?? 0);
      if (navigator.share) { await navigator.share({ title: 'My attaché', url: link }); }
      else { await navigator.clipboard.writeText(link); notice = 'Share link copied. Anyone opening it sees this case.'; }
    } catch (e) { if (e.name !== 'AbortError') notice = 'Could not create the share link in this browser.'; }
  }

  async function importPngFile(file) {
    if (!file) return;
    notice = '';
    try {
      pendingImport = await caseFromPng(file);
      importDialog.showModal();
    } catch { notice = 'No case data found in that picture. Export a PNG from Attache Shelf and drop that one in.'; }
  }

  function confirmImport() {
    importCase(pendingImport.items);
    pendingImport = null;
    shared = null;
    selected = null;
    location.hash = 'case';
    importDialog.close();
    notice = 'Case imported. It is yours to pack from here.';
  }

  // Break-glass: hold for two seconds while the case strains, then confirm twice.
  function holdStart() {
    holdProgress = 0;
    const started = Date.now();
    holdTimer = setInterval(() => {
      holdProgress = Math.min(1, (Date.now() - started) / 2000);
      if (holdProgress >= 1) { holdEnd(); breakStep = 1; breakDialog.showModal(); }
    }, 30);
  }
  function holdEnd() { clearInterval(holdTimer); holdTimer = null; holdProgress = 0; }
  function confirmBreak() {
    if (breakStep === 1) { breakStep = 2; return; }
    breakLock();
    ceremony = false;
    breakStep = 0;
    breakDialog.close();
    notice = 'Lock broken. The case is open, and the record says so.';
  }

  async function exportPng() {
    exporting = true; notice = '';
    try {
      const label = monthName(app.lock ? app.lock.at : now);
      const blob = await renderCasePng({ items: app.items, monthLabel: label, locked: !!app.lock, broken: app.brokenLock?.count ?? 0 });
      const filename = `attache-${label.toLowerCase().replace(/\s+/g, '-')}.png`;
      await shareOrDownload(blob, filename, `My attaché for ${label}`);
    } catch {
      notice = 'The PNG export failed in this browser. A screenshot of the case still works.';
    } finally { exporting = false; }
  }
</script>

<svelte:window
  onhashchange={() => { view = location.hash === '#archive' ? 'archive' : 'case'; loadShared(); }}
  ondragover={e => e.preventDefault()}
  ondrop={e => { e.preventDefault(); importPngFile(e.dataTransfer.files?.[0]); }}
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

  {#if shared}
   <div class="layout"><div class="stage">
    <div class="status">
      <h2>{shared.month}</h2>
      <p>A shared case, {shared.items.length} items.{shared.broken ? ' Lock broken.' : ''} Yours is untouched.</p>
    </div>
    <Case items={shared.items} locked={true} bind:selected onblocked={blocked} />
    <p class="msg" role="status">{notice}</p>
   </div><div class="side">
    <div class="row" style="margin-top:14px">
      <button class="primary" onclick={() => { pendingImport = shared; importDialog.showModal(); }}>Make it mine</button>
      <button onclick={() => { shared = null; location.hash = 'case'; }}>Back to my case</button>
    </div>
   </div></div>
  {:else if view === 'archive'}
    <Archive />
  {:else}
   <div class="layout"><div class="stage">
    <div class="status">
      <h2>{monthName(app.lock ? app.lock.at : now)}</h2>
      <p>
        {#if app.lock}{now >= app.lock.until ? 'Month over' : `Locked, ${days} ${days === 1 ? 'day' : 'days'} left`}. {done} of {app.items.length} finished.
        {:else}{used} of {COLS * ROWS} slots filled{/if}{#if app.brokenLock} <span class="broken-note">Lock broken{app.brokenLock.count > 1 ? ` ×${app.brokenLock.count}` : ''}.</span>{/if}
      </p>
    </div>
    <Case bind:selected onblocked={blocked} celebrate={ceremony} breaking={holdProgress > 0} />
    <p class="msg" role="status">{notice}</p>
    {#if ceremony && app.lock}
      <section class="ceremony">
        <h2>Locked. 🔒</h2>
        <p>Here is your attaché for {monthName(app.lock.at)}. {app.items.length} items, no take-backs — the month is the shelf now.</p>
        <div class="row">
          <button class="primary" onclick={exportPng} disabled={exporting}>{exporting ? 'Drawing your attaché…' : 'Export PNG'}</button>
          <button onclick={copyShareLink}>Share link</button>
          <button onclick={() => (ceremony = false)}>Done</button>
        </div>
      </section>
    {/if}
   </div><div class="side">
    <ItemPanel {selected} onblocked={blocked} />
    <div class="row" style="margin-top:14px">
      {#if app.items.length}
        <button onclick={exportPng} disabled={exporting}>{exporting ? 'Drawing your attaché…' : 'Export PNG'}</button>
        <button onclick={copyShareLink}>Share link</button>
      {/if}
      <button onclick={() => fileInput.click()}>Import PNG</button>
      <input bind:this={fileInput} type="file" accept="image/png" hidden
        onchange={e => { importPngFile(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }}>
      <p class="hint">Share the poster or a link, or drop an exported PNG anywhere on the page to restore its case.</p>
    </div>
    {#if app.lock}
      <Month {now} />
      <div class="row" style="margin-top:14px">
        <button class="hold" onpointerdown={holdStart} onpointerup={holdEnd} onpointerleave={holdEnd} oncontextmenu={e => e.preventDefault()}>
          <span class="fill" style="transform:scaleX({holdProgress})"></span>
          <span>{holdProgress > 0 ? 'Hold to break the lock…' : 'Break the lock (hold)'}</span>
        </button>
        <p class="hint">Real life happens. Breaking it is allowed, and marked.</p>
      </div>
    {:else}
      <PackForm bind:selected />
      <div class="row">
        <button class="primary" disabled={!app.items.length} onclick={() => dialog.showModal()}>Lock the case</button>
        <p class="hint">{app.items.length ? `Freezes these ${app.items.length} until the month ends.` : 'Add something before you lock.'}</p>
      </div>
    {/if}
   </div></div>
  {/if}
</main>

<footer>Saved in this browser only. Covers from <a href="https://coverartarchive.org">Cover Art Archive</a>, <a href="https://music.apple.com">Apple Music</a>, <a href="https://openlibrary.org">Open Library</a>, <a href="https://www.stremio.com">Cinemeta</a>, <a href="https://www.tvmaze.com">TVmaze</a>, <a href="https://www.wikidata.org">Wikidata</a>/Steam and <a href="https://www.freetogame.com">FreeToGame</a>.</footer>

<dialog bind:this={dialog}>
  <h2>Lock the case?</h2>
  <p>Your {app.items.length} items stay in the case until the end of {lastDay}. You can't add, remove, move or rotate anything. Breaking the lock later is possible, but it is marked honestly.</p>
  <!-- svelte-ignore a11y_autofocus -->
  <div class="row"><button class="primary" onclick={lock}>Lock it</button><button autofocus onclick={() => dialog.close()}>Keep packing</button></div>
</dialog>

<dialog bind:this={breakDialog}>
  {#if breakStep === 1}
    <h2>Break the lock?</h2>
    <p>The case opens and you can change anything. But the break is recorded: this month is marked "lock broken" on the poster, the share link and in the archive.</p>
    <div class="row"><button onclick={confirmBreak}>I understand</button><button autofocus onclick={() => { breakStep = 0; breakDialog.close(); }}>Keep it locked</button></div>
  {:else}
    <h2>Really break it?</h2>
    <p>Nothing happens if the answer is no. The month is the shelf — unless real life says otherwise.</p>
    <div class="row"><button class="primary" onclick={confirmBreak}>Break the lock</button><button autofocus onclick={() => { breakStep = 0; breakDialog.close(); }}>Keep it locked</button></div>
  {/if}
</dialog>

<dialog bind:this={importDialog}>
  <h2>Replace your case?</h2>
  <p>This brings in {pendingImport?.items.length ?? 0} items{pendingImport?.month ? ` from ${pendingImport.month}` : ''} and replaces what is in your case now. Your archive stays as it is.</p>
  <div class="row"><button class="primary" onclick={confirmImport}>Replace my case</button><button autofocus onclick={() => { pendingImport = null; importDialog.close(); }}>Keep mine</button></div>
</dialog>
