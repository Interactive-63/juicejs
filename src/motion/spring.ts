// The spring's public closed form: its value at any moment, and how long it takes to settle.
import { settleSeconds, solveSpring, type SpringSpec } from './solve.js'

export type { SpringSpec }

// Value `ms` after release of a spring travelling from `from` to `to`, released at `velocity` units per second.
export function springAt(spring: SpringSpec, ms: number, from = 0, to = 1, velocity = 0): number {
  return to + solveSpring(spring, from - to, velocity, ms / 1000).x
}

// Milliseconds until the spring stays within the settle epsilon of its travel.
export function settleTime(spring: SpringSpec, from = 0, to = 1, velocity = 0): number {
  return settleSeconds(spring, from - to, velocity) * 1000
}
