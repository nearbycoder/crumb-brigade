# Verifying a release

Run from the repository root with the toolchain in [README](README.md). The supplied game binary, guide and manifest can be checked without regenerating the art or video.

## Rebuild and simulation

```sh
npm ci
npm run build
git diff --exit-code -- docs
npm run lint
npm test
npm run benchmark -- --remixes
```

The tests instantiate the deployed Wasm and check its imports and ABI, its catalogue, the live manifest, save validation, combat and economy. [Effect tests](tests/effects.test.mjs) isolate the effects of all 90 nodes. [Campaign tests](tests/game.test.mjs) also earn and buy every node through regular play, then refund the branches and train in batches. A separate [touch test](tests/pantry.mjs) spends an earned endgame purse through all 90 purchase buttons, checking every displayed effect, price and remaining balance.

The five benchmark strategies run the 50 Hz simulation in two-tick steps. They inspect shop offers every 12 seconds, immediately at the first 42 crumbs, and automatically acknowledge story pages. Active strategies take favorable timing and move before impact. The idle strategy stops manual combat after Watch Duty, still shops, and uses the required inputs in the finale. They carry their progress through three consecutive remixes.

| Strategy | Campaign seconds | Nodes at ending | Red Pepper | Upside Down Cake | Rush Hour |
| --- | ---: | ---: | ---: | ---: | ---: |
| Breadstick | 649.00 | 80 | 158.80 | 206.84 | 245.64 |
| Jam Trap | 713.52 | 59 | 181.44 | 168.48 | 186.52 |
| Fork Lightning | 706.88 | 58 | 171.04 | 174.08 | 183.00 |
| Stale Armor | 939.12 | 63 | 257.96 | 226.20 | 264.68 |
| Watch Duty | 1104.24 | 65 | 300.72 | 230.84 | 285.28 |

All reached 90 recipes after the three remixes. The first reward arrived at 1.84 seconds, the first purchase at 15.52 and Captain Pat at 18.24. The idle route bought Watch Duty at 39.52 seconds and made 431 automatic catches in the campaign. These are simulation times in seconds, excluding time spent reading, deliberating, loading and in visual hit stops. The opening pea waits at the catch point, so the first reward depends on making a catch.

Pass `--full` for course-by-course snapshots. The game does not have a test menu. The [browser fixture](tests/fixtures.mjs) installs its observers and accelerated frame clock only in the test context. Saves in browser scenarios are earned by playing the same Wasm. The [journey driver](tests/campaign.mjs) starts at the very first pea with an empty pantry.

## Browser and input checks

```sh
npx playwright install chromium firefox webkit
FULL=1 npm run qa
npm run qa:journey
npm run qa:pantry
SNAPS=1 npm run qa:layout
npm run qa:axe
```

Set `ENGINE=firefox` or `ENGINE=webkit` to repeat browser checks. Chromium is the default. An optional `WEBKIT_BIN` can point to a compatible Playwright WebKit launcher. Use `SNAPS=1` to keep review images locally. For a focused journey choose `npm run qa:journey -- touch` or any combination of `mouse key touch tablet pad`. The full journeys can take several minutes per browser.

- Chromium, Firefox and WebKit ran the five journeys from the first pea through preparation, story choices, final delivery, credits and a harder menu. The harness sends pointer, key and touchscreen events or emulates the standard gamepad API. It accelerates animation time between choices. Controller focus, triggers, disconnect, reconnect and input handoff have dedicated checks.
- The gallery, actor samples, hidden order, keys, full video playback, seeking, caption switch, muted start on request, Web Audio buses, ducking and suspension are covered by `qa`. Tests check the initial page before sound activation and keep the page hidden longer than a spoken line.
- Export, download, file import, rejection, undo, a damaged save, disabled storage, two tabs and the offline cap are exercised in browser contexts. The data-budget suite checks a fresh phone load, the miniature map, a failed scene request during import, retry without time loss, chapter prefetch and a metered remix.
- The layout suite checks 92 states at 13 viewport sizes from 320×568 and 568×320 through tablet and desktop. The site suite also covers 1920×1080. The axe-core suite scans 35 interactive states with WCAG A and AA rules and visible keyboard prompts.
- These are desktop browser engines, simulated controller states and emulated mobile viewports and touch events. No physical phone, console controller or complete screen-reader evaluation is claimed. Automated checks cover a subset of accessibility requirements.

## Site and media

```sh
npm run qa:site
npm run qa:media
QA_BASE=https://nearbycoder.github.io/crumb-brigade/ npm run qa:site
QA_BASE=https://nearbycoder.github.io/crumb-brigade/ FULL=1 npm run qa
```

Without `QA_BASE`, HTTP tests use an ephemeral loopback server at the project prefix. The site check compares every served file with the checkout, verifies content types and requests the tail of both MP4s to test range support. The deployed manifest can be consumed using the [integration guide](INTEGRATION.md).

The media suite uses FFmpeg and ffprobe. It checks the frame count, duration, faststart placement, color format, audio streams, speech cue lengths, black or frozen sections, level and true peak. Both trailer sizes contain 1,440 frames in 48 seconds. The release mix measured about −16.3 LUFS and −1.7 dBTP. The press clip is 216 silent frames. The transcript and 24 WebVTT cues are checked for ordering, timing, line length and reading speed.
