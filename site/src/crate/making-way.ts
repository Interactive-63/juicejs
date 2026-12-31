// How the rest of the crate makes way while a juice moves the opened piece.
import * as Crate from './geometry'
import { things } from './state'
import type { Box, Moved, Shape, Site } from './types'

/** Where the sites are, and how the opened piece has moved, as one of the others sees them. */
export interface Way {
  sites: Site[]
  moved: Moved | null
}

// How the juices playing on an element have moved it, as a matrix about its middle, or null when they have not.
export function poseOf(el: Element): DOMMatrix | null {
  const { translate, rotate, scale, transform } = getComputedStyle(el)
  if ([translate, rotate, scale, transform].every((v) => v == 'none')) return null
  const m = new DOMMatrix(), numbers = (v) => (v == 'none' ? [] : v.split(' ').map(parseFloat))
  const [x = 0, y = 0] = numbers(translate), turns = numbers(rotate), [across = 1, down = across] = numbers(scale)
  m.translateSelf(x, y)
  if (turns.length == 1) m.rotateSelf(turns[0])
  m.scaleSelf(across, down)
  return transform == 'none' ? m : m.multiplySelf(new DOMMatrix(transform))
}

// How far the others go along with the opened piece as it pushes into them.
const GIVE = 0.6
// Where a site goes when the opened piece is moved: with the part of that piece's edge nearest to it.
function nudged(s: Site, { m, cx, cy }: Moved, shape: Shape, box: Box): Site {
  const dx = s.x - cx, dy = s.y - cy, out = Math.max(1, Math.hypot(dx / (shape.w / 2), dy / (shape.h / 2)))
  const x = dx / out, y = dy / out, by = GIVE / out
  const hold = (v, low, high) => Math.min(high - 6, Math.max(low + 6, v))
  return { w: s.w, x: hold(s.x + (m.a * x + m.c * y + m.e - x) * by, box.l, box.r), y: hold(s.y + (m.b * x + m.d * y + m.f - y) * by, box.t, box.b) }
}

// How far the others follow a turn (the sine of its angle) and a swell (the share added) before they start to hold
// back, and the most they ever follow. Past that the opened piece passes over the top of them.
const TURN = { free: 0.25, most: 0.35 }, SWELL = { free: 0.18, most: 0.25 }
// A value as it is up to `free`, then ever closer to `most` without reaching it, so nothing jumps.
const eased = (v: number, { free, most }: { free: number; most: number }) => (Math.abs(v) <= free ? v : Math.sign(v) * (free + (most - free) * Math.tanh((Math.abs(v) - free) / (most - free))))
// The part of the opened piece's pose that the others make room for. A turn is taken by its sine, so a piece
// that is on its head, and so covers its own place again, pushes nothing.
export function followed(m: DOMMatrix): DOMMatrix {
  const across = Math.hypot(m.a, m.b) || 1e-6, down = (m.a * m.d - m.b * m.c) / across
  const turn = eased(Math.sin(Math.atan2(m.b, m.a)), TURN)
  const grown = (s) => (s > 1 ? 1 + eased(s - 1, SWELL) : s)
  const out = new DOMMatrix().translateSelf(m.e, m.f).rotateSelf((turn * 180) / Math.PI)
  return out.scaleSelf(grown(across), grown(down))
}

// The least of its resting room a piece is left with as it makes way, and how finely that point is looked for.
const KEPT = 0.65, LOOKS = 6
// The sites and the movement as they would be if the others followed only `part` of the way.
function partWay(part: number, rest: Site[], moved: Moved, shape: Shape, box: Box): Way {
  const { a, b, c, d, e, f } = moved.m
  const less = { ...moved, m: { a: 1 + (a - 1) * part, b: b * part, c: c * part, d: 1 + (d - 1) * part, e: e * part, f: f * part } }
  return { moved: less, sites: less.push ? rest : rest.map((s, i) => (i == less.of ? s : nudged(s, less, shape, box))) }
}
// As far up to `most` as one piece can follow and keep that much room. Past it the opened piece passes over the top.
function yielded(i: number, way: (part: number) => Way, most: number, least: number, box: Box): number {
  const room = ({ sites, moved }) => Crate.middle(Crate.share(sites, i, box, Crate.GAP, moved)).area
  if (room(way(most)) >= least) return most
  let low = 0, high = most
  for (let n = 0; n < LOOKS; n++) {
    const part = (low + high) / 2
    if (room(way(part)) >= least) low = part
    else high = part
  }
  return low
}
// How many times the pieces settle how far they go, since one that holds back takes room from those beside it.
const PASSES = 2
// How little under its room a piece may be left after the first time, so it is not all worked out again for a hair.
const HAIR = 0.96
// How far apart two places can be and still share a line, px, with widths shrunk as the crate shrinks them.
const BESIDE = 230
let held = '', floors: number[] = []
// The room each piece keeps at least. It holds for as long as nothing in the crate has moved from where it rests.
function kept(rest: Site[], moved: Moved, box: Box): number[] {
  const now = `${box.l} ${box.t} ${box.r} ${box.b} ${moved.of} ${rest.map((s) => `${s.x} ${s.y} ${s.w}`)}`
  if (now == held) return floors
  held = now
  return (floors = things.map((t, i) => (!t.el || i == moved.of ? 0 : KEPT * Crate.middle(Crate.share(rest, i, box, Crate.GAP)).area)))
}
// How each piece makes way. Each goes its own distance, but the line between two of them is drawn once for both,
// where the one that goes less far has it, so no two are ever drawn over each other.
export function ways(rest: Site[], moved: Moved, shape: Shape, box: Box): Way[] {
  const found = new Map<number, Way>()
  const at = (part) => found.get(part) ?? found.set(part, partWay(part, rest, moved, shape, box)).get(part)
  const least = kept(rest, moved, box)
  const parts = things.map(() => 1)
  const way = (i, mine) => {
    const pair = (j) => parts[j] < mine && at(parts[j]).sites
    return { sites: at(mine).sites, moved: { ...at(mine).moved, pair } }
  }
  for (let pass = 0; pass < PASSES; pass++) {
    least.forEach((room, i) => {
      // After the first time only a piece beside one that goes less far can have lost room.
      const beside = (part, j) => part < parts[i] && Math.hypot((rest[j].x - rest[i].x) / Crate.WIDE, rest[j].y - rest[i].y) < BESIDE
      if (room && (!pass || parts.some(beside))) parts[i] = yielded(i, (part) => way(i, part), parts[i], pass ? room * HAIR : room, box)
    })
    if (parts.every((p) => p == 1)) break
  }
  return parts.map((mine, i) => way(i, mine))
}
