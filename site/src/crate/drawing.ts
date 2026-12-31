// Draws the crate: one frame at a time, from the springs to the page.
import { demos } from './demos'
import * as Crate from './geometry'
import * as J from './juice'
import { fitted } from './labels'
import { followed, poseOf, ways } from './making-way'
import { ring } from './page'
import { HUNDRED, state, things } from './state'
import { seatTip } from './tip'
import type { Thing } from './types'

export const bounds = Object.fromEntries(['l', 't', 'r', 'b'].map((side) => [side, J.spring({ response: 520, bounce: 0.16 }, 0)]))
// How far the change from names to lines has spread from its switch, px.
export const wave = J.spring({ response: 1100, bounce: 0 }, 0)
let drawing: (() => void) | null = null
// Draws one frame, at the end of this one, however many ask for it.
export function wake(): void {
  drawing ??= J.clock.add(draw, 'write')
}
// Draws a frame whenever the crate's own springs move.
export function keepDrawing(): void {
  Object.values(bounds).forEach((side) => side.on(wake))
  wave.on(wake)
}

let stance = ''
// The opened piece's inline style at the last read, or null where it had an animation running then.
let styled: string | null = null
// Keeps the crate in step with the opened piece while something is moving it.
export function follow(): void {
  const el = state.open?.el
  // Reading the pose has the browser work out the piece's style, so it is only read while an animation runs, once after
  // it ends and when the inline style changes.
  const style = el?.getAnimations().length ? null : el?.getAttribute('style') ?? ''
  if (style != null && style === styled) return
  styled = style
  const m = el && poseOf(el), now = m ? [m.a, m.b, m.c, m.d, m.e, m.f].map((v) => v.toFixed(3)).join() : ''
  if (now != stance) wake()
  stance = now
}

// Where the styles for .juice put the top of the fill, as shares of the piece's height: empty, and how far it rises.
const FILL_EMPTY = 1.0375, FILL_RISE = 1.2375
// How far below that top the wave's crest and trough are, and half the height of a setting's label, px.
const CREST = 3, TROUGH = 10, LABEL_HALF = 9
// How full a setting is shown: as its value says, but never with the wave resting across its label.
function clearOfLabel(k: Thing, high: number): number {
  const full = k.frac()
  if (!k.say.small) return full
  const label = k.fit.y + k.fit.h / 2 + LABEL_HALF
  const above = label - LABEL_HALF - TROUGH, below = label + LABEL_HALF - CREST
  const top = (FILL_EMPTY - FILL_RISE * full) * high
  if (top <= above || top >= below) return full
  return (FILL_EMPTY - (top - above < below - top ? above : below) / high) / FILL_RISE
}

// One frame: works out every shape from the springs and puts it on its button.
function draw(): void {
  drawing?.()
  drawing = null
  const box = { l: bounds.l.value, t: bounds.t.value, r: bounds.r.value, b: bounds.b.value }
  const rest = things.map((t) => ({ x: t.x.value, y: t.y.value, w: t.w.value * HUNDRED + (t.h.value - t.d.value * 1.3) * (t.swell || 0) }))
  const focused = document.activeElement?.matches?.('.piece:focus-visible') ? document.activeElement : null
  const live = state.open, at = live ? things.indexOf(live) : -1, pose = live?.shape && poseOf(live.el)
  const m = pose && followed(pose)
  // The others make room for the opened piece wherever a juice has it. One that is lifted passes over them.
  const moved = m ? { of: at, rest, m, cx: live.shape.l + live.shape.w / 2, cy: live.shape.t + live.shape.h / 2, push: !!live.shade } : null
  const way = moved && ways(rest, moved, live.shape, box)
  let ringed = false
  things.forEach((t, i) => {
    if (!t.el) return
    const turn = Math.min(1, Math.max(0, t.h.value))
    const mine = t == live || !way ? { sites: rest, moved: null } : way[i]
    const soft = Crate.SOFT * (1 - 0.97 * Math.min(1, Math.max(0, t.sharp?.value ?? 0)))
    const half = t.half?.value, x = rest[i].x
    const room = half < box.r - box.l ? { ...box, l: Math.max(box.l, x - half), r: Math.min(box.r, x + half) } : box
    const shapeOf = (grow: number) => Crate.piece(mine.sites, i, room, turn, grow, soft, mine.moved)
    const shape = box.r - box.l > 8 && box.b - box.t > 8 ? shapeOf(0) : null
    t.shape = shape
    if (half && t != live && shape && shape.l > x - half + 1 && shape.l + shape.w < x + half - 1) t.half = null
    if (t.el.hidden != !shape) t.el.hidden = !shape
    if (!shape) return
    const from = state.from
    t.lined = from ? Math.hypot(shape.x - from.x, shape.y - from.y) < wave.value : false
    const key = `${shape.l.toFixed(1)} ${shape.t.toFixed(1)} ${shape.path}`
    if (t.drawn != key) {
      t.drawn = key
      for (const { style } of t.shade ? [t.el, t.shade] : [t.el]) {
        style.left = `${shape.l.toFixed(2)}px`
        style.top = `${shape.t.toFixed(2)}px`
        style.width = `${shape.w.toFixed(2)}px`
        style.height = `${shape.h.toFixed(2)}px`
      }
      t.skin.style.clipPath = `path("${shape.path}")`
      // One whose word comes and goes at its edge is cut to its shape as a whole.
      t.el.style.clipPath = t == live && demos.of(t).clips ? t.skin.style.clipPath : ''
      if (t.shade) t.shade.style.clipPath = t.skin.style.clipPath
    }
    fitted(t, shape, 1)
    // A setting is as full as its value. A piece fills by its style alone.
    if (t.knob) {
      const full = t.setting.range ? clearOfLabel(t, shape.h) : 0
      if (t.level.target != full) t.level.to(full)
      if (t.leveled != t.level.value) t.el.style.setProperty('--h', (t.leveled = t.level.value).toFixed(3))
    }
    if (t.el == focused) {
      const outer = shapeOf(4)
      ring.setAttribute('d', outer.path)
      ring.setAttribute('transform', `translate(${outer.l} ${outer.t})`)
      ringed = true
    }
  })
  ring.parentElement.style.visibility = ringed ? '' : 'hidden'
  seatTip()
}
