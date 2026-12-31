// The crate's geometry. It shares an area out between weighted sites (a power diagram, worked out in a space
// where pieces are wider than tall) and draws each share as a soft droplet: round, with one tight corner.
import type { Box, Corner, Line, Moved, Point, Shape, Site } from './types'

// How much wider than tall a piece wants to be, so a name fits in it.
export const WIDE = 1.75
const SQUASH = 1 / (WIDE * WIDE)
// Space between two pieces, px.
export const GAP = 8
// Corner radius as a share of the largest circle that fits, and the radius of the one tight corner.
export const SOFT = 0.68
const TIGHT = 11
// How strongly the tight corner prefers the single lowest, leftmost vertex.
const PICK = 7
// An area as the weight of a round site of that size, and back.
export const weigh = (area: number) => area / (Math.PI * WIDE)

// The four sides of a box as a polygon. Each point keeps the line that leaves it.
function boxed({ l, t, r, b }: Box): Corner[] {
  const top = { a: 0, b: -1, d: -t }, right = { a: 1, b: 0, d: r }
  const bottom = { a: 0, b: 1, d: b }, left = { a: -1, b: 0, d: -l }
  return [{ x: l, y: t, e: top }, { x: r, y: t, e: right }, { x: r, y: b, e: bottom }, { x: l, y: b, e: left }]
}

// Cuts a polygon down to one side of a line.
function cut(poly: Corner[], line: Line, d = line.d): Corner[] {
  const n = poly.length
  let out = false
  for (let k = 0; k < n && !out; k++) out = line.a * poly[k]!.x + line.b * poly[k]!.y > d
  if (!out) return poly
  const kept: Corner[] = []
  for (let k = 0; k < n; k++) {
    const p = poly[k]!, q = poly[(k + 1) % n]!
    const sp = line.a * p.x + line.b * p.y - d, sq = line.a * q.x + line.b * q.y - d
    if (sp <= 0) kept.push(p)
    if (sp <= 0 != sq <= 0) {
      const u = sp / (sp - sq)
      kept.push({ x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u, e: sp <= 0 ? line : p.e })
    }
  }
  return kept
}

// The line between two sites, facing out of the first.
function between(p: Site, q: Site): Line {
  let a = 2 * (q.x - p.x) * SQUASH, b = 2 * (q.y - p.y)
  const d = (q.x * q.x - p.x * p.x) * SQUASH + q.y * q.y - p.y * p.y + p.w - q.w
  const size = Math.hypot(a, b) || 1e-6
  return { a: a / size, b: b / size, d: d / size }
}

// The line between a piece and one that a juice is moving, carried along by that movement. `m` is a matrix about
// (cx, cy). With `push` it may only close in, never open up.
function carry(line: Line, me: Point, { m, cx, cy, push }: Moved): Line {
  const det = m.a * m.d - m.b * m.c || 1e-6
  const a = (m.d * line.a - m.b * line.b) / det, b = (m.a * line.b - m.c * line.a) / det
  const d = a * (cx + m.e) + b * (cy + m.f) + line.d - line.a * cx - line.b * cy
  const size = Math.hypot(a, b) || 1e-6
  const moved = { a: a / size, b: b / size, d: d / size }
  const room = (l: Line) => l.d - l.a * me.x - l.b * me.y
  return push && room(moved) > room(line) ? line : moved
}

// One site's share of its box, before any gap or rounding. `moved` is the piece a juice is moving, if there is one:
// its index as `of`, its matrix, and where every site rests. It may also give, as `pair`, the places to draw the line
// with another piece from, which both pieces on that line must get alike or they would be drawn over each other.
export function share(sites: Site[], i: number, box: Box, gap = 0, moved: Moved | null = null): Corner[] {
  let poly = boxed(box)
  const of = moved?.of, pair = moved?.pair
  for (let j = 0; j < sites.length && poly.length; j++) {
    if (j == i) continue
    const carried = of == j, from = (!carried && pair && pair(j)) || sites
    const me = from[i]!, q = from[j]!
    if (!carried) {
      // Most sites are too far away to matter, which is quick to see before their line is worked out.
      const a = 2 * (q.x - me.x) * SQUASH, b = 2 * (q.y - me.y)
      const d = (q.x * q.x - me.x * me.x) * SQUASH + q.y * q.y - me.y * me.y + me.w - q.w - (gap / 2) * (Math.abs(a) + Math.abs(b))
      let near = false
      for (let k = 0; k < poly.length && !near; k++) near = a * poly[k]!.x + b * poly[k]!.y > d
      if (!near) continue
    }
    const line = carried ? carry(between(moved!.rest[i]!, moved!.rest[j]!), moved!.rest[i]!, moved!) : between(me, q)
    line.d -= gap / 2
    poly = cut(poly, line)
  }
  return poly
}

