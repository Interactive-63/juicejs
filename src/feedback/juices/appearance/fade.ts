// Fade: takes the target's opacity to a value and back, or in from it, or out to it and keeps it there.
import type { FiredDef } from '../../../core/registry.js'
import { pulse } from '../../pulse.js'

interface FadeParams {
  /** The opacity at the peak. */
  to: number
  attack: number
}

export const fade: FiredDef<FadeParams> = {
  name: 'fade',
  kind: 'fired',
  defaults: { to: 0.4, attack: 80, duration: 200, ease: 'ease-out' },
  args: ['to', 'duration'],
  reduced: 'safe',
  // The peak replaces the element's opacity; at rest its own shows again.
  play: (ctx, p) => ctx.animate(pulse(ctx, { opacity: p.to }, p)),
}
