# Attache Shelf API proxy

Cloudflare Worker holding the IGDB/TMDB secrets. The website calls
`/games?q=`, `/movies?q=` and `/tv?q=`; empty `q` returns trending/popular.

Deploy: Cloudflare dashboard → Workers → create → paste `index.js` →
Settings → Variables: add secrets `TWITCH_CLIENT_ID`,
`TWITCH_CLIENT_SECRET`, `TMDB_TOKEN` → deploy → copy the workers.dev URL
into `API_BASE` in `src/lib/covers.js`.
