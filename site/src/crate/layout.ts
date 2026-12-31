// Where everything in the crate belongs, for the size of the screen and what is open.
import { demos } from './demos'
import * as Crate from './geometry'
import { LEAST_DISPLAY, measure } from './labels'
import { $, EDGE, foot, hello, PHONE, stage } from './page'
import { pieces, state, things } from './state'
import type { Box, Frame, Site, Thing } from './types'

// How tall an opened piece is on a phone, px.
const PHONE_TALL = 344

let seed = 11
// A number from 0 to 1, the same ones in the same order on every visit.
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647

// Makes the pieces differ a little in size for their own sake, the same way every time.
export function vary(): void {
  pieces.forEach((p) => (p.taste = 0.86 + random() * 0.34))
}

// Whether a piece is what the search and the layer that is on are after.
export const matches = (p: Thing) => (!state.layer || p.def.layer == state.layer) && (!state.q || `${p.def.name} ${p.def.say} ${p.def.words.join(' ')}`.toLowerCase().includes(state.q))
// Whether a piece is left out by the search or the layer that is on. Round an opened piece it stays in its place and
// goes quiet, so the opened piece and its settings keep their room. A phone has the rest below, and leaves it out.
export const quiet = (p: Thing, phone: boolean) => !!state.open && !phone && p != state.open && !matches(p)
// The area a piece asks for: enough for its name in the display face.
const appetite = (p: Thing, phone: boolean) => ((measure(p.def.name, '').w * (phone ? 0.33 : 0.36)) + (phone ? 46 : 52)) * (phone ? 100 : 92) * p.taste

// Puts the pieces round the crate for the first time, with the two strong colours spread well apart.
export function scatter(box: Box): void {
  const spots = []
  for (let i = 0; spots.length < pieces.length; i++) {
    const far = Math.sqrt((i + 0.5) / 90), turn = i * 2.39996
    const x = Math.cos(turn) * far, y = Math.sin(turn) * far
    if (Math.hypot(x, y) > 0.34) spots.push({ x: (box.l + box.r) / 2 + x * (box.r - box.l) * 0.5, y: (box.t + box.b) / 2 + y * (box.b - box.t) * 0.5 })
  }
  const taken = []
  // How far a spot is from the nearest of some others.
  const apart = (s, from) => from.reduce((least, q) => Math.min(least, Math.hypot((s.x - q.x) / Crate.WIDE, s.y - q.y)), Infinity)
  for (const layer of ['motion', 'intent']) {
    const mine = []
    for (const p of pieces.filter((q) => q.def.layer == layer)) {
      const free = spots.filter((s) => !s.taken)
      const best = free.reduce((a, s) => {
        const score = taken.length ? Math.min(apart(s, taken), mine.length ? apart(s, mine) * 0.6 : Infinity) : s.x
        return score > a.score ? { s, score } : a
      }, { score: -Infinity }).s
      best.taken = true
      taken.push(best)
      mine.push(best)
      Object.assign(p, { at: { x: best.x, y: best.y, w: 90 * 90 / 4 } })
    }
  }
  const rest = spots.filter((s) => !s.taken)
  pieces.filter((p) => p.def.layer == 'feedback').forEach((p) => {
    const s = rest.splice(Math.floor(random() * rest.length), 1)[0]
    p.at = { x: s.x, y: s.y, w: 90 * 90 / 4 }
  })
}

