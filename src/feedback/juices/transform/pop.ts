// Pop: grows the target and springs it back, overshooting rest before it settles.
import type { FiredDef } from '../../../core/registry.js'
import { pulse } from '../../pulse.js'

interface PopParams {
  /** Added to a scale of 1. */
  amount: number
  attack: number
}

export const pop: FiredDef<PopParams> = {
  name: 'pop',
  kind: 'fired',
  defaults: { amount: 0.12, attack: 60, ease: 'spring(281, 0.66)' },
  args: ['amount'],
  scales: ['amount'],
  reduced: 'reduce',
  // The peak is a scale; the spring ease gives the fall its overshoot and its duration.
  play: (ctx, p) => ctx.animate(pulse(ctx, { transform: `scale(${1 + p.amount})` }, p)),
}
