// The decisions a drag makes, as pure numbers: its travel along an axis, where its snap points sit, which point
// a release or a key goes to, and whether a press has become a drag.

// How far a press moves before it is a drag rather than a click (the toggle specimen's figure).
export const DRAG_SLOP = 4
// Progress closer than this counts as the same place.
const SAME = 1e-6

/** A snap point: its text as written, normalised, and its offset from where the element rests. */
export interface Point {
  at: string
  offset: number
}

// A snap point's text as compared with juice-at: trimmed, lower case, with any px unit dropped.
export const label = (text: string): string => text.trim().toLowerCase().replace(/px$/, '')

// The offsets from its resting place at which an element lines up with the start and with the end of its
// bounds along one axis. For an element larger than its bounds (a strip of cards) the end comes before the
// start. Flipped for an axis that runs right to left.
export function travel(rest: number, size: number, from: number, length: number, flip?: boolean): [start: number, end: number] {
  const first = from - rest
  const last = from + length - size - rest
  return flip ? [last, first] : [first, last]
}

// The snap points written in text: start, end, a percentage of the travel, or pixels from the start towards
// the end. Unreadable entries are skipped.
export function points(text: string, start: number, end: number): Point[] {
  const toward = Math.sign(end - start) || 1
  return text.split(',').flatMap((entry) => {
    const at = label(entry)
    const n = parseFloat(at)
    const offset = at == 'start' ? start : at == 'end' ? end : at.endsWith('%') ? start + ((end - start) * n) / 100 : start + toward * n
    return isNaN(offset) ? [] : [{ at, offset }]
  })
}

// The index of the offset nearest a value, or -1 when there are none.
export function nearest(offsets: number[], value: number, only?: (index: number) => boolean): number {
  let best = -1
  offsets.forEach((offset, i) => {
    if ((!only || only(i)) && (best < 0 || Math.abs(offset - value) < Math.abs(offsets[best]! - value))) best = i
  })
  return best
}

// The point a release goes to. It leaves the point it was at only if the landing reaches `finish` of the way
// to the next point on that side; then the point nearest the landing on that side wins. With no point it
// was at, the nearest to the landing.
export function choose(offsets: number[], from: number, landing: number, finish: number): number {
  const here = offsets[from]
  if (here == null) return nearest(offsets, landing)
  const side = Math.sign(landing - here)
  const beyond = (i: number) => (offsets[i]! - here) * side > 0
  const next = nearest(offsets, here, beyond)
  if (next < 0 || Math.abs(landing - here) < finish * Math.abs(offsets[next]! - here)) return from
  return nearest(offsets, landing, beyond)
}

// The point a key goes to from a place along the travel (0 at the start, 1 at the end): the nearest one
// further towards the end (toward 1) or the start (toward -1). -1 when there is none.
export function towards(offsets: number[], start: number, end: number, from: number, toward: number): number {
  const progress = (offset: number) => (offset - start) / (end - start || 1)
  let best = -1
  offsets.forEach((offset, i) => {
    const p = progress(offset)
    if ((p - from) * toward > SAME && (best < 0 || (p - progress(offsets[best]!)) * toward < 0)) best = i
  })
  return best
}

// Whether a press has become a drag (1), handed the gesture back as a scroll (-1), or not yet decided (0).
// The larger movement past the slop decides; on both axes any direction is a drag.
export function decide(dx: number, dy: number, axis: string): number {
  const both = axis != 'x' && axis != 'y'
  const along = both ? Math.hypot(dx, dy) : Math.abs(axis == 'x' ? dx : dy)
  const across = both ? 0 : Math.abs(axis == 'x' ? dy : dx)
  if (Math.max(along, across) <= DRAG_SLOP) return 0
  return along >= across ? 1 : -1
}
