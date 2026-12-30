# MediaJel: Christmas or Die

![The title: "MediaJel: Christmas or Die", spattered with blood over a snowed-in town at night](docs/screenshots/title.jpg)

**Christmas isn't coming. They are.** A top-down zombie survival game for the browser, starring the people of MediaJel.
Build a town around headquarters by day, hold it by night, and see how many nights you last. There's no last one.

## Play

**[mediajel-christmas-or-die.vercel.app](https://mediajel-christmas-or-die.vercel.app)**

Or download `index.html` and open it in a browser. The whole game is in that one file, so there's nothing to install and it
works without the internet. It needs WebGL 2, and Safari 16.4 or newer. It's tested in Chrome on a Mac, and
has been tried in Firefox and in the engine behind Safari.

## What's in it

### Pick your crew

One main character and up to three contractors, each with a skill of their own. The right people together trigger one of 23
combos. Jake, Sadie, Dana, Ben and Hannah are there from the start; the others join as you hold nights, and four legends
join once you've lasted long enough in a single game.

![The crew screen: 15 characters and 21 contractors as 8-bit portraits](docs/screenshots/crew.jpg)

### Build by day

Beds bring workers, workers and power keep the town running, and ammunition keeps the guns firing. Put up walls and gates,
gun nests, frost cannons, mortars, tesla trees and floodlights. A grid shows where things fit, and you can stop time and go on
building.

![A town by day, with walls, guns and headquarters in the middle](docs/screenshots/day.jpg)

### Hold the night

The night isn't over until the swarm is beaten or the sun is up, and whoever is left keeps coming. They come from one side at
first, later from two, and by the thousand. Among them are seven special kinds, such as the Bloater, the Spitter and Riot
Santa behind his shield.

![The same town at night, attacked from the west and the east](docs/screenshots/night.jpg)

### Blow them up

Drop a gift bomb or call in the sleigh: a flash, a fireball, a shock wave, and zombies flying in all directions. Whoever is
left at the edge stumbles on in flames.

![A gift bomb goes off at the north gate](docs/screenshots/explosion.jpg)

### Meet the bosses

The Butcher, Krampus, the Dead Team, the Snow Colossus and the Choir Queen. The first one comes on night 5, or sooner if you
play on nightmare or all hands. Each has a trick of their own, and each wants headquarters.

![The Butcher breaks through the north gate](docs/screenshots/boss.jpg)

### Get stronger every morning

After each night you pick one power-up for the town and one for your character. The more levels you gained, the more ranks a
card brings.

![The morning screen: three cards for the town, one of them a gift, and three for the character](docs/screenshots/morning.jpg)

### See how you did

![The statistics after a game: score, nights held, what stopped the zombies](docs/screenshots/statistics.jpg)

Also in the game:

- five difficulties: easy, medium, hard, nightmare, and all hands, where they come from every side
- a different weapon for every character, with a special last rank
- music for day, night and boss fights, and sounds that come from where things happen
- keyboard and mouse, or touch on phones and tablets

## The characters

| Character | Weapon | Ability |
|---|---|---|
| Jake Litke | Hand cannon | **All Hands:** everyone and every gun fires 60% faster for 10 seconds |
| Sadie Reyes | Twin machine pistols | **Backup:** six armed colleagues for 35 seconds |
| Dana Szova | Arc rifle | **Hotfix:** an electric burst that hurts and stuns everything close by |
| Ben Malone | Heavy machine gun | **Ship It:** three sentry guns for 40 seconds |
| Hannah Pruett | Long rifle | **Close the Deal:** every zombie that drops pays 25 cents for 15 seconds |
| Megan Oliver | Nail gun | **Retention:** patches up people and buildings around them |
| Cortney Brown | Flare gun | **Go Viral:** a flare the whole swarm runs after |
| Jenny Shi | Grenade launcher | **Media Blitz:** nine shells on one spot |
| Lauren Wilson | Searchlight beam | **Site Audit:** lights up and slows everything around them |
| Ali Sisbarro | Flamethrower | **Takeover:** nothing can hurt a building for 5 seconds |
| Jesuscita Fishel | Shotgun | **Payday:** $60 right away, and $15 more for every guard |
| Jack Frost | Ice shards | **White Out:** everything nearby freezes for 3 seconds |
| The Nutcracker | Cannon | **Toy Soldiers:** eight wooden soldiers for 40 seconds |
| Saint Nick | Minigun | **Sleigh Ride:** a sleigh run of his own |
| Krampus | Chains | **Dragged Off:** pulls the crowd together, then strikes |

## Controls

| | |
|---|---|
| Build | `1` to `9`, `0` and `-`, then click, or drag for walls |
| Select people | drag a box or click; `F1` selects your character |
| Send them | right click |
| Your ability, your contractors' skills | `Q`, then `E`, `R` and `F` |
| Gift bomb, sleigh run | `G`, `H` |
| Hire a guard, sell a building | `T`, `X` |
| Move and zoom | `W` `A` `S` `D` or the arrow keys, and the mouse wheel |
| Go to the attack, go to headquarters | `J`, `Home` |
| Stop time, change speed | `Space`, `Tab` |
| Sound on or off, menu | `M`, `Esc` |

On a phone or tablet, tap a building and then a spot, drag to move and pinch to zoom.

## For developers

The rules are written in [Blood](https://github.com/anomalyco/blood) and run as WebAssembly. The page is plain JavaScript
with its own WebGL 2 renderer. Building needs Blood 0.0.26, Python 3, and `BLOOD_WASM_LD` pointing at `wasm-ld` 21 or newer.

```sh
./build.sh     # compiles the rules to out/game.wasm and packs index.html
blood test     # tests the rules
npm install    # once, for the page tests
npm test       # plays the finished index.html in Chrome, then tests the tools
npm run audit  # looks for dead, duplicated and tangled code; run npm test first
```

| | |
|---|---|
| `*.blood` | the rules, with their tests in `*_tests.blood` |
| `web/` | the page: renderer, screens, sounds, models, portraits |
| `tests/` | the tests that play the page, and those for the tools |
| `tools/` | scripts that make the models, textures and portraits, and pack the page |
| `index.html` | the finished game |
| `site/` | what the website needs besides the game: its settings and the picture for link previews |
| `CREDITS.md` | models, textures, fonts and sounds by others, with their licences |

The same orders always lead to the same game: rules never look at the clock, the camera or the screen. The tests build on
that, so please keep it that way.

## About the people

The characters are real colleagues, drawn for fun and with respect. Nobody from the crew dies in this game, they only get
knocked out. If you're one of them and want something changed or taken out, open an issue and it will be.
