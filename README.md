# 🧳 Attache Shelf

![Attache Shelf — One month. One case.](https://alexdan04.github.io/attache-hobbies/og-image.png)

**One month. One case.** — *the media consumption challenge*

Pack the albums, books, games, films and TV you will live with this month into a
little attaché case. If it doesn't fit, it doesn't come. Then lock the case —
and let the shelf decide.

### ▶ [Open Attache Shelf](https://alexdan04.github.io/attache-hobbies/)

![Attache Shelf](https://img.shields.io/badge/live-GitHub%20Pages-2f5d50) ![No accounts](https://img.shields.io/badge/accounts-none-c9a227) ![No database](https://img.shields.io/badge/database-none-c9a227)

---

## Why?

Streaming made everything available and nothing chosen. Attache Shelf is the
opposite: a small case that forces the question *what do I actually want this
month?* — and makes the answer visible.

It was inspired by Cary The Snail's experiment of consuming only the physical
media that fits on one small shelf for a month. No endless catalogue, no
algorithmic next thing. Just a shelf, chosen on purpose.

**Constraint creates intention. Pack less, enjoy it more.**

## How it works

1. **Pack.** Search albums, books, games, films and TV — cover art comes with
   them. Sizes are the constraint: a game takes 2×3 slots, a film, album or TV
   season 2×2, a book 1×2. Forty slots in the case, no more. Drag to arrange,
   rotate to fit.
2. **Lock.** Snap the brass latches and the case freezes until the month ends.
   Breaking the lock is possible — real life happens — but you hold the button
   while the case strains, confirm twice, and the break is marked honestly on
   your poster and share link.
3. **Live with it.** Mark things started and finished, check in each day, and
   let the shelf decide what tonight is.
4. **Share.** Export a poster — *"Here is my attaché for this month"* — or send
   a link with the whole case encoded inside it. Anyone opening it sees your
   month, read-only. The poster even carries the case data inside the picture,
   so dropping it back onto the site restores the case.

## Features

- 🔍 **Search with covers for every type**, using only free services that need
  no API key — nothing secret ships in the frontend
- 🖼️ **Whole covers, never cropped**, framed on a blurred backdrop of themselves
- ✋ **Manual covers** when search can't find one: upload, paste a link,
  Ctrl+V a copied image, or jump to a Google Images search
- 🔒 **The lock ritual**: latch snap, case thud, poster offered at the moment
- 🔓 **Break-glass unlock** with a hold-to-break animation and an honest record
- 🔗 **Shareable links** — the case travels inside the URL, no database
- 📸 **PNG poster export** with the case embedded in the image; import by
  dropping the picture back onto the page
- 📱 **One page, no scrolling** on desktop; responsive down to phones
- 🌫️ **Welcome screen** behind frosted glass, with an About page telling the story

## Privacy by architecture

There is no account, no server and no database. Your case lives in your
browser's local storage and never leaves your device — unless you choose to
share the link or the poster. Covers are fetched from public catalogues:
[Cover Art Archive](https://coverartarchive.org),
[Apple Music](https://music.apple.com),
[Open Library](https://openlibrary.org),
[Cinemeta](https://www.stremio.com),
[TVmaze](https://www.tvmaze.com),
[Wikidata](https://www.wikidata.org)/Steam and
[FreeToGame](https://www.freetogame.com).
Known limits: very new Steam games may lack predictable cover URLs, and
console-only games may need a manual cover.

## Built with

[Svelte 5](https://svelte.dev) + [Vite](https://vite.dev), hosted free on
GitHub Pages. The whole app is a static site — the "backend" is a URL and a PNG.

## Run it locally

```sh
npm install
npm run dev
```

## Publish

Settings → Pages → Source: **GitHub Actions**. Every push to `main` then builds
and deploys automatically.

## Where things live

- `src/lib/config.js` — grid size, item types, colours
- `src/lib/case.js` — fitting and collision rules
- `src/lib/state.svelte.js` — saved data and actions
- `src/lib/covers.js` — cover art search
- `src/lib/share.js` — case-in-a-link encoding and PNG import
- `src/lib/exportPng.js` — the poster renderer
- `src/components/` — one file per part of the screen

---

*Pack less. Enjoy it more.* 🧳
