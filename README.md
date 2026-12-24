# Stretch Break

Bilingual (Thai/English) stretch reminder for desk workers: neck, back and wrist stretches with a countdown, sound and browser notifications, and simple stats. Plain HTML/CSS/JS, no build step. Installable as a PWA and works offline.

Run locally: `python3 -m http.server` in this folder, then open http://localhost:8000.

When you change any file, bump `VERSION` in `sw.js` so installed copies update.

## Optional real photos and recorded voice

- `img/<pose>.jpg` replaces the 3D figure for that pose (mirrored for the right side).
- `audio/th/<clip>.mp3` and `audio/en/<clip>.mp3` replace the device voice.
- Missing files fall back automatically. Filenames and scripts: [docs/voice-scripts.md](docs/voice-scripts.md).

## Credits

3D body: "Universal Base Characters" by Quaternius, CC0 1.0 (see `assets/LICENSE-human.txt`). Clothes are painted into its texture at build time; the hand-made mannequin in `scene3d.js` drives the bones and is the fallback when the model can't load or data saver is on.
