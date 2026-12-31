// Juices that are really on a piece, and what a piece puts on as it opens and takes off as it closes.
import type { Channels } from '../../../src/index.js'
import { demos } from './demos'
import { follow } from './drawing'
import * as J from './juice'
import { starting } from './lines'
import { poseOf } from './making-way'
import { crate } from './page'
import { ALWAYS } from './pieces'
import { state } from './state'
import type { Thing } from './types'

// How long an opened piece settles before its word can be taken apart, ms.
const ARRIVING = 720

// Juice JS keeps where things rest until the page scrolls, so it is told when a layout has moved them.
export function fresh(): void {
  crate.dispatchEvent(new Event('scroll'))
}
// Puts a piece's juice on it again, as its settings now have it.
export function reattach(p: Thing): void {
  const name = p.def.name
  p.off?.()
  p.off = null
  const values = Object.fromEntries(p.def.settings.filter((s) => p.values[s.name] != s.default).map((s) => [s.name, p.values[s.name]]))
  if (p.live) p.off = demos.wear(p, values)
  else if (ALWAYS.includes(name)) p.off = J.attach(p.el, name, name == 'hold' ? { duration: 700 } : values)
}

/** How far a juice has a piece from where it rests. */
type Pose = Partial<Channels>

// Where a juice has a piece just now, and the way back from there once nothing else is moving it.
function stood({ el }: Thing): Pose | null {
  const m = poseOf(el), turns = el.style.rotate.split(' ').map(parseFloat)
  if (!m) return null
  const flat = { x: m.e, y: m.f, rotateX: 0, rotateY: 0, rotate: 0, scale: Math.hypot(m.a, m.b) }
  return turns.length == 4 ? { ...flat, rotateX: turns[0], rotateY: turns[1] } : { ...flat, rotate: (Math.atan2(m.b, m.a) * 180) / Math.PI }
}
// Sends a piece back to where it rests, from where its juice left it.
function springHome(p: Thing, from: Pose): void {
  const move = p.homing = J.move(p.el, { response: 420, bounce: 0.25 })
  move.set(from)
  move.to({ x: 0, y: 0, rotate: 0, rotateX: 0, rotateY: 0, scale: 1 })
  setTimeout(() => p.homing == move && (move.stop(), (p.homing = null)), 1600)
}

let watching: (() => void) | null
// Dresses a piece for being open.
export function dress(p: Thing): void {
  demos.finish(p)
  p.homing?.stop()
  p.homing = null
  p.tasting?.()
  // Corners sharpened by a hover are rounded again, as nothing follows them while it is open.
  p.sharp?.to(0)
  p.values = starting(p.def, true)
  p.live = p.def.kind == 'attached'
  p.el.classList.add('live')
  p.el.setAttribute('aria-current', 'true')
  // Pressing it plays it now, so it is a button for as long as it is open.
  p.el.setAttribute('role', 'button')
  demos.dress(p)
  if (p.demo) demos.enter(p.demo)
  reattach(p)
  watching?.()
  watching = J.clock.add(follow, 'update')
  demos.cue(ARRIVING, () => demos.of(p).ready?.(p))
}
// Takes off what a piece put on to be open.
export function undress(p: Thing): void {
  watching?.()
  watching = null
  const left = p.live && stood(p)
  p.live = false
  p.el.classList.remove('live')
  p.el.removeAttribute('aria-current')
  p.el.removeAttribute('role')
  p.el.style.zIndex = '3'
  setTimeout(() => state.open != p && (p.el.style.zIndex = ''), 700)
  demos.undress(p)
  p.unwatch?.()
  p.sharp?.to(0)
  if (p.demo) demos.leave(p.demo)
  p.demo = null
  p.values = starting(p.def)
  p.refresh = null
  reattach(p)
  if (left) springHome(p, left)
}
