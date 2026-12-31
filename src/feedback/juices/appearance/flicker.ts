// Flicker: dips the target's opacity and back again at a steady rate, never faster than the flash limit and
// with every dip counted as a flash.
import { config } from '../../../core/config.js'
import type { FiredDef } from '../../../core/registry.js'
import { flash, now } from '../../limiter.js'

interface FlickerParams {
  /** The opacity of each dip. */
  to: number
  /** Dips a second. */
  rate: number
}

// Where in a dip the opacity steps back to the element's own.
const DIP_LOW_SHARE = 0.5

// How many dips the limiter let through for the targets dipping together: the first of them books for the rest.
let dips = 1

export const flicker: FiredDef<FlickerParams> = {
  name: 'flicker',
  kind: 'fired',
  defaults: { to: 0.3, rate: 3, duration: 600 },
  args: ['to', 'duration'],
  reduced: 'skip',
  flashes: true,
  // Dips as many times as its rate fits into its duration, at least once; one shorter than a dip's gap
  // dips once over its duration. The runtime has let the first dip through the limiter; each later one is
  // booked with it ahead of time, and the dips stop at the first it refuses. One dip, repeated, steps back to
  // the element's own opacity by ending at rest, so that opacity is never read.
  play(ctx, p) {
    const limit = config().flashLimit
    const duration = p.duration as number
    const gap = Math.min(1000 / (limit ? Math.min(p.rate, limit) : p.rate), duration)
    const t = now()
    if (!ctx.index || p.stagger) {
      dips = 1
      while (dips < Math.round(duration / gap) && flash(t, ctx.delay + dips * gap)) dips++
    }
    return ctx.animate([{ opacity: p.to }, { opacity: p.to, offset: DIP_LOW_SHARE, easing: 'step-start' }, {}], {
      duration: gap,
      iterations: dips,
    })
  },
}
