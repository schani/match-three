import { writeFileSync, existsSync } from 'node:fs'
const sounds = [
  [
    'rain',
    16,
    'Continuous atmospheric midnight city rain pattering steadily against glass, distant car tires on wet asphalt and soft low room rumble. No thunder, no music, no voices.',
    true,
  ],
  [
    'pulse',
    16,
    'Dark hypnotic instrumental electronic synthwave loop, exactly 8 bars at 120 bpm in D minor. Subtle sidechained pulsing analog bass, spacious melancholy noir synth pads, muted four on the floor kick. Minimal, sleek late night driving. No voices.',
    true,
  ],
  [
    'slide',
    0.5,
    'Single crisp close-up futuristic magnetic switch sliding and locking with a quick glass tick. Immediate, tight UI swipe.',
  ],
  [
    'pop',
    0.65,
    'One punchy, satisfying burst of a tiny pressurized glass bubble popping with a crisp bright electric glass tink. Single immediate hit, dry studio.',
  ],
  [
    'shards',
    1.4,
    'One sharp powerful glass impact exploding into a shower of tinkling tiny crystals raining on concrete. Immediate tight transients.',
  ],
  [
    'beam',
    1.15,
    'An intense, fast, sweeping stereo sci-fi energy beam with sharp electric whip attack and a falling pitch Doppler zap. Single shot sound effect.',
  ],
  [
    'thunder',
    1.8,
    'Huge cinematic single sub bass slam followed by electric thunder crackling outwards, powerful pressure wave, tight immediate attack, short wide reverb.',
  ],
  [
    'arc',
    1.15,
    'One violent burst of high voltage electrical arcing. Sudden snap with a fast crackling buzzy tail, stereo sparks.',
  ],
  [
    'charge',
    0.9,
    'Quick rising sci fi energy ignition UI sound, high glossy harmonic glass shimmer pitched up ending in a sharp resonant crystal click.',
  ],
  [
    'win',
    3.6,
    'Brief dark electronic victory sting, single heavy bass impact followed by a bright ascending D minor analog synth arpeggio, resolving with a lush reverb tail. No voice.',
  ],
]
async function synth([name, duration_seconds, text, loop = false]) {
  const path = 'game/audio/' + name + '.mp3'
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
  if (!response.ok)
    throw Error('Sound generation HTTP ' + response.status + ' ' + (await response.text()).slice(0, 160))
  if (!response.headers.get('content-type')?.includes('audio')) throw Error('Missing audio')
  const buf = Buffer.from(await response.arrayBuffer())
  writeFileSync(path, buf)
  console.log(name, buf.length)
}
if (!process.env.ELEVENLABS_API_KEY) throw Error('Missing ElevenLabs key')
for (const s of sounds) await synth(s)
