// The 55 juices as the crate shows them: the words from the reference joined to the library's own definitions, so a
// setting's default on the site is always the real one, with what each setting's slider runs over.
import type { AttachedDef, FiredDef } from '../../../src/core/registry.js'
import { JUICES, SHARED } from '../../../src/dev/names.js'
import { SHARED as STARTS } from '../../../src/feedback/params.js'
import { groups, kebab, layers, settingsOf, written } from '../../../reference/render.js'
import { ATTACHED, FIRED, SHARED as SHARED_WORDS, type JuiceWords } from '../../../reference/words.js'
import { WORDS } from './words'

/** What a slider runs over: its least, its most and its step. */
export type Range = [least: number, most: number, step: number]

/** One setting of a juice. It has a range, a list of choices, or is a colour. */
export interface Setting {
  name: string
  words: string
  default: number | string
  range?: Range
  choices?: string[]
  colour?: true
}

/** A row of the table of every setting: its name as an attribute writes it, its default, and what it does with code in backticks. */
export type Row = [name: string, starts: string, does: string]

/** One juice as the crate shows it. */
export interface Juice {
  name: string
  /** The settings that may be given in order, without their names. */
  args: string[]
  layer: 'motion' | 'intent' | 'feedback'
  kind: 'fired' | 'attached'
  say: string
  /** What it is for in plain words, then what somebody building with it needs to know. */
  words: [plain: string, detail: string]
  /** The settings that show as pieces round it, which are the most used ones where it has many. */
  settings: Setting[]
  /** Every setting of its own. */
  every: Row[]
  /** Where it starts the ones all fired juices take, when that is not where the rest do. */
  starts: Record<string, string>
}

/** The most settings that fit round an opened piece. */
const MOST_SETTINGS = 6
/** The least used settings, which go first where there are more than that. */
const LEAST_USED = ['attack', 'drag', 'at']
/** Settings the crate has no way to show: which CSS property a tint colours, and lists of colours. */
const LEFT_OUT = ['property', 'colors']

/** Ends chosen by juice: past these a piece turns upside down, outgrows its room, throws nothing or is over too soon to see. */
const ENDS: Record<string, Record<string, Range>> = {
  rotate: { angle: [-90, 90, 5] },
  wiggle: { angle: [0, 30, 1] },
  pop: { amount: [0, 0.3, 0.01] },
  scale: { amount: [0, 0.3, 0.01] },
  burst: { count: [1, 56, 1] },
  confetti: { count: [1, 240, 1] },
  sparks: { count: [1, 40, 1] },
  scramble: { duration: [200, 2400, 10] },
}

/** What the slider for a wait before an effect runs over. */
const LONGEST_DELAY: Range = [0, 1500, 10]
/** The least a slider of milliseconds runs to. */
const LEAST_MS = 400

/** What a slider runs over, from a setting's default and its words. */
export function rangeOf(value: number, words: string, name: string, juice: string): Range {
  const chosen = ENDS[juice]?.[name]
  if (chosen) return chosen
  if (/\b0 to 1\b/.test(words) && !words.startsWith('added')) return [0, 1, 0.01]
  if (words.startsWith('degrees')) return name == 'angle' ? [-180, 180, 5] : name == 'spread' ? [0, 360, 5] : [0, 45, 1]
  if (/^px (down|sideways)/.test(words) || value < 0) return [-60, 60, 1]
  if (words.includes('flash limit')) return [1, 3, 1]
  if (name == 'pan') return [-1, 1, 0.1]
  if (name == 'decimals') return [0, 3, 1]
  if (name == 'slide') return [0, 3, 0.1]
  if (/^ms\b/.test(words)) return [0, Math.trunc(Math.max(4 * value, LEAST_MS)), 10]
  if (value == 0) return [0, 40, 1]
  if (value <= 1) return [0, value >= 0.25 ? 1 : 0.5, 0.01]
  const top = Math.trunc(4 * value)
  return [0, top, top >= 400 ? 10 : top < 12 ? 0.5 : 1]
}

// The words with the marks for code taken off.
const plain = (words: string) => words.replaceAll('`', '')

// One setting, or nothing when the crate has no way to show it.
function setting(name: string, value: unknown, words: string, juice: string): Setting | null {
  if (LEFT_OUT.includes(name) || value == null || value === '') return null
  const text = String(value), choices = [...words.matchAll(/`([^`]+)`/g)].map((match) => match[1]!)
  const shown = { name, words: plain(words) }
  if (choices.length > 1 && choices.includes(text)) return { ...shown, default: text, choices }
  if (text.startsWith('#') || text == 'currentColor') return { ...shown, default: text, colour: true }
  if (typeof value == 'number') return { ...shown, default: value, range: rangeOf(value, words, name, juice) }
  return null
}

// One juice, from its definition and its words.
function juice(def: FiredDef<any> | AttachedDef<any>, layer: Juice['layer'], own: JuiceWords): Juice {
  const args = (def.args ?? []).map(String)
  const names = [...new Set([...args, ...Object.keys(def.defaults), ...(JUICES[def.name]?.settings ?? [])])].filter((name) => !SHARED.includes(name) || own.settings?.[name])
  let settings = names.map((name) => setting(name, def.defaults[name], own.settings?.[name] ?? '', def.name)).filter((s) => s != null)
  const lasts = def.kind == 'fired' && def.defaults.duration
  if (typeof lasts == 'number' && lasts > 0 && !settings.some((s) => s.name == 'duration')) {
    settings.push({ name: 'duration', words: 'ms it lasts', default: lasts, range: ENDS[def.name]?.duration ?? [0, Math.max(4 * lasts, LEAST_MS), 10] })
  }
  if (settings.length > MOST_SETTINGS) settings = settings.filter((s) => !LEAST_USED.includes(s.name)).slice(0, MOST_SETTINGS)
  // Every effect can wait before it starts, which the reference lists once for all of them.
  if (def.kind == 'fired') settings.push({ name: 'delay', words: 'ms before it starts', default: 0, range: LONGEST_DELAY })
  const takesValue = def.kind == 'fired' || !(def.when || def.state)
  const starts = Object.fromEntries(Object.entries(def.defaults).filter(([name, value]) => name in SHARED_WORDS && value != null).map(([name, value]) => [kebab(name), written(value)]))
  return { name: def.name, args: takesValue ? args : [], layer, kind: def.kind, say: `${plain(own.does)}.`, words: WORDS[def.name]!, settings, every: settingsOf(def, own), starts }
}

/** Every juice, by layer. */
export const juices: Juice[] = [
  ...layers.flatMap(([layer, defs]) => defs.map((def) => juice(def, layer as Juice['layer'], ATTACHED[def.name]!))),
  ...groups.flatMap(([, defs]) => defs.map((def) => juice(def, 'feedback', FIRED[def.name]!))),
]

/** What every fired juice takes besides its own settings. The reference's pointers to its own sections are left out. */
export const shared: Row[] = Object.entries(SHARED_WORDS).map(([name, does]) => {
  const value = (STARTS as Record<string, unknown>)[name]
  return [kebab(name), value == null ? '' : written(value), does.replace(/ \(see [^)]+\)/, '')]
})
