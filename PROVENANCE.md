# How Crumb Brigade was made

NearbyCoder created this original browser game with OpenAI Codex. The story, combat rules, motion, web pages, artwork, sound and film were made for the project. Everything needed for playback ships with the game. The static site has no remote generation calls or external asset hosts.

## Illustration and animation

OpenAI’s built-in ImageGen produced the original concept cover and painted masters in [source/art](source/art/). The [prompt sheets](source/art/prompts/) preserve the production descriptions, including working names. The first lettering study is in [design](source/art/design/). The player-facing name of the bread hero is Rusk. The asset key `pip` remains in source paths to keep the original sheets, cue labels, and recordings together.

| Masters | Use |
| --- | --- |
| `cover`, `feast`, `crest`, `order` | Unlettered cover, panoramic invitation, hand-lettered mark, secret menu |
| `party`, `gear`, `rivals`, `bosses`, `kit` | Transparent sheets for bodies, props, food opponents, bosses and icons |
| `run`, `soup`, `pastry`, `service`, `road` | Painted table environments used as the back layer of the battle scene |
| `home` | Illustrated ending |

[paint.sh](tools/paint.sh) exports stripped WebP textures, small map previews, portraits, the cover and favicon from those PNGs. [paint.js](docs/play/paint.js) specifies the sheet crops and assembles separate bodies, jointed limbs, weapons and props with local pivots. [scene.js](docs/play/scene.js) animates lane changes, parries, shadows, incoming projectiles, splashes, sparks, the plate, crumbs and recruits from Blood events. The linen grain is an original [SVG texture](docs/assets/art/grain.svg).

## Original audio

OpenAI’s Sound plugin generated the instrumental compositions, English performances and effects. No external music, samples, imitation requests or recordings of a person were used as references. [Production directions](source/sound/direction.json) document the prompts, intended line readings, sections and timing. The [FLAC masters](source/sound/) are the editable sources. All further audio work is local.

| Master | Used for |
| --- | --- |
| `march` | “The Crumb Run”, ordinary battles |
| `duel` | “Dinner at Daggers Drawn”, boss battles |
| `embers` | “Room at the Table”, camp and homecoming |
| `pip`, `pat`, `jam`, `pepper` | Rusk, Captain Pat, Bramble and Seer Pepper, with 26 captioned lines |
| `narration` | English naturalist-style trailer narration |
| `foley`, `kitchen`, `specials` | 21 cues including dry crunches, clinks, splats, sneezes and thunder |

The Silver Cloche speaks through written dialogue and a metallic slam. [sound.mjs](tools/sound.mjs) defines the actual edits, fades, gains, caption timing and MP3 encodes. [sound.js](docs/play/sound.js) schedules the cues and ducks music and effects under dialogue. The included masters suffice for all local edits and exports.

## Captures and film

[The shot list](tools/shot-list.mjs) earns its starting saves with [the release simulation](tests/bench.mjs). [The camera](tools/camera.mjs) sends play inputs and captures the real page in Chromium at 30 frames per second. The test clock steps animation and input between captures even when PNG compression takes longer than a frame. The effects log comes from the live sound calls. No currency, damage, unlocks, UI hiding or scene substitutes are injected.

[The press clip](press/gameplay.mp4) is a continuous silent take. Its [event sheet](press/gameplay.json) supplies timing for the opening of the longer film. [The edit](tools/trailer.mjs) cuts real footage, reframes details, and composites the [original end lettering](tools/trailer/titles.mjs) over moving gameplay. [The mix](tools/trailer/mix.mjs) combines narration, three score excerpts and recorded gameplay cue times at 48 kHz. [The script](tools/trailer/script.mjs) defines speech, captions and visual descriptions. The eight gallery images are separate gameplay captures using [the listed scenes and frames](docs/gallery.js).

## Third-party software and type

- [Blood](https://github.com/anomalyco/blood) 0.0.28 compiles the simulation. Its [MIT notice](docs/play/BLOOD-LICENSE.txt) and accompanying [Unicode notice](docs/play/UNICODE-LICENSE.txt) are shipped alongside the Wasm. No downloaded gameplay libraries are needed by the browser.
- [Fraunces](docs/assets/fonts/fraunces.txt), [Nunito](docs/assets/fonts/nunito.txt) and [Berkshire Swash](docs/assets/fonts/berkshire-swash.txt) are unmodified Latin WOFF2 builds distributed by [Fontsource](https://fontsource.org/). Each link opens the corresponding copyright and SIL Open Font License 1.1 notice. [The font copier](tools/fonts.mjs) takes the exact files from the locked packages.
- Playwright and axe-core are development dependencies. ImageMagick and FFmpeg are local export tools. None is linked into the live JavaScript or Wasm. The game and site code use the [MIT license](LICENSE). Original media is [CC BY 4.0 where rights permit](MEDIA.md).
