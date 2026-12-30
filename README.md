# Malen mit Zahlen

Colouring by numbers for children from 5 to 10 (and adults), made for tablet and phone, in German.

- **Play:** https://woogel-riffi.github.io/malen-mit-zahlen/
- **Private by design:** no accounts, ads, tracking or server. Progress, records and photos stay on the device.
- **Plain web app:** HTML, CSS and JavaScript modules. The game itself needs no build step and no libraries.

## How it works for the player

1. Choose a picture. The gallery has Kleine, Mittlere and Riesige Bilder, sorted by number of cells.
2. Pick a numbered colour and wipe over the cells with that number. Wrong cells do nothing.
3. A finished colour gets a tick and leaves the bar. A finished picture plays as a film, with confetti.

| Feature | Detail |
|---|---|
| Tools | Wide brush, bucket (fills connected cells), light bulb (flies to an open cell), whole picture |
| Zoom | Two fingers; a finger on an area without open cells moves the picture |
| Foto | Turns a photo into a numbered picture in four levels, on the device only |
| Meine Bilder | Started pictures, new photos and finished pictures |
| Settings | Leise Klänge and Stoppuhr (both off at first), print an empty picture, start again, delete progress, photo credits |
| Stopwatch | Always counts quietly, shows only when switched on, keeps the best time. Pictures painted before it existed count as 30 minutes |
| Deleting | Needs press and hold, so that small children don't do it by accident |

### Install on iPhone or iPad

Open the link in Safari, tap Share, then "Zum Home-Bildschirm". It then works offline.
To get an update: open the app while online, close it completely, open it again.

## Files

| Path | Purpose |
|---|---|
| `index.html`, `css/style.css` | Page and styles; colours are variables at the top of the CSS |
| `js/app.js` | Screens, navigation (`#bilder`, `#foto`, `#meine`, `#bild-<id>`), settings, stopwatch, saving and printing |
| `js/painter.js` | Canvas: zoom, wiping, bucket, hint, replay |
| `js/picture.js`, `js/color.js` | Unpacking pictures, thumbnails, finished image, print sheet; colour maths |
| `js/photo.js` | Photo to numbered picture |
| `js/sound.js` | Soft tones |
| `js/store.js` | Storage on the device |
| `js/logo.js`, `js/icons.js` | Pixel title; interface icons |
| `js/pictures.js`, `js/tab-icons.js` | **Generated, do not edit** |
| `sw.js`, `manifest.webmanifest` | Offline use and home screen app |
| `tools/` | Sources of the pictures and build scripts |
| `share/` | Generated single-file version and zip, not in Git |

## Technical notes

**Storage.** IndexedDB `malen-mit-zahlen` with the stores `progress` and `photos`; records are entries named `rekord.<id>`. If the database fails, localStorage (`mmz.*`) takes over. While painting it saves every 3 seconds. When the page is hidden or closed, `keep()` also leaves an instant copy in localStorage, because the database may not finish in time. `load()` uses whichever is newer.

**Drawing and battery.** `painter.js` keeps the drawing on a hidden sheet and redraws only the cells that changed, or the new strip when the picture slides. Nothing runs when nobody touches the picture (except the stopwatch, once a second while its time is showing), drawing is limited to 60 frames a second, and the audio engine sleeps after 8 quiet seconds. Keep it that way: no permanent loops or animations.

**Pictures.** Each has an `id`, `title`, size, palette and cells (run-length, base64). Progress is a list of cell positions, so **never change a picture under the same `id`**; give a redrawn one a new `id`. `old: 1` takes a picture out of the gallery, but it stays in "Meine Bilder" for anyone who has painted it.

## Common tasks

Node is needed for the tools only. Install the helpers once with `npm i --no-save @napi-rs/canvas esbuild`.

| Task | Command |
|---|---|
| Run locally | `python3 -m http.server 8123`, then open http://localhost:8123 |
| Rebuild the gallery and tab icons | `node tools/build-pictures.mjs` |
| Add a photo picture | `node tools/add-photo.mjs photo.jpg id "Title" x y size [cells] [colours]`, options at the top of the file, then rebuild the gallery |
| Rebuild the app icons | `node tools/build-icons.mjs` |
| Build the single-file version | `node tools/build-share.mjs` |

Drawn pictures are in `tools/pictures.mjs` (drawing helpers in `tools/engine.mjs`), photo pictures in `tools/photo-pictures.json`. "Strand mit Palmen" was partly drawn by hand and exists only as finished cells there.

### Release

1. Raise the version in `sw.js` (`malen-v11` becomes `malen-v12`). Without this, installed apps can mix old and new files. New files in `js/` also belong in its list.
2. Rebuild the gallery if pictures changed, and test locally.
3. Commit and push to `main`. GitHub Pages puts it online within a few minutes.

Moving the game to another web address would start everyone with empty progress, because browsers store it per address.

## Tested, and not tested

Checked with Chromium at phone and tablet sizes: painting, saving, reloading, stopwatch, offline use. There are no automated tests in this folder. Safari on a real iPhone or iPad has not been tested systematically, and the battery saving was only measured as processor work on a Mac.

## Credits

Font: Lexend, SIL Open Font License (`fonts/LICENSE-Lexend.txt`).

| Picture | Photo | Licence |
|---|---|---|
| Kätzchen Blauauge | [AdinaVoicu](https://commons.wikimedia.org/wiki/File:Tabby_cat_with_blue_eyes-3336579.jpg) | CC0 |
| Rennwagen Nummer 25 | [Chris Peeters](https://commons.wikimedia.org/wiki/File:1964_Lotus-Climax_25.jpg) | CC0 |
| Clownfisch im Riff | [Dmitry Domrin](https://commons.wikimedia.org/wiki/File:Clownfish_among_anemone_tentacles.jpg) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Strand mit Palmen | [Peter Gill](https://commons.wikimedia.org/wiki/File:Bora_Bora_-_panoramio_-_Peter_Gill.jpeg) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |

All were cropped, recoloured and turned into pixels. In the beach picture, a drawn sea and boat replace the mountain. The two CC BY credits also stand in the settings menu and have to stay there.
