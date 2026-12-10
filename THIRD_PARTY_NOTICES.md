# Stockfish.js

Night Chess distributes the unmodified Stockfish.js 19.0.1 lite single-threaded JavaScript loader and WebAssembly engine, by Nathan Rugg, the Stockfish developers and contributors, under GPL-3.0. The license accompanies the engine at `engine/Copying.txt`.

Exact release, corresponding source and build instructions: https://github.com/nmrugg/stockfish.js/tree/v19.0.1 . Source archive: https://github.com/nmrugg/stockfish.js/archive/refs/tags/v19.0.1.tar.gz . Upstream build instructions are in README.md and build.js; no engine modifications are made here. Installed package: https://www.npmjs.com/package/stockfish/v/19.0.1 .

The deployment copies only the lite single-threaded files from the pinned npm dependency. `npm ci && npm run build` recreates the published files and license notice.

# Kenney Impact Sounds

The selected F chess sound is adapted from `Audio/impactWood_medium_000.ogg` in Kenney Impact Sounds, released under Creative Commons CC0 1.0. Source and license: https://kenney.nl/assets/impact-sounds and https://creativecommons.org/publicdomain/zero/1.0/ . A download mirror is https://cc0-sounds.exi.software/collection/kenney_impactsounds/ .

`src/assets/sounds/wood-F.wav` is converted to mono 16-bit PCM at 16 kHz, played at 1.06 times the original pitch, trimmed with a short tail fade, and peak-normalized. Both move and capture playback preserve this selected timbre; capture playback is louder. No external audio host is required at runtime.
