// Delays for a row of things that start one after another.
import { feel } from '../core/feel.js'

// The delay in ms for each of `count` things, `gap` apart, starting from the first, the last or the middle.
// From the middle, an even count starts its middle pair half a gap in.
export function stagger(count: number, gap = feel().stagger, from: 'start' | 'end' | 'centre' = 'start'): number[] {
  return Array.from(
    { length: count },
    (_, i) => (from == 'end' ? count - 1 - i : from == 'centre' ? Math.abs(i - (count - 1) / 2) : i) * gap,
  )
}
