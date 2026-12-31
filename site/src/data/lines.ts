// The line of Juice JS a visitor sees for each juice, and what it plays in the crate.
import type { Juice } from './juices'

/** A juice's settings by name. */
export type Values = Record<string, any>

/** What a juice starts with: settings that differ from their defaults, arguments no setting shows, and what plays beside it. */
export interface Loud {
  set?: Values
  start?: Values
  fixed?: string[]
  before?: string
}

// Juices whose bare name would show nothing on a small piece: the arguments they start with there, or another
// juice alongside. What an opened piece starts with is in crate/demonstrations.ts.
export const LINES: Record<string, Loud> = {
  floatText: { fixed: ["'Fresh'"] }, countUp: { fixed: ['55'] }, roll: { fixed: ["'3,847'"] },
  toggleClass: { fixed: ['ripe', '700'] }, setVar: { fixed: ['sharp', '1', 'duration:700'] }, event: { fixed: ['splash'] },
  vignette: { start: { color: '#2B0F2A' } }, draw: { start: { duration: 800 } }, sound: { fixed: ['plop'] },
  timeScale: { before: 'burst ', start: { rate: 0.2, duration: 900 } }, freeze: { before: 'burst ', start: { duration: 400 } },
  reorder: { start: { axis: 'x' } }, open: { fixed: ['false'] }, hold: { fixed: ['burst'] }, shift: { start: { x: 30 } }, glow: { start: { size: 30 } }, tint: { start: { color: '#C93A14' } },
}

/** A juice's settings at their defaults, but for the ones that start elsewhere. */
export const startsAt = (def: Juice, set?: Values): Values => Object.fromEntries(def.settings.map((s) => [s.name, set?.[s.name] ?? s.default]))

// The arguments of a line, which are only what differs from the defaults. A setting goes without its name for as long
// as they are in the library's own order.
function argsOf(def: Juice, values: Values, own?: Loud): string {
  const out: (string | number)[] = [...(own?.fixed ?? [])]
  let inOrder = !out.length
  def.settings.forEach((s, i) => {
    if (values[s.name] == s.default) return (inOrder = false)
    if (inOrder && def.args[i] == s.name) out.push(values[s.name])
    else out.push(`${s.name}:${values[s.name]}`), (inOrder = false)
  })
  return out.join(', ')
}

/** The line itself, as an attribute's value. */
export function write(def: Juice, values: Values, own?: Loud): string {
  if (def.name == 'call') return ''
  const args = argsOf(def, values, own)
  return def.kind == 'fired' ? `${own?.before ?? ''}${def.name}${args ? `(${args})` : ''}` : args
}

/**
 * What plays a fired juice on the page being copied to: a click, but for the one made for a hover. `call` takes a
 * function, so it has no attribute and is written in script.
 */
export const attributeOf = (def: Juice, { delay }: Values = {}) => (def.name == 'call' ? `play([{ type: 'call', fn${delay ? `, delay: ${delay}` : ''} }], el)` : def.name == 'lift' ? 'juice-hover' : def.kind == 'fired' ? 'juice-click' : `juice-${def.name}`)
