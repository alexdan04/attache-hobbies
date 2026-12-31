# Attache Shelf

Pack a month of albums, books, games and films into an 8×5 case, then lock it.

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
