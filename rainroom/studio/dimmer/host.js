// Tiny DOM host for the studio dial_* wasm exports (dimmer/control.blood).
// The page owns the markup/CSS (studio.dial_html() / studio.dial_css()); this
// wires the continuous dial, keyboard and light callback.

const SLOTS = [
  '--dimmer-bg', '--dimmer-ink', '--dimmer-muted', '--dimmer-surface', '--dimmer-line',
  '--dimmer-accent', '--dimmer-stage', '--dimmer-inverse', '--dimmer-inverse-ink', '--dimmer-face'
]
const KEY_ACTIONS = {
  ArrowLeft: 1, ArrowDown: 1, ArrowRight: 2, ArrowUp: 2,
  PageDown: 3, PageUp: 4, Home: 5, End: 6, Enter: 7, ' ': 7
}
const EXPORTS = ['dial_clamp', 'dial_drag', 'dial_key', 'dial_tap', 'dial_color', 'dial_light']
const TONE_AT = 0.622
const hex = n => '#' + (n >>> 0).toString(16).padStart(6, '0')
const stageName = v => v < 0.12 ? 'Light' : v < 0.34 ? 'Warm' : v < TONE_AT ? 'Dusk' : v < 0.86 ? 'Evening' : 'Night'

export function installDial(wasm, apply) {
  const root = document.getElementById('dial')
  if (!root) throw Error('installDial: #dial markup is missing (render studio.dial_html())')
  const knob = root.querySelector('#dial-knob')
  if (!knob) throw Error('installDial: dial markup is incomplete')
  if (root.__dial) return root.__dial
  for (const name of EXPORTS) {
    if (typeof wasm?.[name] !== 'function') throw Error('installDial: missing wasm export ' + name + ' (add it to package.blood ffi)')
  }

  const html = document.documentElement
  let value = 0
  let dragging = false, pointer = null, lastX = 0, lastY = 0, travel = 0
  let derivedClick = false, clickTimer = 0

  function paint() {
    for (let i = 0; i < SLOTS.length; i++) html.style.setProperty(SLOTS[i], hex(wasm.dial_color(value, i)))
    root.style.setProperty('--dial-value', String(value))
    root.style.setProperty('--dial-angle', (value * 270 - 135).toFixed(2) + 'deg')
    const tone = value < TONE_AT ? 'light' : 'dark'
    root.dataset.tone = tone
    html.style.colorScheme = tone
    knob.setAttribute('aria-valuenow', String(Math.round(value * 1000) / 1000))
    knob.setAttribute('aria-valuetext', stageName(value) + ', ' + Math.round(value * 100) + '%')
  }

  function set(next) {
    const wasDark = value >= TONE_AT
    value = wasm.dial_clamp(typeof next === 'number' ? next : Number(next))
    if (wasDark !== (value >= TONE_AT)) {
      try { sessionStorage.setItem('guide-ink', value >= TONE_AT ? 'dark' : 'light') } catch {}
    }
    paint()
    if (typeof apply === 'function') {
      apply(wasm.dial_light(value, 0), wasm.dial_light(value, 1), wasm.dial_light(value, 2), wasm.dial_light(value, 3))
    }
  }

  function release(e, allowTap) {
    if (!dragging || e.pointerId !== pointer) return
    dragging = false
    pointer = null
    root.classList.remove('dialing')
    if (knob.hasPointerCapture?.(e.pointerId)) knob.releasePointerCapture(e.pointerId)
    derivedClick = true
    clearTimeout(clickTimer)
    clickTimer = setTimeout(() => { derivedClick = false }, 500)
    if (allowTap && travel < 5) set(wasm.dial_tap(value))
  }

  knob.addEventListener('pointerdown', e => {
    if (e.button !== 0) return
    e.preventDefault()
    dragging = true
    pointer = e.pointerId
    lastX = e.clientX
    lastY = e.clientY
    travel = 0
    root.classList.add('dialing')
    try { knob.setPointerCapture(e.pointerId) } catch {}
    knob.focus({ preventScroll: true })
  })
  knob.addEventListener('pointermove', e => {
    if (!dragging || e.pointerId !== pointer) return
    const dx = e.clientX - lastX, dy = e.clientY - lastY
    lastX = e.clientX
    lastY = e.clientY
    travel += Math.abs(dx) + Math.abs(dy)
    if (dx !== 0 || dy !== 0) set(wasm.dial_drag(value, dx, dy))
  })
  knob.addEventListener('pointerup', e => release(e, true))
  knob.addEventListener('pointercancel', e => release(e, false))
  knob.addEventListener('lostpointercapture', e => {
    if (!dragging || e.pointerId !== pointer) return
    dragging = false
    pointer = null
    root.classList.remove('dialing')
  })
  knob.addEventListener('click', () => {
    if (derivedClick) { derivedClick = false; return }
    set(wasm.dial_tap(value))
  })

  knob.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const action = KEY_ACTIONS[e.key]
    if (action === undefined) return
    e.preventDefault()
    set(wasm.dial_key(value, action))
  })

  const controller = {
    get value() { return value },
    set,
    refresh: paint
  }
  root.__dial = controller
  // The guide and room share just the non-sensitive light/dark preference.
  function preference() {
    try { return sessionStorage.getItem('guide-ink') } catch { return null }
  }
  set(preference() === 'dark' ? 1 : 0)
  // A cached room keeps its precise dial position unless the guide changed
  // the light while we were away. Reapply the new stop to all four lamps.
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return
    const tone = preference()
    if ((tone === 'dark' || tone === 'light') && tone !== root.dataset.tone) {
      set(tone === 'dark' ? 1 : 0)
    }
  })
  return controller
}
