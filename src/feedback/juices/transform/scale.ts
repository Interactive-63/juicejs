// Scale: grows or shrinks the target and back, on top of its own transform.
import type { FiredDef } from '../../../core/registry.js'
import { pulse } from '../../pulse.js'

interface ScaleParams {
  /** Added to a scale of 1 on both axes. */
  amount: number
  /** Per-axis amounts, each defaulting to amount. */
  x?: number
  y?: number
  attack: number
}

export const scale: FiredDef<ScaleParams> = {
  name: 'scale',
  kind: 'fired',
  defaults: { amount: 0.1, x: undefined, y: undefined, attack: 80, duration: 300, ease: 'ease-out' },
  args: ['amount', 'duration'],
  scales: ['amount', 'x', 'y'],
  reduced: 'reduce',
  // The peak is a scale of 1 plus each axis's amount.
  play: (ctx, p) => ctx.animate(pulse(ctx, { transform: `scale(${1 + (p.x ?? p.amount)},${1 + (p.y ?? p.amount)})` }, p)),
}