// A polygon's area and middle.
export function middle(poly: Point[]): Point & { area: number } {
  let area = 0, x = 0, y = 0
  for (let k = 0; k < poly.length; k++) {
    const p = poly[k]!, q = poly[(k + 1) % poly.length]!
    const c = p.x * q.y - q.x * p.y
    area += c
    x += (p.x + q.x) * c
    y += (p.y + q.y) * c
  }
  return Math.abs(area) < 1e-6 ? { area: 0, x: poly[0]?.x ?? 0, y: poly[0]?.y ?? 0 } : { area: area / 2, x: x / (3 * area), y: y / (3 * area) }
}

// The box round a polygon.
export const span = (poly: Point[]): Box => poly.reduce((s, p) => ({ l: Math.min(s.l, p.x), t: Math.min(s.t, p.y), r: Math.max(s.r, p.x), b: Math.max(s.b, p.y) }), { l: 1e9, t: 1e9, r: -1e9, b: -1e9 })

// The polygon moved in by `by` on every side.
const inset = (box: Box, lines: Line[], by: number) => lines.reduce((poly, line) => cut(poly, line, line.d - by), boxed(box))

// The largest circle's radius, found by halving.
function widest(box: Box, lines: Line[]): number {
  let low = 0, high = Math.min(box.r - box.l, box.b - box.t) / 2
  for (let k = 0; k < 9; k++) {
    const mid = (low + high) / 2
    if (inset(box, lines, mid).length > 2) low = mid
    else high = mid
  }
  return low
}

// One site drawn: its path in its own box, its lines and its middle. `turn` swings the tight corner from
// the bottom left (0) to the bottom right (1). `grow` draws it that many px bigger, for a focus ring.
// `soft` is how round it is, up to 1. `moved` is as for share().
export function piece(sites: Site[], i: number, box: Box, turn = 0, grow = 0, soft = SOFT, moved: Moved | null = null): Shape | null {
  const raw = share(sites, i, box, GAP, moved)
  if (raw.length < 3) return null
  const lines = [...new Set(raw.map((p) => p.e!))]
  const around = span(raw)
  const room = widest(around, lines)
  if (room < 3) return null
  const big = room * soft
  const core = inset(around, lines, big)
  if (core.length < 3) return null
  // Which way each corner faces says which one is the lowest on the left, and on the right.
  const facing = core.map((p, k) => {
    const a = core[(k + core.length - 1) % core.length]!.e!, x = a.a + p.e!.a, y = a.b + p.e!.b, n = Math.hypot(x, y) || 1
    return { x: x / n, y: y / n }
  })
  const left = facing.map((n) => n.y - n.x), right = facing.map((n) => n.y + n.x)
  const mostLeft = Math.max(...left), mostRight = Math.max(...right)
  const box2 = { l: around.l - grow, t: around.t - grow }
  let path = ''
  // What the rounding leaves, as a polygon: each corner is cut where its curve touches it.
  const cutters: Line[] = []
  core.forEach((p, k) => {
    const a = core[(k + core.length - 1) % core.length]!.e!, b = p.e!
    const tight = Math.min(1, (1 - turn) * Math.exp((left[k]! - mostLeft) * PICK) + turn * Math.exp((right[k]! - mostRight) * PICK))
    const det = a.a * b.b - a.b * b.a
    let r = big, x = p.x, y = p.y
    if (Math.abs(det) > 1e-4) {
      // Where the two sides meet, and how far the rounding's centre moves for each px of radius.
      const vx = (a.d * b.b - b.d * a.b) / det, vy = (a.a * b.d - b.a * a.d) / det
      const wx = (b.b - a.b) / det, wy = (a.a - b.a) / det
      let least = TIGHT
      for (const line of lines) {
        const past = line.a * vx + line.b * vy - line.d, pull = line.a * wx + line.b * wy - 1
        if (past > 0.01 && pull > 1e-4) least = Math.max(least, past / pull)
      }
      r = big + (Math.min(least, big) - big) * tight
      x = vx - wx * r
      y = vy - wy * r
    }
    const nx = a.a + b.a, ny = a.b + b.b, n = Math.hypot(nx, ny)
    if (n > 0.05) cutters.push({ a: nx / n, b: ny / n, d: (nx * x + ny * y) / n + r })
    const R = r + grow
    const at = (line: Line) => `${(x + line.a * R - box2.l).toFixed(1)} ${(y + line.b * R - box2.t).toFixed(1)}`
    path += `${k ? 'L' : 'M'}${at(a)}A${R.toFixed(1)} ${R.toFixed(1)} 0 0 1 ${at(b)}`
  })
  const drawn = middle(cutters.reduce((poly, line) => cut(poly, line), raw))
  return { path: path + 'Z', lines: [...lines, ...cutters], x: drawn.x, y: drawn.y, area: drawn.area, l: box2.l, t: box2.t, w: around.r - around.l + 2 * grow, h: around.b - around.t + 2 * grow }
}

