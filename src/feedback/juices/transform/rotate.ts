// Rotate: turns the target by an angle and back, on top of its own transform.
import type { FiredDef } from '../../../core/registry.js'
import { pulse } from '../../pulse.js'

interface RotateParams {
  /** Degrees. */
  angle: number
  attack: number
}

export const rotate: FiredDef<RotateParams> = {
  name: 'rotate',
  kind: 'fired',
  defaults: { angle: 8, attack: 80, duration: 300, ease: 'ease-out' },
  args: ['angle', 'duration'],
  scales: ['angle'],
  reduced: 'reduce',
  // The peak is a rotation.
  play: (ctx, p) => ctx.animate(pulse(ctx, { transform: `rotate(${p.angle}deg)` }, p)),
}
