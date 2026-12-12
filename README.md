# After Hours

[Play offline](dist/index.html) · [Screenshots, motion studies and gameplay capture](concept/index.html)

Swipe a sign or tap two adjacent signs. Collect the symbols in the upper right before the counter runs out. Invalid swaps cost nothing. The first hint sets up a three-wave chain.

- Four in a line makes a laser along that line. An L or T makes a shockwave. Five in a line makes lightning.
- Swap a charged sign with any neighbor to activate it. Lightning targets the other shape. Swap two charged signs for a crossfire.
- Each cascade multiplies points. The third wave also jumps to up to three matching signs. Break cracked panes by clearing signs over them.
- Tap the scene name to switch levels. Pause for controls, reduced effects and sound. Use arrow keys to move the selection and Shift + arrow to swap.

Each scene has a repeatable opening. Restart rolls a new board. Current progress, preferences and best scores are stored in the browser for that address.

## Local play

The standalone HTML contains the artwork, font and audio. No API access is needed to play.

Run `npm ci` for development. `npm run build` rebuilds the HTML. `npm start` serves it locally. For a phone on the same Wi-Fi, run `npm start -- --lan` and open the printed link or scan `.cache/phone.png`. Only the game file is served. Stop the server with Ctrl+C.

Run `npm test` for board and campaign checks and `npm run test:phone` for the bundled game in Chrome mobile emulation. The latter needs local Chrome.

## Production

- [Image prompts](concept/prompts.md) for the five new levels. The game uses the cinematic headers and road reflections from the screens. The board, particles, beams, lightning and impacts render live.
- [Kling 2.5 Turbo Pro](tools/studies.mjs) via fal for two motion studies. [ElevenLabs](tools/sounds.mjs) for ten sounds layered with synthesized tones.
- The production scripts are optional and can spend credits when output files are missing. They read FAL_API_KEY and ELEVENLABS_API_KEY with Node’s `--env-file=.env` option. Keep .env outside the build.
- [Bebas Neue license](game/assets/font-license.txt).
