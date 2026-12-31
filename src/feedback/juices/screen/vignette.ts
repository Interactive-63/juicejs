// Vignette: darkens the edges of the viewport for a moment, on the shared overlay.
import type { FiredDef } from '../../../core/registry.js'
import { wash } from '../../overlay.js'

interface VignetteParams {
  color: string
  /** The layer's opacity at the peak. */
  amount: number
  attack: number
}

export const vignette: FiredDef<VignetteParams> = {
  name: 'vignette',
  kind: 'fired',
  defaults: { color: '#000', amount: 0.5, attack: 80, duration: 500, target: 'channel:screen' },
  args: ['amount', 'color'],
  scales: ['amount'],
  reduced: 'safe',
  // A layer clear in the middle and the colour at the edges, once a firing.
  play: (ctx, p) => wash(ctx, p, `radial-gradient(transparent 55%,${p.color})`),
}
