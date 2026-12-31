// Sends everything in the crate to where it belongs, and finishes the places off on the way.
import type { Run } from '../../../src/index.js'
import { bounds } from './drawing'
import * as Crate from './geometry'
import * as J from './juice'
import { measure } from './labels'
import { placed } from './layout'
import { hello, stage } from './page'
import { GONE, HUNDRED, state, things } from './state'
import type { Arrival, Box, Frame, Site, SpringInput, Thing } from './types'

// The least a neighbour of the opened piece may be: the size its name can be set at, and its narrow side, px.
const LEAST_NAME = 14, LEAST_SIDE = 30
// How much more room a neighbour that is under either asks for at a time.
const MORE = 1.28

// The neighbours of the opened piece.
const others = (sites: Site[]) => sites.filter((s) => s.of.def && s.of != state.open)
// Those of the neighbours whose name would come out too small to read.
const starved = (sites: Site[], box: Box) => others(sites).filter((s) => {
  const shape = Crate.piece(sites, sites.indexOf(s), box), name = measure(s.of.def.name, 'plain')
  return !shape || Math.min(shape.w, shape.h) < LEAST_SIDE || Crate.fit(shape, name.w, name.h, 0, 7) * 100 < LEAST_NAME
})
// Gives those more room. It comes out of the other neighbours, so the opened piece and its settings keep theirs.
function feed(sites: Site[], hungry: Site[]): void {
  if (!hungry.length) return
  const all = others(sites), total = () => all.reduce((sum, s) => sum + s.area, 0), before = total()
  hungry.forEach((s) => (s.area *= MORE))
  const shrink = before / total()
  all.forEach((s) => (s.area *= shrink))
}

// Sends the pieces on to better places as they are worked out, at the speed they already have.
export function onwards(f: Frame, spring?: SpringInput): void {
  placed(f.sites)
  for (const { of: t } of f.sites) {
    const go = { spring: spring ?? t.spec }
    t.x.to(t.to.x, go)
    t.y.to(t.to.y, go)
    t.w.to(t.to.w / HUNDRED, go)
  }
}

// How many frames an opened crate takes to finish, and the most it may take.
const FINISHING = 9, LONGEST_FINISH = 40
// Finishes off an opened crate, which is only roughed out at the press so that the press is never held up. It takes a
// few more frames, up to a limit, while a name is still too small. Settling can squash a piece that was fine a frame
// ago, so it only ends on places that have been looked at.
export function finish(f: Frame): void {
  const turn = ++state.finishing
  let frame = 0, hungry = starved(f.sites, f.box)
  // One more round of finishing.
  const next = () => {
    if (turn != state.finishing) return
    feed(f.sites, hungry)
    Crate.relax(f.sites, f.box, 18)
    onwards(f)
    frame++
    // Looking takes time, so on the way there it is done every other frame.
    hungry = frame < FINISHING && frame % 2 ? [] : starved(f.sites, f.box)
    if (frame < FINISHING || (frame < LONGEST_FINISH && hungry.length)) requestAnimationFrame(next)
  }
  requestAnimationFrame(next)
}

// How long the words in the clearing take to go, and how long the pieces take to open round them again, ms.
const WORDS_OUT = 70, CLEARED = 420
let covered: ReturnType<typeof setTimeout>, hushed = false, going: Run
// Takes the words away before the pieces close over them, and brings them back once there is room for all of them.
function hush(away: boolean, still: unknown): void {
  if (away == hushed) return
  hushed = away
  clearTimeout(covered)
  if (!away) {
    covered = setTimeout(() => {
      going?.stop()
      hello.style.visibility = ''
      J.play('fade(0, mode:from, duration:200) shift(y:10, mode:from, duration:200)', hello)
    }, CLEARED)
    return
  }
  going?.stop()
  if (still) {
    hello.style.visibility = 'hidden'
    return
  }
  going = J.play(`fade(0, mode:to, duration:${WORDS_OUT}) shift(y:-8, mode:to, duration:${WORDS_OUT})`, hello)
  covered = setTimeout(() => (hello.style.visibility = 'hidden'), WORDS_OUT)
}

// Sends everything to where it belongs. `from` is the piece the change starts at: what is near it goes
// first and is thrown outwards, and the far side answers late and softer.
export function settle(f: Frame, from: Thing | null, first?: Arrival): void {
  const reach = Math.hypot(f.W, f.H)
  const centre = from ? { x: from.x.value, y: from.y.value } : f.middle ?? { x: f.W / 2, y: f.H / 2 }
  const live = state.open
  for (const side of ['l', 't', 'r', 'b']) first && first != 'arrive' ? bounds[side].set(f.box[side]) : bounds[side].to(f.box[side])
  for (const t of things) {
    const dx = t.x.value - centre.x, dy = t.y.value - centre.y, far = Math.hypot(dx, dy)
    const u = Math.min(1, far / (reach * 0.6))
    // On arrival they come slowly enough to be seen closing in on the logo.
    const spring = { response: (380 + 330 * u + (t.taste ?? 1) * 40) * (first == 'arrive' ? 1.9 : 1), bounce: 0.36 - 0.14 * u }
    t.spec = t == live ? { response: 560, bounce: 0.3 } : spring
    const kick = from && t != from ? 900 * Math.exp(-far / 220) : 0
    t.swell = 2 * Math.sqrt(Crate.weigh(t.area || 9000)) * (live && t != live && !t.knob ? 34 : t == live ? 0 : 17)
    t.gone = !t.to
    const to = t.to ?? { x: t.x.target, y: t.y.target, w: f.sites.length ? Crate.starve({ x: t.x.target, y: t.y.target }, f.sites, f.box) : GONE * HUNDRED }
    if (first == 'still') {
      t.x.set(to.x)
      t.y.set(to.y)
      t.w.set(to.w / HUNDRED)
    } else {
      t.x.to(to.x, { spring, velocity: t.x.velocity + (dx / (far || 1)) * kick })
      t.y.to(to.y, { spring, velocity: t.y.velocity + (dy / (far || 1)) * kick })
      // The opened piece pulls itself in before it swells.
      t.w.to(to.w / HUNDRED, { spring: t.leaving ? { response: 300, bounce: 0 } : t == live ? { response: 560, bounce: 0.3 } : spring, velocity: t == live && t == from ? -900 : t.w.velocity })
    }
  }
  hello.style.transform = f.middle && !live ? `translate(${f.middle.x - f.clearing.wide / 2}px,${f.middle.y - f.clearing.high / 2}px)` : hello.style.transform
  hello.inert = !!live
  hush(!!live, first)
  stage.style.height = `${f.H}px`
}
