// Vibrate: a buzz on devices that can, for a firing felt as well as seen.
import { config } from '../../../core/config.js'
import type { FiredDef } from '../../../core/registry.js'

interface VibrateParams {
  /** ms, or ms on and off: an array from script, written `10,40,10` in an attribute. */
  pattern: number | number[] | string
}

export const vibrate: FiredDef<VibrateParams> = {
  name: 'vibrate',
  kind: 'fired',
  defaults: { pattern: 10 },
  args: ['pattern'],
  raw: ['pattern'],
  reduced: 'skip',
  // Asks the device to vibrate in the pattern, unless haptics are off or it cannot (every iPhone).
  play(_ctx, p) {
    if (config().haptics) navigator.vibrate?.(typeof p.pattern == 'string' ? p.pattern.split(',').map(Number) : p.pattern)
  },
}
