// Shake: rattles the target and lets it come to rest, along one axis or seeded at random on both.
import type { FiredDef } from '../../../core/registry.js'
import { jolt, rattle, sine } from '../../pulse.js'

interface ShakeParams {
  /** px. */
  amp: number
  /** Degrees. */
  rot: number
  axis: 'x' | 'y' | 'both'
  cycles: number
  /** Keyframes a second on both axes. */
  freq: number
}

export const shake: FiredDef<ShakeParams> = {
  name: 'shake',
  kind: 'fired',
  defaults: { amp: 6, rot: 0, axis: 'x', cycles: 3, freq: 30, duration: 300 },
  args: ['amp', 'duration'],
  scales: ['amp', 'rot'],
  reduced: 'skip',
  // On one axis a decaying sine; on both, seeded noise inside the same envelope. Either way it ends at rest.
  play: (ctx, p) =>
    ctx.animate(
      p.axis == 'both'
        ? rattle(p, ctx.rand)
        : sine(p.cycles, true, (value) => (p.axis == 'y' ? jolt(0, value, value, p) : jolt(value, 0, value, p))),
    ),
}
