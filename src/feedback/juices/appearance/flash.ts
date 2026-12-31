// Flash: brightens the target for a moment, on top of any filter of its own.
import type { FiredDef } from '../../../core/registry.js'
import { pulse } from '../../pulse.js'

interface FlashParams {
  /** Brightness added at the peak. */
  amount: number
  attack: number
}

export const flash: FiredDef<FlashParams> = {
  name: 'flash',
  kind: 'fired',
  defaults: { amount: 0.8, attack: 30, duration: 220 },
  args: ['amount'],
  scales: ['amount'],
  reduced: 'safe',
  flashes: true,
  // The brightness adds to the element's own filter.
  play: (ctx, p) => ctx.animate(pulse(ctx, { filter: `brightness(${1 + p.amount})` }, p)),
}
