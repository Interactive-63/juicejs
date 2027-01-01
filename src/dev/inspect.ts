// inspect(): reads the juice attributes on a page and says which will do nothing, and why. A misspelt attribute or
// setting and a juice nobody registered are silent in use, so this is where they are found. It plays nothing.
import { config } from '../core/config.js'
import { defs, lookup, type FiredDef, type JuiceDef, type JuiceSpec } from '../core/registry.js'
import { resolveTargets } from '../core/targets.js'
import { parse, parseArgs } from '../dom/parse.js'
import { defined } from '../feedback/blend.js'
import { BLENDS, library } from './library.js'
import { ATTRIBUTES, HELD, JUICES, SHARED, STATES, WHENS } from './names.js'

/** One thing on the page that will not work as written. */
export interface Problem {
  el: Element
  attribute: string
  message: string
}

// A name this many letters or fewer from a real one is taken for a slip.
const SLIP = 2
// One call of a blend: a name, and its arguments, which may hold a call such as an ease's spring.
const CALL = /[^\s|'(]+(?:\((?:'[^']*'|\([^()]*\)|[^()'])*\))?/g

// How many letters must be added, taken away, changed or swapped to turn one word into another.
function distance(a: string, b: string): number {
  const rows = [...Array(a.length + 1)].map((_, i) => [i])
  for (let j = 1; j <= b.length; j++) rows[0]![j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] == b[j - 1]
      const swapped = i > 1 && j > 1 && a[i - 1] == b[j - 2] && a[i - 2] == b[j - 1]
      rows[i]![j] = Math.min(
        rows[i - 1]![j]! + 1,
        rows[i]![j - 1]! + 1,
        rows[i - 1]![j - 1]! + (same ? 0 : 1),
        swapped ? rows[i - 2]![j - 2]! + 1 : Infinity,
      )
    }
  }
  return rows[a.length]![b.length]!
}

// A question naming the real name a slip was probably meant to be, or nothing.
function meant(word: string, names: Iterable<string>, show = (name: string) => `"${name}"`): string {
  const [near] = [...names]
    .map((name) => [name, distance(word, name)] as const)
    .filter(([name, apart]) => apart <= SLIP && apart < name.length / 2)
    .sort((a, b) => a[1] - b[1])
  return near ? ` Did you mean ${show(near[0])}?` : ''
}

// The settings a juice reads.
function settingsOf(def: JuiceDef): string[] {
  return [...Object.keys(def.defaults), ...((def.args ?? []) as string[]), ...(JUICES[def.name]?.settings ?? []), ...(def.kind == 'fired' ? SHARED : [])]
}

// Whether a juice's settings are known: a site's own juice may read ones its definition does not list.
const known = (def: JuiceDef) => library.get(def.name)?.[0] == def

// What is wrong with a blend written on an element, as sentences.
function blendProblems(el: Element, value: string): string[] {
  const whole = value.trim()
  if (!whole) return []
  if (!defined(whole) && !parse(whole).length) return [`"${whole}" cannot be read, so it plays nothing.`]

  const found: string[] = []
  for (const text of whole.match(CALL) ?? []) {
    const juices = parse(text)
    for (const { type } of juices) {
      if (type == 'pause' || (lookup(type) as FiredDef | undefined)?.play) continue
      const how = library.get(type)
      if (lookup(type)) found.push(`${type} stays on an element, so it cannot be played. Write it as its own attribute.`)
      else if (how?.[0].kind == 'attached') found.push(`${type} stays on an element, so it cannot be played. Write it as its own attribute, and register it with ${how[1]}.`)
      else if (how) found.push(`${type} is not registered, so it is skipped. Add ${how[1]}.`)
      else if (BLENDS.includes(type)) found.push(`the blend ${type} is not defined, so it plays nothing. Add define(blends), with blends from @interactive-63/juicejs/feedback.`)
      else found.push(`there is no juice or blend called "${type}".${meant(type, [...library.keys(), ...BLENDS])}`)
    }
    found.push(...unread(juices), ...missed(el, juices))
  }
  return found
}

// The settings in one call that no juice in it reads. Given to a blend, one juice reading it is enough.
function unread(juices: JuiceSpec[]): string[] {
  const played = juices.flatMap((juice) => {
    const def = juice.type == 'pause' ? undefined : lookup(juice.type)
    return (def as FiredDef | undefined)?.play ? [[juice, def!] as const] : []
  })
  if (played.some(([, def]) => !known(def))) return []
  const given = new Set(played.flatMap(([juice]) => Object.keys(juice).filter((key) => key != 'type')))
  return [...given].flatMap((key) => {
    const carriers = played.filter(([juice]) => key in juice)
    if (carriers.some(([, def]) => settingsOf(def).includes(key))) return []
    const names = carriers.map(([juice]) => juice.type).join(', ')
    return [`${names} has no setting called "${key}".${meant(key, carriers.flatMap(([, def]) => settingsOf(def)))}`]
  })
}

// The targets in one call that match nothing on the page.
function missed(el: Element, juices: JuiceSpec[]): string[] {
  const targets = juices.map((juice) => juice.target ?? (lookup(juice.type) as FiredDef | undefined)?.defaults?.target)
  return [...new Set(targets)].flatMap((target) =>
    typeof target == 'string' && !resolveTargets(target, el).length ? [`the target "${target}" matches nothing on the page.`] : [],
  )
}

// What is wrong with an attached juice's arguments, as sentences.
function argumentProblems(value: string, def: JuiceDef): string[] {
  const params = parseArgs(value, def)
  if (!params) return [`"${value}" cannot be read, so ${def.name} is not attached.`]
  if (!known(def)) return []
  const settings = settingsOf(def)
  return Object.keys(params)
    .filter((key) => !settings.includes(key))
    .map((key) => `${def.name} has no setting called "${key}".${meant(key, settings)}`)
}

// What is wrong with one juice attribute, as sentences. `key` is its name without the prefix.
function attributeProblems(el: Element, name: string, key: string, long: boolean): string[] {
  const value = el.getAttribute(name)!
  if (WHENS.includes(key) || key.startsWith('on-') || (key.endsWith('-end') && HELD.includes(key.slice(0, -'-end'.length)))) {
    return blendProblems(el, value)
  }
  const def = lookup(key)
  if (def?.kind == 'attached') return def.when ? blendProblems(el, value) : def.state ? [] : argumentProblems(value, def)

  const all = [...library.values()].map(([juice]) => juice)
  const attached = [...all, ...defs.values()].flatMap((juice) => (juice.kind == 'attached' ? [juice] : []))
  const companions = attached.flatMap((juice) => juice.companions ?? [])
  if (ATTRIBUTES.includes(key) || companions.includes(key)) return []
  if (long && [...STATES, ...Object.values(JUICES).flatMap((juice) => juice.states ?? [])].includes(key)) return []

  const how = library.get(key)
  if (how?.[0].kind == 'attached') return [`${key} is not registered, so it does nothing. Add ${how[1]}.`]
  if (how || def || BLENDS.includes(key)) return [`${key} needs something to play it, such as click: ${name.replace(key, 'click')}="${key}".`]
  const names = [...WHENS, ...HELD.map((when) => `${when}-end`), ...ATTRIBUTES, ...companions, ...attached.map((juice) => juice.name)]
  return [`this is not a juice attribute, so it does nothing.${meant(key, names, (real) => name.replace(key, real))}`]
}

// Checks every juice attribute under a root, the document by default. Each problem is printed as a warning with its
// element, and all of them are returned.
export function inspect(root: Document | Element = document): Problem[] {
  const prefix = `${config().prefix}-`
  const top = root.nodeType == 9 ? (root as Document).documentElement : (root as Element)
  const problems: Problem[] = []
  for (const el of [top, ...top.querySelectorAll('*')]) {
    for (const { name } of [...el.attributes]) {
      const long = name.startsWith(`data-${prefix}`)
      if (!long && !name.startsWith(prefix)) continue
      const key = name.slice(long ? `data-${prefix}`.length : prefix.length)
      for (const sentence of attributeProblems(el, name, key, long)) {
        problems.push({ el, attribute: name, message: `${name}: ${sentence}` })
      }
    }
  }
  for (const { el, message } of problems) console.warn(`[juicejs] ${message}`, el)
  return problems
}
