# Malen mit Zahlen

Colouring by numbers for children from 5 to 10 (and adults), for tablet and phone. Private use: no accounts, ads, tracking or server. Progress and photos stay on the device.

Plain HTML, CSS and JavaScript with no build step. Publish the folder on any static HTTPS host; offline use and the home screen app need HTTPS.

Run locally: `python3 -m http.server 8123`, then open http://localhost:8123

| File | Purpose |
|---|---|
| `js/app.js` | Screens, navigation, settings, saving, printing |
| `js/painter.js` | Canvas: zoom, wiping, bucket, hint, replay |
| `js/photo.js` | Photo to numbered picture |
| `js/sound.js` | Soft tones (off by default) |
| `js/store.js` | Storage on the device |
| `js/pictures.js` | Generated gallery, do not edit |
| `tools/pictures.mjs` | Source drawings for the gallery |

Add a picture: draw it in `tools/pictures.mjs`, then run `npm i --no-save @napi-rs/canvas && node tools/build-pictures.mjs`.
Changing a picture under the same `id` shifts saved progress, so give a redrawn one a new `id`.

Font: Lexend, SIL Open Font License (`fonts/LICENSE-Lexend.txt`).

Single-file version: `npm i --no-save esbuild && node tools/build-share.mjs` writes `share/Malen mit Zahlen.html`. Rebuild it after changes. `share/malen-webseite.zip` holds the files to upload to a web host.

Photo pictures live in `tools/photo-pictures.json` and are made with `tools/add-photo.mjs` (usage at the top of that file).
"Kätzchen Blauauge" is based on a photo by AdinaVoicu, CC0: https://commons.wikimedia.org/wiki/File:Tabby_cat_with_blue_eyes-3336579.jpg
"Rennwagen Nummer 25" is based on a photo by Chris Peeters, CC0: https://commons.wikimedia.org/wiki/File:1964_Lotus-Climax_25.jpg
"Clownfisch im Riff" is based on a photo by Dmitry Domrin, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), cropped, recoloured and turned into pixels: https://commons.wikimedia.org/wiki/File:Clownfish_among_anemone_tentacles.jpg The credit also stands in the settings menu and has to stay there.
"Strand mit Palmen" is based on a photo by Peter Gill, CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/), cropped, recoloured and turned into pixels, with the mountain replaced by a drawn sea and boat: https://commons.wikimedia.org/wiki/File:Bora_Bora_-_panoramio_-_Peter_Gill.jpeg The credit also stands in the settings menu and has to stay there.
