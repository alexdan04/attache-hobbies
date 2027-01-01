// Title suggestions with cover art. All these services are free and need no API key,
// so nothing secret lives in this public frontend. Films and TV come from Cinemeta
// (Stremio's public catalogue) with TVmaze as a second opinion for shows; games are
// found via Wikipedia/Wikidata (which knows each game's Steam id, and Steam's cover
// URLs are predictable) plus the FreeToGame catalogue for free-to-play titles.

// Path A: IGDB + TMDB through our Cloudflare Worker proxy (worker/index.js).
// Empty until the worker is deployed; keyless sources cover until then,
// and remain the fallback if the proxy ever fails.
export const API_BASE = '';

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
// "Slipknot: Iowa" is split into artist and album.
function split(text) {
  const [artist, ...rest] = text.split(/:| - /);
  const album = words(rest.join(' ')).join(' ');
  return album ? { artist: words(artist).join(' '), album } : null;
}

async function musicBrainz(text, signal) {
  const parts = split(text);
  const query = parts ? `artist:"${parts.artist}" AND releasegroup:"${parts.album}"` : words(text).join(' ');
  const delay = Math.max(0, nextMusicSlot - Date.now());
  await wait(delay, signal);
  nextMusicSlot = Date.now() + 1100;
  const url = `https://musicbrainz.org/ws/2/release-group?fmt=json&limit=50${parts ? '' : '&dismax=true'}&query=${encodeURIComponent(query)}`;
  // it can be slow or busy, so give up after 4 seconds and rely on iTunes
  const timeout = typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(4000) : null;
  const combined = timeout && typeof AbortSignal.any === 'function' ? AbortSignal.any([signal, timeout]) : signal;
  const data = await getJson(url, combined);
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
const fromApple = data => (data.results ?? []).filter(r => r.collectionName).map(r => ({
    id: String(r.collectionId),
    title: `${r.artistName}: ${r.collectionName}`,
    note: r.releaseDate?.slice(0, 4) ?? '',
    artist: r.artistName,
    artistId: r.artistId,
    cover: r.artworkUrl100?.replace('100x100bb', '300x300bb') ?? null
}));

// iTunes via JSONP: some mobile networks/browsers block the fetch; a script
// tag to the same API still gets through.
function itunesJsonp(term, signal) {
  return new Promise((resolve, reject) => {
    const name = 'attacheItunes' + Math.random().toString(36).slice(2);
    const script = document.createElement('script');
    const cleanup = () => { delete window[name]; script.remove(); };
    window[name] = data => { cleanup(); resolve(fromApple(data)); };
    script.onerror = () => { cleanup(); reject(new Error('iTunes JSONP failed')); };
    signal.addEventListener('abort', () => { cleanup(); reject(signal.reason); }, { once: true });
    script.src = `https://itunes.apple.com/search?media=music&entity=album&limit=100&term=${term}&callback=${name}`;
    document.head.append(script);
  });
}

async function itunes(text, signal) {
  const term = encodeURIComponent(words(text).join(' '));
  try {
    return fromApple(await getJson(`https://itunes.apple.com/search?media=music&entity=album&limit=100&term=${term}`, signal));
  } catch (e) {
    if (signal.aborted) throw e;
    return itunesJsonp(term, signal);
  }
}

// Deezer via JSONP as a third opinion: keyless, and a different network path
// when Apple or MusicBrainz will not answer a particular phone.
function deezer(text, signal) {
  return new Promise((resolve, reject) => {
    const name = 'attacheDeezer' + Math.random().toString(36).slice(2);
    const script = document.createElement('script');
    const cleanup = () => { delete window[name]; script.remove(); };
    window[name] = data => {
      cleanup();
      resolve((data.data ?? []).map(r => ({
        id: 'deezer-' + r.id,
        title: `${r.artist?.name ?? ''}: ${r.title}`,
        note: '',
        artist: r.artist?.name ?? '',
        cover: r.cover_medium ?? r.cover ?? null
      })));
    };
    script.onerror = () => { cleanup(); reject(new Error('Deezer failed')); };
    signal.addEventListener('abort', () => { cleanup(); reject(signal.reason); }, { once: true });
    script.src = `https://api.deezer.com/search/album?q=${encodeURIComponent(words(text).join(' '))}&limit=50&output=jsonp&callback=${name}`;
    document.head.append(script);
  });
}

// Every album by one artist. The album search alone can leave some out.
async function discography(artistId, signal) {
  return fromApple(await getJson(`https://itunes.apple.com/lookup?id=${artistId}&entity=album&limit=200`, signal));
}

// When "Artist: Album" finds nothing, find the artist and look through all their albums.
async function byArtist({ artist, album }, signal) {
  const data = await getJson(`https://itunes.apple.com/search?media=music&entity=musicArtist&limit=1&term=${encodeURIComponent(artist)}`, signal);
  const id = data.results?.[0]?.artistId;
  if (!id) return [];
  const all = await discography(id, signal);
  return all.filter(r => words(album).every(w => r.title.toLowerCase().includes(w)));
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
  const answers = await Promise.allSettled([itunes(text, signal), musicBrainz(text, signal), deezer(text, signal)]);
  signal.throwIfAborted();
  const found = answers.flatMap(a => a.value ?? []);
  let complete = answers.every(a => a.status === 'fulfilled');

  const parts = split(text);
  const artist = found.find(r => r.artistId && sameAs(r.artist) === sameAs(text));
  try {
    if (artist) found.push(...await discography(artist.artistId, signal)); // you typed an artist
    else if (parts && !rank(found, text).length) found.push(...await byArtist(parts, signal));
  } catch {
    signal.throwIfAborted();
    complete = false;
  }

  let results = rank(found, parts?.artist ?? text);
  if (!results.length && !complete) {
    // Mobile networks drop requests; one patient retry before giving up.
    await wait(1200, signal);
    const retry = await Promise.allSettled([itunes(text, signal), deezer(text, signal)]);
    results = rank(retry.flatMap(a => a.value ?? []), parts?.artist ?? text);
    if (retry.some(a => a.status === 'fulfilled')) complete = true;
  }
  // "nothing found" is only trustworthy if every service answered
  if (!results.length && !complete) throw new Error('Search incomplete');
  return Object.assign(results, { complete });
}

async function googleBooks(text, signal) {
  const data = await getJson(`https://www.googleapis.com/books/v1/volumes?maxResults=20&q=${encodeURIComponent(text)}`, signal);
  return (data.items ?? []).map(v => ({
    id: `gb-${v.id}`,
    title: [v.volumeInfo.title, v.volumeInfo.authors?.[0]].filter(Boolean).join(', '),
    note: (v.volumeInfo.publishedDate ?? '').slice(0, 4),
    cover: v.volumeInfo.imageLinks?.thumbnail?.replace('http://', 'https://') ?? null
  }));
}

async function openLibraryBooks(text, signal) {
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

// Cinemeta: Stremio's public catalogue. Search is in the path, addon-style.
// Posters come in small/medium/large; medium is plenty for a case tile.
async function cinemeta(type, text, signal) {
  const data = await getJson(`https://v3-cinemeta.strem.io/catalog/${type}/top/search=${encodeURIComponent(text)}.json`, signal);
  return (data.metas ?? []).slice(0, 20).map(m => ({
    id: `${type}-${m.id}`,
    title: m.name,
    note: [m.releaseInfo, type === 'movie' ? 'Film' : 'TV series'].filter(Boolean).join(', '),
    cover: m.poster?.replace('/poster/small/', '/poster/medium/') ?? null
  }));
}

const films = (text, signal) => cinemeta('movie', text, signal);

// TVmaze knows shows Cinemeta misses (and the other way round), so ask both and merge.
async function tvmaze(text, signal) {
  const data = await getJson(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(text)}`, signal);
  return (data ?? []).map(({ show }) => ({
    id: `tvmaze-${show.id}`,
    title: show.name,
    note: [show.premiered?.slice(0, 4), show.genres?.[0], 'TV series'].filter(Boolean).join(', '),
    cover: show.image?.medium ?? show.image?.original ?? null
  }));
}

// Same title from two services is one result; keep the first cover, remember the other
// as a fallback in case the first image link ever dies.
function merge(found, text) {
  const unique = new Map();
  for (const r of found) {
    const key = sameAs(r.title) + (r.note.match(/\d{4}/)?.[0] ?? '');
    const seen = unique.get(key);
    if (!seen) unique.set(key, r);
    else if (!seen.cover && r.cover) seen.cover = r.cover;
    else if (r.cover && r.cover !== seen.cover && !seen.coverAlt) seen.coverAlt = r.cover;
  }
  const typed = sameAs(text);
  // Exact title always wins, even without a cover; cover presence only breaks ties.
  const score = r => (sameAs(r.title) === typed ? 0 : sameAs(r.title).startsWith(typed) ? 10 : 20) + (r.cover ? 0 : 3);
  return [...unique.values()].sort((a, b) => score(a) - score(b)).slice(0, 20);
}

async function tv(text, signal) {
  const answers = await Promise.allSettled([cinemeta('series', text, signal), tvmaze(text, signal)]);
  signal.throwIfAborted();
  const found = answers.flatMap(a => a.value ?? []);
  const norm = t => t.toLowerCase().replace(/[^a-z0-9]/g, '');
  for (const r of found) {
    if (!r.cover) r.cover = apple.find(a => norm(a.title) === norm(r.title))?.cover ?? null;
  }
  const results = merge(found, text);
  if (!results.length && answers.some(a => a.status === 'rejected')) throw new Error('Search incomplete');
  return results;
}

// Games: Wikipedia search finds the article, Wikidata knows the Steam app id and
// release year, and Steam cover art lives at a predictable URL per app id.
async function wikipediaGames(text, signal) {
  const params = new URLSearchParams({
    action: 'query', generator: 'search', gsrsearch: `${text} video game`, gsrlimit: '15',
    prop: 'pageprops|description', format: 'json', origin: '*'
  });
  const data = await getJson(`https://en.wikipedia.org/w/api.php?${params}`, signal);
  return Object.values(data.query?.pages ?? [])
    .sort((a, b) => (a.index ?? 99) - (b.index ?? 99))
    .filter(p => /video game/i.test(p.description ?? '') && !/soundtrack|expansion|fictional|character|director|designer|developer|producer|composer|boss|modding|award|licensor|franchise|series|company|studio/i.test(p.description))
    .map(p => ({ id: p.pageprops?.wikibase_item, title: p.title, note: p.description }))
    .filter(p => p.id);
}

// Entity search catches exact titles Wikipedia search ranks oddly (and vice versa).
async function wikidataGames(text, signal) {
  const params = new URLSearchParams({
    action: 'wbsearchentities', search: text, language: 'en', type: 'item', limit: '15', format: 'json', origin: '*'
  });
  const data = await getJson(`https://www.wikidata.org/w/api.php?${params}`, signal);
  return (data.search ?? [])
    .filter(r => /video game|computer game/i.test(r.description ?? '') && !/series|soundtrack|expansion|director|designer|developer|franchise/i.test(r.description))
    .map(r => ({ id: r.id, title: r.label, note: r.description }));
}

const claim = (entity, prop) => entity?.claims?.[prop]?.[0]?.mainsnak?.datavalue?.value;

async function gameCovers(found, signal) {
  if (!found.length) return found;
  const params = new URLSearchParams({
    action: 'wbgetentities', ids: found.map(r => r.id).join('|'), props: 'claims', format: 'json', origin: '*'
  });
  const data = await getJson(`https://www.wikidata.org/w/api.php?${params}`, signal);
  return found.map(r => {
    const entity = data.entities?.[r.id];
    const steam = claim(entity, 'P1733');
    const image = claim(entity, 'P18');
    const year = claim(entity, 'P577')?.time?.slice(1, 5);
    return {
      ...r,
      note: [year, 'Game'].filter(Boolean).join(', '),
      // Portrait library art suits a case tile; the wide capsule and any Wikimedia
      // image are fallbacks (newer Steam games moved art behind hashed paths).
      cover: steam ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${steam}/library_600x900.jpg`
        : image ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(image)}?width=300` : null,
      coverAlt: steam && image ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(image)}?width=300`
        : steam ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${steam}/capsule_616x353.jpg` : null
    };
  });
}

// Free-to-play catalogue: small enough to fetch once and search locally. It covers
// games Wikidata/Steam art misses (Marvel Rivals and friends).
let freeCatalogue = null;
async function freeToGame(text, signal) {
  freeCatalogue ??= getJson('https://www.freetogame.com/api/games', signal)
    .catch(e => { freeCatalogue = null; throw e; });
  const all = await freeCatalogue;
  const wanted = words(text);
  return all
    .filter(g => wanted.every(w => g.title.toLowerCase().includes(w)))
    .slice(0, 10)
    .map(g => ({
      id: `ftg-${g.id}`,
      title: g.title,
      note: [g.release_date?.slice(0, 4), g.genre, 'Game'].filter(Boolean).join(', '),
      cover: g.thumbnail ?? null
    }));
}

// App Store artwork: covers mobile/console-era games Steam never had
// (Minecraft and friends). Exact-title matches only, as a cover fallback.
async function appleGames(text, signal) {
  const params = new URLSearchParams({ term: text, entity: 'software', limit: '10' });
  const data = await getJson(`https://itunes.apple.com/search?${params}`, signal);
  return (data.results ?? [])
    .filter(r => r.artworkUrl100)
    .map(r => ({ title: r.trackName, cover: r.artworkUrl100.replace('100x100', '512x512') }));
}

async function games(text, signal) {
  const answers = await Promise.allSettled([wikipediaGames(text, signal), wikidataGames(text, signal), freeToGame(text, signal), appleGames(text, signal)]);
  signal.throwIfAborted();
  const [wiki, data, free, apple] = answers.map(a => a.value ?? []);
  const byId = new Map([...wiki, ...data].map(r => [r.id, r]));
  let found = [...free];
  try {
    found.push(...await gameCovers([...byId.values()].slice(0, 15), signal));
  } catch {
    signal.throwIfAborted();
    found.push(...byId.values()); // titles without covers still beat no results
  }
  const norm = t => t.toLowerCase().replace(/[^a-z0-9]/g, '');
  for (const r of found) {
    if (!r.cover) r.cover = apple.find(a => norm(a.title) === norm(r.title))?.cover ?? null;
  }
  const results = merge(found, text);
  if (!results.length && answers.some(a => a.status === 'rejected')) throw new Error('Search incomplete');
  return results;
}

async function viaProxy(path, text, signal) {
  const data = await getJson(`${API_BASE}/${path}?q=${encodeURIComponent(text)}`, signal);
  if (!Array.isArray(data) || !data.length) throw new Error('proxy empty');
  return data;
}

async function books(text, signal) {
  const answers = await Promise.allSettled([openLibraryBooks(text, signal), googleBooks(text, signal)]);
  signal.throwIfAborted();
  const [ol, gb] = answers.map(a => a.value ?? []);
  const results = merge([...ol, ...gb], text);
  if (!results.length && answers.some(a => a.status === 'rejected')) throw new Error('Search incomplete');
  return results;
}

const SEARCH = {
  music, books,
  games: async (text, signal) => API_BASE ? viaProxy('games', text, signal).catch(e => { signal.throwIfAborted(); return games(text, signal); }) : games(text, signal),
  films: async (text, signal) => API_BASE ? viaProxy('movies', text, signal).catch(e => { signal.throwIfAborted(); return films(text, signal); }) : films(text, signal),
  tv: async (text, signal) => API_BASE ? viaProxy('tv', text, signal).catch(e => { signal.throwIfAborted(); return tv(text, signal); }) : tv(text, signal)
};

export async function suggest(kind, text, signal) {
  if (!words(text).length) return [];
  const key = `${kind}|${text.toLowerCase()}`;
  if (cache.has(key)) return cache.get(key);
  const results = await SEARCH[kind](text, signal);
  // don't remember empty or partial answers, so typing it again tries again
  if (results.length && results.complete !== false) cache.set(key, results);
  return results;
}
