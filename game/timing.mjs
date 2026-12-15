export const targetFPS = 120
const budget = 1000 / targetFPS

// WebKit can present transferred canvases independently of page updates.
export function gameCanvas(element) {
  if (
    navigator.vendor === 'Apple Computer, Inc.' &&
    navigator.maxTouchPoints > 0 &&
    element.transferControlToOffscreen
  ) {
    try {
      return element.transferControlToOffscreen()
    } catch {}
  }
  return element
}

// Use native refresh callbacks wherever possible. On mobile WebKit a
// 60 Hz page clock can coexist with a 120 Hz canvas compositor.
export function animate(render, independent) {
  let last,
    timer,
    deadline,
    interval = 0,
    pages = 0
  function draw() {
    if (!independent()) {
      timer = undefined
      return
    }
    const now = performance.now()
    // Skip missed deadlines instead of replaying frames in a burst.
    deadline = Math.max(deadline + budget, now + 0.5 * budget)
    timer = setTimeout(draw, Math.floor(deadline - now))
    render(now, pages)
    pages = 0
  }
  function refresh(timestamp) {
    requestAnimationFrame(refresh)
    const ms = timestamp - last
    last = timestamp
    const offscreen = independent()
    if (!offscreen || !(ms > 0) || ms > 100) interval = 0
    else interval = interval ? interval * 0.85 + Math.min(ms, 34) * 0.15 : ms
    pages++
    // One missed page callback during an impact shouldn't halve the render rate.
    const useTimer =
      timer == null
        ? interval >= budget * 1.65 && interval <= budget * 2.6
        : interval >= budget * 1.45 && interval <= budget * 3.2
    if (useTimer) {
      if (timer == null) {
        deadline = performance.now()
        draw()
      } else if (performance.now() > deadline + budget * 0.4) {
        // Use the page refresh if WebKit has deferred our timer.
        clearTimeout(timer)
        draw()
      }
    } else {
      clearTimeout(timer)
      timer = undefined
      render(offscreen ? performance.now() : timestamp, pages)
      pages = 0
    }
  }
  requestAnimationFrame(refresh)
}

// A browser may only deliver 60 or 90 callbacks per second. Look for
// repeated fast frames before trading pixels for a higher refresh rate.
export function waterScale() {
  let scale = 10,
    hz = 60,
    elapsed = 0,
    count = 0,
    fast = 0,
    capped = 0,
    stable = 0
  return (gap) => {
    if (gap <= 0 || gap > 100) {
      elapsed = count = fast = stable = capped = 0
      return scale / 10
    }
    elapsed += gap
    count++
    if (gap < 1000 / 100) fast++
    // A whole blast can finish inside the normal half-second window.
    const fps = (1000 * count) / elapsed
    const overloaded = elapsed >= 120 && (fps < 54 || (hz === targetFPS && fps < 86 && fast > 0))
    if (elapsed < 500 && !overloaded) return scale / 10

    if (fast >= count / 5 || fps > 98) hz = targetFPS
    else if (fps > 72) hz = Math.max(hz, 90)
    capped = !fast && fps > 56 && fps < 64 ? capped + elapsed : 0
    if (capped >= 3000) hz = 60
    if (fps < hz * 0.93) {
      scale = Math.max(7, scale - (fps < 54 ? 2 : 1))
      stable = 0
    } else {
      stable = fps >= hz * 0.98 ? stable + elapsed : 0
      if (stable >= 5000) {
        scale = Math.min(10, scale + 1)
        stable = 0
      }
    }
    elapsed = count = fast = 0
    return scale / 10
  }
}
