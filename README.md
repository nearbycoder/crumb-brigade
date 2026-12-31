# Crumb Brigade

**A tiny party at an enormous banquet.** You’re Rusk, the runaway heel of a sourdough loaf. Parry a pea with a breadstick, recruit what fell under the table, and find out why one place is always empty.

[Play now](https://nearbycoder.github.io/crumb-brigade/play/) · [Visit the table](https://nearbycoder.github.io/crumb-brigade/) · [Watch the trailer](https://nearbycoder.github.io/crumb-brigade/media/trailer-720p.mp4) · [Transcript](docs/media/transcript.txt) · [Press and integration guide](INTEGRATION.md)

![Rusk, Pat, Bramble and Pepper charge across the dinner table.](docs/media/cover.jpg)

Crumb Brigade is a free single-player browser RPG. No accounts, ads, tracking, network simulation, time gates or purchases. The game runs entirely on your device. All artwork, fonts, voices, music and effects are served from this site.

## Your first course

1. Wait until the pea reaches the gold ring. The first one will wait for you. Tap **Parry** for a crunch and watch the crumbs fly.
2. Switch to the incoming lane. Hold Parry for an easy catch, or time a press near the center for a perfect hit.
3. At 42 crumbs, open **Recipes**. Double Bake raises parry power from 12 to 18. You can see what an upgrade does, what it costs, and what you need to learn first.
4. After eight peas, Captain Pat joins and fights on her own. In **Clockwork**, Watch Duty handles ordinary parries in your lane for 72 crumbs. Lane Scout takes over movement for another 108. Toggle orders in **Brigade**. You can still take the timing yourself.
5. Parry a warning or ring a charged **Rally** bell to interrupt. Watch for its red trail. A successful interrupt exposes the rival to 40% extra damage.

## Build your own brigade

There are 20 battle courses across four landscapes and a final playable delivery. Each chapter has a boss with a different warning. The expedition pauses for story turns. Once you have company, the crew can fight while you shop. **Pause** always stops the fight.

- Learn 90 named recipes across nine branching trees. Refund one branch for its full cost, or refund all training independently.
- Train six attributes up to 40 times each. Buy one, five or as many affordable ranks as you can. The quote includes the exact quantity and total.
- Use spice in **Kitchen** to craft eight reusable dishes. Serve a main and, from course 11, a side. Switch them for free.
- Save three formations, menus and orders. The target lane boosts a companion’s attack. After the first boss the leader adds a personal trick to Rally.
- Have Pat set a slick for Bramble’s Jam Trap. Prime a sneeze with Pepper and parry into Fork Lightning. Or build Stale Armor and let blocked attacks shed a miniature army.
- After the credits, keep your pantry for a replay or challenge **Red Pepper**, **Upside Down Cake** and **Rush Hour**. Each new medal earns a permanent 5% base power bonus.

## Controls

| Action | Touch or mouse | Keyboard | Standard controller |
| --- | --- | --- | --- |
| Move | Lane, arrow or vertical swipe | W / S or ↑ / ↓ | D-pad or left stick |
| Parry or steady | Tap or hold the big button | Space | A |
| Rally | Bell | R | X |
| Recipes | Book or crumb purse | B | Y |
| Kitchen | Pot | K | RB |
| Brigade | Crew | T | LB |
| Journey | Map or chapter | M | View |
| Pause or return | Pause or Back | Esc or P to pause, Esc to return | Start or B |
| Choose in menus | Tap or click | Tab, arrows, Enter | D-pad, A, B, triggers for focus |
| Turn camp pages | Tabs | B, K, T, M | LB / RB |
| Scroll | Swipe or wheel | Page keys or focus the next item | Right stick |
| Mute | Speaker | V | Pause → Settings |

Controller X also learns a selected affordable recipe. Use left and right to adjust sliders and the branch selector. On the homepage use the D-pad to move, A to select, B to return, Y for the trailer or Start to play. Disconnecting an active pad pauses a battle. Some browsers need a click, tap or key before they allow audio.

Tap the lit lane to move without dragging. **Pause → Settings** offers wider timing, half speed, automatic lane following, stronger cues, reduced motion, flash controls, voice captions, and separate music, effects and speech levels. Assists preserve rewards. For one-handed play, try Follow the lane and hold Parry.

## Saves and time away

Autosaves use the browser’s local storage on this origin. **Pause → Save & restore** exports a portable JSON file. Import checks its edition, checksum, shape, progression, inventory and economy before accepting it. Keep a copy before clearing site data or changing browsers. Importing a file does not award time away.

A manual restart or import preserves one reversible recovery point, separate from the last intact automatic backup. A conflicting tab stops before writing over a newer journey. If storage is blocked, play and export still work during the session.

The browser suspends simulation and audio when hidden. After the first successful catch and at least a minute away, return to a capped crumb award. The cap is one hour, or two with Deep Larder. Overnight Rise can also bring back spice. Save & restore shows the rate. The story and final delivery wait for you.

## Run and build

The ready-to-serve site is in [docs](docs/). Serve it over HTTP with Node.js 22 or later. A checkout already contains the compiled game and all media.

```sh
npm start
```

Open [the local site](http://127.0.0.1:43877/crumb-brigade/). Set `PORT` to pick another port. GitHub Pages serves `main` from `/docs` under the same project prefix.

For development, install [Blood](https://blood-lang.org/) **0.0.28**, Clang, the WebAssembly linker `wasm-ld` and Node.js 22+. Use an absolute `BLOOD` path if the compiler is outside `~/.blood/toolchains/v0.0.28/` and your PATH. Set `BLOOD_CC` and `BLOOD_WASM_LD` for non-default LLVM locations. Run these from the repository root.

```sh
npm ci
npm run build
npm run lint
npm test
npm run benchmark
```

[The build](tools/blood.sh) compiles [src/sim](src/sim/) as a freestanding `wasm32-unknown-unknown` library with no imports. It uses a private temporary compiler cache. [The schema generator](tools/schema.mjs) checks the record size, extracts the catalogue from Blood and writes the browser layout, [upgrade guide](docs/upgrades.json) and [release manifest](docs/release.json).

Blood owns the 50 Hz clock, enemy turns, hit windows, autonomous orders, recruits, encounters, purchases, crafting, respecs, offline rewards and validation. [The browser bridge](docs/play/sim.js) reads a flat integer record and dispatches actions. Canvas, DOM, Web Audio, input and local storage are in [docs/play](docs/play/).

## Tests and media

See [verification notes](QA.md) for the test matrix, benchmark method and launch commands. Install the Playwright browsers and their required platform libraries before browser tests.

```sh
npx playwright install chromium firefox webkit
npm run qa
npm run qa:journey
npm run qa:layout
npm run qa:pantry
npm run qa:axe
npm run qa:site
npm run qa:media
```

Regenerating media is optional. Use ImageMagick 7, FFmpeg and ffprobe with WebP, libmp3lame, FLAC, libx264 and AAC support, plus Playwright Chromium. The original masters and editing sources are included.

```sh
npm run assets
npm run build
npm run film
```

`npm run film` captures real play, takes gallery stills and makes both trailer sizes from those captures and the checked-in [press take](press/gameplay.mp4). `npm run press` shoots a new press take and its cue sheet. To reshoot a section, run `npm run capture -- learn kitchen` and then `npm run trailer` after all scenes have been captured. Intermediate footage and the stereo mix live in the ignored `.work` directory. Particle drift, sound pitch, rendering and video compression can vary between takes. The simulation uses deterministic integer rules.

## Credits and licenses

Made by NearbyCoder with OpenAI Codex. Illustration with ImageGen. Original chamber music, voices, narration and effects with Sound. See [the complete production notes](PROVENANCE.md) for masters, prompts, rigging, capture, film edit and attribution.

- [MIT](LICENSE) for code and software documentation.
- [CC BY 4.0](MEDIA.md) for original media where rights permit.
- [Fraunces](docs/assets/fonts/fraunces.txt), [Nunito](docs/assets/fonts/nunito.txt) and [Berkshire Swash](docs/assets/fonts/berkshire-swash.txt) under SIL OFL 1.1.

[Buy NearbyCoder a coffee](https://buymeacoffee.com/nearbycoder)
