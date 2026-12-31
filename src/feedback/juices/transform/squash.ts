// Squash: squashes the target, stretches it, settles it back to rest, and can keep its top or bottom edge
// in place while it does.
import type { FiredDef } from '../../../core/registry.js'

interface SquashParams {
  /** The squash's share of the size. */
  amount: number
  axis: 'x' | 'y'
  anchor: 'center' | 'top' | 'bottom'
}

// Where the squash, the stretch and the settle fall, and each one's share of the amount.
const SQUASH_FRAMES = [
  [0.3, 1],
  [0.6, -1 / 2],
  [0.8, 1 / 6],
]

export const squash: FiredDef<SquashParams> = {
  name: 'squash',
  kind: 'fired',
  defaults: { amount: 0.15, axis: 'y', anchor: 'center', duration: 320 },
  args: ['amount', 'duration'],
  scales: ['amount'],
  reduced: 'reduce',
  // Scales one way and then the other about the centre. An anchored edge stays put by moving the target
  // half its height change, measured once; the centre measures nothing.
  play(ctx, p) {
    const side = p.anchor == 'top' ? 1 : p.anchor == 'bottom' ? -1 : 0
    const half = side && (side * (ctx.el as HTMLElement).offsetHeight) / 2
    return ctx.animate([
      ...SQUASH_FRAMES.map(([offset, share]) => {
        const f = share! * p.amount
        const [x, y] = p.axis == 'x' ? [1 - f, 1 + f] : [1 + f, 1 - f]
        return { offset, transform: `translateY(${(y - 1) * half}px) scale(${x},${y})` }
      }),
      {},
    ])
  },
}
