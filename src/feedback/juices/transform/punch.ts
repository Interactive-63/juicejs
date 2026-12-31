// Punch: knocks the target along x and y and springs it back, overshooting rest before it settles.
import type { FiredDef } from '../../../core/registry.js'
import { pulse, px } from '../../pulse.js'

interface PunchParams {
  /** px. */
  x: number
  y: number
  attack: number
}

export const punch: FiredDef<PunchParams> = {
  name: 'punch',
  kind: 'fired',
  defaults: { x: 0, y: 6, attack: 50, ease: 'spring(257, 0.63)' },
  args: ['y', 'x'],
  scales: ['x', 'y'],
  reduced: 'reduce',
  // The peak is a translate; the spring ease gives the fall its overshoot and its duration.
  play: (ctx, p) => ctx.animate(pulse(ctx, { transform: `translate(${px(p.x, ctx)},${px(p.y, ctx)})` }, p)),
}
