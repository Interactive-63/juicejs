// The settings of the opened juice: a piece each, as big as its value, dragged to change it.
import type { Setting } from '../data/juices'
import { attributeOf } from '../data/lines'
import { demos } from './demos'
import { wake } from './drawing'
import * as Crate from './geometry'
import * as J from './juice'
import { ruler } from './labels'
import { lineOf } from './lines'
import { innards } from './markup'
import { $, field, PHONE } from './page'
import { thing } from './pieces'
import { finish, onwards } from './settling'
import { GONE, state, things } from './state'
import { tell, tipFor } from './tip'
import type { Thing } from './types'
import { DARK, NAMES, show, unitOf } from './values'
import { reattach } from './wearing'

// Changes one setting: the line, the slider and the piece all follow. Nothing plays until the piece is pressed.
function change(p: Thing, setting: Setting, value: number | string): void {
  p.values[setting.name] = typeof value == 'number' ? +value.toFixed(3) : value
  p.refresh?.forEach((fn) => fn())
  field.value = lineOf(p.def, p.values, true)
  $('.lead').textContent = attributeOf(p.def, p.values)
  sized()
  if (p.off || p.live) reattach(p)
  demos.of(p).change?.(p)
  wake()
}

// The share of the window a line may take before it is set smaller, and the smallest it is set.
const LINE_SHARE = 0.58, LEAST_LINE = 0.84
// Sets a long line a little smaller so it stays on one row where it nearly fits. Past that it wraps.
export function sized(): void {
  const words = Object.assign(document.createElement('span'), { textContent: field.value })
  const size = parseFloat(getComputedStyle(field.parentElement).fontSize)
  words.style.cssText = `font-weight:600;white-space:pre;font-size:${size}px`
  ruler.replaceChildren(words)
  const wide = Math.max(14, Math.ceil(words.offsetWidth) + 3)
  // A phone's lines are short enough of room that they wrap at full size.
  const scale = innerWidth > PHONE ? Math.min(1, Math.max(LEAST_LINE, (innerWidth * LINE_SHARE) / wide)) : 1
  field.style.fontSize = scale < 1 ? `${(size * scale).toFixed(2)}px` : ''
  field.parentElement.classList.toggle('bare', !field.value)
}

// What a setting without a slider goes through, one press at a time.
const options = (s: Setting, p: Thing): string[] => s.choices ?? demos.of(p).colours ?? [...new Set([s.default, '#C93A14', '#FF9E2C', '#2B0F2A'])]
// How far along its slider a value is, 0 to 1.
const fraction = (s: Setting, value: number) => Math.min(1, Math.max(0, (value - s.range[0]) / (s.range[1] - s.range[0])))

// The settings: a piece each, as big as its value.
// They follow the piece and what is on it in the page, so the Tab key goes from one to the next.
function knobPieces(p: Thing): Thing[] {
  let next = p.demo ?? p.el
  return p.def.settings.map((s) => {
    const el = document.createElement(s.range ? 'div' : 'button')
    el.className = `piece knob${s.range ? '' : ' choice'}`
    el.innerHTML = innards()
    next.after(el)
    next = el
    const k = thing(el, { knob: true, setting: s, piece: p, taste: 1 })
    k.level = J.spring({ response: 320, bounce: 0.4 }, 0)
    k.level.on(wake)
    k.frac = () => (s.range ? fraction(s, p.values[s.name]) : 0.32)
    const live = state.open
    for (const key of ['x', 'y'] as const) k[key].set(live[key].value)
    k.w.set(GONE)
    if (s.range) grow(k, s, p)
    else {
      const all = options(s, p)
      el.addEventListener('click', () => change(p, s, all[(all.indexOf(p.values[s.name]) + 1) % all.length]))
    }
    k.refresh = () => {
      wake()
      const value = NAMES[p.values[s.name]] ?? show(p.values[s.name])
      // A colour's piece wears it.
      if (s.colour && value != NAMES.currentColor) {
        el.style.setProperty('--skin', p.values[s.name])
        el.style.setProperty('--rise', `color-mix(in oklab, ${p.values[s.name]} 80%, var(--plum))`)
        el.style.setProperty('--ink', DARK.includes(p.values[s.name]) ? 'var(--yoghurt)' : 'var(--plum)')
      }
      el.setAttribute('aria-label', `${s.name}. ${tipFor(p, s)}`)
      if (s.range) {
        for (const [name, v] of [['role', 'slider'], ['tabindex', 0], ['aria-valuemin', s.range[0]], ['aria-valuemax', s.range[1]], ['aria-valuenow', p.values[s.name]], ['aria-valuetext', `${value} ${unitOf(s)}`.trim()]]) el.setAttribute(name, String(v))
      } else el.setAttribute('aria-label', `${s.name}: ${value}. ${tipFor(p, s)}`)
    }
    return k
  })
}

