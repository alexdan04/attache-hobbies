<script>
  import { COLS, ROWS, KEY, monthName } from './lib/config.js';
  import { size } from './lib/case.js';
  import { app, save, reload, lockCase, importCase, breakLock, graceUnlock, GRACE_MS } from './lib/state.svelte.js';
  import Case from './components/Case.svelte';
  import ItemPanel from './components/ItemPanel.svelte';
  import PackForm from './components/PackForm.svelte';
  import Month from './components/Month.svelte';
  import { renderCasePng, shareOrDownload } from './lib/exportPng.js';
  import { shareLink, decodeCase, caseFromPng } from './lib/share.js';

  let view = $state('case');
  let selected = $state(null), now = $state(Date.now()), saved = $state(true), notice = $state('');
  let dialog;
  let exporting = $state(false);
  let shared = $state(null);       // a case opened from a share link, read-only
  let pendingImport = $state(null); // payload waiting on replace confirmation
  let importDialog, fileInput;
  let ceremony = $state(false);
  let theme = $state(localStorage.getItem('attacheTheme') ?? 'dark');
  $effect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('attacheTheme', theme); });
  let welcome = $state(!location.hash.startsWith('#shared=') && location.hash !== '#about');
  let about = $state(location.hash === '#about');
  let holdProgress = $state(0), holdTimer = null, breakStep = $state(0);
  let breakDialog;
  let tonight = $state(null), tonightTimer = null;
  function pickTonight() {
    const open = app.items.filter(i => i.progress < 2);
    if (!open.length) { notice = 'Everything is finished. The shelf is proud of you.'; return; }
    clearInterval(tonightTimer);
    let ticks = 0;
    tonightTimer = setInterval(() => {
      const pick = open[Math.floor(Math.random() * open.length)];
      selected = pick.id; tonight = pick;
      if (++ticks > 14) { clearInterval(tonightTimer); notice = ''; }
    }, 110);
  }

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
      const blob = await renderCasePng({ items: app.items, monthLabel: label, locked: !!app.lock, broken: app.brokenLock?.count ?? 0, theme });
      const filename = `attache-${label.toLowerCase().replace(/\s+/g, '-')}.png`;
      await shareOrDownload(blob, filename, `My attaché for ${label}`);
    } catch {
      notice = 'The PNG export failed in this browser. A screenshot of the case still works.';
    } finally { exporting = false; }
  }
</script>

<svelte:window
  onhashchange={() => { about = location.hash === '#about'; loadShared(); }}
  ondragover={e => e.preventDefault()}
  ondrop={e => { e.preventDefault(); importPngFile(e.dataTransfer.files?.[0]); }}
  onstorage={e => e.key === KEY && reload()} />
<svelte:document onvisibilitychange={() => (now = Date.now())} />

<header>
  <h1>Attache Shelf <span class="tagline">the media consumption challenge</span></h1>
  <nav aria-label="Screens">
    <button onclick={() => (theme = theme === 'dark' ? 'light' : 'dark')} aria-label="Toggle light mode">{theme === 'dark' ? '☀ Light' : '☾ Dark'}</button>
    <button onclick={() => { location.hash = about ? 'case' : 'about'; }}>{about ? 'The case' : 'About'}</button>
  </nav>
</header>

