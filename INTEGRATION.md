# Crumb Brigade for an arcade or article

[Play immediately](https://nearbycoder.github.io/crumb-brigade/play/) · [Game page](https://nearbycoder.github.io/crumb-brigade/) · [Source](https://github.com/nearbycoder/crumb-brigade) · [Support](https://buymeacoffee.com/nearbycoder)

**A tiny party at an enormous banquet.** A rolling pea is an emergency when you’re the heel of a loaf. Time your breadstick parry, recruit a butter captain, and turn fallen food into an unlikely crew. Let them stand watch while you plan the next course. Someone has been missing dinner.

Free single-player idle party RPG for modern browsers. Mouse, touch, keyboard and standard gamepads. Local saves, portable export, captions, timing and motion assists. The main story is finite, with optional harder menus. No login.

## Data

Read [release.json](https://nearbycoder.github.io/crumb-brigade/release.json) and resolve each path against the **manifest URL**, retaining the project prefix. A small consumer can use the following.

```js
const response = await fetch('https://nearbycoder.github.io/crumb-brigade/release.json')
if (!response.ok) throw Error('Crumb Brigade release unavailable')
const game = await response.json()
const url = path => new URL(path, response.url).href
const play = url(game.play)
const screenshots = game.screenshots.map(url)
```

- `title`, `slug`, `tagline`, `play` and `repo` identify the listing. Link to `play` as a top-level page for consistent local storage, keyboard and controller access.
- `cover` is the unlettered 1672×941 illustration. Keep room at the right for the sword. `poster` is the 1920×1080 trailer poster with title.
- `screenshots` holds eight 1920×1080 browser captures, ordered as first parry, Double Bake, Jam Trap, Soup Sea, Kitchen, Pastry Cliffs, the empty setting and the final boss. Use the first six for a spoiler-light feature. [Gallery captions and alt text](docs/gallery.js) follow the same order.
- `trailer` is the [720p MP4](https://nearbycoder.github.io/crumb-brigade/media/trailer-720p.mp4). `trailerHD` is the [1080p MP4](https://nearbycoder.github.io/crumb-brigade/media/trailer.mp4). Both are 48 seconds, H.264 at 30 fps with stereo AAC. Use a native player with controls, `playsinline`, `preload="none"` and `poster`. Pair the English [WebVTT](https://nearbycoder.github.io/crumb-brigade/media/captions.vtt) from `captions` with the [descriptive transcript](https://nearbycoder.github.io/crumb-brigade/media/transcript.txt) from `transcript`. For cross-origin text tracks set `crossorigin="anonymous"` on the video before setting its source.
- `voice` is a [clean in-game voice cue](https://nearbycoder.github.io/crumb-brigade/assets/audio/pip1.mp3). Display `voiceName` and `voiceText` with an explicit play button. Rusk says “En garde, garden pea!” The audio filename is a stable internal key.
- `wasm` is the actual [freestanding simulation](https://nearbycoder.github.io/crumb-brigade/play/game.wasm). `upgradeCount` is 90. The [searchable catalogue](https://nearbycoder.github.io/crumb-brigade/upgrades.json) is generated from the same Blood content. Each `upgrades` entry contains a stable numeric `id` (0–89), `branch`, `name` and `description`. The extra 240 training ranks, eight crafted dishes and three stored loadouts are separate.

## Clean gameplay for a reel

[Download the silent take](https://raw.githubusercontent.com/nearbycoder/crumb-brigade/main/press/gameplay.mp4) · [Sound event timings](press/gameplay.json)

This uninterrupted 7.2-second take is 1920×1080, 30 fps, 216 frames. It shows the actual opening HUD and three breadstick parries. No captions, music, transition or logo are burned in. The first 5.9 seconds contain all three impacts.

Impact frames are zero-based **28**, **99**, and **170**, at about 0.933, 3.300 and 5.667 seconds. The event sheet gives each image event in seconds plus its audio delay. Use [swish](docs/assets/audio/swish.mp3) on the frame, [crunch](docs/assets/audio/crunch.mp3) 25 ms later and the [parry ring](docs/assets/audio/parry.mp3) 50 ms later. Keep the middle lane and bottom-center controls clear.

## Attribution

[Crumb Brigade](https://github.com/nearbycoder/crumb-brigade) by NearbyCoder · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) for original media where rights permit. Credit any edits. The code is MIT. [Production notes](PROVENANCE.md) detail ImageGen illustration, Sound audio, source materials and the gameplay shoot.