// Dragging a setting right or up makes it bigger. Past its limits it stretches and comes back.
function grow(k: Thing, s: Setting, p: Thing): void {
  const TRAVEL = 260
  let start: { x: number; y: number; f: number } | null = null
  const [least, most, step] = s.range
  // The value on the slider nearest a point along it.
  const snap = (f: number) => least + Math.round((f * (most - least)) / step) * step
  k.el.addEventListener('pointerdown', (e) => {
    k.el.setPointerCapture(e.pointerId)
    start = { x: e.clientX, y: e.clientY, f: k.frac() }
  })
  k.el.addEventListener('pointermove', (e) => {
    if (!start) return
    const f = start.f + (e.clientX - start.x - (e.clientY - start.y)) / TRAVEL
    const kept = Math.min(1, Math.max(0, f)), value = snap(kept)
    k.d.to(-J.resist((f - kept) * TRAVEL, TRAVEL) / 60, { spring: { response: 120, bounce: 0 } })
    if (value == p.values[s.name]) return
    change(p, s, value)
    again()
  })
  // Lets the setting go, back from however far it was stretched.
  const drop = () => {
    if (!start) return
    start = null
    k.d.to(0, { spring: { response: 380, bounce: 0.5 } })
  }
  k.el.addEventListener('pointerup', drop)
  k.el.addEventListener('pointercancel', drop)
  k.el.addEventListener('keydown', (e) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key]
    const jump = { Home: 0, End: 1 }[e.key]
    if (by == null && jump == null) return
    e.preventDefault()
    const notch = Math.max(step, (most - least) / 40)
    const next = jump ?? Math.min(1, Math.max(0, k.frac() + (by * notch) / (most - least)))
    change(p, s, snap(next))
    again()
  })
}

let pending = false
// Makes room after a setting changed size, from the layout as it stands.
export function again(): void {
  if (pending) return
  pending = true
  requestAnimationFrame(() => {
    pending = false
    if (!state.open) return
    // What the settings now ask for comes out of the opened piece, or goes back to it.
    const { sites, box } = state.laid
    let change = 0
    for (const s of sites) if (s.of.knob) {
      change += s.of.asks() - s.area
      s.area = s.of.asks()
    }
    sites.find((s) => s.of == state.open).area -= change
    Crate.relax(sites, box, 12)
    onwards(state.laid, { response: 300, bounce: 0.3 })
    finish(state.laid)
  })
}

// The settings of the last piece shrink away and the new one's grow out of it.
export function swapKnobs(p: Thing | null): void {
  for (const k of state.knobs) {
    k.leaving = true
    if (k.shape && k.fit) k.left = { w: k.shape.w, h: k.shape.h, size: k.fit.size }
    setTimeout(() => {
      k.el.remove()
      things.splice(things.indexOf(k), 1)
    }, 420)
  }
  tell(null, false, 0)
  state.knobs = p ? knobPieces(p) : []
  if (p) {
    p.refresh = state.knobs.map((k) => k.refresh)
    p.refresh.forEach((fn) => fn())
  }
}
