// Wiggle: rocks the target from side to side, dying away or, without decay, steady for looping.
import type { FiredDef } from '../../../core/registry.js'
import { sine } from '../../pulse.js'

interface WiggleParams {
  /** Degrees. */
  angle: number
  cycles: number
  decay: boolean
}

export const wiggle: FiredDef<WiggleParams> = {
  name: 'wiggle',
  kind: 'fired',
  defaults: { angle: 4, cycles: 2, duration: 400, decay: true },
  args: ['angle', 'duration'],
  scales: ['angle'],
  reduced: 'skip',
  // A rotation sine that ends at rest.
  play: (ctx, p) => ctx.animate(sine(p.cycles, p.decay, (value) => ({ transform: `rotate(${value * p.angle}deg)` }))),
}
