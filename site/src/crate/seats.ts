// Where the logo sits, and the words and line under the crate.
import * as J from './juice'
import { $, foot, place, site, stage } from './page'
import { state } from './state'
import type { Frame, Point } from './types'

/** A place on the page and the size a thing has there. */
type At = Point & { scale: number }

const seat = J.move(place, { response: 620, bounce: 0.3 })
// How near its place the logo has to be to count as there, px, and how near its size.
const LANDED = { px: 1, scale: 0.01 }
// Whether the logo is there.
const landed = (to: At) => Math.hypot(seat.value.x - to.x, seat.value.y - to.y) < LANDED.px && Math.abs(seat.value.scale - to.scale) < LANDED.scale
let flying: (() => void) | null
// Puts the flying logo under the pieces, so that it crosses no name, until it has landed.
function duck(to: At): void {
  flying?.()
  flying = null
  place.style.zIndex = landed(to) ? '' : '0'
  if (landed(to)) return
  flying = J.clock.add(() => {
    if (!landed(to) || !seat.settled) return
    place.style.zIndex = ''
    flying()
    flying = null
  }, 'write')
}
// The logo sits in the clearing, or in the header once something is open.
export function seatLogo(f: Frame, still: unknown): void {
  const over = site.getBoundingClientRect(), mark = $('.mark').getBoundingClientRect()
  const wide = f.clearing.wide
  place.style.width = `${wide}px`
  const at = state.open
    ? { x: mark.left - over.left, y: mark.top - over.top + 1, scale: mark.width / wide }
    : { x: f.middle.x - wide / 2, y: stage.offsetTop + f.middle.y - f.clearing.high / 2, scale: 1 }
  if (still) {
    seat.set(at)
    return
  }
  seat.to(at)
  duck(at)
}

const footAt = J.move(foot, { response: 560, bounce: 0.22 })
let coming: ReturnType<typeof setTimeout>
// The words come in from the bottom, and go back the way they came. A phone has them above the opened piece, so there
// they come in from the side and cross nothing.
export function seatWords(f: Frame, still: unknown): void {
  const gone = f.phone ? { x: -f.W, y: f.foot?.y ?? footAt.value.y ?? 0 } : { x: f.foot?.x ?? footAt.value.x ?? 0, y: f.H + 40 }
  if (foot.inert && f.foot) footAt.set(gone)
  const to = f.foot ?? gone
  const come = () => footAt[still ? 'set' : 'to']({ x: to.x, y: to.y })
  clearTimeout(coming)
  if (still || !state.open || !foot.inert) come()
  else coming = setTimeout(come, 140)
  foot.inert = !state.open
}
