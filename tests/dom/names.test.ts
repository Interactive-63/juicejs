/// <reference types="vite/client" />
// Attribute names never mean two things: no attached juice takes the name of a "when" the binder owns unless it
// is itself a "when" (press, hold), and no state the library writes shares a name with an attribute an author
// writes, whose long form would be the same attribute.
import { expect, it } from 'vitest'
import type { AttachedDef } from '../../src/core/registry.js'
import { WHENS } from '../../src/dom/bind.js'

// The modifier attributes an author writes (contracts section 11).
const MODIFIERS = ['channel', 'intensity', 'off', 'threshold', 'text', 'to']

const layers = import.meta.glob<Record<string, unknown>>(['../../src/motion/**/*.ts', '../../src/intent/**/*.ts'], { eager: true })
const sources = import.meta.glob<string>('../../src/**/*.ts', { query: '?raw', import: 'default', eager: true })

const attached = Object.values(layers)
  .flatMap((exports) => Object.values(exports))
  .filter((value): value is AttachedDef => (value as AttachedDef | undefined)?.kind == 'attached')

it('no attached juice shares a name with a "when" or the on- form', () => {
  const offenders = attached
    .filter((def) => !def.when && (WHENS.includes(def.name) || def.name.startsWith('on-')))
    .map((def) => def.name)
  expect(WHENS).toContain('hover')
  expect(offenders).toEqual([])
})

it('no state attribute shares a name with an attribute an author writes', () => {
  // Every name written through setState in src, and the binder's seen.
  const states = new Set(['seen'])
  for (const source of Object.values(sources)) {
    for (const call of source.matchAll(/setState\(([^)]*)\)/g)) {
      for (const literal of call[1]!.matchAll(/'([\w-]+)'/g)) states.add(literal[1]!)
    }
  }
  const authored = new Set([...WHENS, ...MODIFIERS, ...attached.flatMap((def) => [def.name, ...(def.companions ?? [])])])
  expect([...states]).toEqual(
    expect.arrayContaining(['dragging', 'point', 'pressed', 'entering', 'idle', 'lifted', 'holding', 'active', 'waiting', 'typing', 'verdict', 'went']),
  )
  expect(authored).toContain('at')
  expect([...states].filter((state) => authored.has(state))).toEqual([])
})
