# MediaJel: Christmas or Die

A top-down zombie survival game for the browser, starring people from MediaJel. Build a town around headquarters by day,
hold it by night, and see how many nights you last. The rules are written in [Blood](https://github.com/anomalyco/blood) and
run as WebAssembly; the page is plain JavaScript with its own WebGL 2 renderer.

## Play

Open `index.html` in a browser. Everything is packed into that one file, so it needs no server and no internet.
Tested in Chrome on a Mac.

- One main character, up to three contractors. Everyone has a skill of their own, and some teams trigger combos.
- After every night, pick one power-up for the town and one for your character.
- Five difficulties, seven special kinds of zombies, five bosses, and no last night.
- More people and four legends join as you survive nights. That progress is kept in the browser.

## Build

Needs Blood 0.0.26, Python 3, and `BLOOD_WASM_LD` pointing at `wasm-ld` 21 or newer.

```sh
blood test     # the rules
./build.sh     # compiles to out/game.wasm and packs index.html
```

## What is where

| | |
|---|---|
| `*.blood` | the rules, with their tests in `*_tests.blood` |
| `web/` | the page: renderer, screens, sounds, models, portraits |
| `tools/` | scripts that make the models, textures, portraits and sounds, and pack the page |
| `index.html` | the finished game |
| `CREDITS.md` | models, textures, fonts and sounds by others, with their licences |

The same orders always lead to the same game: rules never look at the clock, the camera or the screen. Multiplayer will build
on that, so please keep it that way.

## People

The characters are real colleagues, drawn for fun and with respect. Nobody dies in this game, they only get knocked out.
Ask before you share it outside the company.
