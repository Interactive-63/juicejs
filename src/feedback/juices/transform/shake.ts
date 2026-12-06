// Shake: rattles the target and lets it come to rest, along one axis or seeded at random on both.
import type { FiredDef } from '../../../core/registry.js'
import { noise } from '../../bake/noise.js'
import { sine, wave } from '../../pulse.js'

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
  motion: 'skip',
  // On one axis a decaying sine; on both, seeded noise inside the same envelope. Either way it ends at rest.
  play(ctx, p) {
    // A keyframe from offsets given as shares of amp and rot.
    const frame = (x: number, y: number, r: number) => ({
      transform: `translate(${x * p.amp}px,${y * p.amp}px) rotate(${r * p.rot}deg)`,
    })
    return ctx.animate(
      p.axis == 'both'
        ? wave(Math.round(((p.duration as number) / 1000) * p.freq), true, (_, envelope) =>
            frame(noise(ctx.rand) * envelope, noise(ctx.rand) * envelope, noise(ctx.rand) * envelope),
          )
        : sine(p.cycles, true, (value) => (p.axis == 'y' ? frame(0, value, value) : frame(value, 0, value))),
    )
  },
}
