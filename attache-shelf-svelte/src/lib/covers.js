// Title suggestions with cover art. All these services are free and need no API key.
// Games and films would need keys (IGDB, TMDB), which must not live in a public frontend.

const cache = new Map();
let nextMusicSlot = 0; // MusicBrainz asks for at most one request per second

const wait = (ms, signal) => new Promise((resolve, reject) => {
  const timer = setTimeout(resolve, ms);
  signal.addEventListener('abort', () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
});

async function getJson(url, signal) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Search failed (${res.status})`);
  return res.json();
}

const words = text => text.toLowerCase().split(/[^\p{L}\p{N}']+/u).filter(Boolean);

// MusicBrainz: open data. dismax=true takes plain words, searched across album and artist.
async function musicBrainz(text, signal) {
  const delay = Math.max(0, nextMusicSlot - Date.now());
  await wait(delay, signal);
  nextMusicSlot = Date.now() + 1100;
  const url = `https://musicbrainz.org/ws/2/release-group?fmt=json&dismax=true&limit=50&query=${encodeURIComponent(text)}`;
  // it can be slow or busy, so give up after 4 seconds and rely on iTunes
  const data = await getJson(url, AbortSignal.any([signal, AbortSignal.timeout(4000)]));
  return (data['release-groups'] ?? []).map(r => ({
    id: r.id,
    title: [r['artist-credit']?.map(a => a.name).join(', '), r.title].filter(Boolean).join(': '),
    note: [r['primary-type'], r['first-release-date']?.slice(0, 4)].filter(Boolean).join(', '),
    artist: r['artist-credit']?.[0]?.name ?? '',
    single: r['primary-type'] === 'Single',
    cover: `https://coverartarchive.org/release-group/${r.id}/front-250`
  }));
}

// Apple's iTunes Search API (about 20 requests a minute).
async function itunes(text, signal) {
  const data = await getJson(`https://itunes.apple.com/search?media=music&entity=album&limit=100&term=${encodeURIComponent(text)}`, signal);
  return (data.results ?? []).map(r => ({
    id: String(r.collectionId),
    title: `${r.artistName}: ${r.collectionName}`,
    note: r.releaseDate?.slice(0, 4) ?? '',
    artist: r.artistName,
    cover: r.artworkUrl100?.replace('100x100bb', '300x300bb') ?? null
  }));
}

// Deluxe and remastered editions count as the same album.
const sameAs = title => title.toLowerCase()
  .replace(/\s*[([][^)\]]*(deluxe|remaster|edition|anniversary|bonus|expanded)[^)\]]*[)\]]/g, '')
  .replace(/[^\p{L}\p{N}]+/gu, '');

// Albums by the artist you typed come first, then other albums, then EPs. Singles are left out.
function rank(found, text) {
  const typed = sameAs(text), unique = new Map();
  for (const r of found) {
    if (r.single || / - Single$/.test(r.title)) continue;
    const key = sameAs(r.title);
    if (!unique.has(key)) unique.set(key, r);
  }
  const score = r => (sameAs(r.artist) === typed ? 0 : 2) + (/ - EP$|^EP\b/.test(r.title) || r.note.startsWith('EP') ? 1 : 0);
  return [...unique.values()].sort((a, b) => score(a) - score(b)).slice(0, 60);
}

// Ask both at once, so one being busy or missing an album doesn't hide it.
async function music(text, signal) {
  const [apple, open] = await Promise.allSettled([itunes(text, signal), musicBrainz(text, signal)]);
  signal.throwIfAborted();
  if (apple.status === 'rejected' && open.status === 'rejected') throw apple.reason;
  return rank([...(apple.value ?? []), ...(open.value ?? [])], text);
}

async function books(text, signal) {
  const list = words(text);
  if (list.at(-1)?.length >= 3) list.push(list.pop() + '*');
  const data = await getJson(`https://openlibrary.org/search.json?limit=20&fields=key,title,author_name,cover_i,first_publish_year&q=${encodeURIComponent(list.join(' '))}`, signal);
  return (data.docs ?? []).map(d => ({
    id: d.key,
    title: [d.title, d.author_name?.[0]].filter(Boolean).join(', '),
    note: String(d.first_publish_year ?? ''),
    cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : null
  }));
}

export async function suggest(kind, text, signal) {
  if (!words(text).length) return [];
  const key = `${kind}|${text.toLowerCase()}`;
  if (!cache.has(key)) cache.set(key, await (kind === 'music' ? music : books)(text, signal));
  return cache.get(key);
}