// The most a label can be enlarged round a middle: `w` by `h` grows, `extra` px of height does not.
export function fit(shape: Shape, w: number, h: number, extra = 0, pad = 9): number {
  let most = Infinity
  for (const line of shape.lines) {
    const room = line.d - pad - line.a * shape.x - line.b * shape.y - (Math.abs(line.b) * extra) / 2
    most = Math.min(most, room / ((Math.abs(line.a) * w + Math.abs(line.b) * h) / 2))
  }
  return Math.max(0, most)
}

// The widest box of one height that fits in a piece with its middle at `y`, straight under the piece's own.
export function across(shape: Shape, y: number, h: number, pad = 9): number {
  let half = Infinity
  for (const { a, b, d } of shape.lines) if (Math.abs(a) > 1e-3) half = Math.min(half, (d - pad - a * shape.x - b * y - (Math.abs(b) * h) / 2) / Math.abs(a))
  return Math.max(0, half * 2)
}

// The corners of the share that settled() is cutting down, and room for what the next cut leaves of it. A share has at
// most four more corners than there are sites.
const CORNERS = 128
let xs = new Float64Array(CORNERS), ys = new Float64Array(CORNERS)
let keptXs = new Float64Array(CORNERS), keptYs = new Float64Array(CORNERS)

// The area and middle of one site's share, left on `found`: what middle(share(sites, i, box)) gives, in the same
// steps. relax() asks for thousands in a row, so this takes the sites as lists of numbers and makes nothing new.
export function settled(i: number, X: Float64Array, Y: Float64Array, W: Float64Array, box: Box, found: Point & { area: number }): void {
  const mx = X[i]!, my = Y[i]!, mw = W[i]!
  let count = 4
  xs[0] = xs[3] = box.l
  xs[1] = xs[2] = box.r
  ys[0] = ys[1] = box.t
  ys[2] = ys[3] = box.b
  for (let j = 0; j < X.length && count; j++) {
    if (j == i) continue
    const x = X[j]!, y = Y[j]!, a = 2 * (x - mx) * SQUASH, b = 2 * (y - my)
    const d = (x * x - mx * mx) * SQUASH + y * y - my * my + mw - W[j]!
    let out = false
    for (let k = 0; k < count && !out; k++) out = a * xs[k]! + b * ys[k]! > d
    if (!out) continue
    let kept = 0
    for (let k = 0; k < count; k++) {
      const next = k + 1 == count ? 0 : k + 1
      const px = xs[k]!, py = ys[k]!, qx = xs[next]!, qy = ys[next]!
      const sp = a * px + b * py - d, sq = a * qx + b * qy - d
      if (sp <= 0) {
        keptXs[kept] = px
        keptYs[kept++] = py
      }
      if (sp <= 0 != sq <= 0) {
        const u = sp / (sp - sq)
        keptXs[kept] = px + (qx - px) * u
        keptYs[kept++] = py + (qy - py) * u
      }
    }
    ;[xs, keptXs] = [keptXs, xs]
    ;[ys, keptYs] = [keptYs, ys]
    count = kept
  }
  let area = 0, x = 0, y = 0
  for (let k = 0; k < count; k++) {
    const next = k + 1 == count ? 0 : k + 1, px = xs[k]!, py = ys[k]!, qx = xs[next]!, qy = ys[next]!
    const c = px * qy - qx * py
    area += c
    x += (px + qx) * c
    y += (py + qy) * c
  }
  const none = Math.abs(area) < 1e-6
  found.area = none ? 0 : area / 2
  found.x = none ? 0 : x / (3 * area)
  found.y = none ? 0 : y / (3 * area)
}

