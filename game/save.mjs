const key = 'after-hours.1'
export function readProgress() {
  try {
    return JSON.parse(localStorage.getItem(key)) || {}
  } catch {
    return {}
  }
}
export function saveProgress(data) {
  try {
    localStorage.setItem(key, JSON.stringify(data))
  } catch {}
}
