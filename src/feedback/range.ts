// A setting that may be a range: the engine rolls most of them once a play, and the particles roll theirs once each.
import type { Num } from '../core/registry.js'

// A number, or one rolled from a [min, max] pair. A plain number draws nothing.
export function num(value: Num, rand: () => number): number {
  return Array.isArray(value) ? value[0] + rand() * (value[1] - value[0]) : value
}
