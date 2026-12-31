// Reveal: uncovers the target from one side or from its centre by clipping it, or covers it again.
import type { FiredDef } from '../../../core/registry.js'

interface RevealParams {
  /** The side it opens from. */
  from: 'left' | 'right' | 'top' | 'bottom' | 'center'
}

// The clip that hides the target entirely, closed towards the side it opens from.
const HIDDEN: Record<string, string> = {
  left: 'inset(0 100% 0 0)',
  right: 'inset(0 0 0 100%)',
  top: 'inset(0 0 100% 0)',
  bottom: 'inset(100% 0 0 0)',
  center: 'inset(50%)',
}
const SHOWN = 'inset(0)'

export const reveal: FiredDef<RevealParams> = {
  name: 'reveal',
  kind: 'fired',
  defaults: { from: 'left', duration: 500, ease: 'circ', mode: 'from' },
  args: ['from', 'duration'],
  reduced: 'reduce',
  paints: true,
  // Opens from fully clipped to the whole box, which is written out, since a clip cannot blend into the
  // element's own none; mode to closes it and keeps it closed. Under reduced motion it fades instead.
  play(ctx, p) {
    const hidden = ctx.reduced ? { opacity: 0 } : { clipPath: HIDDEN[p.from] }
    const shown = ctx.reduced ? {} : { clipPath: SHOWN }
    return ctx.animate(ctx.hold || p.mode == 'to' ? [shown, hidden] : [hidden, shown])
  },
}