{#if welcome && !about}
  <div class="welcome" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
    <div class="welcome-card">
      <p class="welcome-kicker">🧳 One month. One case.</p>
      <h2 id="welcome-title">Welcome to Attache Shelf</h2>
      <p>Pack the albums, books, games, films and TV you will live with this month into a little attaché case. If it doesn't fit, it doesn't come. Then lock the case — and let the shelf decide.</p>
      <div class="row">
        <button class="primary" onclick={() => (welcome = false)}>Open the case</button>
        <button onclick={() => { welcome = false; location.hash = 'about'; }}>Read more</button>
      </div>
    </div>
  </div>
{/if}

<main>
  {#if !saved}<p class="msg" role="alert">This browser isn't saving data, so your case will be lost when you close the page.</p>{/if}

  {#if about}
    <article class="about">
      <h2>Why an attaché case?</h2>
      <p>Attache Shelf was inspired by Cary The Snail's experiment: consuming only the physical media that fits on one small shelf for a month. No endless catalogue, no algorithmic next thing — just a shelf, chosen on purpose.</p>
      <p>Streaming made everything available and nothing chosen. This is the opposite: a small case that forces the question <em>what do I actually want this month?</em> — and makes the answer visible.</p>
      <h3>How it works</h3>
      <ul>
        <li><strong>Pack.</strong> Search albums, books, games, films and TV; covers come with them. Sizes are the constraint: a game takes 2×3, a film or album 2×2, a book 1×2. Forty slots, no more.</li>
        <li><strong>Lock.</strong> Snap the latches and the case freezes until the month ends. Breaking the lock is possible — real life happens — but it is marked honestly on your poster and share link.</li>
        <li><strong>Live with it.</strong> Mark things started and finished, check in each day, and let the shelf decide what tonight is.</li>
        <li><strong>Share.</strong> Export a poster — "Here is my attaché for this month" — or send a link with the whole case inside it. No accounts, no database: your case lives in your browser, and the poster carries a copy of it.</li>
      </ul>
      <p>Constraint creates intention. Pack less, enjoy it more.</p>
      <div class="row"><button class="primary" onclick={() => (location.hash = 'case')}>Open the case</button></div>
    </article>
  {:else if shared}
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
    {#if app.lock && now - app.lock.at < GRACE_MS}
      <div class="panel" style="margin-top:14px">
        <p class="hint">Grace period: you can still unlock cleanly for {Math.max(1, Math.ceil((app.lock.at + GRACE_MS - now) / 3600000))}h — fix any mistakes, no mark. After that, unlocking breaks the lock.</p>
        <button onclick={() => { if (graceUnlock()) { ceremony = false; notice = 'Unlocked inside the grace period. Fix it and lock again.'; } }}>Unlock (grace period)</button>
      </div>
    {/if}
    {#if app.lock}
      <div class="row" style="margin-top:14px">
        <button class="primary" onclick={pickTonight}>🎲 What tonight?</button>
        {#if tonight}<p class="hint">Tonight: <strong>{tonight.title}</strong></p>{/if}
      </div>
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

<footer>Inspired by <a href="https://youtu.be/8rVXuDUqt4c">Cary The Snail</a>'s shelf experiment. Saved in this browser only. Covers from <a href="https://coverartarchive.org">Cover Art Archive</a>, <a href="https://music.apple.com">Apple Music</a>, <a href="https://openlibrary.org">Open Library</a>, <a href="https://www.stremio.com">Cinemeta</a>, <a href="https://www.tvmaze.com">TVmaze</a>, <a href="https://www.wikidata.org">Wikidata</a>/Steam and <a href="https://www.freetogame.com">FreeToGame</a>.</footer>

<dialog bind:this={dialog}>
  <h2>Lock the case?</h2>
  <p>Your {app.items.length} items stay in the case until the end of {lastDay}. You can't add, remove, move or rotate anything. Breaking the lock later is possible, but it is marked honestly.</p>
  <!-- svelte-ignore a11y_autofocus -->
  <div class="row"><button class="primary" onclick={lock}>Lock it</button><button autofocus onclick={() => dialog.close()}>Keep packing</button></div>
</dialog>

<dialog bind:this={breakDialog}>
  {#if breakStep === 1}
    <h2>Break the lock?</h2>
    <p>The case opens and you can change anything. But the break is recorded: this month is marked "lock broken" on the poster and the share link.</p>
    <div class="row"><button onclick={confirmBreak}>I understand</button><button autofocus onclick={() => { breakStep = 0; breakDialog.close(); }}>Keep it locked</button></div>
  {:else}
    <h2>Really break it?</h2>
    <p>Nothing happens if the answer is no. The month is the shelf — unless real life says otherwise.</p>
    <div class="row"><button class="primary" onclick={confirmBreak}>Break the lock</button><button autofocus onclick={() => { breakStep = 0; breakDialog.close(); }}>Keep it locked</button></div>
  {/if}
</dialog>

<dialog bind:this={importDialog}>
  <h2>Replace your case?</h2>
  <p>This brings in {pendingImport?.items.length ?? 0} items{pendingImport?.month ? ` from ${pendingImport.month}` : ''} and replaces what is in your case now.</p>
  <div class="row"><button class="primary" onclick={confirmImport}>Replace my case</button><button autofocus onclick={() => { pendingImport = null; importDialog.close(); }}>Keep mine</button></div>
</dialog>
