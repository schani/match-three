import { writeFileSync, existsSync } from 'node:fs'
const sounds = [
  [
    'wind',
    12,
    'Desolate open mountain desert low wind through great rock crevices and drifting dust, a subtle distant resonant hollow howl. Seamless steady atmosphere, no birds, no music.',
    true,
  ],
  [
    'dirge',
    20,
    'A very dark slow cinematic orchestral drone in D minor. Ominous ancient low cello ostinato and mournful distant wordless bass choir in a colossal stone hall, swells of bowed contrabass. Seamless restrained, expansive loop, no drums, no speech or melody.',
    true,
  ],
  [
    'grind',
    0.65,
    'A huge rough granite block pushed hard across coarse stone under immense weight. One continuous short dragging scrape. Thick deep rumbling friction, a gritty sandy rasp swells immediately, strains, slows and dies away. Close dry natural stone foley. No clicks, knocks, gear teeth, metal, or rhythmic pulses.',
  ],
  [
    'abrasion',
    0.54,
    'Dry close-up foley of abrasive concrete scraping sideways hard against rough stone. One sustained coarse sandpaper skrrrrsh, the sound of a paving slab dragging along gritty flagstones, sharp sand grains grinding against each other under pressure. A single smooth push from start to finish, no impact, no rhythm, no mechanical sound.',
  ],
  [
    'land',
    0.55,
    'One solid low heavy thock of a large chunk of granite landing on solid bedrock. Single immediate deep percussive knock, close, dry, no reverb.',
  ],
  [
    'fracture',
    0.88,
    'One violent sharp geological CRACK of a boulder splitting instantly, followed by an explosive close shower of sharp stony debris and gravel. Powerful crunchy attack right at start. No glass.',
  ],
  [
    'scree',
    1.8,
    'A sudden shower of jagged stone shards clattering and bouncing down a rocky ledge, many small individual impacts, stereo, a rapid decaying tail. Only rocks.',
  ],
  [
    'drum',
    2,
    'Single enormous low orchestral taiko drum and rock percussion hit. Instant powerful chest-thumping attack, resonant rolling bass decay in an immense cave. One monumental drum strike only.',
  ],
  [
    'rupture',
    2.6,
    'A whole cliff face tears open. Violent rippling crack of rock splitting from left to right, roaring subsonic landslide collapses into the canyon, reverberating tail, immediate cinematic impact.',
  ],
  [
    'horn',
    3.7,
    'One epic low brass D minor open fifth blast from a massive orchestra of horns, pounding bass drums, rising wordless low male choir with a vast cathedral reverb tail. Serious, dark, ancient, thunderous victory sting. No words.',
  ],
  [
    'resonance',
    1.9,
    'A single clear resonant strike on an enormous tuned stone lithophone, rich deep hollow D tone, immediate woody attack with lingering haunting overtones echoing down a canyon.',
  ],
]
async function synth([name, duration_seconds, text, loop = false]) {
  const path = 'game/foley/' + name + '.mp3'
  if (existsSync(path)) return
  const response = await fetch('https://api.elevenlabs.io/v1/sound-generation', {
    method: 'POST',
    headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text,
      duration_seconds,
      loop,
      prompt_influence: 0.45,
      model_id: 'eleven_text_to_sound_v2',
    }),
    signal: AbortSignal.timeout(120000),
  })
  if (!response.ok) throw Error('Sound generation HTTP ' + response.status + ' for ' + name)
  if (!response.headers.get('content-type')?.includes('audio')) throw Error('Missing audio')
  const buf = Buffer.from(await response.arrayBuffer())
  writeFileSync(path, buf)
  console.log(name, buf.length)
}
if (!process.env.ELEVENLABS_API_KEY) throw Error('Missing ElevenLabs key')
for (const s of sounds) await synth(s)
