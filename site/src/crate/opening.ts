// Opening and closing a piece, and laying the page out again for whatever is open or looked for.
import { addressOf, elsewhere, HOME, namedIn, titleOf } from '../data/address'
import { attributeOf } from '../data/lines'
import { IN_DOCS, PIECES } from './definitions'
import { demos } from './demos'
import { wake } from './drawing'
import * as Crate from './geometry'
import * as J from './juice'
import { sized, swapKnobs } from './knobs'
import { frame, matches, quiet, solve } from './layout'
import { lineOf } from './lines'
import { $, field, find, root } from './page'
import { search } from './search'
import { seatLogo, seatWords } from './seats'
import { finish, settle } from './settling'
import { pieces, state } from './state'
import { fillTable } from './table'
import type { Arrival, Frame, Thing } from './types'
import { dress, fresh, undress } from './wearing'

// How long the crate takes to come to rest, ms.
const SETTLED = 1500
let resting: ReturnType<typeof setTimeout>
// The most of a search that is quoted back when nothing matches it.
const QUOTED = 18
export const nothing = $('.nothing'), sought = $('.sought'), showAll = $('.show-all')
// Says that nothing in the crate matches, and offers all of it back.
function answer(): void {
  const none = !state.open && !!state.q && !pieces.some(matches)
  const asked = find.value.trim()
  const line = none ? `Nothing in the crate called “${asked.length > QUOTED ? `${asked.slice(0, QUOTED - 1)}…` : asked}”.` : ''
  if (sought.textContent != line) sought.textContent = line
  if (none && showAll.hidden) J.play('pop(0.1) fade(0, mode:from, duration:180)', nothing)
  showAll.hidden = !none
}
// How far down an opened piece a setting has to be level with it to count as beside it, as a share of its height.
const LEVEL = 0.66
// How far each side of its middle an opened piece may rest, so that `spread` times as wide it is still in the crate
// and off the settings beside it.
function reachOf(f: Frame, spread: number): number {
  const cell = (i: number) => Crate.span(Crate.share(f.sites, i, f.box, Crate.GAP))
  const at = f.sites.findIndex((s) => s.of == state.open), { x } = f.sites[at], own = cell(at), y = own.t + (own.b - own.t) * LEVEL
  let reach = Math.min(x - f.box.l, f.box.r - x)
  f.sites.forEach((s, i) => {
    if (!s.of.knob) return
    const { l, t, r, b } = cell(i)
    if (t < y && b > y) reach = Math.min(reach, Math.max(x - r, l - x))
  })
  return (reach - Crate.GAP) / spread
}
// A piece that grows wider as it plays is held narrower while it is open. The limit starts where the piece is, so it
// grows out to it, and stays as it closes until the piece has shrunk inside it. One still held once the crate has
// come to rest is let out.
function rein(f: Frame, still: boolean): void {
  for (const p of pieces) {
    const spread = p == state.open && demos.of(p).spread
    if (spread) {
      const half = reachOf(f, spread), s = p.shape, x = p.x.value
      if (!p.half) (p.half = J.spring({ response: 420, bounce: 0 }, half)).on(wake)
      if (s && !still) p.half.set(Math.max(x - s.l, s.l + s.w - x))
      p.half[still ? 'set' : 'to'](half)
    } else if (p.half) setTimeout(() => state.open != p && p.half?.to(f.W), SETTLED)
  }
}
// Lays out and moves everything for the state as it now is.
export function arrange(from: Thing | null = null, first?: Arrival): Frame {
  root.classList.toggle('opened', !!state.open)
  const f = solve(frame())
  pieces.forEach((p) => p.el.classList.toggle('quiet', quiet(p, f.phone)))
  state.laid = f
  state.parked = state.mouse
  settle(f, from, first)
  rein(f, first == 'still')
  state.finishing++
  if (state.open) finish(f)
  seatWords(f, first)
  seatLogo(f, first)
  answer()
  // Again once everything has come to rest.
  clearTimeout(resting)
  resting = setTimeout(fresh, SETTLED)
  wake()
  return f
}

// Opens a piece, closing the one that was open. The first time the page is just there with it open.
function open(p: Thing, first?: Arrival): void {
  const last = state.open
  if (last == p) return
  if (last) undress(last)
  state.open = p
  p.el.style.zIndex = ''
  dress(p)
  const [plain, detail] = p.def.words
  $('.say').textContent = plain
  $('.note').textContent = detail
  $<HTMLAnchorElement>('.in-docs').href = IN_DOCS[p.def.name]!
  $('.lead').textContent = attributeOf(p.def, p.values)
  field.value = lineOf(p.def, p.values, true)
  sized()
  fillTable(p)
  swapKnobs(p)
  arrange(p, first)
  if (!first) scrollTo({ top: 0, behavior: 'smooth' })
}

// Closes the opened piece.
function close(): void {
  const last = state.open
  if (!last) return
  undress(last)
  state.open = null
  fillTable(null)
  swapKnobs(null)
  arrange(last)
}

/** What the address names: a juice, or the home page. */
export const here = () => namedIn(location.pathname, location.hash, PIECES.map((def) => def.name))

// The page follows the address, so the browser's back button closes a piece.
export function go(name: string): void {
  if (here() != name) history.pushState(null, '', addressOf(name))
  route()
}
// Opens the piece the address names, or closes the one that is open.
export function route(first?: Arrival): void {
  const name = here(), p = pieces.find((q) => q.def.name == name)
  if (location.hash.slice(1) == name) history.replaceState(null, '', addressOf(name))
  document.title = titleOf(name)
  $('#name').textContent = name == HOME ? titleOf(HOME) : name
  p ? open(p, first) : close()
}

// Closes the opened piece for the keys. Focus on something that goes with it is handed to the piece.
function leaveByKey(): void {
  const { el, demo } = state.open, at = document.activeElement
  const going = !!demo?.contains(at) || state.knobs.some((knob) => knob.el.contains(at))
  go(HOME)
  if (going) el.focus({ preventScroll: true })
}
// Keeps to the address, and gives the logo and the Escape key their way back to the crate.
export function followAddress(): void {
  // An address that changes while the page loads is read when it starts.
  for (const type of ['popstate', 'hashchange']) addEventListener(type, () => state.ready && route())
  $('.logo').addEventListener('click', (e) => {
    if (elsewhere(e)) return
    e.preventDefault()
    if (state.open) go(HOME)
  })
  addEventListener('keydown', (e) => {
    // Something inside a piece may have used the key for itself.
    if (e.key != 'Escape' || e.defaultPrevented) return
    // Before the page is laid out there is nothing to lay out again.
    if (find.value) return (find.value = ''), state.ready && search()
    if (state.open) leaveByKey()
  })
}