// Moves sites and weights towards the areas asked for. Each site has `area`, and `pin` holds it in place.
export function relax(sites: Site[], box: Box, rounds: number): Site[] {
  const whole = (box.r - box.l) * (box.b - box.t)
  const asked = sites.reduce((sum, s) => sum + s.area!, 0)
  const found = sites.map(() => ({ area: 0, x: 0, y: 0 }))
  const X = new Float64Array(sites.length), Y = new Float64Array(sites.length), W = new Float64Array(sites.length)
  for (let n = 0; n < rounds; n++) {
    sites.forEach((s, i) => {
      X[i] = s.x
      Y[i] = s.y
      W[i] = s.w
    })
    found.forEach((f, i) => settled(i, X, Y, W, box, f))
    sites.forEach((s, i) => {
      const want = (s.area! * whole) / asked, { area, x, y } = found[i]!
      s.w += weigh(want - area) * 0.8
      if (s.pin) {
        Object.assign(s, s.pin)
        return
      }
      if (area > 1) {
        s.x += (x - s.x) * 0.9
        s.y += (y - s.y) * 0.9
        return
      }
      // Swallowed whole: walk away from the site that covers it.
      const cover = (q: Site) => q.w - (q.x - s.x) ** 2 * SQUASH - (q.y - s.y) ** 2
      const over = sites.reduce<Site | null>((best, q) => (q != s && (!best || cover(q) > cover(best)) ? q : best), null)
      if (!over) return
      const dx = s.x - over.x || 1, dy = s.y - over.y || 1, far = Math.hypot(dx / WIDE, dy)
      s.x = Math.min(box.r - 4, Math.max(box.l + 4, s.x + (dx / far) * 24))
      s.y = Math.min(box.b - 4, Math.max(box.t + 4, s.y + (dy / far) * 14))
    })
    // Only differences between weights matter, so they are kept round their natural size.
    const drift = sites.reduce((sum, s) => sum + s.w - weigh((s.area! * whole) / asked), 0) / sites.length
    sites.forEach((s) => (s.w -= drift))
  }
  return sites
}

// Where the edge of a piece is from its middle, in the direction of an angle in degrees.
export function rim(shape: Shape, angle: number): Point & { far: number } {
  const a = Math.cos((angle * Math.PI) / 180), b = Math.sin((angle * Math.PI) / 180)
  let far = Infinity
  for (const line of shape.lines) {
    const toward = line.a * a + line.b * b
    if (toward > 1e-4) far = Math.min(far, (line.d - line.a * shape.x - line.b * shape.y) / toward)
  }
  return { x: shape.x + a * far, y: shape.y + b * far, far }
}

// The weight at which a site at this point has no room left anywhere in the box.
export function starve(point: Point, sites: Site[], box: Box): number {
  let most = -Infinity
  for (let i = 0; i <= 8; i++) for (let j = 0; j <= 6; j++) {
    const x = box.l + ((box.r - box.l) * i) / 8, y = box.t + ((box.b - box.t) * j) / 6
    const nearest = sites.reduce((least, s) => Math.min(least, (s.x - x) ** 2 * SQUASH + (s.y - y) ** 2 - s.w), Infinity)
    most = Math.max(most, nearest - (point.x - x) ** 2 * SQUASH - (point.y - y) ** 2)
  }
  // The grid can miss the best spot between its points, so it goes lower until nothing is left.
  let w = -most
  for (let step = 1000; share([{ x: point.x, y: point.y, w }, ...sites], 0, box).length; step *= 2) w -= step
  // Never above nothing, or it would press on a piece that has a box outside this one.
  return Math.min(w, 0) - 200
}
