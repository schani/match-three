import { cue, playRecording, preloadSound, setLocation, streamWater, unlock } from './audio.mjs'

// Tap the game mix after its limiter. Each pad owns all the voices it starts,
// including delayed impacts, so Stop all can cancel a whole chord at once.
export function makeDeck(changed) {
  preloadSound()
  let output, meter, current, pumping, surge
  let volume = 0.8, generation = 0, running = false
  const active = new Map()
  const monitor = {
    output(ctx) {
      meter = ctx.createAnalyser()
      meter.fftSize = 512
      output = ctx.createGain()
      output.gain.value = volume
      output.connect(meter).connect(ctx.destination)
      return output
    },
    track(source) {
      const voice = current
      voice.sources.add(source)
      source.onended = () => {
        voice.sources.delete(source)
        if (!voice.sources.size && active.get(voice.pad) === voice) {
          active.delete(voice.pad)
          changed(active)
        }
      }
    },
  }
  function level(value) {
    if (output) output.gain.setTargetAtTime(value, output.context.currentTime, 0.008)
  }
  function pump() {
    clearInterval(pumping)
    const on = running || !!surge
    setLocation(on)
    if (on) {
      streamWater()
      pumping = setInterval(streamWater, 120)
    }
  }
  function stop(pad) {
    for (const source of active.get(pad).sources) source.stop()
    active.delete(pad)
    if (pad.stream) {
      running = false
      pump()
    }
  }
  function stopAll() {
    generation++
    level(0)
    clearTimeout(surge)
    surge = null
    for (const pad of active.keys()) stop(pad)
    pump()
    changed(active)
  }
  async function press(pad, wet, solo) {
    const request = generation
    await unlock(true, monitor)
    if (request !== generation) return
    if (!output) throw Error('Web Audio unavailable')
    if (active.has(pad)) {
      stop(pad)
      if (pad.loop) return changed(active)
    }
    level(volume)
    current = { pad, sources: new Set() }
    if (pad.stream) {
      running = true
      pump()
    } else if (pad.recording) {
      if (!playRecording(pad.recording, pad.loop)) throw Error('Recording unavailable')
    } else {
      if (pad.id === 'breach') {
        clearTimeout(surge)
        surge = setTimeout(() => {
          surge = null
          pump()
        }, 2200)
        pump()
      }
      const n = pad.args ? pad.args(wet, solo) : pad.value
      cue(pad.id, n, 0, pad.stone ? wet : 0)
    }
    if (current.sources.size || pad.stream) active.set(pad, current)
    current = null
    changed(active)
  }
  return {
    press,
    stopAll,
    volume(value) {
      volume = value
      level(value)
    },
    spectrum(data) {
      meter?.getByteFrequencyData(data)
    },
  }
}
