# Attache Shelf

Pack a month of albums, books, games, films and TV into an 8×5 case, then lock it.
Sizes are the constraint: album 2×2, book 1×2, film 2×2, TV season 2×2, game 2×3.
Export PNG turns the case into a shareable poster ("Here is my attaché for
<month>"), with the case data embedded in the picture as a backup.

Title search with cover art works for every type, using only free services that need
no API key (so nothing secret ships in the frontend): MusicBrainz/Cover Art Archive
and Apple Music for albums, Open Library for books, Cinemeta for films, Cinemeta +
TVmaze for TV shows, and Wikipedia/Wikidata (Steam cover art) + FreeToGame for games.
Known limits: very new Steam games may lack predictable cover URLs, and console-only
games may only have a colour tile. For those, every item also has manual cover
controls: upload an image (shrunk automatically before saving), paste an image
link, Ctrl+V a copied image, or open a Google Images search for the title and
bring the cover back. Covers can also be changed on items already in the case
(while it is unlocked).

## Run it locally
    npm install
    npm run dev

## Publish
Set Settings → Pages → Source to "GitHub Actions". Every push to `main` then builds and deploys.

## Where things live
- `src/lib/config.js`: grid size, item types, colours
- `src/lib/case.js`: fitting and collision rules
- `src/lib/state.svelte.js`: saved data and actions
- `src/lib/covers.js`: cover art search
- `src/components/`: one file per part of the screen
