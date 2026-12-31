// Blur: softens the target for a moment, on top of any filter of its own.
import type { FiredDef } from '../../../core/registry.js'
import { pulse } from '../../pulse.js'

interface BlurParams {
  /** px at the peak. */
  amount: number
  attack: number
}

export const blur: FiredDef<BlurParams> = {
  name: 'blur',
  kind: 'fired',
  defaults: { amount: 4, attack: 80, duration: 250 },
  args: ['amount', 'duration'],
  scales: ['amount'],
  reduced: 'safe',
  // The blur adds to the element's own filter.
  play: (ctx, p) => ctx.animate(pulse(ctx, { filter: `blur(${p.amount}px)` }, p)),
}
