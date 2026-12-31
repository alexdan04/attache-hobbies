<script>
  // Manual cover art: upload a file, paste an image (Ctrl+V or a URL), or go find
  // one on Google Images and bring it back. Uploads are shrunk before saving, since
  // the whole case lives in localStorage and phone photos are enormous.
  let { title = '', type = 'album', cover = null, coverAlt = null, oncover } = $props();

  let url = $state(''), error = $state(''), busy = $state(false), fileInput;

  const SEARCH_WORD = { album: 'album cover', book: 'book cover', game: 'game box art', film: 'movie poster', boxset: 'tv series poster' };
  const googleUrl = $derived(title.trim()
    ? `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(`${title.trim()} ${SEARCH_WORD[type] ?? 'cover'}`)}`
    : null);

  const set = (next, alt = null) => { error = ''; oncover?.(next, alt); };

  // Downscale to at most 600px and re-encode as JPEG, so a cover costs tens of KB.
  async function shrink(file) {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return canvas.toDataURL('image/jpeg', 0.82);
  }

  async function takeFile(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) { error = 'That file is not an image.'; return; }
    busy = true;
    try {
      set(file.type === 'image/svg+xml' && file.size < 200_000
        ? await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
          })
        : await shrink(file));
    } catch {
      error = 'Could not read that image. Try a JPG or PNG.';
    } finally {
      busy = false;
    }
  }

  function useUrl() {
    const value = url.trim();
    if (!/^(https?:\/\/|data:image\/)/i.test(value)) { error = 'Paste a direct image link (starting with https://).'; return; }
    set(value);
    url = '';
  }

  // Ctrl+V an image copied from Google Images straight into the case.
  function paste(e) {
    const file = [...(e.clipboardData?.files ?? [])].find(f => f.type.startsWith('image/'));
    if (file) { e.preventDefault(); takeFile(file); }
  }

  const previewError = e => {
    if (coverAlt && e.currentTarget.src !== coverAlt) e.currentTarget.src = coverAlt;
    else error = 'That cover link did not load. Upload the image instead — some sites block hotlinking.';
  };
</script>

<div class="cover-picker" onpaste={paste}>
  <span class="cover-label">Cover</span>
  <div class="row">
    {#if cover}<img class="preview" src={cover} alt="Cover preview" onerror={previewError}>{/if}
    <button type="button" disabled={busy} onclick={() => fileInput.click()}>{busy ? 'Reading…' : cover ? 'Replace cover…' : 'Add cover…'}</button>
    <input bind:this={fileInput} type="file" accept="image/*" hidden onchange={e => { takeFile(e.currentTarget.files[0]); e.currentTarget.value = ''; }}>
    {#if googleUrl}
      <a class="buttonlike" href={googleUrl} target="_blank" rel="noopener noreferrer">Search Google Images ↗</a>
    {:else}
      <span class="hint">Type a title to search Google Images for its cover.</span>
    {/if}
    {#if cover}<button type="button" onclick={() => set(null)}>Remove cover</button>{/if}
  </div>
  <div class="row cover-url">
    <input type="url" bind:value={url} placeholder="…or paste an image link, or copy an image and press Ctrl+V here"
      aria-label="Cover image link" onkeydown={e => { if (e.key === 'Enter') { e.preventDefault(); useUrl(); } }}>
    <button type="button" disabled={!url.trim()} onclick={useUrl}>Use link</button>
  </div>
  {#if error}<p class="msg" role="alert">{error}</p>{/if}
</div>
