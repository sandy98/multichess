# multichess

**An ultrafast C chess rules engine with multilanguage clients — built to power an online chess club.**

At its core, `multichess` implements chess rules, bitboard move generation, game state tracking, PGN parsing/serialization, and ECO opening classification in pure C, compiled both as a native library (`libchess.so` / `libchess.a`) and to WebAssembly (`chess.wasm`). Multiple language clients wrap this single core, with the **JavaScript / WebAssembly** client serving as the primary foundation for the `chessclub` web application.

---

## Architecture

### Core C Library (`C/src/`)
All chess logic lives in a compact, dependency-free C core:

| Module | Responsibility |
| --- | --- |
| `position.c/h` | 64-bit bitboard representation, FEN parsing/serialization, attack maps, check/checkmate/stalemate detection |
| `moves.c/h` | Packed move coordinates, SAN & UCI move parsing and formatting |
| `game.c/h` | Full game history (up to 600 plies), draw rules (3-/5-fold repetition, 50-/75-move, insufficient material), resignation/timeout, binary serialization |
| `pgn.c/h` | PGN import/export and multi-game PGN file streaming |
| `eco.c/h` | ECO opening classification (compiled into native `libchess`; handled in JS on the web side to keep the Wasm bundle small) |

### Language Clients & Apps

- **JavaScript / WebAssembly (`emcc/`)** *(flagship client)*
  - Compiles the C core via Emscripten into an ES6 modularized Wasm bundle (`chess.js` / `chess.wasm`) plus a standalone `simplechess.wasm`.
  - Provides a JS `ChessGame` wrapper (`chessloader.js`), a native `<chess-board>` Web Component (`chess-board.js`), and a Web Worker (`worker.js`) for off-thread PGN loading with zero-copy binary game transfers.
  - ECO opening classification runs directly in JavaScript using the lightweight JSON datasets rather than bundling `eco.c` into Wasm.
- **Online Chess Club (`chessclub/`)**
  - Web application skeleton (scaffolded with `oxi`) being built in stages on top of the components from `emcc/`.
- **C++ CLI (`C/src/partita.hpp`, `main.cpp`)**
  - C++23 `PartitaScacchi` wrapper with an interactive `readline`/`ncurses` terminal interface and Stockfish UCI gameplay.
  - Built in three linking variants (`game`, `game_static`, `game_dynamic`) to verify object, static archive, and shared library linkage.
- **Python (`python/`)**
  - `ctypes` bindings against `/usr/local/lib/libchess.so` (`game.py`) and an `asyncio` Stockfish UCI client (`uci.py`).
- **Julia (`julia/`)**
  - Native `ccall` FFI bindings against `/usr/local/lib/libchess.so` (`chesslib.jl`).

---

## Repository Layout

```text
.
├── Makefile          # Top-level build orchestrating C/ and emcc/
├── C/                # Core C library (libchess.a / libchess.so) and C++ CLI
├── emcc/             # Emscripten Wasm build, JS ChessGame API, <chess-board>, Web Worker
├── chessclub/        # Online chess club web application (built in stages from emcc/)
├── python/           # Python ctypes bindings and Stockfish UCI client
├── julia/            # Julia FFI bindings
├── ECO/              # ECO opening tables (TSV / JSON)
├── games/            # Sample & historical PGN collections
├── docs/             # Bitboard and chess engine reference docs
├── basic/            # Auxiliary experiments
└── csharp/           # Auxiliary C# REPL submodule
```

---

## Building & Running

### Build everything (C library, C++ clients, and Wasm bundle)
Requires `gcc`, `g++` (C++23), `libreadline-dev`, `libncurses-dev`, and [Emscripten](https://emscripten.org/) (`emcc`).

```bash
make
```

Or build targets individually:

```bash
make C          # Builds libchess.a, libchess.so, and C/bin/game{,_static,_dynamic}
make emcc       # Builds emcc/chess.js, emcc/chess.wasm, and emcc/simplechess.wasm
make clean      # Cleans build artifacts in both subdirectories
```

### Install `libchess.so` for dynamic clients (C++ `game_dynamic`, Python, Julia)

```bash
make install    # Copies C/lib/libchess.so to /usr/local/lib/ and runs ldconfig
make uninstall  # Removes /usr/local/lib/libchess.so
```

### Run the WebAssembly demo locally

```bash
cd emcc
python3 runwasm.py
# Open http://localhost:2010
```

---

## Roadmap

1. Align all language client `Game` classes (C++, Python, Julia) with the JavaScript `ChessGame` API.
2. Build out the `chessclub` online chess club application in stages, integrating the `<chess-board>` Web Component, Wasm rules engine, and PGN/ECO tooling from `emcc/`.
