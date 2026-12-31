// What the demonstrations do to the rest of the crate: knock pieces, shake them loose and sharpen their corners.
import { demos } from './demos'
import { wake } from './drawing'
import * as Crate from './geometry'
import * as J from './juice'
import { crate } from './page'
import { pieces, state } from './state'
import type { Thing } from './types'

// The way from one thing to another, and how much room is between the other and the first one's edge.
export function away(t: Thing, from: Thing) {
  const dx = t.x.value - from.x.value, dy = t.y.value - from.y.value, far = Math.hypot(dx, dy) || 1
  const edge = from.shape ? Crate.rim(from.shape, (Math.atan2(dy, dx) * 180) / Math.PI).far : 0
  return { x: dx / far, y: dy / far, gap: Math.max(0, far - edge) }
}
const KNOCKED = { response: 420, bounce: 0.45 }
// Knocks a thing away from another at a speed in px a second, less the further off it is.
export function knock(t: Thing, from: Thing, speed: number): void {
  const to = away(t, from), kick = speed * Math.exp(-to.gap / 260)
  t.x.to(t.x.target, { velocity: to.x * kick, spring: KNOCKED })
  t.y.to(t.y.target, { velocity: to.y * kick, spring: KNOCKED })
}
// Shakes a thing loose from its place, which it springs back to.
export function rattle(t: Thing, speed: number): void {
  t.x.to(t.x.target, { velocity: (Math.random() * 2 - 1) * speed, spring: KNOCKED })
  t.y.to(t.y.target, { velocity: (Math.random() * 2 - 1) * speed, spring: KNOCKED })
}
// Calls `fn` on each of the other pieces, later the further away it is: `slow` is ms for each px.
export function outwards(from: Thing, slow: number, start: number, fn: (t: Thing) => void): void {
  for (const t of pieces) {
    if (t == from || t.gone || !t.shape) continue
    const ms = start + away(t, from).gap * slow
    ms ? demos.cue(ms, () => fn(t)) : fn(t)
  }
}
// Follows a piece's own --sharp for as long as a play lasts, and takes the roundness out of its corners by it.
export function sharpen(p: Thing): void {
  p.sharp ??= J.spring({ response: 460, bounce: 0.25 }, 0)
  if (!p.sharp.heard) p.sharp.heard = p.sharp.on(wake)
  p.unwatch?.()
  let was = null
  p.unwatch = J.clock.add(() => {
    const now = +p.el.style.getPropertyValue('--sharp') || 0
    if (now == was) return
    if (state.open != p) p.sharp.to(now)
    if (was && !now) p.unwatch()
    was = now
  })
}
// The shadow a lifted piece leaves on its place.
export function shade(p: Thing, on?: boolean): void {
  p.shade?.remove()
  p.shade = on ? crate.appendChild(Object.assign(document.createElement('span'), { className: 'shade' })) : null
  p.drawn = null
}
