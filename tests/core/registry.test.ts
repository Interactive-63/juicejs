// The register: juices are stored by name, and a later one replaces an earlier one of the same name.
import { expect, it } from 'vitest'
import { lookup, use, type AttachedDef, type FiredDef } from '../../src/core/registry.js'

it('stores each juice by name, a later one replacing an earlier', () => {
  const first: FiredDef<{ size: number }> = { name: 'pop', kind: 'fired', defaults: { size: 1 }, reduced: 'reduce', play() {} }
  const second: FiredDef = { name: 'pop', kind: 'fired', defaults: {}, reduced: 'skip', play() {} }
  const attached: AttachedDef = { name: 'drift', kind: 'attached', layer: 'motion', defaults: {}, reduced: 'instant', attach: () => () => {} }

  use(first, attached)
  expect(lookup('pop')).toBe(first)
  expect(lookup('drift')).toBe(attached)
  use(second)
  expect(lookup('pop')).toBe(second)
  expect(lookup('missing')).toBeUndefined()
})

it('throws a TypeError for a definition with no name, or with neither play nor attach', () => {
  expect(() => use({ kind: 'fired', defaults: {}, reduced: 'safe', play() {} } as unknown as FiredDef)).toThrow(TypeError)
  expect(() => use({ name: 'idle', kind: 'fired', defaults: {}, reduced: 'safe' } as unknown as FiredDef)).toThrow(TypeError)
  expect(() => use(undefined as unknown as FiredDef)).toThrow(TypeError)
})
