// What each juice plays and shows here, which for an opened piece depends on the size of the screen.
import type { Juice } from '../data/juices'
import { LINES, startsAt, write, type Values } from '../data/lines'
import { demos } from './demos'

/** The settings a piece starts with, louder once it is open. */
export const starting = (def: Juice, big = false): Values => startsAt(def, big ? demos.loud()[def.name]?.set : LINES[def.name]?.start)
/** The line of a piece, as an attribute's value. */
export const lineOf = (def: Juice, values: Values, big = false): string => write(def, values, (big ? demos.loud() : LINES)[def.name])

// A setting that starts louder than its slider goes gets a longer one.
export function widen(def: Juice): void {
  const set = demos.loud()[def.name]?.set ?? {}
  for (const s of def.settings) {
    const value = set[s.name]
    if (!s.range || typeof value != 'number') continue
    const far = +(Math.abs(value) * 1.7).toPrecision(2)
    if (value > s.range[1] * 0.8) s.range[1] = far
    if (value < s.range[0] * 0.8) s.range[0] = -far
  }
}
