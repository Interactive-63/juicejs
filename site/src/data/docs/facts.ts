// What the docs say about the library that the library itself can answer: every juice with its settings, events and
// states, and the tables of attributes, blends, springs, options and functions. All of it is read from the definitions
// and the reference's words, so none of it can go stale here.
import type { JuiceSpec } from '../../../../src/core/registry.js'
import { config as configured } from '../../../../src/core/config.js'
import { blends as BLENDS } from '../../../../src/feedback/index.js'
import { blend, groups, kebab, layers, REDUCED, role, whens } from '../../../../reference/render.js'
import * as words from '../../../../reference/words.js'
import { juices, type Row } from '../juices'

/** A row of a table, with code in backticks. */
export type Cells = string[]

/** One juice as its part of the docs tells it. */
export interface Fact {
  name: string
  layer: 'motion' | 'intent' | 'feedback'
  /** What it is for, in the site's plain words. */
  short: string
  /** What it does, in the reference's words. */
  say: string
  /** The settings that may be given in order, without their names. */
  args: string[]
  settings: Cells[]
  /** Where it starts the settings every fired juice has. */
  starts: Record<string, string>
  /** The values and states it gives to CSS. */
  css: Cells[]
  events: Cells[]
  keys: string
  /** What it does for somebody who asks for less motion: a key of NOTES in answers.ts. */
  less: string
}

const code = (text: string) => (text ? `\`${text}\`` : '')
// A list of names with their meanings, each name written as a page meets it.
const named = (entries: Record<string, string> | undefined, start: string): Cells[] => Object.entries(entries ?? {}).map(([name, does]) => [`${start}${name}`, does])
const coded = (rows: Record<string, string>, start = ''): Cells[] => Object.entries(rows).map(([name, does]) => [code(start + kebab(name)), does])

const definitions = new Map([...layers, ...groups].flatMap(([, defs]) => defs.map((def) => [def.name, def] as const)))

/** Every juice, in the reference's order. */
export const FACTS: Record<string, Fact> = Object.fromEntries(juices.map(({ name, layer, args, words: [short], every, starts }) => {
  const own = words.ATTACHED[name] ?? words.FIRED[name]!
  return [name, {
    name, layer, short,
    starts: layer == 'feedback' ? starts : {},
    say: `${own.does}.`,
    args: args.map(kebab),
    settings: every.map(([setting, start, does]: Row) => [code(setting), code(start), does]),
    css: [...named(own.vars, '--juice-'), ...named(own.states, 'data-juice-')],
    events: named(own.events, 'juice:'),
    keys: own.keyboard ? `${own.keyboard}.` : '',
    less: REDUCED[definitions.get(name)!.reduced],
  }]
}))

/** When a fired juice plays, by attribute. */
export const WHENS = whens
/** The settings every fired juice takes. The reference has its targets under a heading of its own. */
export const SHARED = coded({ ...words.SHARED, target: words.SHARED.target!.replace('(see Targets)', '([every target](#elsewhere))') })
/** The attributes that are not a juice and not a moment. */
export const OTHER = coded(words.ATTRIBUTES, 'juice-')
/** What a `target` can be. */
export const TARGETS: Cells[] = Object.entries(words.TARGETS).map(([name, does]) => [code(name), does])
/** The named blends: what each is for and what it plays. */
export const NAMED = Object.entries(BLENDS).map(([name, spec]) => ({ name, use: words.BLENDS[name]!, plays: blend(spec as JuiceSpec[]) }))
/** What Juice Box covers. */
export const BOX: Cells[] = Object.entries(words.BOX).map(([name, does]) => [code(name), does])

/** The feel set: each role, its value and what it is for. */
export const FEEL = Object.keys(words.FEEL).map((name) => ({ name, value: role(name)[0]!.replaceAll('`', ''), use: words.FEEL[name]! }))
/** The roles that are springs and not a number. */
export const SPRINGS = FEEL.filter(({ value }) => value.includes(' '))

/** What each option is and starts at. The clock's says which juices go by it. */
export const CONFIG: Cells[] = Object.entries(words.CONFIG).map(([name, does]) => [
  code(name),
  code(String((configured() as unknown as Record<string, unknown>)[name])),
  name == 'clock' ? `${does}. [What goes by it](#ask-with-your-tools-7)` : does,
])

/** Every function, by the entry it is imported from. */
export const FUNCTIONS = Object.fromEntries(Object.entries(words.FUNCTIONS).map(([entry, functions]) => [entry, Object.values(functions).map(([call, does]) => ({ call, does: `${does}.` }))]))
/** The name a call is made by, without what goes in its brackets. */
export const nameOf = (call: string) => call.match(/^[\w.]+/)![0]
