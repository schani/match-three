import { surfaces } from './drag.mjs'

const dragKey = 'fault-line.drag'
export function readDrag() {
  try {
    const value = localStorage.getItem(dragKey)
    if (Object.keys(surfaces).includes(value)) return value
  } catch {}
  return 'Granite'
}
export function saveDrag(value) {
  try {
    localStorage.setItem(dragKey, value)
    return true
  } catch {
    return false
  }
}

const key = 'fault-line.1'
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