// Everything the screen's size and what is open decide: the crate's box, the opened piece's, and the rest.
export function frame(): Frame {
  const W = (state.stageWide = stage.clientWidth), phone = innerWidth <= PHONE
  const tall = Math.max(560, innerHeight - (stage.getBoundingClientRect().top + scrollY))
  const f: Frame = { W, phone, H: tall, box: { l: EDGE, t: phone ? 4 : 0, r: W - EDGE, b: tall - EDGE }, clearing: null }
  const wide = phone ? W * 0.8 : Math.min(W * 0.41, 760)
  hello.style.width = `${wide}px`
  const high = hello.offsetHeight
  const r2 = ((wide / 2 / Crate.WIDE) ** 2 + (high / 2) ** 2) / 1.1
  f.clearing = { wide, high, area: Math.PI * Crate.WIDE * r2 }
  if (!state.open) {
    if (phone) {
      // The logo sits above the crate, which is as long as its pieces need.
      const ask = pieces.filter(matches).reduce((sum, p) => sum + appetite(p, true), 0)
      f.box.t = high + 26
      f.H = Math.max(tall, f.box.t + ask / (W - 2 * EDGE) + EDGE)
      f.box.b = f.H - EDGE
    }
    f.middle = { x: W / 2, y: phone ? high / 2 + 6 : (f.box.b - 6) / 2 }
    return f
  }
  const edge = parseFloat(getComputedStyle($('.top')).paddingLeft)
  f.foot = { x: edge, w: W - 2 * edge }
  foot.style.width = `${f.foot.w}px`
  f.footHigh = foot.offsetHeight
  if (phone) {
    f.foot.y = 4
    f.box.t = foot.offsetHeight + 22
    // The opened piece on top, its settings in rows of up to three, then the rest.
    const rows = Math.ceil(state.open.def.settings.length / 3)
    f.rows = f.box.t + PHONE_TALL + rows * 112
    // The rest have the room they need for their names, which is most of a row each when there are only a few.
    const rest = pieces.filter((p) => p != state.open && matches(p)).length
    f.H = f.rows + (rest ? Math.max(76, (Math.max(rest * 4700, Math.min(rest, 6) * 9000)) / (W - 2 * EDGE)) : 0) + EDGE
    f.box.b = f.H - EDGE
    f.middle = { x: W / 2, y: f.box.t + PHONE_TALL / 2 - 4 }
  } else {
    f.foot.y = f.H - foot.offsetHeight - 22
    f.box.b = f.foot.y - 18
    f.middle = { x: W / 2, y: f.box.b * (state.open.def.settings.length ? 0.43 : 0.5) }
  }
  return f
}

