// Draw: brings an SVG shape's line in from its start, as a pen draws it, or runs it out through its far end.
import type { FiredDef } from '../../../core/registry.js'
import { warn } from '../../../core/warn.js'

// The gap after the dash, in lengths of the line, and how far past an end the dash sits while the line is
// hidden: far enough that no part of it, not even a round cap, shows at either end.
const GAP_LENGTHS = 2
const HIDDEN_PAST = 1.01

export const draw: FiredDef<{}> = {
  name: 'draw',
  kind: 'fired',
  defaults: { duration: 360, ease: 'circ', mode: 'from' },
  args: ['duration'],
  reduced: 'reduce',
  paints: true,
  // One dash the length of the line moves along it: in from before its start to draw it, or, in half the
  // time, on past its far end to remove it, staying removed. The drawn state is written out, since a dash
  // cannot blend into the element's own none. Under reduced motion the line fades instead. The length is the
  // shape's own pathLength when set, otherwise measured.
  play(ctx, p) {
    const el = ctx.el as SVGGeometryElement
    if (!el.getTotalLength) {
      if (process.env.NODE_ENV !== 'production') warn('draw needs an SVG shape. On an icon, write draw(target:within:path).', el)
      return
    }
    const length = el.pathLength?.baseVal || el.getTotalLength()
    const dash = `${length} ${length * GAP_LENGTHS}`
    // The keyframe with the dash at an offset; under reduced motion, hidden or the element's own.
    const at = (offset: number): Keyframe =>
      ctx.reduced ? (offset ? { opacity: 0 } : {}) : { strokeDasharray: dash, strokeDashoffset: offset }
    return ctx.hold || p.mode == 'to'
      ? ctx.animate([at(0), at(-length * HIDDEN_PAST)], { duration: (p.duration as number) / 2 })
      : ctx.animate([at(length * HIDDEN_PAST), at(0)])
  },
}
