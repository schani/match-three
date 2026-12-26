// Quiet music that builds with the chains, in the scale the crystals ring in (G major, five notes). It only decides what sounds when.
// say(name, data, delay): how it reaches the sound, now or in the recording.
function makeMusic(random, say) {
  const BEAT = 0.36, CHORDS = [[43, 59, 62, 66], [40, 59, 62, 67], [48, 60, 64, 67], [50, 57, 62, 66]], SCALE = [67, 69, 71, 74, 76, 79, 81, 83, 86, 88]
  let next = 0, step = 0, at = 4
  const music = { energy: 0 }
  music.lift = chain => { music.energy = Math.min(1, Math.max(music.energy, chain * 0.12) + 0.06) }
  music.tick = (clock, dt) => {
    music.energy *= Math.exp(-dt / 9)
    while (next < clock + 0.12) {
      const e = music.energy, bar = Math.floor(step / 16), chord = CHORDS[bar % 4], on = step % 16, delay = Math.max(0, next - clock)
      if (on === 0) { for (let i = 1; i < 4; i++) say('tone', { voice: 'pad', note: chord[i], level: 0.55 + 0.45 * e, long: BEAT * 17, pan: (i - 2) * 0.5 }, delay); if (e > 0.12) say('tone', { voice: 'bass', note: chord[0], level: e, long: BEAT * 7 }, delay) }
      if (on === 8 && e > 0.3) say('tone', { voice: 'bass', note: chord[0] + (random() < 0.5 ? 12 : 7), level: e * 0.8, long: BEAT * 6 }, delay)
      // plucked ice: sparse when calm, running when a chain runs
      if (random() < (on % 4 === 0 ? 0.3 : on % 2 === 0 ? 0.1 : 0) + e * (on % 2 === 0 ? 0.75 : 0.5)) { at = clamp(at + Math.round((random() - 0.5) * 5), 0, SCALE.length - 1); say('tone', { voice: 'pluck', note: SCALE[at], level: 0.35 + 0.65 * e, pan: random() - 0.5 }, delay) }
      if (e > 0.5 && on % 4 === 2) say('tone', { voice: 'pluck', note: SCALE[(at + 4) % SCALE.length] + 12, level: e * 0.6, pan: 0.6 - 1.2 * random() }, delay)
      step++; next += BEAT
    }
  }
  // silent for now, and no notes to catch up on later
  music.skip = clock => { next = Math.max(next, clock) }
  return music
}
