// The pieces: each one a site on springs and the button it is drawn as, and how it answers a hover, a press and focus.
import { elsewhere } from '../data/address'
import { PIECES } from './definitions'
import { pressed } from './demos'
import { wake } from './drawing'
import * as J from './juice'
import { starting } from './lines'
import { rests } from './mouse'
import { go } from './opening'
import { $, crate } from './page'
import { pieces, state, things } from './state'
import { taste } from './taste'
import { tell, TIP_READ } from './tip'
import type { Thing } from './types'

// The resting pointer's wait before a piece plays its own juice, ms.
const REST = 110

// The juices that are on their piece in the crate too.
export const ALWAYS = ['press', 'tilt', 'magnetic', 'near', 'edge', 'hold']

// One thing in the crate: a site on springs, and the button it is drawn as.
export function thing(el: HTMLElement | null, extra: Partial<Thing> = {}): Thing {
  const t = { el, ...extra } as Thing
  for (const key of ['x', 'y', 'w', 'h', 'd']) {
    t[key] = J.spring({ response: 420, bounce: 0.25 }, 0)
    t[key].on(wake)
  }
  if (el) {
    Object.assign(t, { skin: $('.skin', el), seat: $('.seat', el), big: $('.big', el), ink: $('.ink', el), small: $('.small', el) })
    hand(t)
  }
  things.push(t)
  return t
}

// Hover, press and focus. A piece swells under the pointer and gives way when it is pressed.
function hand(t: Thing): void {
  // Under the mouse or a finger a piece changes colour all the way. It is left to CSS, so a juice that holds or slows
  // time cannot stop it half way.
  const fill = () => t.el.classList.toggle('full', !!(t.over || t.held))
  // Takes the hover on or off.
  const over = (on: boolean) => {
    // A finger's tip stays a while after it lifts, so only a mouse or the keys take one away here.
    if (t.knob && (on || t.over)) tell(on ? t : null)
    t.over = on
    fill()
    t.h.to(on ? 1 : 0, { spring: on ? { response: 340, bounce: 0.5 } : { response: 460, bounce: 0.3 } })
    clearTimeout(t.rest)
    if (on && t.def?.kind == 'fired' && state.open != t) t.rest = setTimeout(() => state.open != t && taste(t), REST)
  }
  t.hover = over
  // A piece that slides under a mouse at rest has not been hovered: the mouse has to move first.
  const maybe = (e: PointerEvent) => {
    if (t.over || e.pointerType == 'touch' || (state.open != t && state.parked && Math.hypot(e.clientX - state.parked.x, e.clientY - state.parked.y) < 5)) return
    state.parked = null
    over(true)
  }
  t.el.addEventListener('pointerenter', maybe)
  t.el.addEventListener('pointermove', maybe)
  t.el.addEventListener('pointerleave', (e) => {
    // A juice that moves a piece from under the mouse does not end its hover.
    if (!t.el.matches(':focus-visible') && !(t.def && e.pointerType != 'touch' && rests(t, e))) over(false)
    up()
  })
  t.el.addEventListener('focus', () => {
    wake()
    if (t.el.matches(':focus-visible')) over(true)
  })
  t.el.addEventListener('blur', () => (over(false), wake()))
  // Lets the piece go.
  const up = () => {
    t.held = false
    fill()
    if (t.d.target) t.d.to(0, { spring: { response: 380, bounce: 0.55 } })
  }
  t.el.addEventListener('pointerdown', (e) => {
    t.held = true
    fill()
    t.d.to(1, { spring: { response: 130, bounce: 0 } })
    if (t.knob && e.pointerType == 'touch') tell(t, true)
  })
  t.el.addEventListener('pointerup', (e) => t.knob && e.pointerType == 'touch' && tell(null, false, TIP_READ))
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) t.el.addEventListener(type, up)
}

// Opens a piece, or plays the one that is open. Each is a link to its juice's own page.
function answer(p: Thing): void {
  const { el, def } = p
  el.addEventListener('click', (e) => {
    if (elsewhere(e)) return
    e.preventDefault()
    state.open == p ? pressed(p, e) : go(def.name)
  })
  // The space bar presses it as it would a button. `hold` keeps Enter for itself until its piece is open.
  let key = ''
  el.addEventListener('keydown', (e) => {
    key = e.key == ' ' || (e.key == 'Enter' && def.name == 'hold' && state.open != p) ? e.key : ''
    if (key) e.preventDefault()
  })
  el.addEventListener('keyup', (e) => {
    if (e.key == key) el.click()
    key = ''
  })
}

// Makes a piece of every juice's link, and the room in the middle for the logo.
export function makePieces(): void {
  const links = crate.querySelectorAll<HTMLElement>('.piece')
  PIECES.forEach((def, i) => {
    const el = links[i], p = thing(el, { def, values: starting(def) })
    // Moves its word, on top of where the word belongs.
    p.word = J.move(p.big)
    if (ALWAYS.includes(def.name)) p.off = J.attach(el, def.name, def.name == 'hold' ? { duration: 700 } : {})
    answer(p)
    pieces.push(p)
  })
  state.clearing = thing(null)
}
