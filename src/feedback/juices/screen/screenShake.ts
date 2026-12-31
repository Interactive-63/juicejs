// Screen shake: rattles the element marked as the screen on both axes and lets it come to rest.
import type { FiredDef } from '../../../core/registry.js'
import { rattle } from '../../pulse.js'

interface ScreenShakeParams {
  /** px. */
  amp: number
  /** Degrees. */
  rot: number
  /** Keyframes a second. */
  freq: number
}

export const screenShake: FiredDef<ScreenShakeParams> = {
  name: 'screenShake',
  kind: 'fired',
  defaults: { amp: 5, rot: 0, duration: 220, freq: 30, target: 'channel:screen' },
  args: ['amp', 'duration'],
  scales: ['amp', 'rot'],
  reduced: 'skip',
  // The shake on both axes: seeded noise in a falling envelope, ending at rest.
  play: (ctx, p) => ctx.animate(rattle(p, ctx.rand)),
}
