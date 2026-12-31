// Lift: raises the target a little and grows it slightly, then lets it back down.
import type { FiredDef } from '../../../core/registry.js'
import { pulse, px } from '../../pulse.js'

interface LiftParams {
  /** px; negative is up. */
  y: number
  /** Added to a scale of 1. */
  amount: number
  attack: number
}

export const lift: FiredDef<LiftParams> = {
  name: 'lift',
  kind: 'fired',
  defaults: { y: -2, amount: 0.02, attack: 80, duration: 200, ease: 'ease-out' },
  args: ['y', 'amount'],
  scales: ['y', 'amount'],
  reduced: 'reduce',
  // The peak is a translate on y and a scale.
  play: (ctx, p) => ctx.animate(pulse(ctx, { transform: `translate(0px,${px(p.y, ctx)}) scale(${1 + p.amount})` }, p)),
}
