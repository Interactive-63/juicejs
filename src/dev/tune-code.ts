// The tuning panel's "Copy as setup code": the feel roles and blends changed in the panel, written as the calls that
// put them in a setup file.
import type { Feel } from '../core/feel.js'
import { lookup, type BlendOptions, type FiredDef, type JuiceSpec } from '../core/registry.js'
import { feelRange, roundTo, settingControl, SPRING_PARTS } from './tune-controls.js'

/** One blend changed in the panel, with the options it was defined with. */
export interface ChangedBlend {
  name: string
  spec: readonly JuiceSpec[]
  options: BlendOptions
}

/** What the panel changed. */
export interface Changes {
  feel: Partial<Feel>
  blends: ChangedBlend[]
}

/** The text shown when nothing has changed. */
export const NOTHING_CHANGED = 'Nothing changed yet.'

const INDENT = '  '
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/

// A property name, quoted when it is not a plain identifier.
const keyOf = (key: string) => (IDENTIFIER.test(key) ? key : quote(key))

// A string as a single-quoted literal.
const quote = (text: string) => `'${text.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`

// Whether a value is an object with no class of its own, which can be written out as data.
const isPlain = (value: object) => Object.getPrototypeOf(value) == Object.prototype || Object.getPrototypeOf(value) == null

// A value as source text, or undefined when it cannot be written out (a function, an element, a symbol). Numbers are
// rounded to `step` when one is given.
function literal(value: unknown, step?: number): string | undefined {
  if (typeof value == 'number') return Number.isNaN(value) ? undefined : String(step ? roundTo(value, step) : value)
  if (typeof value == 'string') return quote(value)
  if (typeof value == 'boolean' || value == null) return String(value)
  if (Array.isArray(value)) {
    const parts = value.map((part) => literal(part, step))
    return parts.includes(undefined) ? undefined : `[${parts.join(', ')}]`
  }
  if (typeof value == 'object' && isPlain(value)) {
    const parts = Object.entries(value).map(([key, part]) => [key, literal(part)] as const)
    return parts.some(([, text]) => text == undefined) ? undefined : `{ ${parts.map(([key, text]) => `${keyOf(key)}: ${text}`).join(', ')} }`
  }
  return undefined
}

// One juice of a blend as an object literal. A setting that cannot be written out becomes a comment saying what to put
// back.
function juice(spec: JuiceSpec): string {
  const defaults = (lookup(spec.type) as FiredDef | undefined)?.defaults ?? {}
  const props: string[] = []
  const notes: string[] = []
  for (const [key, value] of Object.entries(spec)) {
    const control = key == 'type' ? undefined : settingControl(key, value, (defaults as Record<string, unknown>)[key])
    const text = literal(value, control && 'step' in control ? control.step : undefined)
    if (text == undefined) notes.push(`/* ${key}: put the ${typeof value == 'function' ? 'function' : 'value'} back here */`)
    else props.push(`${keyOf(key)}: ${text}`)
  }
  return `{ ${[props.join(', '), ...notes].filter(Boolean).join(' ')} }`
}

// A blend's juices as an array literal, one per line, indented by `depth` levels.
function juices(spec: readonly JuiceSpec[], depth: number): string {
  const pad = INDENT.repeat(depth)
  return `[\n${spec.map((item) => `${pad}${INDENT}${juice(item)},`).join('\n')}\n${pad}]`
}

// The feel call: each changed role, a spring role written in full.
function feelCall(roles: Partial<Feel>, prefix: string): string {
  const lines = Object.entries(roles).map(([role, value]) => {
    if (typeof value == 'object') {
      const parts = SPRING_PARTS.map((part) => `${part}: ${roundTo(value[part], feelRange(role, part)!.step)}`)
      return `${INDENT}${role}: { ${parts.join(', ')} },`
    }
    return `${INDENT}${role}: ${roundTo(value as number, feelRange(role)?.step ?? 0)},`
  })
  return `${prefix}feel({\n${lines.join('\n')}\n})`
}

// Whether a blend was defined with options, which the map form of define() cannot carry.
const hasOptions = (blend: ChangedBlend) => Object.keys(blend.options).length > 0

// The setup code for what was changed: `feel({...})` for the roles and `define(...)` for the blends, each written out
// in full. On a page using the one-script file the calls are `juice.feel` and `juice.define`; otherwise an import line
// comes first.
export function setupCode(changes: Changes, oneScript: boolean): string {
  const prefix = oneScript ? 'juice.' : ''
  const plain = changes.blends.filter((blend) => !hasOptions(blend))
  const optioned = changes.blends.filter(hasOptions)
  const hasFeel = Object.keys(changes.feel).length > 0
  if (!hasFeel && !changes.blends.length) return NOTHING_CHANGED

  const blocks: string[] = []
  if (hasFeel) blocks.push(feelCall(changes.feel, prefix))
  if (plain.length) {
    const entries = plain.map((blend) => `${INDENT}${keyOf(blend.name)}: ${juices(blend.spec, 1)},`)
    blocks.push(`${prefix}define({\n${entries.join('\n')}\n})`)
  }
  for (const blend of optioned) {
    blocks.push(`${prefix}define(${quote(blend.name)}, ${juices(blend.spec, 0)}, ${literal(blend.options) ?? '{}'})`)
  }

  const names = [hasFeel && 'feel', changes.blends.length && 'define'].filter(Boolean).sort()
  const head = oneScript ? [] : [`import { ${names.join(', ')} } from '@interactive-63/juicejs'`]
  return [...head, ...blocks].join('\n\n')
}
