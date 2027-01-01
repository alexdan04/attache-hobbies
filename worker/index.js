// Attache Shelf API proxy — Cloudflare Worker.
// Holds the IGDB (Twitch) and TMDB secrets so they never ship in the website.
// Secrets to set in Cloudflare: TWITCH_CLIENT_ID, TWITCH_CLIENT_SECRET, TMDB_TOKEN
const ALLOWED = ['https://alexdan04.github.io', 'http://localhost:5173'];

function cors(origin) {
  return {
    'Access-Control-Allow-Origin': ALLOWED.includes(origin) ? origin : ALLOWED[0],
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Content-Type': 'application/json'
  };
}
const json = (data, origin, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: cors(origin) });

let igdbToken = null, igdbExpiry = 0;
async function getIgdbToken(env) {
  if (igdbToken && Date.now() < igdbExpiry) return igdbToken;
  const res = await fetch(
    `https://id.twitch.tv/oauth2/token?client_id=${env.TWITCH_CLIENT_ID}&client_secret=${env.TWITCH_CLIENT_SECRET}&grant_type=client_credentials`,
    { method: 'POST' });
  if (!res.ok) throw new Error('Twitch auth failed');
  const data = await res.json();
  igdbToken = data.access_token;
  igdbExpiry = Date.now() + (data.expires_in - 300) * 1000;
  return igdbToken;
}

async function games(env, q) {
  const token = await getIgdbToken(env);
  const body = q
    ? `search "${q.replace(/"/g, '')}"; fields name,first_release_date,cover.image_id,rating; limit 24;`
    : 'fields name,first_release_date,cover.image_id,rating; sort rating_count desc; where rating_count > 500; limit 24;';
  const res = await fetch('https://api.igdb.com/v4/games', {
    method: 'POST',
    headers: { 'Client-ID': env.TWITCH_CLIENT_ID, Authorization: `Bearer ${token}` },
    body
  });
  if (!res.ok) throw new Error('IGDB failed');
  const data = await res.json();
  return data.map(g => ({
    id: `igdb-${g.id}`,
    title: g.name,
    note: [g.first_release_date ? new Date(g.first_release_date * 1000).getFullYear() : null, 'Game'].filter(Boolean).join(', '),
    cover: g.cover ? `https://images.igdb.com/igdb/image/upload/t_cover_big/${g.cover.image_id}.jpg` : null
  }));
}

async function tmdb(env, kind, q) {
  const path = q
    ? `search/${kind}?query=${encodeURIComponent(q)}&include_adult=false`
    : `trending/${kind}/week`;
  const res = await fetch(`https://api.themoviedb.org/3/${path}`, {
    headers: { Authorization: `Bearer ${env.TMDB_TOKEN}` }
  });
  if (!res.ok) throw new Error('TMDB failed');
  const data = await res.json();
  return (data.results ?? []).slice(0, 24).map(r => ({
    id: `tmdb-${r.id}`,
    title: r.title ?? r.name,
    note: [(r.release_date ?? r.first_air_date ?? '').slice(0, 4), kind === 'movie' ? 'Film' : 'TV'].filter(Boolean).join(', '),
    cover: r.poster_path ? `https://image.tmdb.org/t/p/w500${r.poster_path}` : null
  }));
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') ?? '';
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors(origin) });
    const url = new URL(request.url);
    const q = (url.searchParams.get('q') ?? '').trim();
    try {
      if (url.pathname === '/games') return json(await games(env, q), origin);
      if (url.pathname === '/movies') return json(await tmdb(env, 'movie', q), origin);
      if (url.pathname === '/tv') return json(await tmdb(env, 'tv', q), origin);
      return json({ ok: true, service: 'attache-api' }, origin);
    } catch (e) {
      return json({ error: e.message }, origin, 502);
    }
  }
};
