// An iPhone's silent switch mutes web pages. The installed app plays on, unless its own sound is off.
const installed = () => navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches
export function takeSpeaker(on) {
  if (navigator.audioSession && installed()) navigator.audioSession.type = on ? 'playback' : 'ambient'
}
