// Screen flash: washes the whole viewport with a colour for a moment, on the shared overlay.
import type { FiredDef } from '../../../core/registry.js'
import { wash } from '../../overlay.js'

interface ScreenFlashParams {
  color: string
  /** The layer's opacity at the peak. */
  amount: number
  attack: number
}

export const screenFlash: FiredDef<ScreenFlashParams> = {
  name: 'screenFlash',
  kind: 'fired',
  defaults: { color: '#fff', amount: 0.35, attack: 20, duration: 180, target: 'channel:screen' },
  args: ['amount', 'color'],
  scales: ['amount'],
  reduced: 'safe',
  flashes: true,
  // A layer of flat colour, once a firing.
  play: (ctx, p) => wash(ctx, p, p.color),
}
