# Fault Line

[Play offline](dist/index.html) · [Soundboard](dist/soundboard.html) · [The Flood · gameplay with sound](concept/flood-splash.mp4) · [Water impacts](concept/stone-splashes.mp3) · [Gameplay with audio](concept/fault-line.mp4) · [Level art](art-concepts-05/index.html)

Swipe a stone or tap two neighbors. Match at least three. Keep matching settled stones during a cascade to extend the chain.

**The Flood** starts with 60 seconds at the Spillway. The rise accelerates by 25% of its initial speed per minute of play. Matching three clears 2% of the pool. Bigger breaks clear up to 5% per wave. Pause to see how much time remains at your current water level. The run ends when the water reaches the top.

- If no legal swap remains, the entire board drops away and fresh stones fall in. You keep your score and progress.
- Four makes a gold seam that splits a row or column. An L or T makes a molten shockwave stone. Five creates blue resonance crystals.
- Swap a glowing stone with any neighbor to trigger it. Resonance clears the other mark. Combine two charged stones to trigger a quake.
- Each cascade multiplies points. The third also breaks up to three more matching stones. Clear stones over white fractures to break the bedrock beneath.
- Tap the bottom caption to choose a level. Pause for controls, sound and reduced effects. Keyboard players can use the arrow keys to select, Shift + arrow to swap and Escape to pause.

Choose Umbra, Reliquary, The Procession or Overburden for move-limited challenges. Each level opens on a repeatable board. Restart gives you a new one. The browser saves progress, preferences and high scores locally.

## Run

The standalone HTML includes all textures, sound and type. No service or API key is required to play.

Run `npm ci` for development. `npm run build` rebuilds the HTML. `npm start` serves it locally. For another device on your Wi-Fi, run `npm start -- --lan` and scan `.cache/phone.png`. The server serves the game at `/` and the soundboard at `/soundboard`. Stop it with Ctrl+C.

On the soundboard, tap an ambience loop again to stop it. **Underwater** changes stone sounds. **Isolate effect** plays charged stones without the base fracture. Press Escape to stop everything.

Press `D` in The Flood to toggle the live rise rate in percent of board height per second and the multiplier since the start. It resets to hidden on reload.

Run `npm test` for rules and physics. `npm run test:phone` tests the standalone game in mobile emulation using local Chrome. `npm run test:soundboard` checks audio output for every pad.

## Production

The renderer samples individual stones and landscapes from [the five level designs](art-concepts-05/prompts.md), [the Spillway waterfall study](concept/spillway.md) and [the charged stone study](concept/charged-stones.md).

Each symbol has its own mineral color, shared by its target icon and broken pieces. Stones fall individually under gravity with sliding friction, rebound and contact impulses. Each fracture splits along visible cracks into three to five tumbling pieces. Landing speed drives the sound and recoil.

The distant waterfall follows channels traced on the canyon artwork. Those channels feed a shallow-water simulation on the 3D rock shelf. Water pools behind ridges, splits around outcrops and spills over low points. The overflow feeds the joints and exposed stone faces. The current runs at 120 Hz and transfers water to each stone’s surface grid at 60 Hz. The film flows around the carving, soaks into pores and drains over the edges. Wet patches follow the stone through swaps and falls.

In the rising pool, buoyancy and drag slow submerged stones. Small shards sink more slowly than large ones. The surface reflects the gorge and the stones. Impacts send ripples and foam across it. Receding water leaves a film on the exposed stone. Refraction bends the view of stones and fragments, while deeper water absorbs more red light. Submerged impacts lose high frequencies and gain a low resonance.

[Charged stones](concept/charged-stones.mp4) crack under pressure. Row splits tear outward. Columns collapse into a heavy impact. Resonance and cascade arcs crack like lightning, followed by rolling thunder. Molten stones vent steam. Paired stones trigger aftershocks. Each [chain](concept/chain-rockfall.mp3) raises the stone’s resonance by 1½ semitones and dislodges more blocks. The horn joins at ×7.

The Spillway synthesizes running water and splashes in stereo. Stone size and entry speed shape the collapse of each air cavity. [Bubble resonance](https://www.cs.cornell.edu/projects/HarmonicFluids/) varies with pocket size. Closely spaced entries build a longer, deeper wake. Three shifting streams of droplets play over a continuous current. The [comparison](concept/stone-splashes.mp3) starts with the current, then two single drops at the same speed, five stones and thirty stones.

WebGL 2 uses the film’s thickness and slope for refraction and reflections. Absorbed water darkens the rock until it dries. WebGL draws the shelf mesh from the simulated surface. Canvas uses simpler shading without WebGL 2. Reduced effects keep the rising waterline and targets visible while disabling the waterfall and debris.

[Shallow water and particles](https://diglib.eg.org/items/d0320015-4b07-416b-8f41-047485c9f7f3) · [Thin film flow](https://arxiv.org/abs/2205.05672) · [Rendering of Wet Materials](https://graphics.stanford.edu/~henrik/papers/egwr99/egwr99.pdf)

[ElevenLabs generation prompts](tools/sounds.mjs) · [Marcellus license](game/terrain/font-license.txt)

To regenerate missing sound files, `node --env-file=.env tools/sounds.mjs` uses ELEVENLABS_API_KEY and can spend credits.
