/// <reference types="vite/client" />
// The reference covers the whole library: everything that can be registered, called, configured or written has a line,
// no line is for something that has gone, and the page is what its generator writes (`npm run reference` rewrites it).
import { describe, expect, it } from 'vitest'
import { groups, layers, reference } from '../../reference/render.js'
import * as words from '../../reference/words.js'
import boxSource from '../../src/box/index.ts?raw'
import * as box from '../../src/box/index.js'
import { config } from '../../src/core/config.js'
import { feel } from '../../src/core/feel.js'
import type { AttachedDef, FiredDef } from '../../src/core/registry.js'
import * as dev from '../../src/dev/index.js'
import { ATTRIBUTES, JUICES, SHARED, WHENS } from '../../src/dev/names.js'
import * as dom from '../../src/dom/index.js'
import * as feedback from '../../src/feedback/index.js'
import * as core from '../../src/index.js'
import * as intent from '../../src/intent/index.js'
import * as motion from '../../src/motion/index.js'

const ENTRIES: Record<string, object> = {
  '@interactive-63/juicejs': core,
  '@interactive-63/juicejs/dom': dom,
  '@interactive-63/juicejs/motion': motion,
  '@interactive-63/juicejs/intent': intent,
  '@interactive-63/juicejs/box': box,
  '@interactive-63/juicejs/dev': dev,
}

const firedDefs = groups.flatMap(([, defs]) => defs)
const attachedDefs = layers.flatMap(([, defs]) => defs)
const isJuice = (value: unknown) => !!(value as FiredDef)?.kind
// What an entry exports besides its juices.
const exported = (entry: object) => Object.entries(entry).filter(([, value]) => !isJuice(value)).map(([name]) => name)

// The names the words give, against the names the library has: the same, with nothing left blank.
function covers(given: Record<string, unknown>, real: string[]): void {
  expect(Object.keys(given).sort()).toEqual([...real].sort())
  for (const [name, line] of Object.entries(given)) expect(line, name).toBeTruthy()
}

describe('the reference has a line for every', () => {
  it('fired juice', () => {
    const all = Object.entries(feedback).flatMap(([, value]) => (isJuice(value) ? [(value as unknown as FiredDef).name] : []))
    expect(all.length).toBeGreaterThan(30)
    covers(words.FIRED, all)
    expect(firedDefs.map((def) => def.name).sort()).toEqual(all.sort())
  })
  it('attached juice', () => covers(words.ATTACHED, Object.values({ ...motion, ...intent }).flatMap((value) => (isJuice(value) ? [(value as unknown as AttachedDef).name] : []))))
  it('group of fired juices', () => covers(words.GROUPS, groups.map(([name]) => name)))
  it('shared setting', () => covers(words.SHARED, SHARED))
  it('when', () => covers(words.WHENS, WHENS))
  it('other attribute', () => covers(words.ATTRIBUTES, ATTRIBUTES))
  it('feel role', () => covers(words.FEEL, Object.keys(feel())))
  it('configuration setting', () => covers(words.CONFIG, [...Object.keys(config()), 'seed']))
  it('named blend', () => covers(words.BLENDS, Object.keys(feedback.blends)))
  it('Juice Box element', () => {
    const entries = /const ENTRIES = \{([\s\S]*?)\n\}/.exec(boxSource)![1]!
    covers(words.BOX, [...entries.matchAll(/^ {2}(\w+):/gm)].map(([, name]) => name!))
  })
  it('kind of target', () => expect(Object.keys(words.TARGETS).map((name) => name.split(':')[0])).toEqual(['self', 'children', 'within', 'closest', 'channel', '<selector>']))
  it('function of every entry', () => {
    covers(words.FUNCTIONS, Object.keys(ENTRIES))
    for (const [name, entry] of Object.entries(ENTRIES)) covers(words.FUNCTIONS[name]!, exported(entry))
    expect(exported(feedback).sort()).toEqual([...groups.map(([name]) => name), 'blends'].sort())
  })
})

describe.each([...firedDefs.map((def) => [def.name, def, words.FIRED[def.name]] as const), ...attachedDefs.map((def) => [def.name, def, words.ATTACHED[def.name]] as const)])('%s', (name, def, own) => {
  const names = JUICES[name] ?? {}
  it('has a line for each of its settings, states, properties and events', () => {
    const settings = new Set([...Object.keys(def.defaults), ...((def.args ?? []) as string[]), ...(names.settings ?? [])])
    covers(own?.settings ?? {}, [...settings].filter((key) => !SHARED.includes(key) || def.kind == 'attached'))
    covers(own?.states ?? {}, names.states ?? [])
    covers(own?.vars ?? {}, names.vars ?? [])
    covers(own?.events ?? {}, names.events ?? [])
  })
})

it('REFERENCE.md is what the generator writes', async () => {
  await expect(reference()).toMatchFileSnapshot('../../REFERENCE.md')
})
