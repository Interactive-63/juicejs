// The attribute syntax: reads a blend written as text, or an attached juice's arguments, into plain data.
// One pass over the text with a position, which is also what an error reports.
import { lookup, type BlendSpec, type FiredDef, type JuiceDef, type JuiceSpec, type Num } from '../core/registry.js'
import { warn } from '../core/warn.js'
import { defined, useSyntax } from '../feedback/blend.js'

type Val = string | number | boolean | Num
type Args = [positional: Val[], keyed: Record<string, Val>]

// Multipliers that bring a number's unit to ms, px or degrees. `%` keeps the value as text.
const UNITS: Record<string, number> = { s: 1000 }
const SPACE = /\s*/y
const NAME = /[a-z][\w-]*/iy
const KEY = /([a-z][\w-]*):/iy
const NUMBER = /(-?\d+(?:\.\d+)?)(ms|s|px|deg|%)?(?=[\s,)|]|\.\.|$)/y
const RANGE = /\.\./y
const WORD = /[^\s,()|']+/y
const WORDS = new Map<string, Val>([
  ['true', true],
  ['false', false],
  ['Infinity', Infinity],
])
// `pause` belongs to the runtime, so it has no registered definition to give its argument's name.
const PAUSE_ARGS = ['duration']

let text = ''
let at = 0

// Gives up, reporting the position the text could not be read at.
function fail(): never {
  throw at
}

// Matches a sticky pattern at the position and moves past it.
function take(pattern: RegExp): RegExpExecArray | null {
  pattern.lastIndex = at
  const match = pattern.exec(text)
  if (match) at = pattern.lastIndex
  return match
}

// A number with its unit applied, or undefined if none starts here.
function number(): number | string | undefined {
  const match = take(NUMBER)
  return match ? (match[2] == '%' ? match[0] : +match[1]! * (UNITS[match[2]!] ?? 1)) : undefined
}

// One value: quoted text, a call kept as its text, a range, a spring written as two numbers, a number or a word.
function val(): Val {
  const start = at
  if (text[at] == "'") {
    const end = text.indexOf("'", at + 1)
    if (end < 0) fail()
    at = end + 1
    return text.slice(start + 1, end)
  }
  if (take(NAME) && text[at] == '(') {
    at++
    args()
    close()
    return text.slice(start, at)
  }
  at = start
  const first = number()
  if (first == null) {
    const word = take(WORD)?.[0] ?? fail()
    return WORDS.get(word) ?? word
  }
  if (take(RANGE)) {
    const last = number()
    return typeof first == 'number' && typeof last == 'number' ? [first, last] : fail()
  }
  const end = at
  take(SPACE)
  const second = number()
  if (second != null) return `${first} ${second}`
  at = end
  return first
}

// Arguments up to a closing bracket or the end: values in order, then keyed ones. A value in order after a
// keyed one is an error.
function args(): Args {
  const positional: Val[] = []
  const keyed: Record<string, Val> = {}
  take(SPACE)
  if (text[at] != ')') {
    do {
      take(SPACE)
      const key = take(KEY)?.[1]
      const start = at
      const value = val()
      if (key) keyed[key.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())] = value
      else if (Object.keys(keyed).length) {
        at = start
        fail()
      } else positional.push(value)
      take(SPACE)
    } while (text[at] == ',' && ++at)
  }
  return [positional, keyed]
}

// Expects the closing bracket of a call.
function close(): void {
  if (text[at] != ')') fail()
  at++
}

// Keyed arguments, with the values given in order named after the juice's argument list.
function named([positional, keyed]: Args, names: readonly unknown[] = []): Record<string, Val> {
  const out: Record<string, Val> = {}
  positional.forEach((value, i) => names[i] && (out[names[i] as string] = value))
  return { ...out, ...keyed }
}

// The product of two intensities, either of which may be absent or a [min, max] pair, multiplied end by end.
function times(a: any, b: any): any {
  if (a == null || b == null) return a ?? b
  const [a0, a1 = a0] = [a].flat()
  const [b0, b1 = b0] = [b].flat()
  return Array.isArray(a) || Array.isArray(b) ? [a0 * b0, a1 * b1] : a * b
}

// One call, added to the spec: a named blend expands in place with its arguments over every juice in it;
// anything else is a fired juice.
function call(out: JuiceSpec[]): void {
  const name = take(NAME)?.[0] ?? fail()
  const open = at
  let given: Args = [[], {}]
  if (text[at] == '(') {
    at++
    given = args()
    close()
  }
  const blend = defined(name)
  if (!blend) {
    const def = lookup(name) as FiredDef | undefined
    out.push({ type: name, ...named(given, name == 'pause' ? PAUSE_ARGS : def?.args) })
    return
  }
  if (given[0].length) {
    at = open
    fail()
  }
  const [spec, options] = blend
  const overrides = given[1]
  for (const juice of spec) {
    if (juice.type == 'pause') {
      out.push(juice)
      continue
    }
    const intensity = times(times(juice.intensity ?? options.defaults?.intensity, options.intensity), overrides.intensity)
    out.push({ ...options.defaults, ...juice, ...overrides, ...(intensity == null ? {} : { intensity }) })
  }
}

// Starts reading a text. Blank text has nothing to read.
function begin(value: string): boolean {
  text = value
  at = 0
  return /\S/.test(value)
}

// Warns once about text that could not be read, naming the position.
function unreadable(value: string, position: unknown): void {
  if (process.env.NODE_ENV !== 'production') warn(`Cannot read "${value}" at position ${position}, so it is ignored.`)
}

// Reads a blend written in the attribute syntax. Calls separated by spaces play together and `|` starts the
// next step. Text that cannot be read gives an empty blend and one development warning; nothing throws.
export function parse(value: string): BlendSpec {
  const out: JuiceSpec[] = []
  try {
    if (begin(value)) {
      for (;;) {
        take(SPACE)
        call(out)
        take(SPACE)
        if (at == text.length) break
        if (text[at] == '|') {
          at++
          out.push({ type: 'pause', duration: 0 })
        }
      }
    }
    return out
  } catch (position) {
    unreadable(value, position)
    return []
  }
}

// Reads an attached juice's arguments: values in order, named after the juice's argument list, then keyed
// ones. Text that cannot be read gives undefined and one development warning.
export function parseArgs(value: string, def: JuiceDef): Record<string, Val> | undefined {
  try {
    if (!begin(value)) return {}
    const given = args()
    if (at < text.length) fail()
    return named(given, def.args)
  } catch (position) {
    unreadable(value, position)
  }
}

// Loading the parser lets blend(), define() and play() read text. It is done here, not in the entry, so a
// bundler that skips re-exporting entries still keeps it whenever the binder or the parser is used.
useSyntax(parse)
