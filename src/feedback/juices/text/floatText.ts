// Float text: a little text, such as +1, that rises from the pointer and fades away, in the target's own type.
import { config } from '../../../core/config.js'
import type { FiredDef, Num } from '../../../core/registry.js'
import { emitPoint } from '../../point.js'
import { attr, span } from '../../text.js'

interface FloatTextParams {
  /** By default the element's juice-text, else +1. */
  text?: string | number
  /** px upwards. */
  rise: number
  /** px sideways. */
  drift: Num
  at: 'pointer' | 'center'
}

// What floats when neither the juice nor the element says.
const FALLBACK_TEXT = '+1'

export const floatText: FiredDef<FloatTextParams> = {
  name: 'floatText',
  kind: 'fired',
  defaults: { rise: 40, drift: [-10, 10], duration: 800, at: 'pointer' },
  args: ['text'],
  scales: ['rise', 'drift'],
  reduced: 'reduce',
  // Puts a span with the class juice-float on the body, fixed and centred on the point, in the target's font
  // and colour, and floats it up and sideways while it fades. It is hidden until it plays and goes when it
  // ends or is stopped. Every mode plays the same; the rest of its look is the author's, through the class. It is
  // added only once its animation has started, so a refused ease leaves nothing behind. With no point to float
  // from, nothing plays.
  play(ctx, p) {
    const point = emitPoint(ctx, p.at)
    if (!point) return
    const [x, y] = point
    const { font, color } = getComputedStyle(ctx.el)
    const node = span(
      `position:fixed;left:${x}px;top:${y}px;translate:-50% -50%;opacity:0;pointer-events:none;z-index:${config().zIndex};font:${font};color:${color}`,
      (p.text ?? attr(ctx.el, 'text') ?? FALLBACK_TEXT) as string,
    )
    node.className = 'juice-float'
    const animation = ctx.animate(
      [{ opacity: 1 }, { opacity: 0, transform: `translate(${p.drift}px,${-p.rise}px)` }],
      { composite: 'replace', fill: 'none' },
      node,
    )
    const drop = () => node.remove()
    animation.finished.then(drop, drop)
    document.body.append(node)
    return animation
  },
}
