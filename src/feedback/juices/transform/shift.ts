// Shift: pushes the target along x and y and back, on top of its own transform.
import type { FiredDef } from '../../../core/registry.js'
import { pulse, px } from '../../pulse.js'

interface ShiftParams {
  /** px, or a string with its own unit, used as written and not scaled. */
  x: number | string
  y: number | string
  attack: number
}

export const shift: FiredDef<ShiftParams> = {
  name: 'shift',
  kind: 'fired',
  defaults: { x: 0, y: 0, attack: 80, duration: 300, ease: 'ease-out' },
  args: ['x', 'y', 'duration'],
  scales: ['x', 'y'],
  reduced: 'reduce',
  // The peak is a translate.
  play: (ctx, p) => ctx.animate(pulse(ctx, { transform: `translate(${px(p.x)},${px(p.y)})` }, p)),
}