// The furthest from the middle a setting stands, as a share of half the crate's width.
const FARTHEST = 0.92
// Works out where everything belongs, and leaves it on each thing as `to`.
export function solve(f: Frame): Frame {
  const inCrate = pieces.filter((p) => p == state.open || matches(p) || quiet(p, f.phone))
  // How much more room a piece that was looked for gets than the quiet ones round it.
  const FOUND = 1.9, looking = !!(state.q || state.layer)
  const { l, t, r, b } = f.box
  const whole = (r - l) * (b - t)
  const sites = inCrate.map((p) => ({ of: p, ...(p.at), area: appetite(p, f.phone) }))
  if (!state.open) {
    // With only a few to show, each has a limit and the clearing takes the rest.
    const ask = sites.reduce((sum, s) => sum + s.area, 0), room = whole - (f.phone ? 0 : f.clearing.area)
    const each = Math.min(room / (ask || 1), f.phone ? 2.4 : 4.2)
    sites.forEach((s) => (s.area *= each))
    // With nothing to show, a phone needs the clearing too, or the pieces that are leaving share the crate out.
    if (!f.phone || !sites.length) sites.push({ of: state.clearing, w: Crate.weigh(f.clearing.area), area: Math.max(f.clearing.area, whole - ask * each), pin: f.middle, ...f.middle })
  } else {
    const old = state.home.box
    sites.forEach((s) => {
      const u = (s.x - old.l) / (old.r - old.l), v = (s.y - old.t) / (old.b - old.t)
      Object.assign(s, { x: l + u * (r - l), y: t + v * (b - t), w: Crate.weigh(whole / sites.length), area: (60 + measure(s.of.def.name, 'plain').w * 0.16) * (looking && matches(s.of) ? FOUND : 1) })
    })
    {
      const live = sites.find((s) => s.of == state.open)
      const others = sites.filter((s) => s != live)
      const halfW = (r - l) / 2, halfH = (b - t) / 2, mid = f.middle
      // The rest go to a ring at the crate's edge, in the order they lie round the opened piece.
      if (f.phone) others.forEach((s) => (s.y = f.rows + ((s.y - t) / (b - t)) * (b - f.rows)))
      else others.forEach((s) => (s.angle = Math.atan2((s.y - live.y) / halfH, (s.x - live.x) / halfW)))
      if (!f.phone) others.sort((p, q) => p.angle - q.angle).forEach((s, i) => {
        const even = -Math.PI + ((i + 0.5) / others.length) * 2 * Math.PI, a = s.angle * 0.35 + even * 0.65
        const c = Math.cos(a), n = Math.sin(a), out = (0.93 - (i % 2) * 0.1) / Math.max(Math.abs(c), Math.abs(n))
        s.x = mid.x + c * out * (c > 0 ? r - mid.x : mid.x - l)
        s.y = mid.y + n * out * (n > 0 ? b - mid.y : mid.y - t)
      })
      const share = others.length ? (f.phone ? (b - f.rows) / (b - t) : 0.33) : 0.02
      const total = others.reduce((sum, s) => sum + s.area, 0) || 1
      others.forEach((s) => (s.area = (s.area / total) * whole * share))
      const unit = f.phone ? ((r - l) * 112) / 3 : (whole * 0.17) / Math.max(4.4, state.knobs.length)
      const mine = state.knobs.filter((k) => !k.leaving)
      mine.forEach((k, i) => {
        // Packed along the opened piece's lower side, with room for a row of the others below.
        const apart = Math.min(0.62, 2.7 / Math.max(1, mine.length - 1))
        const a = Math.PI / 2 + ((mine.length - 1) / 2 - i) * apart
        const row = Math.floor(i / 3), across = Math.min(3, mine.length - row * 3)
        // Those beside a piece that spreads as it plays stand further out, as far as the crate's edge lets them.
        const out = Math.min(FARTHEST, 0.7 * (demos.of(state.open).spread ?? 1))
        const pin = f.phone ? { x: l + ((r - l) * ((i % 3) + 0.5)) / across, y: t + PHONE_TALL + row * 112 + 56 }
          : { x: mid.x + Math.cos(a) * halfW * out, y: mid.y + Math.sin(a) * (b - mid.y - 128) }
        // On a phone the least of them still has room for its value.
        k.asks = () => unit * (f.phone ? 0.85 + 1.4 * k.frac() : 0.55 + 1.7 * k.frac())
        sites.push({ of: k, ...pin, pin, w: k.at?.w ?? Crate.weigh(unit), area: k.asks() })
      })
      const spent = sites.reduce((sum, s) => sum + (s == live ? 0 : s.area), 0)
      Object.assign(live, { area: whole - spent, w: Crate.weigh(whole - spent), pin: mid, ...mid })
    }
  }
  f.sites = sites
  if (state.open) Crate.relax(sites, f.box, 36)
  else if (state.home.key == homeKey(f)) sites.forEach((s) => Object.assign(s, s.of == state.clearing ? state.home.clearing : s.of.at))
  else {
    // A piece whose name would come out too small for the display face is fed until it fits.
    for (let round = 0; round < 10; round++) {
      Crate.relax(sites, f.box, round ? 24 : 80)
      let hungry = 0
      sites.forEach((s, i) => {
        if (!s.of.def) return
        const shape = Crate.piece(sites, i, f.box), name = measure(s.of.def.name, '')
        if (shape && Crate.fit(shape, name.w, name.h * 0.86) * 100 > LEAST_DISPLAY + 3) return
        s.area *= 1.16
        hungry++
      })
      if (!hungry) break
    }
  }
  things.forEach((th) => (th.to = null))
  placed(sites)
  if (!state.open && !state.q && !state.layer) {
    state.home = { box: f.box, key: homeKey(f), clearing: state.clearing.to }
    pieces.forEach((p) => (p.at = p.to))
  }
  return f
}

// Home is worked out once for each size of screen. A search or a layer is worked out afresh.
const homeKey = (f: Frame) => (state.q || state.layer ? null : `${f.box.l} ${f.box.t} ${f.box.r} ${f.box.b}`)

// Leaves each site's answer on the thing it stands for.
export const placed = (sites: Site[]) => sites.forEach((s) => {
  s.of.to = { x: s.x, y: s.y, w: s.w }
  s.of.area = s.area
  if (s.of.knob) s.of.at = s.of.to
})
