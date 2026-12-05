// The reduced motion policy, read each time it is asked so a change in the visitor's settings applies at once.
import { config } from './config.js'

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

// Whether motion should be reduced now: forced by the configuration, or following the visitor's setting under 'auto'.
// Where there is no matchMedia, as in server rendering, 'auto' means full motion.
export function reduced(): boolean {
  const mode = config().reducedMotion
  return mode == 'on' || (mode == 'auto' && !!globalThis.matchMedia?.(REDUCED_MOTION_QUERY).matches)
}
