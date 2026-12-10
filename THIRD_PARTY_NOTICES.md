# Stockfish.js

Night Chess distributes the unmodified Stockfish.js 19.0.1 lite single-threaded JavaScript loader and WebAssembly engine, by Nathan Rugg, the Stockfish developers and contributors, under GPL-3.0. The license accompanies the engine at `engine/Copying.txt`.

Exact release, corresponding source and build instructions: https://github.com/nmrugg/stockfish.js/tree/v19.0.1 . Source archive: https://github.com/nmrugg/stockfish.js/archive/refs/tags/v19.0.1.tar.gz . Upstream build instructions are in README.md and build.js; no engine modifications are made here. Installed package: https://www.npmjs.com/package/stockfish/v/19.0.1 .

The deployment copies only the lite single-threaded files from the pinned npm dependency. `npm ci && npm run build` recreates the published files and license notice.
