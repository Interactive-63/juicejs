// Glow: haloes the target's shape in a colour for a moment, leaving any box-shadow of its own untouched.
import type { FiredDef } from '../../../core/registry.js'
import { pulse } from '../../pulse.js'

interface GlowParams {
  /** px of blur at the peak. */
  size: number
  color: string
  attack: number
}

export const glow: FiredDef<GlowParams> = {
  name: 'glow',
  kind: 'fired',
  defaults: { size: 16, color: 'currentColor', attack: 80, duration: 400 },
  args: ['size', 'color'],
  scales: ['size'],
  reduced: 'safe',
  // A drop shadow follows the element's drawn shape and adds to its own filter.
  play: (ctx, p) => ctx.animate(pulse(ctx, { filter: `drop-shadow(0 0 ${p.size}px ${p.color})` }, p)),
}
