#!/bin/sh
# Compiles the Blood code to WebAssembly and packs everything the page needs into one index.html.
# Needs Blood, Python 3, and BLOOD_WASM_LD pointing at wasm-ld 21 or newer.
set -eu
cd -- "$(dirname -- "$0")"
mkdir -p out
blood build --target wasm32-unknown-unknown --emit cdylib -o out/game.wasm
python3 tools/bundle.py
